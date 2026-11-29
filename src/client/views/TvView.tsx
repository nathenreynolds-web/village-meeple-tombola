import { useState } from 'react';
import { Users } from 'lucide-react';
import { RoomSnapshot } from '../../shared/types';
import { ClaimAnnouncement, ConnectionStatus } from '../lib/useTombolaSocket';
import {
  FundraiserBanner,
  MarkerGlyph,
  VillageMeepleCrest,
} from '../components/BrandMark';
import { SmorfiaHero, SmorfiaModal } from '../components/SmorfiaCard';
import { Tabellone } from '../components/Tabellone';
import { PrizeRibbon } from '../components/PrizeRibbon';
import { QrContent, useRoomQr } from '../components/QrModal';
import { CelebrationBanner } from '../components/CelebrationBanner';

interface TvViewProps {
  state: RoomSnapshot;
  connectionStatus: ConnectionStatus;
  drawPulseSeq: number;
  announcement: ClaimAnnouncement | null;
  onDismissAnnouncement: () => void;
}

export function TvView({
  state,
  connectionStatus,
  drawPulseSeq,
  announcement,
  onDismissAnnouncement,
}: TvViewProps) {
  const { data: qr } = useRoomQr(state.code);
  const [inspectNumber, setInspectNumber] = useState<number | null>(null);
  const recentDrawn = [...state.drawnNumbers].reverse().slice(0, 12);

  return (
    <div className="app-shell wide">
      <header className="top-bar" style={{ position: 'static', padding: '10px 16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <VillageMeepleCrest size={44} />
          <div>
            <h1
              className="brand-title"
              style={{ fontSize: '1.65rem', color: '#FFFFFF', lineHeight: 1.05 }}
            >
              Village Meeple Tombola Night
            </h1>
            <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--gold-bright)' }}>
              Benefiting Boys &amp; Girls Clubs of Springfield, MO
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span className="room-pill" style={{ fontSize: '1.05rem', padding: '4px 14px' }}>
            ROOM {state.code}
          </span>
          <span className="room-pill-sub" style={{ fontSize: '0.88rem' }}>
            <Users size={16} />
            {state.players.length} players · Round {state.roundNumber}
          </span>
        </div>
      </header>

      {connectionStatus !== 'connected' && (
        <div className="connection-banner">Reconnecting display to room...</div>
      )}

      {announcement && (
        <CelebrationBanner
          announcement={announcement}
          onDismiss={onDismissAnnouncement}
        />
      )}

      <div className="tv-grid">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <SmorfiaHero
            number={state.lastDrawn}
            pulseKey={drawPulseSeq}
            size="tv"
            drawnCount={state.drawnNumbers.length}
          />

          <PrizeRibbon
            prizes={state.prizes}
            activePrize={state.activePrize}
            activePrizeTieWindow={state.activePrizeTieWindow}
          />

          <FundraiserBanner />

          <div className="surface-card">
            <QrContent roomCode={state.code} qr={qr} compact />
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="surface-card" style={{ padding: 16 }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 12,
              }}
            >
              <h2 className="brand-title" style={{ fontSize: '1.35rem' }}>
                Il Tabellone (1–90)
              </h2>
              <span style={{ fontWeight: 800, color: 'var(--ink-soft)' }}>
                {state.drawnNumbers.length} drawn · {state.remainingCount} left
              </span>
            </div>

            <Tabellone
              drawnNumbers={state.drawnNumbers}
              lastDrawn={state.lastDrawn}
              onSelectNumber={(n) => setInspectNumber(n)}
            />
          </div>

          {recentDrawn.length > 0 && (
            <div
              className="surface-card"
              style={{ padding: 12, display: 'flex', alignItems: 'center', gap: 10 }}
            >
              <strong style={{ fontSize: '0.78rem', color: 'var(--ink-muted)', textTransform: 'uppercase' }}>
                Last Drawn:
              </strong>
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

          {state.players.length > 0 && (
            <div className="surface-card" style={{ padding: 12 }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {state.players.map((p) => (
                  <span
                    key={p.id}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      padding: '5px 11px',
                      borderRadius: 999,
                      background: '#ffffff',
                      border: '1px solid var(--border-warm)',
                      fontWeight: 700,
                      fontSize: '0.85rem',
                    }}
                  >
                    <span className={`status-dot ${p.connected ? 'online' : 'offline'}`} />
                    <MarkerGlyph style={p.markerStyle} size={16} />
                    {p.name}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {inspectNumber !== null && (
        <SmorfiaModal
          number={inspectNumber}
          onClose={() => setInspectNumber(null)}
        />
      )}
    </div>
  );
}
