import { EmptyPackError, InvalidActionError, TurnError } from '../utils/errors';
import { getNextTurn } from './rules';
import {
  EngineCardItem,
  EngineCollectInput,
  EngineCollectOutcome,
  EngineDrawInput,
  EngineDrawOutcome,
  MatchStatusType,
} from './types';

export interface CharacterMatchResult {
  isMatch: boolean;
  characterId: string | null;
  characterName: string | null;
}

/**
 * Checks whether two cards represent the same character using stable `characterId`.
 */
export function checkCharacterMatch(
  cardA: Pick<EngineCardItem, 'characterId' | 'characterName'> | null,
  cardB: Pick<EngineCardItem, 'characterId' | 'characterName'> | null
): CharacterMatchResult {
  if (!cardA || !cardB) {
    return { isMatch: false, characterId: null, characterName: null };
  }

  if (cardA.characterId === cardB.characterId) {
    return {
      isMatch: true,
      characterId: cardA.characterId,
      characterName: cardA.characterName,
    };
  }

  return { isMatch: false, characterId: null, characterName: null };
}

export function validateTurnForDraw(params: {
  matchStatus: string;
  currentTurn: number;
  actingPlayerNumber: number;
  remainingPackCount: number;
}): void {
  if (params.matchStatus === 'WAITING') {
    throw new InvalidActionError(
      'Cannot draw cards until both players have joined the room.',
      'MATCH_NOT_STARTED'
    );
  }

  if (params.matchStatus === 'PENDING_COLLECTION') {
    throw new InvalidActionError(
      'A match was found! Waiting for the round winner to click GET before drawing the next card.',
      'MATCH_PENDING_COLLECTION'
    );
  }

  if (params.matchStatus === 'COMPLETED') {
    throw new InvalidActionError(
      'This game match has already finished.',
      'MATCH_COMPLETED'
    );
  }

  if (params.matchStatus !== 'IN_PROGRESS') {
    throw new InvalidActionError(
      'Match is not currently active.',
      'MATCH_NOT_ACTIVE'
    );
  }

  if (params.currentTurn !== params.actingPlayerNumber) {
    throw new TurnError(`It is currently Player ${params.currentTurn}'s turn.`);
  }

  if (params.remainingPackCount <= 0) {
    throw new EmptyPackError('No cards remaining in your pack.');
  }
}

export function determineOverallWinner(
  players: ReadonlyArray<{ id: string; totalScore: number }>
): string | null {
  if (players.length < 2) {
    return null;
  }

  const [p1, p2] = players;
  if (p1.totalScore > p2.totalScore) {
    return p1.id;
  }
  if (p2.totalScore > p1.totalScore) {
    return p2.id;
  }
  return null;
}

/**
 * Resolves a single card draw onto the player's accumulated round pile.
 * On a match, transitions to PENDING_COLLECTION without removing or transferring cards.
 */
export function resolveDrawAction(input: EngineDrawInput): EngineDrawOutcome {
  validateTurnForDraw({
    matchStatus: input.matchStatus,
    currentTurn: input.currentTurn,
    actingPlayerNumber: input.actingPlayer.playerNumber,
    remainingPackCount: input.actingPlayer.remainingPackCount,
  });

  const drawnCard = input.actingPlayer.nextPackCard;
  if (!drawnCard) {
    throw new EmptyPackError('No cards remaining in your pack.');
  }

  const maxActorBenchOrder = input.actingPlayer.benchCards.reduce(
    (max, item) => Math.max(max, item.benchOrder ?? 0),
    0
  );
  const maxOpponentBenchOrder = input.opponentPlayer.benchCards.reduce(
    (max, item) => Math.max(max, item.benchOrder ?? 0),
    0
  );
  const assignedBenchOrder =
    Math.max(maxActorBenchOrder, maxOpponentBenchOrder) + 1;

  const opponentLatestBenchCard =
    input.opponentPlayer.benchCards.length > 0
      ? input.opponentPlayer.benchCards[
          input.opponentPlayer.benchCards.length - 1
        ]
      : null;

  const matchCheck = checkCharacterMatch(drawnCard, opponentLatestBenchCard);

  if (matchCheck.isMatch && opponentLatestBenchCard) {
    return {
      drawnCard,
      assignedBenchOrder,
      isMatch: true,
      matchedCharacterId: matchCheck.characterId,
      matchedCharacterName: matchCheck.characterName,
      matchedImageUrl: drawnCard.imageUrl,
      matchedOpponentCardId: opponentLatestBenchCard.playerCardId,
      roundWinnerId: input.actingPlayer.id,
      roundWinnerNumber: input.actingPlayer.playerNumber,
      nextTurn: input.currentTurn,
      nextTurnNumber: input.turnNumber,
      nextMatchStatus: 'PENDING_COLLECTION',
      overallWinnerId: null,
      actionMessage: `MATCH FOUND! ${input.actingPlayer.playerName} matched ${drawnCard.characterName}! Waiting for ${input.actingPlayer.playerName} to click GET.`,
    };
  }

  const actorRemainingAfterDraw = input.actingPlayer.remainingPackCount - 1;
  const opponentRemaining = input.opponentPlayer.remainingPackCount;
  const candidateNextTurn = getNextTurn(input.currentTurn);

  const nextPlayerRemaining =
    candidateNextTurn === input.opponentPlayer.playerNumber
      ? opponentRemaining
      : actorRemainingAfterDraw;

  const isGameOver =
    (actorRemainingAfterDraw === 0 && opponentRemaining === 0) ||
    nextPlayerRemaining === 0;

  const nextMatchStatus: MatchStatusType = isGameOver
    ? 'COMPLETED'
    : 'IN_PROGRESS';

  const actorTotalScore =
    actorRemainingAfterDraw +
    input.actingPlayer.benchCards.length +
    1 +
    input.actingPlayer.earnedCount;
  const opponentTotalScore =
    opponentRemaining +
    input.opponentPlayer.benchCards.length +
    input.opponentPlayer.earnedCount;

  const overallWinnerId = isGameOver
    ? determineOverallWinner([
        { id: input.actingPlayer.id, totalScore: actorTotalScore },
        { id: input.opponentPlayer.id, totalScore: opponentTotalScore },
      ])
    : null;

  let actionMessage = `${input.actingPlayer.playerName} played ${drawnCard.characterName}.`;
  if (isGameOver) {
    const winnerName =
      overallWinnerId === input.actingPlayer.id
        ? input.actingPlayer.playerName
        : overallWinnerId === input.opponentPlayer.id
          ? input.opponentPlayer.playerName
          : null;

    actionMessage = winnerName
      ? `${actionMessage} Game over! ${winnerName} wins (${Math.max(actorTotalScore, opponentTotalScore)} - ${Math.min(actorTotalScore, opponentTotalScore)})!`
      : `${actionMessage} Game over! It's a tie (${actorTotalScore} - ${opponentTotalScore})!`;
  }

  return {
    drawnCard,
    assignedBenchOrder,
    isMatch: false,
    matchedCharacterId: null,
    matchedCharacterName: null,
    matchedImageUrl: null,
    matchedOpponentCardId: null,
    roundWinnerId: null,
    roundWinnerNumber: null,
    nextTurn: isGameOver ? input.currentTurn : candidateNextTurn,
    nextTurnNumber: isGameOver ? input.turnNumber : input.turnNumber + 1,
    nextMatchStatus,
    overallWinnerId,
    actionMessage,
  };
}

/**
 * Resolves the winner's GET confirmation:
 * - Only the pending round winner can execute collection.
 * - Opponent's entire current-round pile moves to winner's Earned (COLLECTED) pile.
 * - Winner's own current-round pile returns to winner's remaining pack (IN_PACK).
 */
export function resolveCollectMatchAction(
  input: EngineCollectInput
): EngineCollectOutcome {
  if (input.matchStatus !== 'PENDING_COLLECTION' || !input.pendingWinnerId) {
    throw new InvalidActionError(
      'There is no pending match waiting to be collected.',
      'NO_PENDING_MATCH'
    );
  }

  if (input.actingPlayer.id !== input.pendingWinnerId) {
    throw new InvalidActionError(
      'Only the winning player can click GET to collect the cards.',
      'NOT_ROUND_WINNER'
    );
  }

  const opponentCollectedCardIds = input.opponentPlayer.benchCards.map(
    (c) => c.playerCardId
  );
  const winnerReturnedCardIds = input.actingPlayer.benchCards.map(
    (c) => c.playerCardId
  );

  const earnedCountAwarded = opponentCollectedCardIds.length;
  const returnedOwnCardsCount = winnerReturnedCardIds.length;

  const actorRemainingAfter =
    input.actingPlayer.remainingPackCount + returnedOwnCardsCount;
  const opponentRemainingAfter = input.opponentPlayer.remainingPackCount;

  const actorEarnedAfter = input.actingPlayer.earnedCount + earnedCountAwarded;
  const opponentEarnedAfter = input.opponentPlayer.earnedCount;

  const candidateNextTurn = getNextTurn(input.currentTurn);
  const nextPlayerRemaining =
    candidateNextTurn === input.opponentPlayer.playerNumber
      ? opponentRemainingAfter
      : actorRemainingAfter;

  const isGameOver =
    (actorRemainingAfter === 0 && opponentRemainingAfter === 0) ||
    nextPlayerRemaining === 0;

  const nextMatchStatus: MatchStatusType = isGameOver
    ? 'COMPLETED'
    : 'IN_PROGRESS';

  const actorTotalScore = actorRemainingAfter + actorEarnedAfter;
  const opponentTotalScore = opponentRemainingAfter + opponentEarnedAfter;

  const overallWinnerId = isGameOver
    ? determineOverallWinner([
        { id: input.actingPlayer.id, totalScore: actorTotalScore },
        { id: input.opponentPlayer.id, totalScore: opponentTotalScore },
      ])
    : null;

  let actionMessage = `${input.actingPlayer.playerName} collected ${earnedCountAwarded} opponent card${earnedCountAwarded === 1 ? '' : 's'} and returned ${returnedOwnCardsCount} own card${returnedOwnCardsCount === 1 ? '' : 's'} to pack!`;

  if (isGameOver) {
    const winnerName =
      overallWinnerId === input.actingPlayer.id
        ? input.actingPlayer.playerName
        : overallWinnerId === input.opponentPlayer.id
          ? input.opponentPlayer.playerName
          : null;

    actionMessage = winnerName
      ? `${actionMessage} Game over! ${winnerName} wins (${Math.max(actorTotalScore, opponentTotalScore)} - ${Math.min(actorTotalScore, opponentTotalScore)})!`
      : `${actionMessage} Game over! It's a tie (${actorTotalScore} - ${opponentTotalScore})!`;
  }

  return {
    winnerId: input.actingPlayer.id,
    winnerNumber: input.actingPlayer.playerNumber,
    opponentCollectedCardIds,
    winnerReturnedCardIds,
    earnedCountAwarded,
    returnedOwnCardsCount,
    nextTurn: isGameOver ? input.currentTurn : candidateNextTurn,
    nextTurnNumber: isGameOver ? input.turnNumber : input.turnNumber + 1,
    nextMatchStatus,
    overallWinnerId,
    actionMessage,
  };
}
