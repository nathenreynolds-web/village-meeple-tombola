import { useEffect } from 'react';
import confetti from 'canvas-confetti';
import { Trophy, X } from 'lucide-react';
import { PRIZE_LABELS } from '../../shared/types';
import type { ClaimAnnouncement } from '../lib/useTombolaSocket';

interface CelebrationBannerProps {
  announcement: ClaimAnnouncement;
  onDismiss: () => void;
}

export function CelebrationBanner({
  announcement,
  onDismiss,
}: CelebrationBannerProps) {
  const { id, tier, winner, isTie } = announcement;
  const info = PRIZE_LABELS[tier];

  useEffect(() => {
    // Village Meeple Royal Purple + Meeple Gold + BGCA Blue + Crisp White!
    const colors = ['#5b1f96', '#e2b72f', '#0081c6', '#ffffff'];
    const isTombola = tier === 'tombola';

    confetti({
      particleCount: isTombola ? 140 : 70,
      spread: isTombola ? 95 : 70,
      origin: { y: 0.65 },
      colors,
    });

    if (isTombola) {
      const t = window.setTimeout(() => {
        confetti({
          particleCount: 95,
          angle: 60,
          spread: 60,
          origin: { x: 0.1, y: 0.65 },
          colors,
        });
        confetti({
          particleCount: 95,
          angle: 120,
          spread: 60,
          origin: { x: 0.9, y: 0.65 },
          colors,
        });
      }, 320);
      return () => window.clearTimeout(t);
    }
  }, [id, tier]);

  return (
    <div className="celebration-card" role="status">
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, textAlign: 'left' }}>
          <div
            style={{
              width: 40,
              height: 40,
              borderRadius: '50%',
              background: 'var(--purple-deep)',
              border: '2px solid var(--gold)',
              color: 'var(--gold-bright)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <Trophy size={19} />
          </div>
          <div>
            <div
              style={{
                fontFamily: 'var(--font-display)',
                fontWeight: 700,
                fontSize: '1.12rem',
                letterSpacing: '0.03em',
                textTransform: 'uppercase',
                color: 'var(--purple-deep)',
              }}
            >
              {isTie ? `Tie ${info.name}!` : `${info.name}!`} — {winner.playerName}
            </div>
            <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--ink-soft)' }}>
              Card #{winner.cardNumber} · Numbers:{' '}
              {winner.winningNumbers.slice(0, 6).join(', ')}
              {winner.winningNumbers.length > 6 ? '… (All 15!)' : ''}
            </div>
          </div>
        </div>
        <button
          className="icon-btn"
          onClick={onDismiss}
          aria-label="Dismiss celebration"
          style={{ padding: 6 }}
        >
          <X size={15} />
        </button>
      </div>
    </div>
  );
}
