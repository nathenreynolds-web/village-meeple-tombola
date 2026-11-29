import { X } from 'lucide-react';
import { getSmorfia } from '../../shared/smorfia';

interface SmorfiaHeroProps {
  number: number | null;
  shaking?: boolean;
  pulseKey?: number;
  size?: 'normal' | 'tv';
  drawnCount: number;
}

export function SmorfiaHero({
  number,
  shaking = false,
  pulseKey = 0,
  size = 'normal',
  drawnCount,
}: SmorfiaHeroProps) {
  if (number === null) {
    return (
      <div className="smorfia-hero">
        <div
          className={`tombino-tile ${size === 'tv' ? 'xl' : ''} ${shaking ? 'shaking' : ''}`}
          aria-label="Panariello basket ready"
        >
          {shaking ? '🎲' : '90'}
        </div>
        <div style={{ minWidth: 0, flex: 1 }}>
          <p className="smorfia-napoletano" style={size === 'tv' ? { fontSize: '2rem' } : undefined}>
            Il Panariello è pronto!
          </p>
          <p className="smorfia-italian">The woven basket is ready</p>
          <p className="smorfia-english" style={{ color: 'var(--ink-soft)', fontWeight: 600 }}>
            Shake &amp; draw the first wooden tile to begin!
          </p>
        </div>
      </div>
    );
  }

  const entry = getSmorfia(number);

  return (
    <div className="smorfia-hero">
      <div
        key={`${number}-${pulseKey}`}
        className={`tombino-tile ${size === 'tv' ? 'xl' : ''} ${shaking ? 'shaking' : 'pop'}`}
        aria-label={`Drawn number ${number}`}
      >
        {number}
      </div>
      <div style={{ minWidth: 0, flex: 1 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            marginBottom: 2,
          }}
        >
          <span
            style={{
              fontSize: size === 'tv' ? '1.8rem' : '1.25rem',
              lineHeight: 1,
            }}
          >
            {entry.emoji}
          </span>
          <span
            style={{
              fontSize: '0.7rem',
              fontWeight: 800,
              textTransform: 'uppercase',
              letterSpacing: '0.08em',
              color: 'var(--gold)',
              background: 'var(--gold-soft)',
              padding: '2px 7px',
              borderRadius: 999,
            }}
          >
            Smorfia #{drawnCount}/90
          </span>
        </div>
        <p
          className="smorfia-napoletano"
          style={size === 'tv' ? { fontSize: '2.1rem' } : undefined}
        >
          {entry.napoletano}
        </p>
        {entry.italian !== entry.napoletano && (
          <p
            className="smorfia-italian"
            style={size === 'tv' ? { fontSize: '1.15rem' } : undefined}
          >
            {entry.italian}
          </p>
        )}
        <p
          className="smorfia-english"
          style={size === 'tv' ? { fontSize: '1.35rem' } : undefined}
        >
          “{entry.english}”
        </p>
      </div>
    </div>
  );
}

interface SmorfiaModalProps {
  number: number;
  onClose: () => void;
}

export function SmorfiaModal({ number, onClose }: SmorfiaModalProps) {
  const entry = getSmorfia(number);
  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div
        className="modal-card"
        style={{ maxWidth: 360, textAlign: 'center' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 10,
            padding: '4px 0 8px',
          }}
        >
          <div className="tombino-tile pop">{entry.number}</div>
          <div style={{ fontSize: '2.1rem', lineHeight: 1 }}>{entry.emoji}</div>
          <div>
            <div
              style={{
                fontSize: '0.72rem',
                fontWeight: 800,
                letterSpacing: '0.1em',
                textTransform: 'uppercase',
                color: 'var(--gold)',
                marginBottom: 4,
              }}
            >
              La Smorfia Napoletana
            </div>
            <h3 className="smorfia-napoletano" style={{ fontSize: '1.55rem' }}>
              {entry.napoletano}
            </h3>
            {entry.italian !== entry.napoletano && (
              <p className="smorfia-italian" style={{ fontSize: '0.95rem' }}>
                {entry.italian}
              </p>
            )}
            <p className="smorfia-english" style={{ fontSize: '1.08rem', marginTop: 8 }}>
              “{entry.english}”
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
