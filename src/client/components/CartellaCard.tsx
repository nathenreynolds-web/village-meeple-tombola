import { useState } from 'react';
import {
  Cartella,
  MarkerStyle,
  PrizeTier,
  PrizeWinner,
} from '../../shared/types';
import { getCardNumbers } from '../../shared/tombola';
import { MarkerGlyph } from './BrandMark';

interface CartellaCardProps {
  card: Cartella;
  cardIndex: number;
  compact?: boolean;
  markerStyle: MarkerStyle;
  drawnSet: Set<number>;
  markedSet: Set<number>;
  prizes: Record<PrizeTier, PrizeWinner[]>;
  playerId: string;
  onToggleNumber: (num: number) => void;
  onUncalledTap: (num: number) => void;
}

export function CartellaCard({
  card,
  cardIndex,
  compact = false,
  markerStyle,
  drawnSet,
  markedSet,
  prizes,
  playerId,
  onToggleNumber,
  onUncalledTap,
}: CartellaCardProps) {
  const [wobbleNum, setWobbleNum] = useState<number | null>(null);

  const cardNums = getCardNumbers(card);
  const markedCount = cardNums.filter((n) => markedSet.has(n)).length;

  // Highlight numbers that contributed to any prize this player already won on this card
  const winningNums = new Set<number>();
  for (const tier of ['ambo', 'terno', 'quaterna', 'cinquina', 'tombola'] as const) {
    for (const w of prizes[tier]) {
      if (w.playerId === playerId && w.cardId === card.id) {
        for (const n of w.winningNumbers) winningNums.add(n);
      }
    }
  }

  const themeClass = `card-theme-${cardIndex % 4}`;

  const handleCellClick = (num: number) => {
    if (!drawnSet.has(num)) {
      setWobbleNum(num);
      onUncalledTap(num);
      window.setTimeout(() => {
        setWobbleNum((prev) => (prev === num ? null : prev));
      }, 420);
      return;
    }
    onToggleNumber(num);
  };

  return (
    <div className={`cartella-card ${themeClass} ${compact ? 'compact' : ''}`}>
      <div className="cartella-header">
        <span className="cartella-title">
          <span className="cartella-dot" />
          Cartella #{card.cardNumber}
        </span>
        <span
          style={{
            background:
              markedCount === 15 ? 'var(--emerald-soft)' : 'var(--purple-soft)',
            color:
              markedCount === 15 ? 'var(--emerald-deep)' : 'var(--purple-deep)',
            padding: '1px 8px',
            borderRadius: 999,
            fontSize: '0.7rem',
            fontWeight: 800,
          }}
        >
          {markedCount}/15
        </span>
      </div>

      <div className="cartella-grid">
        {card.grid.map((row, rIdx) =>
          row.map((cell, cIdx) => {
            if (cell === null) {
              return (
                <div
                  key={`${rIdx}-${cIdx}`}
                  className="cartella-cell blank"
                  aria-hidden="true"
                />
              );
            }

            const isMarked = markedSet.has(cell);
            const isWinning = winningNums.has(cell);
            const isWobbling = wobbleNum === cell;

            return (
              <button
                key={`${rIdx}-${cIdx}`}
                type="button"
                onClick={() => handleCellClick(cell)}
                className={`cartella-cell num ${isMarked ? 'marked' : ''} ${
                  isWinning ? 'winning-cell' : ''
                } ${isWobbling ? 'animate-wobble' : ''}`}
                aria-pressed={isMarked}
                aria-label={`Number ${cell}${isMarked ? ', marked' : ''}`}
              >
                {isMarked && (
                  <span className="cell-marker" aria-hidden="true">
                    <MarkerGlyph style={markerStyle} size={compact ? 25 : 28} />
                  </span>
                )}
                <span className="cell-number-under">{cell}</span>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
