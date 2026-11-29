import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AddressInfo } from 'node:net';
import WebSocket from 'ws';
import { createTombolaServer } from '../src/server/index.js';
import { ClientMessage, ServerMessage } from '../src/shared/types.js';
import { getRowNumbers } from '../src/shared/tombola.js';

function createWsClient(url: string) {
  const ws = new WebSocket(url);
  const queue: ServerMessage[] = [];
  const waiters: Array<{
    predicate: (msg: ServerMessage) => boolean;
    resolve: (msg: ServerMessage) => void;
    reject: (err: Error) => void;
  }> = [];

  ws.on('message', (raw) => {
    const msg = JSON.parse(raw.toString()) as ServerMessage;
    const idx = waiters.findIndex((w) => w.predicate(msg));
    if (idx !== -1) {
      const [waiter] = waiters.splice(idx, 1);
      waiter.resolve(msg);
    } else {
      queue.push(msg);
    }
  });

  const openPromise = new Promise<void>((resolve, reject) => {
    ws.once('open', () => resolve());
    ws.once('error', reject);
  });

  const nextMessage = (
    predicate: (msg: ServerMessage) => boolean = () => true,
    timeoutMs = 3000
  ) => {
    const queuedIdx = queue.findIndex(predicate);
    if (queuedIdx !== -1) {
      return Promise.resolve(queue.splice(queuedIdx, 1)[0]);
    }
    return new Promise<ServerMessage>((resolve, reject) => {
      const timer = setTimeout(() => {
        const idx = waiters.indexOf(entry);
        if (idx !== -1) waiters.splice(idx, 1);
        reject(new Error('Timed out waiting for WebSocket message'));
      }, timeoutMs);
      const entry = {
        predicate,
        resolve: (m: ServerMessage) => {
          clearTimeout(timer);
          resolve(m);
        },
        reject: (e: Error) => {
          clearTimeout(timer);
          reject(e);
        },
      };
      waiters.push(entry);
    });
  };

  const send = (msg: ClientMessage) => {
    ws.send(JSON.stringify(msg));
  };

  const close = () =>
    new Promise<void>((resolve) => {
      if (ws.readyState === WebSocket.CLOSED) return resolve();
      ws.once('close', () => resolve());
      ws.close();
    });

  return { ws, openPromise, nextMessage, send, close };
}

describe('Tombola real-time HTTP + WebSocket server', () => {
  let baseUrl: string;
  let wsUrl: string;
  let closeServer: () => Promise<void>;

  beforeAll(async () => {
    const { server } = createTombolaServer();
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${addr.port}`;
    wsUrl = `ws://127.0.0.1:${addr.port}/ws`;
    closeServer = () =>
      new Promise<void>((resolve) => server.close(() => resolve()));
  });

  afterAll(async () => {
    await closeServer();
  });

  it('creates rooms, serves QR SVG, syncs draws, verifies Ambo claims, and supports reconnects', async () => {
    // 1. Health & create room
    const healthRes = await fetch(`${baseUrl}/api/health`);
    expect(healthRes.ok).toBe(true);

    const createRes = await fetch(`${baseUrl}/api/rooms`, { method: 'POST' });
    expect(createRes.status).toBe(201);
    const { roomCode, hostToken } = (await createRes.json()) as {
      roomCode: string;
      hostToken: string;
    };
    expect(roomCode).toHaveLength(4);

    // Check room exists & defaults to maxCardsPerPlayer = 2 (phone-friendly)
    const infoRes = await fetch(`${baseUrl}/api/rooms/${roomCode}`);
    expect(infoRes.ok).toBe(true);
    const infoBody = (await infoRes.json()) as {
      exists: boolean;
      maxCardsPerPlayer: number;
    };
    expect(infoBody.exists).toBe(true);
    expect(infoBody.maxCardsPerPlayer).toBe(2);

    // 2. Check QR code SVG generation
    const qrRes = await fetch(
      `${baseUrl}/api/rooms/${roomCode}/qr?origin=${encodeURIComponent('https://tombola.example.com')}`
    );
    expect(qrRes.ok).toBe(true);
    const qrBody = (await qrRes.json()) as {
      joinUrl: string;
      tvUrl: string;
      qrSvg: string;
    };
    expect(qrBody.joinUrl).toBe(`https://tombola.example.com/?room=${roomCode}`);
    expect(qrBody.qrSvg).toContain('<svg');

    // 3. Connect Host, Player, and TV Display
    const host = createWsClient(wsUrl);
    const player = createWsClient(wsUrl);
    const tv = createWsClient(wsUrl);
    await Promise.all([host.openPromise, player.openPromise, tv.openPromise]);

    host.send({ type: 'host_reconnect', roomCode, hostToken });
    const hostEst = await host.nextMessage((m) => m.type === 'session_established');
    expect(hostEst.type).toBe('session_established');

    tv.send({ type: 'tv_join', roomCode });
    const tvEst = await tv.nextMessage((m) => m.type === 'session_established');
    expect(tvEst.type).toBe('session_established');

    // Player requesting more than maxCardsPerPlayer (2) gets capped at 2 cleanly
    player.send({
      type: 'player_join',
      roomCode,
      name: 'Sofia',
      cardCount: 5,
      markerStyle: 'meeple-gold',
    });
    const playerEst = await player.nextMessage(
      (m) => m.type === 'session_established'
    );
    if (playerEst.type !== 'session_established' || !playerEst.state.me) {
      throw new Error('Expected player session_established with private cards');
    }
    const playerToken = playerEst.token!;
    const sofiaCards = playerEst.state.me.cards;
    expect(sofiaCards).toHaveLength(2);
    expect(playerEst.state.me.markerStyle).toBe('meeple-gold');

    // 4. Attempting to mark an undrawn number returns a warning toast
    const someNum = getRowNumbers(sofiaCards[0], 0)[0];
    player.send({ type: 'player_toggle_mark', number: someNum });
    const warnMsg = await player.nextMessage((m) => m.type === 'toast');
    expect(warnMsg.type === 'toast' && warnMsg.level).toBe('warn');

    // 5. Draw numbers until Sofia has 2 numbers on the same row, marking every drawn number that appears on Sofia's 2 cards
    const sofiaNumSet = new Set(
      sofiaCards.flatMap((c) => [0, 1, 2].flatMap((r) => getRowNumbers(c, r)))
    );
    const drawnSet = new Set<number>();
    let amboTarget: { cardId: string; rowIndex: number } | null = null;

    for (let draw = 0; draw < 90 && !amboTarget; draw++) {
      host.send({ type: 'host_draw_number' });
      const [drawMsg, tvDrawMsg] = await Promise.all([
        player.nextMessage((m) => m.type === 'number_drawn'),
        tv.nextMessage((m) => m.type === 'number_drawn'),
      ]);
      if (drawMsg.type !== 'number_drawn' || tvDrawMsg.type !== 'number_drawn') {
        throw new Error('Expected number_drawn');
      }
      expect(tvDrawMsg.number).toBe(drawMsg.number);
      drawnSet.add(drawMsg.number);

      if (sofiaNumSet.has(drawMsg.number)) {
        player.send({ type: 'player_toggle_mark', number: drawMsg.number });
        await player.nextMessage((m) => m.type === 'room_state');
      }

      // Check if any row now has 2 drawn+marked numbers
      for (const card of sofiaCards) {
        for (let r = 0; r < 3; r++) {
          const hits = getRowNumbers(card, r).filter((n) => drawnSet.has(n));
          if (hits.length >= 2) {
            amboTarget = { cardId: card.id, rowIndex: r };
            break;
          }
        }
        if (amboTarget) break;
      }
    }

    expect(amboTarget).not.toBeNull();

    // 6. Sofia claims AMBO and both Host & TV receive verified prize_claimed event!
    player.send({
      type: 'player_claim_prize',
      tier: 'ambo',
      cardId: amboTarget!.cardId,
      rowIndex: amboTarget!.rowIndex,
    });

    const [hostClaim, tvClaim] = await Promise.all([
      host.nextMessage((m) => m.type === 'prize_claimed'),
      tv.nextMessage((m) => m.type === 'prize_claimed'),
    ]);
    expect(hostClaim.type).toBe('prize_claimed');
    expect(tvClaim.type).toBe('prize_claimed');
    if (hostClaim.type === 'prize_claimed') {
      expect(hostClaim.tier).toBe('ambo');
      expect(hostClaim.winner.playerName).toBe('Sofia');
    }

    // 7. Player disconnects and reconnects with saved token — keeps exact cards & marks!
    await player.close();
    const player2 = createWsClient(wsUrl);
    await player2.openPromise;
    player2.send({ type: 'player_reconnect', roomCode, playerToken });
    const reconnected = await player2.nextMessage(
      (m) => m.type === 'session_established'
    );
    expect(reconnected.type).toBe('session_established');
    if (reconnected.type === 'session_established' && reconnected.state.me) {
      expect(reconnected.state.me.name).toBe('Sofia');
      const expectedMarked = Array.from(drawnSet).filter((n) =>
        sofiaNumSet.has(n)
      ).length;
      expect(reconnected.state.me.markedNumbers.length).toBe(expectedMarked);
    }

    // 8. Host starts Round 2 with fresh cards
    host.send({ type: 'host_new_round', dealFreshCards: true });
    const resetMsg = await player2.nextMessage((m) => m.type === 'round_reset');
    expect(resetMsg.type).toBe('round_reset');
    if (resetMsg.type === 'round_reset') {
      expect(resetMsg.roundNumber).toBe(2);
      expect(resetMsg.state.drawnNumbers).toHaveLength(0);
      expect(resetMsg.state.me?.markedNumbers).toHaveLength(0);
    }

    await Promise.all([host.close(), player2.close(), tv.close()]);
  });
});
