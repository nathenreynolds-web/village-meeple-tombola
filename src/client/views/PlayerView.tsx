import { useMemo, useState } from 'react';
import { Grid3X3, LogOut, Sparkles, Trophy, X } from 'lucide-react';
import {
  MARKER_STYLE_LIST,
  MARKER_STYLES,
  MarkerStyle,
  PRIZE_LABELS,
  PRIZE_ORDER,
  PrizeTier,
  RoomSnapshot,
} from '../../shared/types';
import { getSmorfia } from '../../shared/smorfia';
import { getEligibleClaims } from '../../shared/tombola';
import { ClaimAnnouncement, ConnectionStatus } from '../lib/useTombolaSocket';
import {
  FundraiserBanner,
  MarkerGlyph,
  VillageMeepleCrest,
} from '../components/BrandMark';
import { CartellaCard } from '../components/CartellaCard';
import { PrizeRibbon } from '../components/PrizeRibbon';
import { Tabellone } from '../components/Tabellone';
import { SmorfiaModal } from '../components/SmorfiaCard';
import { CelebrationBanner } from '../components/CelebrationBanner';

interface PlayerViewProps {
  state: RoomSnapshot;
  connectionStatus: ConnectionStatus;
  drawPulseSeq: number;
  announcement: ClaimAnnouncement | null;
  onDismissAnnouncement: () => void;
  onToggleMark: (num: number) => void;
  onSetMarker: (style: MarkerStyle) => void;
  onClaimPrize: (tier: PrizeTier, cardId: string, rowIndex: number | null) => void;
  onUncalledTap: (num: number) => void;
  onLeave: () => void;
}

export function PlayerView({
  state,
  connectionStatus,
  drawPulseSeq,
  announcement,
  onDismissAnnouncement,
  onToggleMark,
  onSetMarker,
  onClaimPrize,
  onUncalledTap,
  onLeave,
}: PlayerViewProps) {
  const [showBoardModal, setShowBoardModal] = useState(false);
  const [inspectNumber, setInspectNumber] = useState<number | null>(null);

  const me = state.me!;
  const drawnSet = useMemo(() => new Set(state.drawnNumbers), [state.drawnNumbers]);
  const markedSet = useMemo(() => new Set(me.markedNumbers), [me.markedNumbers]);
  const isMultiCard = me.cards.length >= 2;

  const eligibleClaims = useMemo(
    () =>
      getEligibleClaims({
        playerId: me.id,
        cards: me.cards,
        markedNumbers: markedSet,
        drawnNumbers: drawnSet,
        prizes: state.prizes,
        currentDrawIndex: state.drawnNumbers.length,
        settings: state.settings,
      }),
    [
      me.id,
      me.cards,
      markedSet,
      drawnSet,
      state.prizes,
      state.drawnNumbers.length,
      state.settings,
    ]
  );

  const recentDrawn = [...state.drawnNumbers].reverse().slice(0, 7);
  const latestSmorfia = state.lastDrawn !== null ? getSmorfia(state.lastDrawn) : null;

  const cycleMarker = () => {
    const idx = MARKER_STYLE_LIST.indexOf(me.markerStyle);
    const next = MARKER_STYLE_LIST[(idx + 1) % MARKER_STYLE_LIST.length];
    onSetMarker(next);
  };

  const primaryClaim = eligibleClaims[0] || null;

  return (
    <div className="app-shell player-compact">
      {/* Compact Sticky Village Meeple Header */}
      <header className="top-bar" style={{ padding: '6px 9px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
          <VillageMeepleCrest size={26} />
          <span className="room-pill" style={{ fontSize: '0.82rem', padding: '2px 8px' }}>
            {state.code}
          </span>
          <span
            style={{
              fontWeight: 800,
              fontSize: '0.86rem',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {me.name}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
          <button
            type="button"
            className="icon-btn"
            onClick={cycleMarker}
            style={{ padding: '4px 7px' }}
            title={`Marker: ${MARKER_STYLES[me.markerStyle].label} (tap to switch)`}
          >
            <MarkerGlyph style={me.markerStyle} size={18} />
          </button>
          <button
            type="button"
            className="icon-btn gold"
            onClick={() => setShowBoardModal(true)}
            style={{ padding: '5px 8px', fontSize: '0.76rem' }}
            title="View full 1-90 Tabellone"
          >
            <Grid3X3 size={14} />
            Board
          </button>
          <button
            type="button"
            className="icon-btn"
            style={{ padding: '5px 7px' }}
            onClick={() => {
              if (window.confirm('Leave this game? You can rejoin with the QR code anytime.')) {
                onLeave();
              }
            }}
            aria-label="Leave room"
          >
            <LogOut size={14} />
          </button>
        </div>
      </header>

      {connectionStatus !== 'connected' && (
        <div className="connection-banner">
          {connectionStatus === 'reconnecting'
            ? 'Reconnecting to the table...'
            : 'Connecting...'}
        </div>
      )}

      {announcement && (
        <CelebrationBanner
          announcement={announcement}
          onDismiss={onDismissAnnouncement}
        />
      )}

      {/* Compact Current Drawn Number + Smorfia Strip */}
      <div className="surface-card accent-purple" style={{ padding: '8px 10px' }}>
        {latestSmorfia ? (
          <button
            type="button"
            onClick={() => setInspectNumber(latestSmorfia.number)}
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              textAlign: 'left',
              padding: 0,
            }}
          >
            <div
              key={`${latestSmorfia.number}-${drawPulseSeq}`}
              className="tombino-tile sm pop"
            >
              {latestSmorfia.number}
            </div>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                <span style={{ fontSize: '0.95rem', lineHeight: 1 }}>
                  {latestSmorfia.emoji}
                </span>
                <span
                  style={{
                    fontFamily: 'var(--font-serif)',
                    fontWeight: 700,
                    fontSize: '0.98rem',
                    color: 'var(--purple-deep)',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {latestSmorfia.napoletano}
                </span>
              </div>
              <div
                style={{
                  fontSize: '0.78rem',
                  fontWeight: 600,
                  color: 'var(--ink-soft)',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                “{latestSmorfia.english}” · #{state.drawnNumbers.length}/90
              </div>
            </div>
          </button>
        ) : (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div className="tombino-tile sm">⏳</div>
            <div>
              <div
                style={{
                  fontFamily: 'var(--font-display)',
                  fontWeight: 700,
                  fontSize: '0.98rem',
                  letterSpacing: '0.03em',
                  textTransform: 'uppercase',
                  color: 'var(--purple-deep)',
                }}
              >
                Waiting for Host to Draw…
              </div>
              <div style={{ fontSize: '0.78rem', color: 'var(--ink-soft)', fontWeight: 600 }}>
                Round {state.roundNumber} · Your {me.cards.length}{' '}
                {me.cards.length === 1 ? 'card is' : 'cards are'} dealt &amp; ready!
              </div>
            </div>
          </div>
        )}

        {recentDrawn.length > 1 && (
          <div
            style={{
              marginTop: 7,
              paddingTop: 6,
              borderTop: '1px solid var(--border-warm)',
              display: 'flex',
              alignItems: 'center',
              gap: 5,
            }}
          >
            <span
              style={{
                fontSize: '0.64rem',
                fontWeight: 800,
                textTransform: 'uppercase',
                color: 'var(--ink-muted)',
                flexShrink: 0,
              }}
            >
              Last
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
      </div>

      {/* Prize Progress */}
      <PrizeRibbon
        prizes={state.prizes}
        activePrize={state.activePrize}
        activePrizeTieWindow={state.activePrizeTieWindow}
      />

      {/* Dynamic Prize Claim CTA */}
      {primaryClaim && (
        <div className="claim-banner" role="alert">
          <div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                fontFamily: 'var(--font-display)',
                fontWeight: 700,
                fontSize: '1.08rem',
                letterSpacing: '0.03em',
                textTransform: 'uppercase',
              }}
            >
              <Sparkles size={17} />
              {primaryClaim.isTie
                ? `Tie ${PRIZE_LABELS[primaryClaim.tier].name}!`
                : `You Got ${PRIZE_LABELS[primaryClaim.tier].name}!`}
            </div>
            <div style={{ fontSize: '0.75rem', opacity: 0.94, fontWeight: 600 }}>
              Cartella #{primaryClaim.cardNumber}
              {primaryClaim.rowIndex !== null
                ? ` · Row ${primaryClaim.rowIndex + 1}`
                : ' · All 15 numbers!'}
            </div>
          </div>
          <button
            type="button"
            className="claim-action-btn"
            onClick={() =>
              onClaimPrize(
                primaryClaim.tier,
                primaryClaim.cardId,
                primaryClaim.rowIndex
              )
            }
          >
            CLAIM!
          </button>
        </div>
      )}

      {/* Finished Round Summary */}
      {state.status === 'finished' && (
        <div className="celebration-card">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7, marginBottom: 6 }}>
            <Trophy size={19} color="#5b1f96" />
            <strong
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: '1.2rem',
                letterSpacing: '0.03em',
                textTransform: 'uppercase',
                color: 'var(--purple-deep)',
              }}
            >
              Round {state.roundNumber} Finished!
            </strong>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, textAlign: 'left', fontSize: '0.82rem' }}>
            {PRIZE_ORDER.map((tier) => (
              <div key={tier} style={{ display: 'flex', justifyContent: 'space-between' }}>
                <strong style={{ color: 'var(--purple-deep)' }}>
                  {PRIZE_LABELS[tier].name}
                </strong>
                <span style={{ fontWeight: 700 }}>
                  {state.prizes[tier].length > 0
                    ? state.prizes[tier].map((w) => w.playerName).join(' & ')
                    : '—'}
                </span>
              </div>
            ))}
          </div>
          <p style={{ margin: '8px 0 0', fontSize: '0.76rem', color: 'var(--ink-soft)', fontWeight: 600 }}>
            Waiting for the host to start Round {state.roundNumber + 1}!
          </p>
        </div>
      )}

      {/* Player's Cartelle — optimized so 2 cards fit simultaneously on phone screens */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: isMultiCard ? 8 : 12 }}>
        {me.cards.map((card, idx) => (
          <CartellaCard
            key={card.id}
            card={card}
            cardIndex={idx}
            compact={isMultiCard}
            markerStyle={me.markerStyle}
            drawnSet={drawnSet}
            markedSet={markedSet}
            prizes={state.prizes}
            playerId={me.id}
            onToggleNumber={onToggleMark}
            onUncalledTap={onUncalledTap}
          />
        ))}
      </div>

      <FundraiserBanner compact />

      {/* Full Tabellone Modal for checking missed numbers */}
      {showBoardModal && (
        <div
          className="modal-backdrop"
          onClick={() => setShowBoardModal(false)}
          role="dialog"
          aria-modal="true"
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 12,
              }}
            >
              <div>
                <h3 className="brand-title" style={{ fontSize: '1.25rem' }}>
                  Il Tabellone
                </h3>
                <div style={{ fontSize: '0.76rem', color: 'var(--ink-muted)', fontWeight: 700 }}>
                  {state.drawnNumbers.length} of 90 drawn
                </div>
              </div>
              <button
                className="icon-btn"
                onClick={() => setShowBoardModal(false)}
                aria-label="Close board"
              >
                <X size={16} />
              </button>
            </div>
            <Tabellone
              drawnNumbers={state.drawnNumbers}
              lastDrawn={state.lastDrawn}
              onSelectNumber={(num) => setInspectNumber(num)}
            />
          </div>
        </div>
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
