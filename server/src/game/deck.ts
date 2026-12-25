import { randomInt } from 'crypto';
import { GAME_RULES } from './rules';

export interface OwnedCardEntry {
  cardId: string;
  quantity: number;
}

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
 * Weighted random sampling without replacement (Efraimidis-Spirakis).
 * Earlier positions in a player's saved arrangement receive higher weight
 * while every eligible design keeps strictly positive selection probability.
 */
function sampleWeightedWithoutReplacement(
  orderedUniqueIds: readonly string[],
  count: number
): string[] {
  const n = orderedUniqueIds.length;
  if (count >= n) {
    return shuffleArray(orderedUniqueIds);
  }

  const scored = orderedUniqueIds.map((cardId, idx) => {
    const weight = 1 + (n > 1 ? 2 * (1 - idx / (n - 1)) : 0);
    const u = randomInt(1, 1_000_000_001) / 1_000_000_000;
    return {
      cardId,
      key: Math.pow(u, 1 / weight),
    };
  });

  scored.sort((a, b) => b.key - a.key);
  return shuffleArray(scored.slice(0, count).map((item) => item.cardId));
}

/**
 * Builds a shuffled pack of `packSize` cards without prematurely slicing an
 * unshuffled prefix. When catalogCards.length >= packSize, selects `packSize`
 * randomly shuffled items across the full input set with zero repeats.
 */
export function buildShuffledPack<T>(
  catalogCards: readonly T[],
  packSize = GAME_RULES.PACK_SIZE
): T[] {
  if (catalogCards.length === 0) {
    throw new Error('Cannot build card pack from an empty catalog.');
  }

  if (catalogCards.length >= packSize) {
    return shuffleArray(catalogCards).slice(0, packSize);
  }

  const baseSet: T[] = [];
  while (baseSet.length < packSize) {
    const remaining = packSize - baseSet.length;
    const roundBatch = shuffleArray(catalogCards);
    baseSet.push(...roundBatch.slice(0, Math.min(remaining, roundBatch.length)));
  }

  return shuffleArray(baseSet);
}

/**
 * Builds a 50-card match pack strictly from a player's owned UserCard inventory:
 * 1. Deduplicates individual card designs first so no cardId repeats while
 *    unused distinct owned designs remain.
 * 2. Uses uniform Fisher-Yates sampling across all distinct designs when no
 *    saved arrangement exists, or weighted sampling when an arrangement is saved.
 * 3. Only uses extra owned copies (or cycles owned cards if total owned < packSize)
 *    after all distinct owned cardIds have been exhausted.
 */
export function buildMatchPackFromOwnedInventory(
  ownedRows: readonly OwnedCardEntry[],
  orderedCardIds?: readonly string[] | null,
  packSize = GAME_RULES.PACK_SIZE
): string[] {
  const qtyByCardId = new Map<string, number>();
  let totalOwned = 0;

  for (const row of ownedRows) {
    if (row.quantity > 0) {
      const nextQty = (qtyByCardId.get(row.cardId) ?? 0) + row.quantity;
      qtyByCardId.set(row.cardId, nextQty);
      totalOwned += row.quantity;
    }
  }

  if (totalOwned === 0) {
    throw new Error('Cannot build card pack from an empty inventory.');
  }

  const hasSavedOrder = Boolean(orderedCardIds && orderedCardIds.length > 0);
  const distinctIds: string[] = [];
  const seen = new Set<string>();

  if (orderedCardIds && orderedCardIds.length > 0) {
    for (const cardId of orderedCardIds) {
      if (qtyByCardId.has(cardId) && !seen.has(cardId)) {
        seen.add(cardId);
        distinctIds.push(cardId);
      }
    }
  }

  for (const cardId of qtyByCardId.keys()) {
    if (!seen.has(cardId)) {
      seen.add(cardId);
      distinctIds.push(cardId);
    }
  }

  if (distinctIds.length >= packSize) {
    return hasSavedOrder
      ? sampleWeightedWithoutReplacement(distinctIds, packSize)
      : shuffleArray(distinctIds).slice(0, packSize);
  }

  const selected: string[] = [...distinctIds];
  const remainingByCardId = new Map<string, number>();
  for (const cardId of distinctIds) {
    remainingByCardId.set(cardId, Math.max(0, (qtyByCardId.get(cardId) ?? 0) - 1));
  }

  while (selected.length < packSize) {
    const layer: string[] = [];
    for (const cardId of distinctIds) {
      const rem = remainingByCardId.get(cardId) ?? 0;
      if (rem > 0) {
        layer.push(cardId);
        remainingByCardId.set(cardId, rem - 1);
      }
    }

    if (layer.length === 0) {
      break;
    }

    const needed = packSize - selected.length;
    const pickedFromLayer = hasSavedOrder
      ? sampleWeightedWithoutReplacement(layer, Math.min(needed, layer.length))
      : shuffleArray(layer).slice(0, Math.min(needed, layer.length));
    selected.push(...pickedFromLayer);
  }

  if (selected.length < packSize) {
    const allOwnedPool: string[] = [];
    for (const [cardId, qty] of qtyByCardId.entries()) {
      for (let i = 0; i < qty; i += 1) {
        allOwnedPool.push(cardId);
      }
    }
    const extraNeeded = packSize - selected.length;
    selected.push(...buildShuffledPack(allOwnedPool, extraNeeded));
  }

  return shuffleArray(selected);
}
