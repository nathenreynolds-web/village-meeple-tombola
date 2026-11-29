import crypto from 'node:crypto';
import type { WebSocket } from 'ws';
import {
  Cartella,
  MARKER_STYLE_LIST,
  MarkerStyle,
  PRIZE_ORDER,
  PrizeTier,
  PrizeWinner,
  RoomSettings,
  RoomSnapshot,
  RoomStatus,
  ServerMessage,
} from '../shared/types.js';
import {
  computeActivePrize,
  dealCartelle,
  getCardNumbers,
  shuffle,
  validatePrizeClaim,
} from '../shared/tombola.js';

const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ROOM_TTL_MS = 1000 * 60 * 60 * 6; // 6 hours of inactivity

export interface PlayerRecord {
  id: string;
  token: string;
  name: string;
  cardCount: number;
  markerStyle: MarkerStyle;
  cards: Cartella[];
  ownedNumbers: Set<number>;
  markedNumbers: Set<number>;
  sockets: Set<WebSocket>;
}

export interface RoomRecord {
  code: string;
  hostToken: string;
  hostSockets: Set<WebSocket>;
  tvSockets: Set<WebSocket>;
  roundNumber: number;
  status: RoomStatus;
  settings: RoomSettings;
  deck: number[];
  drawnNumbers: number[];
  drawnSet: Set<number>;
  prizes: Record<PrizeTier, PrizeWinner[]>;
  players: Map<string, PlayerRecord>;
  playersByToken: Map<string, PlayerRecord>;
  lastActivityAt: number;
}

function createEmptyPrizes(): Record<PrizeTier, PrizeWinner[]> {
  return {
    ambo: [],
    terno: [],
    quaterna: [],
    cinquina: [],
    tombola: [],
  };
}

function createShuffledDeck(): number[] {
  const nums = Array.from({ length: 90 }, (_, i) => i + 1);
  return shuffle(nums);
}

function randomToken(): string {
  return crypto.randomBytes(18).toString('base64url');
}

function randomId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
}

export class RoomManager {
  private rooms = new Map<string, RoomRecord>();

  private generateCode(): string {
    for (let attempt = 0; attempt < 50; attempt++) {
      let code = '';
      for (let i = 0; i < 4; i++) {
        code +=
          ROOM_CODE_ALPHABET[
            Math.floor(Math.random() * ROOM_CODE_ALPHABET.length)
          ];
      }
      if (!this.rooms.has(code)) return code;
    }
    return crypto.randomBytes(3).toString('hex').toUpperCase();
  }

  createRoom(): RoomRecord {
    this.cleanupExpired();
    const code = this.generateCode();
    const room: RoomRecord = {
      code,
      hostToken: randomToken(),
      hostSockets: new Set(),
      tvSockets: new Set(),
      roundNumber: 1,
      status: 'lobby',
      settings: {
        allowSameRowMultiplePrizes: true,
        maxCardsPerPlayer: 2,
      },
      deck: createShuffledDeck(),
      drawnNumbers: [],
      drawnSet: new Set(),
      prizes: createEmptyPrizes(),
      players: new Map(),
      playersByToken: new Map(),
      lastActivityAt: Date.now(),
    };
    this.rooms.set(code, room);
    return room;
  }

  getRoom(code: string): RoomRecord | undefined {
    const normalized = code.trim().toUpperCase();
    return this.rooms.get(normalized);
  }

  getRoomCount(): number {
    return this.rooms.size;
  }

  touch(room: RoomRecord): void {
    room.lastActivityAt = Date.now();
  }

  cleanupExpired(): void {
    const now = Date.now();
    for (const [code, room] of this.rooms.entries()) {
      const hasAnySocket =
        room.hostSockets.size > 0 ||
        room.tvSockets.size > 0 ||
        Array.from(room.players.values()).some((p) => p.sockets.size > 0);
      if (!hasAnySocket && now - room.lastActivityAt > ROOM_TTL_MS) {
        this.rooms.delete(code);
      }
    }
  }

  addPlayer(
    room: RoomRecord,
    rawName: string,
    cardCount: number,
    markerStyle: MarkerStyle
  ): PlayerRecord {
    this.touch(room);
    const cleanedName = rawName.trim().slice(0, 24) || 'Player';
    const maxAllowed = Math.max(1, Math.min(6, room.settings.maxCardsPerPlayer));
    const safeCardCount = Math.max(
      1,
      Math.min(maxAllowed, Math.floor(cardCount || Math.min(2, maxAllowed)))
    );
    const safeMarker: MarkerStyle = MARKER_STYLE_LIST.includes(markerStyle)
      ? markerStyle
      : 'meeple-purple';

    const id = randomId('p');
    const token = randomToken();
    const cards = dealCartelle(safeCardCount, `${id}-r${room.roundNumber}`);
    const ownedNumbers = new Set<number>();
    for (const card of cards) {
      for (const n of getCardNumbers(card)) {
        ownedNumbers.add(n);
      }
    }

    const player: PlayerRecord = {
      id,
      token,
      name: cleanedName,
      cardCount: safeCardCount,
      markerStyle: safeMarker,
      cards,
      ownedNumbers,
      markedNumbers: new Set(),
      sockets: new Set(),
    };

    room.players.set(id, player);
    room.playersByToken.set(token, player);
    return player;
  }

  updateSettings(room: RoomRecord, partial: Partial<RoomSettings>): void {
    this.touch(room);
    if (typeof partial.allowSameRowMultiplePrizes === 'boolean') {
      room.settings.allowSameRowMultiplePrizes =
        partial.allowSameRowMultiplePrizes;
    }
    if (typeof partial.maxCardsPerPlayer === 'number') {
      room.settings.maxCardsPerPlayer = Math.max(
        1,
        Math.min(6, Math.floor(partial.maxCardsPerPlayer))
      );
    }
  }

  startGame(room: RoomRecord): void {
    this.touch(room);
    if (room.status === 'lobby') {
      room.status = 'playing';
    }
  }

  drawNextNumber(
    room: RoomRecord
  ): { ok: true; number: number; drawIndex: number } | { ok: false; reason: string } {
    this.touch(room);
    if (room.status === 'finished') {
      return { ok: false, reason: 'This round is finished! Start a new round.' };
    }
    if (room.status === 'lobby') {
      room.status = 'playing';
    }
    if (room.deck.length === 0) {
      room.status = 'finished';
      return { ok: false, reason: 'All 90 numbers have been drawn!' };
    }
    const next = room.deck.pop()!;
    room.drawnNumbers.push(next);
    room.drawnSet.add(next);
    if (room.deck.length === 0) {
      room.status = 'finished';
    }
    return { ok: true, number: next, drawIndex: room.drawnNumbers.length };
  }

  togglePlayerMark(
    room: RoomRecord,
    player: PlayerRecord,
    num: number
  ): { ok: true; marked: boolean } | { ok: false; reason: string } {
    this.touch(room);
    if (!Number.isInteger(num) || num < 1 || num > 90) {
      return { ok: false, reason: 'Invalid number.' };
    }
    if (!player.ownedNumbers.has(num)) {
      return { ok: false, reason: 'That number is not on your cards.' };
    }
    if (!room.drawnSet.has(num)) {
      return { ok: false, reason: `${num} hasn't been called yet!` };
    }
    if (player.markedNumbers.has(num)) {
      player.markedNumbers.delete(num);
      return { ok: true, marked: false };
    } else {
      player.markedNumbers.add(num);
      return { ok: true, marked: true };
    }
  }

  setPlayerMarkerStyle(
    room: RoomRecord,
    player: PlayerRecord,
    markerStyle: MarkerStyle
  ): void {
    this.touch(room);
    if (MARKER_STYLE_LIST.includes(markerStyle)) {
      player.markerStyle = markerStyle;
    }
  }

  claimPrize(
    room: RoomRecord,
    player: PlayerRecord,
    tier: PrizeTier,
    cardId: string,
    rowIndex: number | null
  ):
    | { ok: true; winner: PrizeWinner; isTie: boolean }
    | { ok: false; reason: string } {
    this.touch(room);
    if (room.drawnNumbers.length === 0) {
      return { ok: false, reason: 'No numbers have been drawn yet!' };
    }

    const result = validatePrizeClaim({
      playerId: player.id,
      cards: player.cards,
      markedNumbers: player.markedNumbers,
      drawnNumbers: room.drawnSet,
      prizes: room.prizes,
      currentDrawIndex: room.drawnNumbers.length,
      settings: room.settings,
      tier,
      cardId,
      rowIndex,
    });

    if (!result.ok) {
      return result;
    }

    const winner: PrizeWinner = {
      playerId: player.id,
      playerName: player.name,
      cardId,
      cardNumber: result.cardNumber,
      rowIndex: tier === 'tombola' ? null : rowIndex,
      winningNumbers: result.winningNumbers,
      drawnNumberAtClaim: room.drawnNumbers[room.drawnNumbers.length - 1],
      drawIndexAtClaim: room.drawnNumbers.length,
      claimedAt: Date.now(),
    };

    room.prizes[tier].push(winner);
    if (tier === 'tombola') {
      room.status = 'finished';
    }

    return { ok: true, winner, isTie: result.isTie };
  }

  startNewRound(room: RoomRecord, dealFreshCards: boolean): void {
    this.touch(room);
    room.roundNumber += 1;
    room.status = 'lobby';
    room.deck = createShuffledDeck();
    room.drawnNumbers = [];
    room.drawnSet = new Set();
    room.prizes = createEmptyPrizes();

    for (const player of room.players.values()) {
      player.markedNumbers = new Set();
      if (dealFreshCards) {
        player.cards = dealCartelle(
          player.cardCount,
          `${player.id}-r${room.roundNumber}`
        );
        const owned = new Set<number>();
        for (const card of player.cards) {
          for (const n of getCardNumbers(card)) owned.add(n);
        }
        player.ownedNumbers = owned;
      }
    }
  }

  buildSnapshot(room: RoomRecord, forPlayer?: PlayerRecord): RoomSnapshot {
    const { activePrize, activePrizeTieWindow } = computeActivePrize(
      room.prizes,
      room.drawnNumbers.length
    );

    const players = Array.from(room.players.values()).map((p) => {
      const prizesWon: PrizeTier[] = [];
      for (const tier of PRIZE_ORDER) {
        if (room.prizes[tier].some((w) => w.playerId === p.id)) {
          prizesWon.push(tier);
        }
      }
      return {
        id: p.id,
        name: p.name,
        cardCount: p.cardCount,
        markerStyle: p.markerStyle,
        connected: p.sockets.size > 0,
        prizesWon,
      };
    });

    const snapshot: RoomSnapshot = {
      code: room.code,
      roundNumber: room.roundNumber,
      status: room.status,
      settings: { ...room.settings },
      drawnNumbers: [...room.drawnNumbers],
      lastDrawn:
        room.drawnNumbers.length > 0
          ? room.drawnNumbers[room.drawnNumbers.length - 1]
          : null,
      remainingCount: room.deck.length,
      activePrize,
      activePrizeTieWindow,
      prizes: {
        ambo: [...room.prizes.ambo],
        terno: [...room.prizes.terno],
        quaterna: [...room.prizes.quaterna],
        cinquina: [...room.prizes.cinquina],
        tombola: [...room.prizes.tombola],
      },
      players,
      hostConnected: room.hostSockets.size > 0,
    };

    if (forPlayer) {
      snapshot.me = {
        id: forPlayer.id,
        name: forPlayer.name,
        markerStyle: forPlayer.markerStyle,
        cards: forPlayer.cards,
        markedNumbers: Array.from(forPlayer.markedNumbers),
      };
    }

    return snapshot;
  }

  send(ws: WebSocket, msg: ServerMessage): void {
    if (ws.readyState === ws.OPEN) {
      ws.send(JSON.stringify(msg));
    }
  }

  broadcastRoomState(room: RoomRecord): void {
    const publicSnap = this.buildSnapshot(room);
    for (const ws of room.hostSockets) {
      this.send(ws, { type: 'room_state', state: publicSnap });
    }
    for (const ws of room.tvSockets) {
      this.send(ws, { type: 'room_state', state: publicSnap });
    }
    for (const player of room.players.values()) {
      if (player.sockets.size === 0) continue;
      const playerSnap = this.buildSnapshot(room, player);
      for (const ws of player.sockets) {
        this.send(ws, { type: 'room_state', state: playerSnap });
      }
    }
  }

  broadcastEvent(
    room: RoomRecord,
    buildMsg: (snap: RoomSnapshot) => ServerMessage
  ): void {
    const publicSnap = this.buildSnapshot(room);
    const publicMsg = buildMsg(publicSnap);
    for (const ws of room.hostSockets) {
      this.send(ws, publicMsg);
    }
    for (const ws of room.tvSockets) {
      this.send(ws, publicMsg);
    }
    for (const player of room.players.values()) {
      if (player.sockets.size === 0) continue;
      const playerSnap = this.buildSnapshot(room, player);
      const playerMsg = buildMsg(playerSnap);
      for (const ws of player.sockets) {
        this.send(ws, playerMsg);
      }
    }
  }
}
