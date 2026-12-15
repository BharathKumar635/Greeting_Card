import { randomInt } from 'crypto';
import { GAME_RULES } from './rules';

export function shuffleArray<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = randomInt(0, i + 1);
    const temp = copy[i];
    copy[i] = copy[j];
    copy[j] = temp;
  }
  return copy;
}

/**
 * Builds an independent shuffled pack of `packSize` cards from the catalog.
 * Both players receive equivalent sets of cards in independently shuffled order.
 */
export function buildShuffledPack<T>(
  catalogCards: readonly T[],
  packSize = GAME_RULES.PACK_SIZE
): T[] {
  if (catalogCards.length === 0) {
    throw new Error('Cannot build card pack from an empty catalog.');
  }

  const baseSet: T[] = [];
  for (let i = 0; i < packSize; i += 1) {
    baseSet.push(catalogCards[i % catalogCards.length]);
  }

  return shuffleArray(baseSet);
}
