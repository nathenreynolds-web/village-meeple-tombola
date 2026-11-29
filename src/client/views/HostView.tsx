import { useState } from 'react';
import {
  Dices,
  LogOut,
  QrCode,
  RefreshCw,
  Settings2,
  Trophy,
  Users,
} from 'lucide-react';
import {
  PRIZE_LABELS,
  PRIZE_ORDER,
  RoomSnapshot,
} from '../../shared/types';
import { ConnectionStatus, ClaimAnnouncement } from '../lib/useTombolaSocket';
import {
  FundraiserBanner,
  MarkerGlyph,
  VillageMeepleCrest,
} from '../components/BrandMark';
import { SmorfiaHero, SmorfiaModal } from '../components/SmorfiaCard';
import { Tabellone } from '../components/Tabellone';
import { PrizeRibbon } from '../components/PrizeRibbon';
import { QrContent, QrModal, useRoomQr } from '../components/QrModal';
import { CelebrationBanner } from '../components/CelebrationBanner';

interface HostViewProps {
  state: RoomSnapshot;
  connectionStatus: ConnectionStatus;
  drawPulseSeq: number;
  announcement: ClaimAnnouncement | null;
  onDismissAnnouncement: () => void;
  onDrawNumber: () => void;
  onUpdateAllowSameRow: (allow: boolean) => void;
  onUpdateMaxCards: (maxCards: number) => void;
  onStartNewRound: (dealFreshCards: boolean) => void;
  onLeave: () => void;
}

export function HostView({
  state,
  connectionStatus,
  drawPulseSeq,
  announcement,
  onDismissAnnouncement,
  onDrawNumber,
  onUpdateAllowSameRow,
  onUpdateMaxCards,
  onStartNewRound,
  onLeave,
}: HostViewProps) {
  const [showQrModal, setShowQrModal] = useState(false);
  const [inspectNumber, setInspectNumber] = useState<number | null>(null);
  const [shaking, setShaking] = useState(false);
  const [showSettings, setShowSettings] = useState(false);

  const { data: qr } = useRoomQr(state.code);

  const handleDrawClick = () => {
    if (shaking || state.status === 'finished' || state.remainingCount === 0) return;
    setShaking(true);
    window.setTimeout(() => {
      onDrawNumber();
      setShaking(false);
    }, 360);
  };

  const handleLeave = () => {
    if (state.status === 'playing' && state.drawnNumbers.length > 0) {
      if (!window.confirm('Leave host console? You can rejoin from Home anytime.')) {
        return;
      }
    }
    onLeave();
  };

  const recentDrawn = [...state.drawnNumbers].reverse().slice(0, 10);
  const onlinePlayers = state.players.filter((p) => p.connected).length;

  return (
    <div className="app-shell">
      {/* Village Meeple Purple & Gold Top Bar */}
      <header className="top-bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
          <VillageMeepleCrest size={28} />
          <span className="room-pill">{state.code}</span>
          <span className="room-pill-sub">
            <Users size={13} />
            {onlinePlayers}/{state.players.length} · R{state.roundNumber}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
          <button
            type="button"
            className="icon-btn gold"
            onClick={() => setShowQrModal(true)}
            title="Show Invite QR Code"
          >
            <QrCode size={15} />
            QR
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={() => setShowSettings((s) => !s)}
            aria-label="Game Settings"
            title="Host Settings & Card Limit"
          >
            <Settings2 size={15} />
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={handleLeave}
            aria-label="Leave Room"
            title="Exit to Home"
          >
            <LogOut size={15} />
          </button>
        </div>
      </header>

      {connectionStatus !== 'connected' && (
        <div className="connection-banner">
          {connectionStatus === 'reconnecting'
            ? 'Connection paused — reconnecting automatically...'
            : 'Connecting to table...'}
        </div>
      )}

      {showSettings && (
        <div className="surface-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <strong style={{ fontSize: '0.92rem', color: 'var(--purple-deep)' }}>
              Host Options
            </strong>
            <button
              type="button"
              className="icon-btn"
              onClick={() => setShowSettings(false)}
              style={{ padding: '4px 8px', fontSize: '0.75rem' }}
            >
              Done
            </button>
          </div>

          <div>
            <span className="field-label">Max Cards Per Player (Joining)</span>
            <div className="choice-grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
              {[1, 2, 3, 4].map((limit) => (
                <button
                  key={limit}
                  type="button"
                  className={`choice-pill ${
                    state.settings.maxCardsPerPlayer === limit ? 'selected' : ''
                  }`}
                  onClick={() => onUpdateMaxCards(limit)}
                  style={{ padding: '7px 4px', fontSize: '0.82rem' }}
                >
                  {limit === 2 ? '2 (Phone)' : `${limit} ${limit === 1 ? 'Card' : 'Cards'}`}
                </button>
              ))}
            </div>
            <p style={{ margin: '5px 0 0', fontSize: '0.74rem', color: 'var(--ink-muted)' }}>
              2 cards fit side-by-side vertically on phones with zero scrolling.
            </p>
          </div>

          <label
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: 10,
              cursor: 'pointer',
              fontSize: '0.84rem',
            }}
          >
            <input
              type="checkbox"
              checked={state.settings.allowSameRowMultiplePrizes}
              onChange={(e) => onUpdateAllowSameRow(e.target.checked)}
              style={{ marginTop: 3, width: 18, height: 18, accentColor: 'var(--purple-royal)' }}
            />
            <span>
              <strong>Flexible Rows (Recommended):</strong> Allow the same row to
              progress from Ambo → Terno → Quaterna → Cinquina.
            </span>
          </label>

          {state.drawnNumbers.length > 0 && (
            <div style={{ display: 'flex', gap: 8, paddingTop: 2 }}>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => {
                  if (window.confirm('Start a fresh round with brand-new cartelle?')) {
                    onStartNewRound(true);
                    setShowSettings(false);
                  }
                }}
              >
                <RefreshCw size={15} />
                Reset Round (New Cards)
              </button>
            </div>
          )}
        </div>
      )}

      {announcement && (
        <CelebrationBanner
          announcement={announcement}
          onDismiss={onDismissAnnouncement}
        />
      )}

      {/* Lobby View (before first draw) */}
      {state.status === 'lobby' ? (
        <>
          <FundraiserBanner />

          <div className="surface-card accent-purple">
            <div style={{ textAlign: 'center', marginBottom: 8 }}>
              <span
                style={{
                  fontSize: '0.72rem',
                  fontWeight: 800,
                  textTransform: 'uppercase',
                  letterSpacing: '0.1em',
                  color: 'var(--gold-deep)',
                }}
              >
                Village Meeple Host Console · Round {state.roundNumber}
              </span>
              <h2 className="brand-title" style={{ fontSize: '1.45rem', marginTop: 2 }}>
                Scan to Join Tombola Night!
              </h2>
            </div>

            <QrContent roomCode={state.code} qr={qr} compact />
          </div>

          <button
            type="button"
            className="btn-primary"
            disabled={shaking}
            onClick={handleDrawClick}
          >
            <Dices size={22} />
            {shaking
              ? 'Shaking the Panariello...'
              : state.roundNumber > 1
                ? `Draw First Number (Round ${state.roundNumber})`
                : 'Start & Draw First Number!'}
          </button>

          <div className="surface-card">
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 10,
              }}
            >
              <strong style={{ fontSize: '0.92rem' }}>
                Players Seated ({state.players.length})
              </strong>
              <span style={{ fontSize: '0.74rem', color: 'var(--ink-muted)', fontWeight: 600 }}>
                Max {state.settings.maxCardsPerPlayer}{' '}
                {state.settings.maxCardsPerPlayer === 1 ? 'card' : 'cards'} · Late joins OK
              </span>
            </div>

            {state.players.length === 0 ? (
              <p
                style={{
                  margin: 0,
                  textAlign: 'center',
                  padding: '12px 8px',
                  color: 'var(--ink-muted)',
                  fontSize: '0.86rem',
                }}
              >
                Waiting for players to scan the QR code above…
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                {state.players.map((p) => (
                  <div key={p.id} className="player-row">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                      <span
                        className={`status-dot ${p.connected ? 'online' : 'offline'}`}
                      />
                      <MarkerGlyph style={p.markerStyle} size={20} />
                      <span style={{ fontWeight: 800, fontSize: '0.94rem' }}>
                        {p.name}
                      </span>
                    </div>
                    <span
                      style={{
                        fontSize: '0.76rem',
                        fontWeight: 700,
                        color: 'var(--purple-deep)',
                        background: 'var(--purple-soft)',
                        padding: '3px 9px',
                        borderRadius: 999,
                      }}
                    >
                      {p.cardCount} {p.cardCount === 1 ? 'card' : 'cards'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      ) : (
        /* Active or Finished Game View */
        <>
          <SmorfiaHero
            number={state.lastDrawn}
            shaking={shaking}
            pulseKey={drawPulseSeq}
            drawnCount={state.drawnNumbers.length}
          />

          {state.status === 'playing' ? (
            <button
              type="button"
              className="btn-primary"
              disabled={shaking || state.remainingCount === 0}
              onClick={handleDrawClick}
              style={{ padding: '15px 20px', fontSize: '1.16rem' }}
            >
              <Dices size={22} />
              {shaking
                ? 'Shaking Panariello...'
                : `Draw Next Number (${state.remainingCount} left)`}
            </button>
          ) : (
            <div className="celebration-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                <Trophy size={22} color="#5b1f96" />
                <h2 className="brand-title" style={{ fontSize: '1.45rem' }}>
                  Round {state.roundNumber} Complete!
                </h2>
              </div>

              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                  textAlign: 'left',
                  background: 'rgba(255,255,255,0.78)',
                  borderRadius: 12,
                  padding: 10,
                }}
              >
                {PRIZE_ORDER.map((tier) => {
                  const winners = state.prizes[tier];
                  return (
                    <div
                      key={tier}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        fontSize: '0.86rem',
                        gap: 8,
                      }}
                    >
                      <strong style={{ color: 'var(--purple-deep)' }}>
                        {PRIZE_LABELS[tier].name}
                      </strong>
                      <span style={{ fontWeight: 700, color: 'var(--ink)' }}>
                        {winners.length > 0
                          ? winners.map((w) => w.playerName).join(' & ')
                          : '—'}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <button
                  type="button"
                  className="btn-primary"
                  style={{ fontSize: '0.96rem', padding: '12px 10px' }}
                  onClick={() => onStartNewRound(true)}
                >
                  <RefreshCw size={16} />
                  New Cards
                </button>
                <button
                  type="button"
                  className="btn-gold"
                  style={{ fontSize: '0.96rem', padding: '12px 10px' }}
                  onClick={() => onStartNewRound(false)}
                >
                  Keep Cards
                </button>
              </div>
            </div>
          )}

          <PrizeRibbon
            prizes={state.prizes}
            activePrize={state.activePrize}
            activePrizeTieWindow={state.activePrizeTieWindow}
          />

          {recentDrawn.length > 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span
                style={{
                  fontSize: '0.72rem',
                  fontWeight: 800,
                  textTransform: 'uppercase',
                  letterSpacing: '0.06em',
                  color: 'var(--ink-muted)',
                  flexShrink: 0,
                }}
              >
                Recent:
              </span>
              <div className="recent-strip">
                {recentDrawn.map((num, idx) => (
                  <button
                    key={`${num}-${idx}`}
                    type="button"
                    className={`recent-chip ${idx === 0 ? 'latest' : ''}`}
                    onClick={() => setInspectNumber(num)}
                  >
                    {num}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="surface-card" style={{ padding: 12 }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 8,
              }}
            >
              <strong
                style={{
                  fontFamily: 'var(--font-display)',
                  fontSize: '1.05rem',
                  letterSpacing: '0.04em',
                  textTransform: 'uppercase',
                  color: 'var(--purple-deep)',
                }}
              >
                Il Tabellone (1–90)
              </strong>
              <span style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--ink-muted)' }}>
                {state.drawnNumbers.length} drawn
              </span>
            </div>
            <Tabellone
              drawnNumbers={state.drawnNumbers}
              lastDrawn={state.lastDrawn}
              onSelectNumber={(num) => setInspectNumber(num)}
            />
          </div>

          <div className="surface-card">
            <strong style={{ display: 'block', marginBottom: 8, fontSize: '0.9rem' }}>
              Players ({state.players.length})
            </strong>
            {state.players.length === 0 ? (
              <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--ink-muted)' }}>
                No digital players joined yet — tap <strong>QR</strong> above to invite!
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                {state.players.map((p) => (
                  <div key={p.id} className="player-row">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                      <span
                        className={`status-dot ${p.connected ? 'online' : 'offline'}`}
                      />
                      <MarkerGlyph style={p.markerStyle} size={18} />
                      <span style={{ fontWeight: 800, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {p.name}
                      </span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexShrink: 0 }}>
                      {p.prizesWon.map((tier) => (
                        <span
                          key={tier}
                          style={{
                            fontSize: '0.68rem',
                            fontWeight: 800,
                            background: 'var(--gold-soft)',
                            color: '#7a5804',
                            border: '1px solid var(--gold)',
                            padding: '2px 6px',
                            borderRadius: 999,
                            textTransform: 'uppercase',
                          }}
                        >
                          {tier}
                        </span>
                      ))}
                      <span style={{ fontSize: '0.75rem', color: 'var(--ink-muted)', fontWeight: 700 }}>
                        {p.cardCount}c
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <FundraiserBanner compact />
        </>
      )}

      {showQrModal && (
        <QrModal
          roomCode={state.code}
          qr={qr}
          onClose={() => setShowQrModal(false)}
        />
      )}

      {inspectNumber !== null && (
        <SmorfiaModal
          number={inspectNumber}
          onClose={() => setInspectNumber(null)}
        />
      )}
    </div>
  );
}
