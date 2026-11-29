import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ClientMessage,
  MarkerStyle,
  PrizeTier,
  PrizeWinner,
  RoomSnapshot,
  ServerMessage,
} from '../../shared/types';
import { saveSession } from './session';

export type ConnectionStatus =
  | 'idle'
  | 'connecting'
  | 'connected'
  | 'reconnecting';

export interface ToastNotice {
  id: number;
  level: 'info' | 'warn' | 'error';
  message: string;
}

export interface ClaimAnnouncement {
  id: number;
  tier: PrizeTier;
  winner: PrizeWinner;
  isTie: boolean;
}

type ConnectIntent =
  | { type: 'host'; roomCode: string; hostToken: string }
  | {
      type: 'player_join';
      roomCode: string;
      name: string;
      cardCount: number;
      markerStyle: MarkerStyle;
    }
  | { type: 'player_reconnect'; roomCode: string; playerToken: string }
  | { type: 'tv'; roomCode: string };

function getWsUrl(): string {
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}/ws`;
}

export function useTombolaSocket() {
  const [status, setStatus] = useState<ConnectionStatus>('idle');
  const [role, setRole] = useState<'host' | 'player' | 'tv' | null>(null);
  const [roomState, setRoomState] = useState<RoomSnapshot | null>(null);
  const [fatalError, setFatalError] = useState<{
    code: string;
    message: string;
  } | null>(null);
  const [toasts, setToasts] = useState<ToastNotice[]>([]);
  const [announcement, setAnnouncement] = useState<ClaimAnnouncement | null>(
    null
  );
  const [drawPulseSeq, setDrawPulseSeq] = useState(0);

  const wsRef = useRef<WebSocket | null>(null);
  const intentRef = useRef<ConnectIntent | null>(null);
  const retryTimerRef = useRef<number | null>(null);
  const pingTimerRef = useRef<number | null>(null);
  const retryAttemptRef = useRef(0);
  const toastSeqRef = useRef(1);
  const announceSeqRef = useRef(1);
  const intentionalCloseRef = useRef(false);

  const pushToast = useCallback(
    (level: 'info' | 'warn' | 'error', message: string) => {
      const id = toastSeqRef.current++;
      setToasts((prev) => [...prev.slice(-2), { id, level, message }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
    },
    []
  );

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const clearTimers = () => {
    if (retryTimerRef.current !== null) {
      window.clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
    if (pingTimerRef.current !== null) {
      window.clearInterval(pingTimerRef.current);
      pingTimerRef.current = null;
    }
  };

  const openSocket = useCallback(
    (intent: ConnectIntent, isRetry = false) => {
      clearTimers();
      intentionalCloseRef.current = false;
      intentRef.current = intent;
      setFatalError(null);
      setStatus(isRetry ? 'reconnecting' : 'connecting');

      if (wsRef.current) {
        try {
          wsRef.current.onclose = null;
          wsRef.current.close();
        } catch {
          // Ignore
        }
        wsRef.current = null;
      }

      const ws = new WebSocket(getWsUrl());
      wsRef.current = ws;

      ws.onopen = () => {
        retryAttemptRef.current = 0;
        let authMsg: ClientMessage;
        if (intent.type === 'host') {
          authMsg = {
            type: 'host_reconnect',
            roomCode: intent.roomCode,
            hostToken: intent.hostToken,
          };
        } else if (intent.type === 'player_join') {
          authMsg = {
            type: 'player_join',
            roomCode: intent.roomCode,
            name: intent.name,
            cardCount: intent.cardCount,
            markerStyle: intent.markerStyle,
          };
        } else if (intent.type === 'player_reconnect') {
          authMsg = {
            type: 'player_reconnect',
            roomCode: intent.roomCode,
            playerToken: intent.playerToken,
          };
        } else {
          authMsg = {
            type: 'tv_join',
            roomCode: intent.roomCode,
          };
        }
        ws.send(JSON.stringify(authMsg));

        pingTimerRef.current = window.setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'ping' } satisfies ClientMessage));
          }
        }, 20_000);
      };

      ws.onmessage = (event) => {
        let msg: ServerMessage;
        try {
          msg = JSON.parse(event.data) as ServerMessage;
        } catch {
          return;
        }

        switch (msg.type) {
          case 'pong':
            break;
          case 'session_established': {
            setStatus('connected');
            setRole(msg.role);
            setRoomState(msg.state);

            // Upgrade a player_join intent to player_reconnect for future drops!
            if (msg.role === 'player' && msg.token) {
              intentRef.current = {
                type: 'player_reconnect',
                roomCode: msg.roomCode,
                playerToken: msg.token,
              };
              saveSession({
                role: 'player',
                roomCode: msg.roomCode,
                token: msg.token,
                playerName: msg.state.me?.name,
                savedAt: Date.now(),
              });
            } else if (msg.role === 'host' && msg.token) {
              intentRef.current = {
                type: 'host',
                roomCode: msg.roomCode,
                hostToken: msg.token,
              };
              saveSession({
                role: 'host',
                roomCode: msg.roomCode,
                token: msg.token,
                savedAt: Date.now(),
              });
            }
            break;
          }
          case 'room_state': {
            setRoomState(msg.state);
            break;
          }
          case 'number_drawn': {
            setRoomState(msg.state);
            setDrawPulseSeq((s) => s + 1);
            break;
          }
          case 'prize_claimed': {
            setRoomState(msg.state);
            const id = announceSeqRef.current++;
            setAnnouncement({
              id,
              tier: msg.tier,
              winner: msg.winner,
              isTie: msg.isTie,
            });
            break;
          }
          case 'round_reset': {
            setRoomState(msg.state);
            setAnnouncement(null);
            pushToast('info', `Round ${msg.roundNumber} is ready!`);
            break;
          }
          case 'toast': {
            pushToast(msg.level, msg.message);
            break;
          }
          case 'error': {
            // Stop retrying on terminal auth/room errors
            intentionalCloseRef.current = true;
            setFatalError({ code: msg.code, message: msg.message });
            setStatus('idle');
            break;
          }
        }
      };

      ws.onclose = () => {
        clearTimers();
        if (intentionalCloseRef.current || !intentRef.current) {
          return;
        }
        setStatus('reconnecting');
        const delay = Math.min(8000, 700 * Math.pow(1.6, retryAttemptRef.current));
        retryAttemptRef.current += 1;
        retryTimerRef.current = window.setTimeout(() => {
          if (intentRef.current && !intentionalCloseRef.current) {
            openSocket(intentRef.current, true);
          }
        }, delay);
      };

      ws.onerror = () => {
        // onclose will trigger backoff retry
      };
    },
    [pushToast]
  );

  // Immediately reconnect when phone wakes up or regains network
  useEffect(() => {
    const handleWake = () => {
      if (
        document.visibilityState === 'visible' &&
        intentRef.current &&
        !intentionalCloseRef.current
      ) {
        const ws = wsRef.current;
        if (!ws || ws.readyState === WebSocket.CLOSED || ws.readyState === WebSocket.CLOSING) {
          retryAttemptRef.current = 0;
          openSocket(intentRef.current, true);
        }
      }
    };
    window.addEventListener('online', handleWake);
    document.addEventListener('visibilitychange', handleWake);
    return () => {
      window.removeEventListener('online', handleWake);
      document.removeEventListener('visibilitychange', handleWake);
    };
  }, [openSocket]);

  useEffect(() => {
    return () => {
      intentionalCloseRef.current = true;
      clearTimers();
      wsRef.current?.close();
    };
  }, []);

  const send = useCallback((msg: ClientMessage) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg));
      return true;
    }
    pushToast('warn', 'Reconnecting to game server...');
    return false;
  }, [pushToast]);

  const disconnect = useCallback(() => {
    intentionalCloseRef.current = true;
    intentRef.current = null;
    clearTimers();
    wsRef.current?.close();
    wsRef.current = null;
    setStatus('idle');
    setRole(null);
    setRoomState(null);
    setAnnouncement(null);
    setFatalError(null);
  }, []);

  return {
    status,
    role,
    roomState,
    fatalError,
    toasts,
    dismissToast,
    pushToast,
    announcement,
    dismissAnnouncement: () => setAnnouncement(null),
    drawPulseSeq,
    connectAsHost: (roomCode: string, hostToken: string) =>
      openSocket({ type: 'host', roomCode, hostToken }),
    joinAsPlayer: (
      roomCode: string,
      name: string,
      cardCount: number,
      markerStyle: MarkerStyle
    ) =>
      openSocket({
        type: 'player_join',
        roomCode,
        name,
        cardCount,
        markerStyle,
      }),
    reconnectAsPlayer: (roomCode: string, playerToken: string) =>
      openSocket({ type: 'player_reconnect', roomCode, playerToken }),
    connectAsTv: (roomCode: string) => openSocket({ type: 'tv', roomCode }),
    send,
    disconnect,
  };
}
