export interface SavedSession {
  role: 'host' | 'player';
  roomCode: string;
  token: string;
  playerName?: string;
  savedAt: number;
}

const LAST_SESSION_KEY = 'tombola_last_session_v1';
const ROOM_SESSION_PREFIX = 'tombola_room_v1_';

export function saveSession(session: SavedSession): void {
  try {
    const payload = JSON.stringify(session);
    localStorage.setItem(LAST_SESSION_KEY, payload);
    localStorage.setItem(
      `${ROOM_SESSION_PREFIX}${session.roomCode.toUpperCase()}`,
      payload
    );
  } catch {
    // Ignore storage errors (private browsing, etc.)
  }
}

export function loadLastSession(): SavedSession | null {
  try {
    const raw = localStorage.getItem(LAST_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedSession;
    // Ignore sessions older than 8 hours
    if (Date.now() - parsed.savedAt > 1000 * 60 * 60 * 8) {
      localStorage.removeItem(LAST_SESSION_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function loadRoomSession(roomCode: string): SavedSession | null {
  try {
    const raw = localStorage.getItem(
      `${ROOM_SESSION_PREFIX}${roomCode.toUpperCase()}`
    );
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedSession;
    if (Date.now() - parsed.savedAt > 1000 * 60 * 60 * 8) {
      localStorage.removeItem(
        `${ROOM_SESSION_PREFIX}${roomCode.toUpperCase()}`
      );
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearRoomSession(roomCode?: string): void {
  try {
    const last = loadLastSession();
    if (!roomCode || (last && last.roomCode.toUpperCase() === roomCode.toUpperCase())) {
      localStorage.removeItem(LAST_SESSION_KEY);
    }
    if (roomCode) {
      localStorage.removeItem(
        `${ROOM_SESSION_PREFIX}${roomCode.toUpperCase()}`
      );
    }
  } catch {
    // Ignore
  }
}
