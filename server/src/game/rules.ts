/**
 * Configurable Phase 1 Game Rules
 *
 * - Players alternate turns (Player 1 starts: 1 -> 2 -> 1 -> 2).
 * - Played cards accumulate in each player's round playing pile in play order.
 * - When a player draws a card, its `characterId` is compared against the
 *   opponent's most recently played card in the current round.
 * - On a match, the game enters PENDING_COLLECTION (no cards are moved or
 *   removed yet, and further draws are blocked) until the round winner clicks GET.
 * - When the winner confirms GET:
 *   1. The opponent's entire accumulated playing pile from the current round
 *      moves to the winner's Earned (COLLECTED) pile.
 *   2. The winner's own played cards from the current round return to the
 *      bottom of the winner's own remaining pack (IN_PACK).
 *   3. Unplayed cards are never transferred.
 */
export const GAME_RULES = {
  PACK_SIZE: 50,
  MIN_CARDS_TO_PLAY: 10,
  MIN_CARDS_TO_PLAY_MESSAGE:
    'You need at least 10 cards to play. Visit the Shop to get more cards.',
  MAX_PLAYERS_PER_ROOM: 2,
  STARTING_TURN: 1 as 1 | 2,
  MATCH_COMPARISON_MODE: 'accumulated_pile_pending_get' as const,
};

export function getNextTurn(currentTurn: 1 | 2): 1 | 2 {
  return currentTurn === 1 ? 2 : 1;
}
