import { useMemo } from 'react';

interface TabelloneProps {
  drawnNumbers: number[];
  lastDrawn: number | null;
  onSelectNumber?: (num: number) => void;
}

/**
 * Classic Italian Tombola Tabellone: 6 mini-cartelle blocks of 3 rows x 5 columns each.
 * Left column of blocks: 1-5/11-15/21-25, 31-35/41-45/51-55, 61-65/71-75/81-85
 * Right column of blocks: 6-10/16-20/26-30, 36-40/46-50/56-60, 66-70/76-80/86-90
 */
const BLOCKS: number[][] = (() => {
  const blocks: number[][] = [];
  for (let band = 0; band < 3; band++) {
    for (let half = 0; half < 2; half++) {
      const nums: number[] = [];
      for (let r = 0; r < 3; r++) {
        const rowBase = band * 30 + r * 10 + half * 5;
        for (let c = 1; c <= 5; c++) {
          nums.push(rowBase + c);
        }
      }
      blocks.push(nums);
    }
  }
  return blocks;
})();

export function Tabellone({
  drawnNumbers,
  lastDrawn,
  onSelectNumber,
}: TabelloneProps) {
  const drawnSet = useMemo(() => new Set(drawnNumbers), [drawnNumbers]);

  return (
    <div>
      <div className="tabellone-blocks">
        {BLOCKS.map((blockNums, blockIdx) => (
          <div key={blockIdx} className="tabellone-block">
            {blockNums.map((num) => {
              const isDrawn = drawnSet.has(num);
              const isLatest = num === lastDrawn;
              return (
                <button
                  key={num}
                  type="button"
                  onClick={() => onSelectNumber?.(num)}
                  className={`tabellone-num ${isDrawn ? 'drawn' : ''} ${
                    isLatest ? 'latest' : ''
                  }`}
                  title={`Number ${num} — tap for Smorfia meaning`}
                >
                  {num}
                </button>
              );
            })}
          </div>
        ))}
      </div>
      {onSelectNumber && (
        <p
          style={{
            margin: '8px 0 0',
            fontSize: '0.74rem',
            color: 'var(--ink-muted)',
            textAlign: 'center',
            fontWeight: 600,
          }}
        >
          Tap any number on the board to see its Smorfia Napoletana meaning
        </p>
      )}
    </div>
  );
}
