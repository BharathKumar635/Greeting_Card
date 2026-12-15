export type CardCategoryType =
  | 'TOLLYWOOD_HERO'
  | 'TOLLYWOOD_HEROINE'
  | 'ANIMATED_CHARACTER';

export type RoomStatusType =
  | 'WAITING'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'ABANDONED';

export type MatchStatusType =
  | 'WAITING'
  | 'IN_PROGRESS'
  | 'PENDING_COLLECTION'
  | 'COMPLETED';

export type CardStatusType = 'IN_PACK' | 'ON_BENCH' | 'COLLECTED' | 'DISCARDED';

export interface CardDetails {
  id: string;
  cardCode: string;
  characterId: string;
  characterName: string;
  category: CardCategoryType;
  tagline: string;
  imageUrl: string;
}

export interface BenchCardView {
  playerCardId: string;
  cardId: string;
  cardCode: string;
  characterId: string;
  characterName: string;
  category: CardCategoryType;
  tagline: string;
  imageUrl: string;
  position: number;
  benchOrder: number;
}

export interface SharedBenchCardView extends BenchCardView {
  playerId: string;
  playerNumber: 1 | 2;
  playerName: string;
}

export interface PlayerStateView {
  id: string;
  playerNumber: 1 | 2;
  playerName: string;
  connected: boolean;
  remainingPackCount: number;
  totalCount: number;
  lostCount: number;
  earnedCount: number;
  collectedCount: number;
  benchCards: BenchCardView[];
  benchCard: BenchCardView | null;
}

export interface PendingMatchView {
  winnerPlayerId: string;
  winnerPlayerNumber: 1 | 2;
  winnerName: string;
  loserPlayerId: string;
  loserPlayerNumber: 1 | 2;
  loserName: string;
  characterId: string;
  characterName: string;
  imageUrl: string;
  actorCard: BenchCardView | null;
  opponentCard: BenchCardView | null;
  opponentPileCount: number;
  winnerPileCount: number;
}

export interface LastMatchEventView {
  winnerPlayerId: string;
  winnerPlayerNumber: 1 | 2;
  winnerName: string;
  characterId: string;
  characterName: string;
  imageUrl: string;
  collectedCardsAwarded: number;
  returnedOwnCardsCount: number;
}

export interface AuthoritativeGameState {
  roomId: string;
  roomCode: string;
  roomStatus: RoomStatusType;
  matchId: string | null;
  matchStatus: MatchStatusType;
  currentTurn: 1 | 2;
  turnNumber: number;
  connectedPlayerCount: number;
  totalPlayerCount: number;
  winnerId: string | null;
  lastActionMessage: string | null;
  pendingMatch: PendingMatchView | null;
  lastMatchEvent: LastMatchEventView | null;
  sharedBenchCards: SharedBenchCardView[];
  players: PlayerStateView[];
}

export interface EngineCardItem {
  playerCardId: string;
  playerId: string;
  cardId: string;
  characterId: string;
  characterName: string;
  category: CardCategoryType;
  tagline: string;
  imageUrl: string;
  position: number;
  benchOrder: number | null;
  status: CardStatusType;
}

export interface EngineDrawInput {
  matchStatus: MatchStatusType;
  currentTurn: 1 | 2;
  turnNumber: number;
  actingPlayer: {
    id: string;
    playerNumber: 1 | 2;
    playerName: string;
    remainingPackCount: number;
    earnedCount: number;
    benchCards: EngineCardItem[];
    nextPackCard: EngineCardItem | null;
  };
  opponentPlayer: {
    id: string;
    playerNumber: 1 | 2;
    playerName: string;
    remainingPackCount: number;
    earnedCount: number;
    benchCards: EngineCardItem[];
  };
}

export interface EngineDrawOutcome {
  drawnCard: EngineCardItem;
  assignedBenchOrder: number;
  isMatch: boolean;
  matchedCharacterId: string | null;
  matchedCharacterName: string | null;
  matchedImageUrl: string | null;
  matchedOpponentCardId: string | null;
  roundWinnerId: string | null;
  roundWinnerNumber: 1 | 2 | null;
  nextTurn: 1 | 2;
  nextTurnNumber: number;
  nextMatchStatus: MatchStatusType;
  overallWinnerId: string | null;
  actionMessage: string;
}

export interface EngineCollectInput {
  matchStatus: MatchStatusType;
  currentTurn: 1 | 2;
  turnNumber: number;
  pendingWinnerId: string | null;
  actingPlayer: {
    id: string;
    playerNumber: 1 | 2;
    playerName: string;
    remainingPackCount: number;
    earnedCount: number;
    benchCards: EngineCardItem[];
  };
  opponentPlayer: {
    id: string;
    playerNumber: 1 | 2;
    playerName: string;
    remainingPackCount: number;
    earnedCount: number;
    benchCards: EngineCardItem[];
  };
}

export interface EngineCollectOutcome {
  winnerId: string;
  winnerNumber: 1 | 2;
  opponentCollectedCardIds: string[];
  winnerReturnedCardIds: string[];
  earnedCountAwarded: number;
  returnedOwnCardsCount: number;
  nextTurn: 1 | 2;
  nextTurnNumber: number;
  nextMatchStatus: MatchStatusType;
  overallWinnerId: string | null;
  actionMessage: string;
}
