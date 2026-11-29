export type PrizeTier = 'ambo' | 'terno' | 'quaterna' | 'cinquina' | 'tombola';

export const PRIZE_ORDER: readonly PrizeTier[] = [
  'ambo',
  'terno',
  'quaterna',
  'cinquina',
  'tombola',
] as const;

export const PRIZE_LABELS: Record<
  PrizeTier,
  { name: string; italianDesc: string; englishDesc: string; needed: number }
> = {
  ambo: {
    name: 'Ambo',
    italianDesc: '2 numeri sulla stessa riga',
    englishDesc: '2 in a row',
    needed: 2,
  },
  terno: {
    name: 'Terno',
    italianDesc: '3 numeri sulla stessa riga',
    englishDesc: '3 in a row',
    needed: 3,
  },
  quaterna: {
    name: 'Quaterna',
    italianDesc: '4 numeri sulla stessa riga',
    englishDesc: '4 in a row',
    needed: 4,
  },
  cinquina: {
    name: 'Cinquina',
    italianDesc: '5 numeri sulla stessa riga',
    englishDesc: 'Full row of 5',
    needed: 5,
  },
  tombola: {
    name: 'Tombola!',
    italianDesc: 'Tutti i 15 numeri della cartella',
    englishDesc: 'Full card (all 15)',
    needed: 15,
  },
};

export type MarkerStyle =
  | 'meeple-purple'
  | 'meeple-gold'
  | 'meeple-blue'
  | 'bean';

export const MARKER_STYLE_LIST: readonly MarkerStyle[] = [
  'meeple-purple',
  'meeple-gold',
  'meeple-blue',
  'bean',
] as const;

export const MARKER_STYLES: Record<
  MarkerStyle,
  { label: string; shortLabel: string; color: string; emoji?: string }
> = {
  'meeple-purple': {
    label: 'Royal Meeple',
    shortLabel: 'Purple',
    color: '#5B1F96',
  },
  'meeple-gold': {
    label: 'Gold Meeple',
    shortLabel: 'Gold',
    color: '#C79616',
  },
  'meeple-blue': {
    label: 'Club Blue Meeple',
    shortLabel: 'Club Blue',
    color: '#0081C6',
  },
  bean: {
    label: 'Classic Bean',
    shortLabel: 'Fagioli',
    color: '#7A4626',
    emoji: '🫘',
  },
};

/** 3 rows x 9 columns. null = blank cell, 1..90 = number */
export type CartellaGrid = (number | null)[][];

export interface Cartella {
  id: string;
  cardNumber: number; // 1..6 for this player
  grid: CartellaGrid;
}

export interface PrizeWinner {
  playerId: string;
  playerName: string;
  cardId: string;
  cardNumber: number;
  rowIndex: number | null; // null for tombola (whole card)
  winningNumbers: number[];
  drawnNumberAtClaim: number;
  drawIndexAtClaim: number;
  claimedAt: number;
}

export interface RoomSettings {
  /** If true, the same row on a card can win Ambo, then Terno, etc. (classic family/casual mode). */
  allowSameRowMultiplePrizes: boolean;
  /** Maximum cartelle each player can pick when joining (defaults to 2 for phone readability). */
  maxCardsPerPlayer: number;
}

export type RoomStatus = 'lobby' | 'playing' | 'finished';

export interface PublicPlayerSummary {
  id: string;
  name: string;
  cardCount: number;
  markerStyle: MarkerStyle;
  connected: boolean;
  prizesWon: PrizeTier[];
}

export interface PrivatePlayerData {
  id: string;
  name: string;
  markerStyle: MarkerStyle;
  cards: Cartella[];
  /** Numbers the player has manually marked on their cards (set of 1..90). */
  markedNumbers: number[];
}

export interface RoomSnapshot {
  code: string;
  roundNumber: number;
  status: RoomStatus;
  settings: RoomSettings;
  drawnNumbers: number[];
  lastDrawn: number | null;
  remainingCount: number;
  /** Which prize tier is currently claimable next (or open for co-winners on the same draw). */
  activePrize: PrizeTier | null;
  /** If true, activePrize was already claimed on the CURRENT draw and is still open for ties until the next number is drawn. */
  activePrizeTieWindow: boolean;
  prizes: Record<PrizeTier, PrizeWinner[]>;
  players: PublicPlayerSummary[];
  hostConnected: boolean;
  /** Present only for a connected player (not host/tv). */
  me?: PrivatePlayerData;
}

export interface EligibleClaim {
  tier: PrizeTier;
  cardId: string;
  cardNumber: number;
  rowIndex: number | null;
  winningNumbers: number[];
  isTie: boolean;
}

export type ClientMessage =
  | { type: 'ping' }
  | { type: 'host_reconnect'; roomCode: string; hostToken: string }
  | { type: 'tv_join'; roomCode: string }
  | {
      type: 'player_join';
      roomCode: string;
      name: string;
      cardCount: number;
      markerStyle: MarkerStyle;
    }
  | { type: 'player_reconnect'; roomCode: string; playerToken: string }
  | { type: 'host_update_settings'; settings: Partial<RoomSettings> }
  | { type: 'host_start_game' }
  | { type: 'host_draw_number' }
  | { type: 'host_new_round'; dealFreshCards: boolean }
  | { type: 'player_toggle_mark'; number: number }
  | { type: 'player_set_marker'; markerStyle: MarkerStyle }
  | {
      type: 'player_claim_prize';
      tier: PrizeTier;
      cardId: string;
      rowIndex: number | null;
    };

export type ServerMessage =
  | { type: 'pong' }
  | {
      type: 'session_established';
      role: 'host' | 'player' | 'tv';
      roomCode: string;
      token?: string;
      state: RoomSnapshot;
    }
  | { type: 'room_state'; state: RoomSnapshot }
  | {
      type: 'number_drawn';
      number: number;
      drawIndex: number;
      state: RoomSnapshot;
    }
  | {
      type: 'prize_claimed';
      tier: PrizeTier;
      winner: PrizeWinner;
      isTie: boolean;
      state: RoomSnapshot;
    }
  | { type: 'round_reset'; roundNumber: number; state: RoomSnapshot }
  | { type: 'toast'; level: 'info' | 'warn' | 'error'; message: string }
  | { type: 'error'; code: string; message: string };
