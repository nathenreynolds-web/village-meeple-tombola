import {
  Cartella,
  CartellaGrid,
  EligibleClaim,
  PRIZE_ORDER,
  PrizeTier,
  PrizeWinner,
  RoomSettings,
} from './types.js';

/**
 * Column number pools for classic Italian 90-ball Tombola:
 * Col 0: 1..9 (9 numbers)
 * Col 1..7: 10..19 .. 70..79 (10 numbers each)
 * Col 8: 80..90 (11 numbers)
 */
export function getColumnNumbers(col: number): number[] {
  if (col === 0) {
    return Array.from({ length: 9 }, (_, i) => i + 1);
  }
  if (col === 8) {
    return Array.from({ length: 11 }, (_, i) => 80 + i);
  }
  const start = col * 10;
  return Array.from({ length: 10 }, (_, i) => start + i);
}

export function getColumnForNumber(num: number): number {
  if (num === 90) return 8;
  return Math.floor(num / 10);
}

export function shuffle<T>(items: T[], rng: () => number = Math.random): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Generate a 6x9 matrix of column counts across 6 cards in a complete strip ("serie"):
 * - Every entry is in {1, 2, 3}
 * - Every row (card) sums to 15
 * - Column sums equal [9, 10, 10, 10, 10, 10, 10, 10, 11]
 */
function generateStripCountMatrix(rng: () => number): number[][] {
  const colTotals = [9, 10, 10, 10, 10, 10, 10, 10, 11];
  const matrix: number[][] = Array.from({ length: 6 }, () => Array(9).fill(1));
  const cardRem = Array(6).fill(6);
  const colRem = colTotals.map((t) => t - 6);

  // Step 1: Balanced initial feasible solution (strictly picking from max-remaining cards
  // keeps max(cardRem) - min(cardRem) <= 1, mathematically guaranteeing feasibility).
  const colOrder = shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8], rng);
  for (const col of colOrder) {
    let needed = colRem[col];
    while (needed > 0) {
      const candidates = [0, 1, 2, 3, 4, 5].filter(
        (card) => cardRem[card] > 0 && matrix[card][col] < 3
      );
      const maxRem = Math.max(...candidates.map((c) => cardRem[c]));
      const topCards = candidates.filter((c) => cardRem[c] === maxRem);
      const chosen = topCards[Math.floor(rng() * topCards.length)];
      matrix[chosen][col] += 1;
      cardRem[chosen] -= 1;
      needed -= 1;
    }
  }

  // Step 2: Random invariant-preserving 2x2 swaps to create authentic column variety (including 3s)
  for (let iter = 0; iter < 60; iter++) {
    const r1 = Math.floor(rng() * 6);
    const r2 = Math.floor(rng() * 6);
    const c1 = Math.floor(rng() * 9);
    const c2 = Math.floor(rng() * 9);
    if (r1 === r2 || c1 === c2) continue;
    if (
      matrix[r1][c1] < 3 &&
      matrix[r2][c2] < 3 &&
      matrix[r1][c2] > 1 &&
      matrix[r2][c1] > 1
    ) {
      matrix[r1][c1] += 1;
      matrix[r2][c2] += 1;
      matrix[r1][c2] -= 1;
      matrix[r2][c1] -= 1;
    }
  }

  return matrix;
}

/**
 * Given 9 column counts (each 1..3, summing to 15), assign them into a 3x9 boolean mask
 * such that each row has exactly 5 filled cells.
 */
function layoutCardRows(colCounts: number[], rng: () => number): boolean[][] {
  const mask: boolean[][] = [
    Array(9).fill(false),
    Array(9).fill(false),
    Array(9).fill(false),
  ];
  const rowCap = [5, 5, 5];

  // Order columns by count descending (3s first, then 2s, then 1s), shuffled within each count
  const colsByCount: number[] = [
    ...shuffle(
      colCounts.map((c, idx) => ({ c, idx })).filter((x) => x.c === 3).map((x) => x.idx),
      rng
    ),
    ...shuffle(
      colCounts.map((c, idx) => ({ c, idx })).filter((x) => x.c === 2).map((x) => x.idx),
      rng
    ),
    ...shuffle(
      colCounts.map((c, idx) => ({ c, idx })).filter((x) => x.c === 1).map((x) => x.idx),
      rng
    ),
  ];

  for (const col of colsByCount) {
    const count = colCounts[col];
    // Pick the `count` rows with the largest remaining capacity (ties broken randomly)
    const rows = [0, 1, 2].sort((a, b) => {
      if (rowCap[b] !== rowCap[a]) return rowCap[b] - rowCap[a];
      return rng() - 0.5;
    });
    for (let k = 0; k < count; k++) {
      const r = rows[k];
      mask[r][col] = true;
      rowCap[r] -= 1;
    }
  }

  return mask;
}

/**
 * Generates an authentic 6-card Italian Tombola strip ("serie") partitioning all 90 numbers
 * with zero duplicates across the 6 cards.
 */
export function generateTombolaSerie(rng: () => number = Math.random): CartellaGrid[] {
  const counts = generateStripCountMatrix(rng);

  // Shuffle each column's pool of numbers and slice per card
  const colSlices: number[][][] = Array.from({ length: 6 }, () => Array(9));
  for (let col = 0; col < 9; col++) {
    const pool = shuffle(getColumnNumbers(col), rng);
    let offset = 0;
    for (let card = 0; card < 6; card++) {
      const take = counts[card][col];
      const picked = pool.slice(offset, offset + take).sort((a, b) => a - b);
      colSlices[card][col] = picked;
      offset += take;
    }
  }

  const grids: CartellaGrid[] = [];
  for (let card = 0; card < 6; card++) {
    const mask = layoutCardRows(counts[card], rng);
    const grid: CartellaGrid = [
      Array(9).fill(null),
      Array(9).fill(null),
      Array(9).fill(null),
    ];
    for (let col = 0; col < 9; col++) {
      let idx = 0;
      for (let row = 0; row < 3; row++) {
        if (mask[row][col]) {
          grid[row][col] = colSlices[card][col][idx++];
        }
      }
    }
    grids.push(grid);
  }

  return grids;
}

export function dealCartelle(
  count: number,
  idPrefix: string,
  rng: () => number = Math.random
): Cartella[] {
  const clamped = Math.max(1, Math.min(6, Math.floor(count)));
  const serie = shuffle(generateTombolaSerie(rng), rng);
  return serie.slice(0, clamped).map((grid, i) => ({
    id: `${idPrefix}-c${i + 1}`,
    cardNumber: i + 1,
    grid,
  }));
}

export function getCardNumbers(card: Cartella): number[] {
  const nums: number[] = [];
  for (const row of card.grid) {
    for (const cell of row) {
      if (cell !== null) nums.push(cell);
    }
  }
  return nums;
}

export function getRowNumbers(card: Cartella, rowIndex: number): number[] {
  return card.grid[rowIndex].filter((cell): cell is number => cell !== null);
}

/**
 * Determine which prize tier is currently open to claim, and whether it's in a tie window
 * (meaning someone already claimed it on the current draw, so others can tie until the next draw).
 */
export function computeActivePrize(
  prizes: Record<PrizeTier, PrizeWinner[]>,
  currentDrawIndex: number
): { activePrize: PrizeTier | null; activePrizeTieWindow: boolean } {
  for (const tier of PRIZE_ORDER) {
    const winners = prizes[tier];
    if (winners.length === 0) {
      return { activePrize: tier, activePrizeTieWindow: false };
    }
    // If claimed on this exact draw index, allow co-winners (except after tombola? Even tombola can tie on the same draw!)
    const claimedDrawIndex = winners[0].drawIndexAtClaim;
    if (claimedDrawIndex === currentDrawIndex && currentDrawIndex > 0) {
      return { activePrize: tier, activePrizeTieWindow: true };
    }
  }
  return { activePrize: null, activePrizeTieWindow: false };
}

export function requiredCountForTier(tier: PrizeTier): number {
  switch (tier) {
    case 'ambo':
      return 2;
    case 'terno':
      return 3;
    case 'quaterna':
      return 4;
    case 'cinquina':
      return 5;
    case 'tombola':
      return 15;
  }
}

/**
 * Check if a specific player has already won a row-level prize on a given (cardId, rowIndex).
 */
function hasRowAlreadyWonPrize(
  prizes: Record<PrizeTier, PrizeWinner[]>,
  playerId: string,
  cardId: string,
  rowIndex: number
): boolean {
  for (const tier of ['ambo', 'terno', 'quaterna', 'cinquina'] as const) {
    if (
      prizes[tier].some(
        (w) =>
          w.playerId === playerId && w.cardId === cardId && w.rowIndex === rowIndex
      )
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Validate a player's prize claim against both drawn numbers and the player's marked numbers.
 * Returns winningNumbers if valid, or an error string if invalid.
 */
export function validatePrizeClaim(params: {
  playerId: string;
  cards: Cartella[];
  markedNumbers: Set<number>;
  drawnNumbers: Set<number>;
  prizes: Record<PrizeTier, PrizeWinner[]>;
  currentDrawIndex: number;
  settings: RoomSettings;
  tier: PrizeTier;
  cardId: string;
  rowIndex: number | null;
}): { ok: true; winningNumbers: number[]; isTie: boolean; cardNumber: number } | { ok: false; reason: string } {
  const {
    playerId,
    cards,
    markedNumbers,
    drawnNumbers,
    prizes,
    currentDrawIndex,
    settings,
    tier,
    cardId,
    rowIndex,
  } = params;

  const { activePrize, activePrizeTieWindow } = computeActivePrize(
    prizes,
    currentDrawIndex
  );

  if (!activePrize) {
    return { ok: false, reason: 'All prizes have already been claimed!' };
  }
  if (tier !== activePrize) {
    return {
      ok: false,
      reason: `Right now we are playing for ${activePrize.toUpperCase()}!`,
    };
  }

  // Prevent the same player from claiming the same prize tier twice
  if (prizes[tier].some((w) => w.playerId === playerId)) {
    return { ok: false, reason: `You already claimed ${tier.toUpperCase()}!` };
  }

  const card = cards.find((c) => c.id === cardId);
  if (!card) {
    return { ok: false, reason: 'Card not found.' };
  }

  const needed = requiredCountForTier(tier);

  if (tier === 'tombola') {
    const nums = getCardNumbers(card);
    const validMarked = nums.filter(
      (n) => drawnNumbers.has(n) && markedNumbers.has(n)
    );
    if (validMarked.length < 15) {
      return {
        ok: false,
        reason: `You need all 15 drawn numbers marked on Cartella #${card.cardNumber} (${validMarked.length}/15).`,
      };
    }
    return {
      ok: true,
      winningNumbers: validMarked,
      isTie: activePrizeTieWindow,
      cardNumber: card.cardNumber,
    };
  }

  if (rowIndex === null || rowIndex < 0 || rowIndex > 2) {
    return { ok: false, reason: 'Invalid row selected.' };
  }

  if (
    !settings.allowSameRowMultiplePrizes &&
    hasRowAlreadyWonPrize(prizes, playerId, card.id, rowIndex)
  ) {
    return {
      ok: false,
      reason: 'Strict mode: this row already won a prize earlier!',
    };
  }

  const rowNums = getRowNumbers(card, rowIndex);
  const validMarked = rowNums.filter(
    (n) => drawnNumbers.has(n) && markedNumbers.has(n)
  );
  if (validMarked.length < needed) {
    return {
      ok: false,
      reason: `You need ${needed} marked drawn numbers in that row (${validMarked.length}/${needed}).`,
    };
  }

  return {
    ok: true,
    winningNumbers: validMarked,
    isTie: activePrizeTieWindow,
    cardNumber: card.cardNumber,
  };
}

/**
 * Compute all valid claims currently available to a player based on their marked drawn numbers.
 */
export function getEligibleClaims(params: {
  playerId: string;
  cards: Cartella[];
  markedNumbers: Set<number>;
  drawnNumbers: Set<number>;
  prizes: Record<PrizeTier, PrizeWinner[]>;
  currentDrawIndex: number;
  settings: RoomSettings;
}): EligibleClaim[] {
  const {
    playerId,
    cards,
    markedNumbers,
    drawnNumbers,
    prizes,
    currentDrawIndex,
    settings,
  } = params;

  const { activePrize, activePrizeTieWindow } = computeActivePrize(
    prizes,
    currentDrawIndex
  );
  if (!activePrize) return [];
  if (prizes[activePrize].some((w) => w.playerId === playerId)) return [];

  const claims: EligibleClaim[] = [];
  const needed = requiredCountForTier(activePrize);

  for (const card of cards) {
    if (activePrize === 'tombola') {
      const nums = getCardNumbers(card);
      const valid = nums.filter(
        (n) => drawnNumbers.has(n) && markedNumbers.has(n)
      );
      if (valid.length === 15) {
        claims.push({
          tier: 'tombola',
          cardId: card.id,
          cardNumber: card.cardNumber,
          rowIndex: null,
          winningNumbers: valid,
          isTie: activePrizeTieWindow,
        });
      }
    } else {
      for (let rowIndex = 0; rowIndex < 3; rowIndex++) {
        if (
          !settings.allowSameRowMultiplePrizes &&
          hasRowAlreadyWonPrize(prizes, playerId, card.id, rowIndex)
        ) {
          continue;
        }
        const rowNums = getRowNumbers(card, rowIndex);
        const valid = rowNums.filter(
          (n) => drawnNumbers.has(n) && markedNumbers.has(n)
        );
        if (valid.length >= needed) {
          claims.push({
            tier: activePrize,
            cardId: card.id,
            cardNumber: card.cardNumber,
            rowIndex,
            winningNumbers: valid,
            isTie: activePrizeTieWindow,
          });
        }
      }
    }
  }

  return claims;
}
