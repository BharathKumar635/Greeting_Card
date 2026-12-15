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

export interface RoomSessionCredentials {
  roomCode: string;
  playerId: string;
  playerNumber: 1 | 2;
  sessionToken: string;
}

export interface ApiErrorResponse {
  ok: false;
  error: {
    code: string;
    message: string;
  };
}
