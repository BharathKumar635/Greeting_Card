import {
  AuthoritativeGameState,
  BenchCardView,
  LastMatchEventView,
  PendingMatchView,
} from '../game/types';

export interface SocketErrorPayload {
  code: string;
  message: string;
}

export interface CreateRoomPayload {
  playerName?: string;
  sessionToken?: string;
}

export interface JoinRoomPayload {
  roomCode: string;
  playerName?: string;
  sessionToken?: string;
}

export interface DrawCardPayload {
  roomCode: string;
  sessionToken: string;
}

export interface CollectMatchPayload {
  roomCode: string;
  sessionToken: string;
}

export interface ReconnectRoomPayload {
  roomCode: string;
  sessionToken: string;
}

export interface RoomJoinedAck {
  ok: boolean;
  roomCode?: string;
  playerId?: string;
  playerNumber?: 1 | 2;
  sessionToken?: string;
  gameState?: AuthoritativeGameState;
  error?: SocketErrorPayload;
}

export interface CardDrawnEventPayload {
  roomCode: string;
  actingPlayerId: string;
  actingPlayerNumber: 1 | 2;
  drawnCard: BenchCardView;
  gameState: AuthoritativeGameState;
}

export interface MatchDetectedEventPayload {
  roomCode: string;
  pendingMatch: PendingMatchView;
  gameState: AuthoritativeGameState;
}

export interface CardsCollectedEventPayload {
  roomCode: string;
  winnerPlayerId: string;
  winnerPlayerNumber: 1 | 2;
  collectedCountAwarded: number;
  returnedOwnCardsCount: number;
  match: LastMatchEventView;
  gameState: AuthoritativeGameState;
}

export interface TurnChangedEventPayload {
  roomCode: string;
  currentTurn: 1 | 2;
  turnNumber: number;
}

export interface PlayerConnectionEventPayload {
  roomCode: string;
  playerId: string;
  playerNumber: 1 | 2;
  playerName: string;
  connected: boolean;
  gameState: AuthoritativeGameState;
}

export interface LeaveRoomPayload {
  roomCode: string;
  sessionToken?: string;
  closeRoom?: boolean;
}

export interface RoomClosedEventPayload {
  roomCode: string;
  closedByPlayerId: string;
  closedByPlayerNumber: 1 | 2;
  closedByName: string;
  gameState: AuthoritativeGameState;
}
