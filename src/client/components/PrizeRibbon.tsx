import {
  PRIZE_LABELS,
  PRIZE_ORDER,
  PrizeTier,
  PrizeWinner,
} from '../../shared/types';

interface PrizeRibbonProps {
  prizes: Record<PrizeTier, PrizeWinner[]>;
  activePrize: PrizeTier | null;
  activePrizeTieWindow: boolean;
}

export function PrizeRibbon({
  prizes,
  activePrize,
  activePrizeTieWindow,
}: PrizeRibbonProps) {
  return (
    <div className="prize-ribbon" aria-label="Prize progress">
      {PRIZE_ORDER.map((tier) => {
        const winners = prizes[tier];
        const isWon = winners.length > 0;
        const isActive = tier === activePrize;
        const isTieOpen = isActive && activePrizeTieWindow;

        let cls = 'prize-chip';
        if (isTieOpen) cls += ' tie';
        else if (isWon) cls += ' won';
        else if (isActive) cls += ' active';

        const winnerSummary =
          winners.length === 1
            ? winners[0].playerName
            : winners.length > 1
              ? `${winners[0].playerName} +${winners.length - 1}`
              : isActive
                ? 'Next!'
                : `${PRIZE_LABELS[tier].needed === 15 ? 'All 15' : `${PRIZE_LABELS[tier].needed} row`}`;

        return (
          <div key={tier} className={cls}>
            <span className="prize-chip-name">
              {isWon ? '🏆 ' : ''}
              {PRIZE_LABELS[tier].name.replace('!', '')}
            </span>
            <span className="prize-chip-meta" title={winners.map((w) => w.playerName).join(', ')}>
              {isTieOpen ? 'Tie open!' : winnerSummary}
            </span>
          </div>
        );
      })}
    </div>
  );
}
