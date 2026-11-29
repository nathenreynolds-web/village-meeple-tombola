import { describe, expect, it } from 'vitest';
import { SMORFIA, getSmorfia } from '../src/shared/smorfia.js';
import {
  computeActivePrize,
  dealCartelle,
  generateTombolaSerie,
  getCardNumbers,
  getColumnForNumber,
  getEligibleClaims,
  getRowNumbers,
  validatePrizeClaim,
} from '../src/shared/tombola.js';
import { Cartella, PrizeTier, PrizeWinner } from '../src/shared/types.js';

function emptyPrizes(): Record<PrizeTier, PrizeWinner[]> {
  return { ambo: [], terno: [], quaterna: [], cinquina: [], tombola: [] };
}

describe('La Smorfia Napoletana dataset', () => {
  it('contains all 90 authentic numbered entries without gaps', () => {
    expect(SMORFIA).toHaveLength(90);
    for (let n = 1; n <= 90; n++) {
      const entry = getSmorfia(n);
      expect(entry.number).toBe(n);
      expect(entry.napoletano.trim().length).toBeGreaterThan(0);
      expect(entry.italian.trim().length).toBeGreaterThan(0);
      expect(entry.english.trim().length).toBeGreaterThan(0);
      expect(entry.emoji.trim().length).toBeGreaterThan(0);
    }
    expect(getSmorfia(48).napoletano).toContain('muorto');
    expect(getSmorfia(90).napoletano).toContain('paura');
  });
});

describe('Authentic 6-card Tombola Serie generator', () => {
  it('satisfies every classic Italian Tombola invariant across 500 strips (3,000 cards)', () => {
    for (let run = 0; run < 500; run++) {
      const serie = generateTombolaSerie();
      expect(serie).toHaveLength(6);

      const seenInStrip = new Set<number>();

      for (const grid of serie) {
        expect(grid).toHaveLength(3);

        // Exactly 5 numbers per row
        for (let r = 0; r < 3; r++) {
          expect(grid[r]).toHaveLength(9);
          const rowNums = grid[r].filter((v): v is number => v !== null);
          expect(rowNums).toHaveLength(5);
        }

        // Each column has 1..3 numbers, in the right decade range, strictly ascending top-to-bottom
        for (let c = 0; c < 9; c++) {
          const colVals: number[] = [];
          for (let r = 0; r < 3; r++) {
            const val = grid[r][c];
            if (val !== null) {
              expect(getColumnForNumber(val)).toBe(c);
              colVals.push(val);
              seenInStrip.add(val);
            }
          }
          expect(colVals.length).toBeGreaterThanOrEqual(1);
          expect(colVals.length).toBeLessThanOrEqual(3);
          for (let i = 1; i < colVals.length; i++) {
            expect(colVals[i]).toBeGreaterThan(colVals[i - 1]);
          }
        }
      }

      // All 90 numbers appear exactly once across the 6 cards
      expect(seenInStrip.size).toBe(90);
      for (let n = 1; n <= 90; n++) {
        expect(seenInStrip.has(n)).toBe(true);
      }
    }
  });

  it('deals 1 to 6 unique cards with zero duplicate numbers across a player hand', () => {
    for (let count = 1; count <= 6; count++) {
      const cards = dealCartelle(count, 'p1');
      expect(cards).toHaveLength(count);
      const all = cards.flatMap(getCardNumbers);
      expect(all).toHaveLength(count * 15);
      expect(new Set(all).size).toBe(count * 15);
    }
  });
});

describe('Prize validation and tie window rules', () => {
  const sampleCard: Cartella = {
    id: 'p1-c1',
    cardNumber: 1,
    grid: [
      [1, 12, null, 34, null, 55, null, 72, null],
      [null, 15, 22, null, 41, null, 63, null, 88],
      [7, null, 28, null, 47, null, 69, null, 90],
    ],
  };

  it('validates Ambo, allows co-winner tie on the same draw, and advances to Terno on next draw', () => {
    const prizes = emptyPrizes();
    const drawn = new Set([1, 12]);
    const marked = new Set([1, 12]);

    const claim1 = validatePrizeClaim({
      playerId: 'p1',
      cards: [sampleCard],
      markedNumbers: marked,
      drawnNumbers: drawn,
      prizes,
      currentDrawIndex: 2,
      settings: { allowSameRowMultiplePrizes: true, maxCardsPerPlayer: 2 },
      tier: 'ambo',
      cardId: 'p1-c1',
      rowIndex: 0,
    });
    expect(claim1.ok).toBe(true);
    if (claim1.ok) {
      expect(claim1.winningNumbers).toEqual([1, 12]);
      expect(claim1.isTie).toBe(false);
    }

    prizes.ambo.push({
      playerId: 'p1',
      playerName: 'Sofia',
      cardId: 'p1-c1',
      cardNumber: 1,
      rowIndex: 0,
      winningNumbers: [1, 12],
      drawnNumberAtClaim: 12,
      drawIndexAtClaim: 2,
      claimedAt: Date.now(),
    });

    // Still on draw 2 -> tie window is open for another player!
    expect(computeActivePrize(prizes, 2)).toEqual({
      activePrize: 'ambo',
      activePrizeTieWindow: true,
    });

    // Player 1 cannot claim Ambo twice
    const dupClaim = validatePrizeClaim({
      playerId: 'p1',
      cards: [sampleCard],
      markedNumbers: marked,
      drawnNumbers: drawn,
      prizes,
      currentDrawIndex: 2,
      settings: { allowSameRowMultiplePrizes: true, maxCardsPerPlayer: 2 },
      tier: 'ambo',
      cardId: 'p1-c1',
      rowIndex: 0,
    });
    expect(dupClaim.ok).toBe(false);

    // Draw 3 happens -> Ambo locks, Terno becomes active!
    expect(computeActivePrize(prizes, 3)).toEqual({
      activePrize: 'terno',
      activePrizeTieWindow: false,
    });
  });

  it('enforces strict row mode when allowSameRowMultiplePrizes is false', () => {
    const prizes = emptyPrizes();
    prizes.ambo.push({
      playerId: 'p1',
      playerName: 'Marco',
      cardId: 'p1-c1',
      cardNumber: 1,
      rowIndex: 0,
      winningNumbers: [1, 12],
      drawnNumberAtClaim: 12,
      drawIndexAtClaim: 2,
      claimedAt: Date.now(),
    });

    const row0Nums = getRowNumbers(sampleCard, 0).slice(0, 3);
    const drawn = new Set(row0Nums);
    const marked = new Set(row0Nums);

    const strictRes = validatePrizeClaim({
      playerId: 'p1',
      cards: [sampleCard],
      markedNumbers: marked,
      drawnNumbers: drawn,
      prizes,
      currentDrawIndex: 3,
      settings: { allowSameRowMultiplePrizes: false, maxCardsPerPlayer: 2 },
      tier: 'terno',
      cardId: 'p1-c1',
      rowIndex: 0,
    });
    expect(strictRes.ok).toBe(false);

    const flexRes = validatePrizeClaim({
      playerId: 'p1',
      cards: [sampleCard],
      markedNumbers: marked,
      drawnNumbers: drawn,
      prizes,
      currentDrawIndex: 3,
      settings: { allowSameRowMultiplePrizes: true, maxCardsPerPlayer: 2 },
      tier: 'terno',
      cardId: 'p1-c1',
      rowIndex: 0,
    });
    expect(flexRes.ok).toBe(true);
  });

  it('detects eligible Tombola claim when all 15 numbers are drawn and marked', () => {
    const prizes = emptyPrizes();
    // Mark earlier prizes claimed on earlier draws
    (['ambo', 'terno', 'quaterna', 'cinquina'] as const).forEach((t, idx) => {
      prizes[t].push({
        playerId: 'other',
        playerName: 'Nonna',
        cardId: 'other-c1',
        cardNumber: 1,
        rowIndex: 0,
        winningNumbers: [1, 2],
        drawnNumberAtClaim: 10 + idx,
        drawIndexAtClaim: idx + 1,
        claimedAt: Date.now(),
      });
    });

    const all15 = getCardNumbers(sampleCard);
    const eligible = getEligibleClaims({
      playerId: 'p1',
      cards: [sampleCard],
      markedNumbers: new Set(all15),
      drawnNumbers: new Set(all15),
      prizes,
      currentDrawIndex: 15,
      settings: { allowSameRowMultiplePrizes: true, maxCardsPerPlayer: 2 },
    });

    expect(eligible).toHaveLength(1);
    expect(eligible[0].tier).toBe('tombola');
    expect(eligible[0].winningNumbers).toHaveLength(15);
  });
});
