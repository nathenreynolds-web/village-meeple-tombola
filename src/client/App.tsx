import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { MarkerStyle, PrizeTier } from '../shared/types';
import {
  clearRoomSession,
  loadLastSession,
  loadRoomSession,
  SavedSession,
  saveSession,
} from './lib/session';
import { useTombolaSocket } from './lib/useTombolaSocket';
import { HomeView } from './views/HomeView';
import { JoinView } from './views/JoinView';
import { HostView } from './views/HostView';
import { PlayerView } from './views/PlayerView';
import { TvView } from './views/TvView';

type RouteState =
  | { view: 'home' }
  | { view: 'join'; roomCode: string }
  | { view: 'tv'; roomCode: string }
  | { view: 'host'; roomCode: string };

function parseInitialRoute(): RouteState {
  const params = new URLSearchParams(window.location.search);
  const hostCode = params.get('host')?.trim().toUpperCase();
  if (hostCode) {
    return { view: 'host', roomCode: hostCode };
  }
  const roomCode = params.get('room')?.trim().toUpperCase();
  const viewMode = params.get('view')?.trim().toLowerCase();
  if (roomCode && viewMode === 'tv') {
    return { view: 'tv', roomCode };
  }
  if (roomCode) {
    return { view: 'join', roomCode };
  }
  return { view: 'home' };
}

function setUrlParams(search: string) {
  const next = search ? `/${search}` : '/';
  window.history.replaceState({}, '', next);
}

export function App() {
  const [route, setRoute] = useState<RouteState>(parseInitialRoute);
  const [creatingRoom, setCreatingRoom] = useState(false);
  const [savedSession, setSavedSession] = useState<SavedSession | null>(() =>
    loadLastSession()
  );

  const socket = useTombolaSocket();

  // Auto-connect when landing directly on /?host=XXXX or /?room=XXXX&view=tv
  // or when refreshing an active player session in the same tab.
  useEffect(() => {
    if (route.view === 'tv') {
      socket.connectAsTv(route.roomCode);
      return;
    }
    if (route.view === 'host') {
      const saved = loadRoomSession(route.roomCode);
      if (saved && saved.role === 'host') {
        socket.connectAsHost(route.roomCode, saved.token);
      } else {
        setUrlParams('');
        setRoute({ view: 'home' });
      }
      return;
    }
    if (route.view === 'join') {
      const activeInTab = sessionStorage.getItem('tombola_active_room');
      if (activeInTab === route.roomCode) {
        const saved = loadRoomSession(route.roomCode);
        if (saved && saved.role === 'player') {
          socket.reconnectAsPlayer(route.roomCode, saved.token);
        }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Handle terminal socket errors (e.g., room expired)
  useEffect(() => {
    if (!socket.fatalError) return;
    socket.pushToast('error', socket.fatalError.message);
    if (
      socket.fatalError.code === 'ROOM_NOT_FOUND' ||
      socket.fatalError.code === 'INVALID_HOST_TOKEN' ||
      socket.fatalError.code === 'INVALID_PLAYER_TOKEN'
    ) {
      if (route.view !== 'home') {
        clearRoomSession(route.roomCode);
      }
      sessionStorage.removeItem('tombola_active_room');
      setSavedSession(loadLastSession());
      if (route.view === 'host' || route.view === 'tv') {
        setUrlParams('');
        setRoute({ view: 'home' });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [socket.fatalError]);

  const handleHostGame = async () => {
    if (creatingRoom) return;
    setCreatingRoom(true);
    try {
      const res = await fetch('/api/rooms', { method: 'POST' });
      if (!res.ok) {
        throw new Error('Could not create room.');
      }
      const data = (await res.json()) as {
        roomCode: string;
        hostToken: string;
      };
      saveSession({
        role: 'host',
        roomCode: data.roomCode,
        token: data.hostToken,
        savedAt: Date.now(),
      });
      setSavedSession(loadLastSession());
      setUrlParams(`?host=${encodeURIComponent(data.roomCode)}`);
      setRoute({ view: 'host', roomCode: data.roomCode });
      socket.connectAsHost(data.roomCode, data.hostToken);
    } catch {
      socket.pushToast('error', 'Could not create a new room. Please try again.');
    } finally {
      setCreatingRoom(false);
    }
  };

  const handleJoinCode = (code: string) => {
    const clean = code.trim().toUpperCase();
    setUrlParams(`?room=${encodeURIComponent(clean)}`);
    setRoute({ view: 'join', roomCode: clean });
  };

  const handleResumeSession = (session: SavedSession) => {
    if (session.role === 'host') {
      setUrlParams(`?host=${encodeURIComponent(session.roomCode)}`);
      setRoute({ view: 'host', roomCode: session.roomCode });
      socket.connectAsHost(session.roomCode, session.token);
    } else {
      sessionStorage.setItem('tombola_active_room', session.roomCode);
      setUrlParams(`?room=${encodeURIComponent(session.roomCode)}`);
      setRoute({ view: 'join', roomCode: session.roomCode });
      socket.reconnectAsPlayer(session.roomCode, session.token);
    }
  };

  const handleJoinPlayer = (
    name: string,
    cardCount: number,
    markerStyle: MarkerStyle
  ) => {
    if (route.view !== 'join') return;
    sessionStorage.setItem('tombola_active_room', route.roomCode);
    socket.joinAsPlayer(route.roomCode, name, cardCount, markerStyle);
  };

  const handleReconnectPlayer = (token: string) => {
    if (route.view !== 'join') return;
    sessionStorage.setItem('tombola_active_room', route.roomCode);
    socket.reconnectAsPlayer(route.roomCode, token);
  };

  const handleLeave = () => {
    sessionStorage.removeItem('tombola_active_room');
    socket.disconnect();
    setSavedSession(loadLastSession());
    setUrlParams('');
    setRoute({ view: 'home' });
  };

  return (
    <>
      {/* Global Toasts */}
      {socket.toasts.length > 0 && (
        <div className="toast-stack" aria-live="polite">
          {socket.toasts.map((t) => (
            <div key={t.id} className={`toast-item ${t.level}`}>
              <span>{t.message}</span>
              <button
                type="button"
                onClick={() => socket.dismissToast(t.id)}
                aria-label="Dismiss"
                style={{ color: '#fff', display: 'flex' }}
              >
                <X size={16} />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Active Connected Role Views */}
      {socket.roomState && socket.role === 'host' ? (
        <HostView
          state={socket.roomState}
          connectionStatus={socket.status}
          drawPulseSeq={socket.drawPulseSeq}
          announcement={socket.announcement}
          onDismissAnnouncement={socket.dismissAnnouncement}
          onDrawNumber={() => socket.send({ type: 'host_draw_number' })}
          onUpdateAllowSameRow={(allow) =>
            socket.send({
              type: 'host_update_settings',
              settings: { allowSameRowMultiplePrizes: allow },
            })
          }
          onUpdateMaxCards={(maxCardsPerPlayer) =>
            socket.send({
              type: 'host_update_settings',
              settings: { maxCardsPerPlayer },
            })
          }
          onStartNewRound={(dealFreshCards) =>
            socket.send({ type: 'host_new_round', dealFreshCards })
          }
          onLeave={handleLeave}
        />
      ) : socket.roomState && socket.role === 'player' && socket.roomState.me ? (
        <PlayerView
          state={socket.roomState}
          connectionStatus={socket.status}
          drawPulseSeq={socket.drawPulseSeq}
          announcement={socket.announcement}
          onDismissAnnouncement={socket.dismissAnnouncement}
          onToggleMark={(number) =>
            socket.send({ type: 'player_toggle_mark', number })
          }
          onSetMarker={(markerStyle) =>
            socket.send({ type: 'player_set_marker', markerStyle })
          }
          onClaimPrize={(tier: PrizeTier, cardId: string, rowIndex: number | null) =>
            socket.send({
              type: 'player_claim_prize',
              tier,
              cardId,
              rowIndex,
            })
          }
          onUncalledTap={(num) =>
            socket.pushToast('warn', `#${num} hasn't been drawn yet!`)
          }
          onLeave={handleLeave}
        />
      ) : socket.roomState && socket.role === 'tv' ? (
        <TvView
          state={socket.roomState}
          connectionStatus={socket.status}
          drawPulseSeq={socket.drawPulseSeq}
          announcement={socket.announcement}
          onDismissAnnouncement={socket.dismissAnnouncement}
        />
      ) : route.view === 'join' ? (
        <JoinView
          roomCode={route.roomCode}
          joining={socket.status === 'connecting'}
          onJoin={handleJoinPlayer}
          onReconnect={handleReconnectPlayer}
          onBack={handleLeave}
        />
      ) : route.view === 'tv' || route.view === 'host' ? (
        <div
          className="app-shell"
          style={{ justifyContent: 'center', textAlign: 'center' }}
        >
          <div className="surface-card">
            <div className="tombino-tile shaking" style={{ margin: '0 auto 14px' }}>
              🎲
            </div>
            <h2 className="brand-title">Connecting to Room {route.roomCode}…</h2>
            <button
              type="button"
              className="btn-secondary"
              style={{ marginTop: 16 }}
              onClick={handleLeave}
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <HomeView
          savedSession={savedSession}
          creating={creatingRoom}
          onHostGame={handleHostGame}
          onJoinCode={handleJoinCode}
          onResumeSession={handleResumeSession}
          onDismissSaved={() => {
            if (savedSession) clearRoomSession(savedSession.roomCode);
            setSavedSession(null);
          }}
        />
      )}
    </>
  );
}
