import { FormEvent, useEffect, useState } from 'react';
import { ArrowLeft, RotateCcw, Sparkles } from 'lucide-react';
import {
  MARKER_STYLE_LIST,
  MARKER_STYLES,
  MarkerStyle,
} from '../../shared/types';
import { loadRoomSession, SavedSession } from '../lib/session';
import {
  FundraiserBanner,
  MarkerGlyph,
  VillageMeepleCrest,
} from '../components/BrandMark';

interface JoinViewProps {
  roomCode: string;
  joining: boolean;
  onJoin: (name: string, cardCount: number, markerStyle: MarkerStyle) => void;
  onReconnect: (token: string) => void;
  onBack: () => void;
}

interface RoomCheckInfo {
  exists: boolean;
  code?: string;
  status?: string;
  roundNumber?: number;
  playerCount?: number;
  maxCardsPerPlayer?: number;
}

export function JoinView({
  roomCode,
  joining,
  onJoin,
  onReconnect,
  onBack,
}: JoinViewProps) {
  const [roomInfo, setRoomInfo] = useState<RoomCheckInfo | null>(null);
  const [checking, setChecking] = useState(true);
  const [name, setName] = useState('');
  const [cardCount, setCardCount] = useState(2);
  const [markerStyle, setMarkerStyle] = useState<MarkerStyle>('meeple-purple');
  const [existingSession, setExistingSession] = useState<SavedSession | null>(
    null
  );

  useEffect(() => {
    let cancelled = false;
    setChecking(true);
    const saved = loadRoomSession(roomCode);
    setExistingSession(saved && saved.role === 'player' ? saved : null);

    fetch(`/api/rooms/${encodeURIComponent(roomCode)}`)
      .then((res) => res.json())
      .then((data: RoomCheckInfo) => {
        if (!cancelled) {
          setRoomInfo(data);
          const maxAllowed = data.maxCardsPerPlayer ?? 2;
          setCardCount(Math.min(2, maxAllowed));
        }
      })
      .catch(() => {
        if (!cancelled) setRoomInfo({ exists: false });
      })
      .finally(() => {
        if (!cancelled) setChecking(false);
      });

    return () => {
      cancelled = true;
    };
  }, [roomCode]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onJoin(name.trim(), cardCount, markerStyle);
  };

  if (checking) {
    return (
      <div className="app-shell" style={{ justifyContent: 'center', textAlign: 'center' }}>
        <div className="surface-card">
          <div className="tombino-tile shaking" style={{ margin: '0 auto 14px' }}>
            🎲
          </div>
          <h2 className="brand-title">Finding Room {roomCode}...</h2>
        </div>
      </div>
    );
  }

  if (!roomInfo?.exists) {
    return (
      <div className="app-shell" style={{ justifyContent: 'center', textAlign: 'center' }}>
        <div className="surface-card">
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 10 }}>
            <VillageMeepleCrest size={60} />
          </div>
          <h2 className="brand-title" style={{ fontSize: '1.5rem' }}>
            Room {roomCode} Not Found
          </h2>
          <p style={{ color: 'var(--ink-soft)', margin: '8px 0 18px' }}>
            That game may have ended or the room code might have a typo. Scan the
            host&apos;s latest QR code at the table!
          </p>
          <button type="button" className="btn-primary" onClick={onBack}>
            <ArrowLeft size={18} />
            Back to Home
          </button>
        </div>
      </div>
    );
  }

  const maxCards = Math.max(1, Math.min(6, roomInfo.maxCardsPerPlayer ?? 2));
  const cardOptions = Array.from({ length: maxCards }, (_, i) => i + 1);

  return (
    <div className="app-shell" style={{ justifyContent: 'center' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <button type="button" className="icon-btn" onClick={onBack}>
          <ArrowLeft size={16} />
          Home
        </button>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <VillageMeepleCrest size={30} />
          <span className="room-pill">ROOM {roomCode}</span>
        </div>
      </div>

      <div style={{ textAlign: 'center', margin: '2px 0' }}>
        <h1 className="brand-title" style={{ fontSize: '1.85rem' }}>
          Grab Your Cartelle!
        </h1>
        <p style={{ margin: '3px 0 0', fontSize: '0.84rem', color: 'var(--ink-soft)', fontWeight: 600 }}>
          Village Meeple Tombola · Round {roomInfo.roundNumber} · {roomInfo.playerCount}{' '}
          {roomInfo.playerCount === 1 ? 'player' : 'players'} seated
          {roomInfo.status === 'playing' ? ' · Live now!' : ''}
        </p>
      </div>

      <FundraiserBanner />

      {existingSession && (
        <div
          className="surface-card"
          style={{
            background: 'var(--bgca-soft)',
            borderColor: 'var(--bgca-blue)',
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          <div style={{ fontWeight: 800, color: 'var(--bgca-deep)' }}>
            Welcome back, {existingSession.playerName || 'Player'}!
          </div>
          <button
            type="button"
            className="btn-bgca"
            disabled={joining}
            onClick={() => onReconnect(existingSession.token)}
          >
            <RotateCcw size={18} />
            Rejoin With My Existing Cards
          </button>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="surface-card accent-purple"
        style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
      >
        <div>
          <label htmlFor="player-name" className="field-label">
            Your Name
          </label>
          <input
            id="player-name"
            type="text"
            className="text-input"
            placeholder="e.g. Alex, Sofia, Sam..."
            maxLength={24}
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>

        <div>
          <span className="field-label">How Many Cards (Cartelle)?</span>
          {maxCards <= 2 ? (
            <div className="choice-grid" style={{ gridTemplateColumns: `repeat(${maxCards}, 1fr)` }}>
              {cardOptions.map((n) => (
                <button
                  key={n}
                  type="button"
                  className={`choice-pill ${cardCount === n ? 'selected' : ''}`}
                  onClick={() => setCardCount(n)}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 3,
                    padding: '12px 10px',
                  }}
                >
                  <span style={{ fontFamily: 'var(--font-display)', fontSize: '1.15rem', letterSpacing: '0.03em' }}>
                    {n === 1 ? '1 CARD' : '2 CARDS'}
                  </span>
                  <span style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--ink-muted)' }}>
                    {n === 1 ? '15 numbers · Relaxed' : '30 numbers · Fits phone!'}
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <>
              <div
                className="choice-grid"
                style={{ gridTemplateColumns: `repeat(${cardOptions.length}, 1fr)` }}
              >
                {cardOptions.map((n) => (
                  <button
                    key={n}
                    type="button"
                    className={`choice-pill ${cardCount === n ? 'selected' : ''}`}
                    onClick={() => setCardCount(n)}
                  >
                    {n}
                  </button>
                ))}
              </div>
              <p
                style={{
                  margin: '6px 0 0',
                  fontSize: '0.76rem',
                  color: 'var(--ink-muted)',
                  fontWeight: 600,
                }}
              >
                {cardCount <= 2
                  ? `${cardCount} ${cardCount === 1 ? 'card' : 'cards'} (${cardCount * 15} unique numbers) — fits on a phone screen with zero scrolling!`
                  : `${cardCount} unique cards (${cardCount * 15} numbers, no duplicates) — scroll on phones or ideal on tablets.`}
              </p>
            </>
          )}
        </div>

        <div>
          <span className="field-label">Pick Your Meeple Marker</span>
          <div className="choice-grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
            {MARKER_STYLE_LIST.map((style) => {
              const info = MARKER_STYLES[style];
              return (
                <button
                  key={style}
                  type="button"
                  className={`choice-pill ${markerStyle === style ? 'selected' : ''}`}
                  onClick={() => setMarkerStyle(style)}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 4,
                    padding: '9px 4px',
                  }}
                >
                  <MarkerGlyph style={style} size={24} />
                  <span style={{ fontSize: '0.68rem', lineHeight: 1.1 }}>
                    {info.shortLabel}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="submit"
          className="btn-primary"
          disabled={joining || !name.trim()}
        >
          <Sparkles size={19} />
          {joining ? 'Dealing Your Cartelle...' : 'Join & Deal My Cards!'}
        </button>
      </form>
    </div>
  );
}
