/**
 * Moves a card from `fromIndex` to `toIndex`, shifting intermediate cards
 * without duplicates or gaps.
 * Example: [1,2,3,4,5,6,7,8,9,10] moving index 7 (card 8) -> index 2 (pos 3)
 * produces [1,2,8,3,4,5,6,7,9,10].
 */
export function moveCardInArray<T>(
  items: readonly T[],
  fromIndex: number,
  toIndex: number
): T[] {
  if (
    fromIndex === toIndex ||
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= items.length ||
    toIndex >= items.length
  ) {
    return [...items];
  }

  const copy = [...items];
  const [moved] = copy.splice(fromIndex, 1);
  copy.splice(toIndex, 0, moved);
  return copy;
}
