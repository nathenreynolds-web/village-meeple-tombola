import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import QRCode from 'qrcode';
import { WebSocketServer, type WebSocket } from 'ws';
import { ClientMessage } from '../shared/types.js';
import { PlayerRecord, RoomManager, RoomRecord } from './rooms.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '0.0.0.0';

function getLocalLanIp(): string | null {
  const nets = os.networkInterfaces();
  const candidates: string[] = [];
  for (const name of Object.keys(nets)) {
    for (const iface of nets[name] || []) {
      if (iface.family === 'IPv4' && !iface.internal) {
        // Prefer typical Wi-Fi private subnets over virtual adapters
        if (iface.address.startsWith('192.168.') || iface.address.startsWith('10.')) {
          candidates.unshift(iface.address);
        } else {
          candidates.push(iface.address);
        }
      }
    }
  }
  return candidates[0] || null;
}

function resolvePublicOrigin(req: express.Request): {
  origin: string;
  lanAdjusted: boolean;
} {
  // Explicit override if user sets PUBLIC_URL in cloud hosting
  if (process.env.PUBLIC_URL) {
    return {
      origin: process.env.PUBLIC_URL.replace(/\/+$/, ''),
      lanAdjusted: false,
    };
  }

  // Prefer the browser's actual origin when provided (handles dev proxy ports & cloud proxies seamlessly)
  const queryOrigin = typeof req.query.origin === 'string' ? req.query.origin : '';
  if (queryOrigin) {
    try {
      const parsed = new URL(queryOrigin);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        if (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') {
          const lanIp = getLocalLanIp();
          if (lanIp) {
            const portSuffix = parsed.port ? `:${parsed.port}` : '';
            return {
              origin: `${parsed.protocol}//${lanIp}${portSuffix}`,
              lanAdjusted: true,
            };
          }
        }
        return { origin: parsed.origin, lanAdjusted: false };
      }
    } catch {
      // Ignore malformed origin param and fall back to headers
    }
  }

  const forwardedProto = (req.headers['x-forwarded-proto'] as string | undefined)
    ?.split(',')[0]
    ?.trim();
  const proto = forwardedProto || req.protocol || 'http';
  const rawHost =
    (req.headers['x-forwarded-host'] as string | undefined)
      ?.split(',')[0]
      ?.trim() ||
    req.get('host') ||
    `localhost:${PORT}`;

  const [hostname, portPart] = rawHost.split(':');
  if (hostname === 'localhost' || hostname === '127.0.0.1') {
    const lanIp = getLocalLanIp();
    if (lanIp) {
      const portSuffix = portPart ? `:${portPart}` : '';
      return {
        origin: `${proto}://${lanIp}${portSuffix}`,
        lanAdjusted: true,
      };
    }
  }

  return { origin: `${proto}://${rawHost}`, lanAdjusted: false };
}

export function createTombolaServer() {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json());

  const manager = new RoomManager();

  // REST API endpoints
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, activeRooms: manager.getRoomCount() });
  });

  app.post('/api/rooms', (_req, res) => {
    const room = manager.createRoom();
    res.status(201).json({
      roomCode: room.code,
      hostToken: room.hostToken,
      state: manager.buildSnapshot(room),
    });
  });

  app.get('/api/rooms/:code', (req, res) => {
    const room = manager.getRoom(req.params.code);
    if (!room) {
      res.status(404).json({ exists: false, message: 'Room not found.' });
      return;
    }
    res.json({
      exists: true,
      code: room.code,
      status: room.status,
      roundNumber: room.roundNumber,
      playerCount: room.players.size,
      maxCardsPerPlayer: room.settings.maxCardsPerPlayer,
    });
  });

  app.get('/api/rooms/:code/qr', async (req, res) => {
    const room = manager.getRoom(req.params.code);
    if (!room) {
      res.status(404).json({ error: 'Room not found.' });
      return;
    }
    const { origin, lanAdjusted } = resolvePublicOrigin(req);
    const joinUrl = `${origin}/?room=${encodeURIComponent(room.code)}`;
    const tvUrl = `${origin}/?room=${encodeURIComponent(room.code)}&view=tv`;
    try {
      const qrSvg = await QRCode.toString(joinUrl, {
        type: 'svg',
        margin: 1,
        color: {
          dark: '#340C5E',
          light: '#FFFFFF',
        },
        errorCorrectionLevel: 'M',
      });
      res.json({ joinUrl, tvUrl, qrSvg, lanAdjusted });
    } catch (err) {
      console.error('QR generation failed:', err);
      res.status(500).json({ error: 'Failed to generate QR code.' });
    }
  });

  // Serve built client static files when available
  const candidateClientDirs = [
    path.resolve(__dirname, '../client'),
    path.resolve(process.cwd(), 'dist/client'),
  ];
  const clientDir = candidateClientDirs.find((dir) =>
    fs.existsSync(path.join(dir, 'index.html'))
  );

  if (clientDir) {
    app.use(express.static(clientDir));
    app.get('/{*splat}', (req, res, next) => {
      if (req.path.startsWith('/api/') || req.path.startsWith('/ws')) {
        next();
        return;
      }
      res.sendFile(path.join(clientDir, 'index.html'));
    });
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  interface SocketContext {
    role: 'host' | 'player' | 'tv' | null;
    room: RoomRecord | null;
    player: PlayerRecord | null;
    isAlive: boolean;
  }

  const contexts = new WeakMap<WebSocket, SocketContext>();

  function detachSocket(ws: WebSocket) {
    const ctx = contexts.get(ws);
    if (!ctx || !ctx.room) return;
    const { room, role, player } = ctx;
    if (role === 'host') {
      room.hostSockets.delete(ws);
      manager.broadcastRoomState(room);
    } else if (role === 'tv') {
      room.tvSockets.delete(ws);
    } else if (role === 'player' && player) {
      player.sockets.delete(ws);
      manager.broadcastRoomState(room);
    }
    ctx.role = null;
    ctx.room = null;
    ctx.player = null;
  }

  wss.on('connection', (ws) => {
    const ctx: SocketContext = {
      role: null,
      room: null,
      player: null,
      isAlive: true,
    };
    contexts.set(ws, ctx);

    ws.on('pong', () => {
      ctx.isAlive = true;
    });

    ws.on('message', (raw) => {
      ctx.isAlive = true;
      let msg: ClientMessage;
      try {
        msg = JSON.parse(raw.toString()) as ClientMessage;
      } catch {
        manager.send(ws, {
          type: 'error',
          code: 'BAD_JSON',
          message: 'Invalid message format.',
        });
        return;
      }

      if (!msg || typeof msg.type !== 'string') return;

      if (msg.type === 'ping') {
        manager.send(ws, { type: 'pong' });
        return;
      }

      if (msg.type === 'host_reconnect') {
        detachSocket(ws);
        const room = manager.getRoom(msg.roomCode);
        if (!room) {
          manager.send(ws, {
            type: 'error',
            code: 'ROOM_NOT_FOUND',
            message: 'Room not found or expired.',
          });
          return;
        }
        if (room.hostToken !== msg.hostToken) {
          manager.send(ws, {
            type: 'error',
            code: 'INVALID_HOST_TOKEN',
            message: 'Invalid host credentials for this room.',
          });
          return;
        }
        ctx.role = 'host';
        ctx.room = room;
        room.hostSockets.add(ws);
        manager.touch(room);
        manager.send(ws, {
          type: 'session_established',
          role: 'host',
          roomCode: room.code,
          token: room.hostToken,
          state: manager.buildSnapshot(room),
        });
        manager.broadcastRoomState(room);
        return;
      }

      if (msg.type === 'tv_join') {
        detachSocket(ws);
        const room = manager.getRoom(msg.roomCode);
        if (!room) {
          manager.send(ws, {
            type: 'error',
            code: 'ROOM_NOT_FOUND',
            message: 'Room not found or expired.',
          });
          return;
        }
        ctx.role = 'tv';
        ctx.room = room;
        room.tvSockets.add(ws);
        manager.touch(room);
        manager.send(ws, {
          type: 'session_established',
          role: 'tv',
          roomCode: room.code,
          state: manager.buildSnapshot(room),
        });
        return;
      }

      if (msg.type === 'player_join') {
        detachSocket(ws);
        const room = manager.getRoom(msg.roomCode);
        if (!room) {
          manager.send(ws, {
            type: 'error',
            code: 'ROOM_NOT_FOUND',
            message: 'Room not found. Double-check the 4-letter room code!',
          });
          return;
        }
        const player = manager.addPlayer(
          room,
          msg.name,
          msg.cardCount,
          msg.markerStyle
        );
        ctx.role = 'player';
        ctx.room = room;
        ctx.player = player;
        player.sockets.add(ws);

        manager.send(ws, {
          type: 'session_established',
          role: 'player',
          roomCode: room.code,
          token: player.token,
          state: manager.buildSnapshot(room, player),
        });
        manager.broadcastRoomState(room);
        return;
      }

      if (msg.type === 'player_reconnect') {
        detachSocket(ws);
        const room = manager.getRoom(msg.roomCode);
        if (!room) {
          manager.send(ws, {
            type: 'error',
            code: 'ROOM_NOT_FOUND',
            message: 'Room not found or expired.',
          });
          return;
        }
        const player = room.playersByToken.get(msg.playerToken);
        if (!player) {
          manager.send(ws, {
            type: 'error',
            code: 'INVALID_PLAYER_TOKEN',
            message: 'Your player session expired. Please rejoin the room.',
          });
          return;
        }
        ctx.role = 'player';
        ctx.room = room;
        ctx.player = player;
        player.sockets.add(ws);
        manager.touch(room);

        manager.send(ws, {
          type: 'session_established',
          role: 'player',
          roomCode: room.code,
          token: player.token,
          state: manager.buildSnapshot(room, player),
        });
        manager.broadcastRoomState(room);
        return;
      }

      // Authenticated host commands
      if (ctx.role === 'host' && ctx.room) {
        const room = ctx.room;
        switch (msg.type) {
          case 'host_update_settings': {
            manager.updateSettings(room, msg.settings);
            manager.broadcastRoomState(room);
            return;
          }
          case 'host_start_game': {
            manager.startGame(room);
            manager.broadcastRoomState(room);
            return;
          }
          case 'host_draw_number': {
            const drawRes = manager.drawNextNumber(room);
            if (!drawRes.ok) {
              manager.send(ws, {
                type: 'toast',
                level: 'warn',
                message: drawRes.reason,
              });
              return;
            }
            manager.broadcastEvent(room, (state) => ({
              type: 'number_drawn',
              number: drawRes.number,
              drawIndex: drawRes.drawIndex,
              state,
            }));
            return;
          }
          case 'host_new_round': {
            manager.startNewRound(room, Boolean(msg.dealFreshCards));
            manager.broadcastEvent(room, (state) => ({
              type: 'round_reset',
              roundNumber: room.roundNumber,
              state,
            }));
            return;
          }
        }
      }

      // Authenticated player commands
      if (ctx.role === 'player' && ctx.room && ctx.player) {
        const room = ctx.room;
        const player = ctx.player;
        switch (msg.type) {
          case 'player_toggle_mark': {
            const res = manager.togglePlayerMark(room, player, msg.number);
            if (!res.ok) {
              manager.send(ws, {
                type: 'toast',
                level: 'warn',
                message: res.reason,
              });
              return;
            }
            // Send private update only to this player's sockets
            const snap = manager.buildSnapshot(room, player);
            for (const s of player.sockets) {
              manager.send(s, { type: 'room_state', state: snap });
            }
            return;
          }
          case 'player_set_marker': {
            manager.setPlayerMarkerStyle(room, player, msg.markerStyle);
            manager.broadcastRoomState(room);
            return;
          }
          case 'player_claim_prize': {
            const res = manager.claimPrize(
              room,
              player,
              msg.tier,
              msg.cardId,
              msg.rowIndex
            );
            if (!res.ok) {
              manager.send(ws, {
                type: 'toast',
                level: 'warn',
                message: res.reason,
              });
              return;
            }
            manager.broadcastEvent(room, (state) => ({
              type: 'prize_claimed',
              tier: msg.tier,
              winner: res.winner,
              isTie: res.isTie,
              state,
            }));
            return;
          }
        }
      }
    });

    ws.on('close', () => {
      detachSocket(ws);
    });

    ws.on('error', () => {
      detachSocket(ws);
    });
  });

  // Periodic WebSocket heartbeat & room cleanup
  const heartbeatInterval = setInterval(() => {
    for (const ws of wss.clients) {
      const ctx = contexts.get(ws);
      if (!ctx) continue;
      if (!ctx.isAlive) {
        ws.terminate();
        continue;
      }
      ctx.isAlive = false;
      ws.ping();
    }
    manager.cleanupExpired();
  }, 25_000);

  server.on('close', () => {
    clearInterval(heartbeatInterval);
  });

  return { app, server, wss, manager };
}

// Start server when run directly (not imported by tests)
const isMainModule =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(__filename);

if (isMainModule) {
  const { server } = createTombolaServer();
  server.listen(PORT, HOST, () => {
    const lanIp = getLocalLanIp();
    console.log(`\n🎉 La Tombola Napoletana server running!`);
    console.log(`   Local:   http://localhost:${PORT}`);
    if (lanIp) {
      console.log(`   Wi-Fi:   http://${lanIp}:${PORT}`);
    }
    console.log('');
  });
}
