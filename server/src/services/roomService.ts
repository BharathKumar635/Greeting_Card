import { randomUUID } from 'crypto';
import { MatchStatus, RoomStatus } from '@prisma/client';
import { GAME_RULES } from '../game/rules';
import { AuthoritativeGameState } from '../game/types';
import { prisma } from '../prisma/client';
import {
  NotFoundError,
  RoomFullError,
  RoomUnavailableError,
  ValidationError,
} from '../utils/errors';
import {
  generateRoomCode,
  isValidRoomCodeFormat,
  normalizeRoomCode,
} from '../utils/roomCode';
import {
  buildAuthoritativeGameState,
  initializeMatchCardsTx,
} from './gameService';

export interface RoomActionResult {
  roomCode: string;
  playerId: string;
  playerNumber: 1 | 2;
  sessionToken: string;
  isReconnection: boolean;
  justStartedGame: boolean;
  gameState: AuthoritativeGameState;
}

function sanitizePlayerName(
  rawName: string | undefined,
  fallback: string
): string {
  const trimmed = rawName?.trim();
  if (!trimmed) {
    return fallback;
  }
  return trimmed.slice(0, 24);
}

export async function createRoom(params: {
  playerName?: string;
  sessionToken?: string;
  userId?: string | null;
  socketId?: string | null;
}): Promise<RoomActionResult> {
  const sessionToken = params.sessionToken?.trim() || randomUUID();
  const playerName = sanitizePlayerName(params.playerName, 'Player 1');

  for (let attempt = 0; attempt < 6; attempt += 1) {
    const roomCode = generateRoomCode();
    const existing = await prisma.gameRoom.findUnique({
      where: { roomCode },
      select: { id: true },
    });
    if (existing) {
      continue;
    }

    const created = await prisma.$transaction(async (tx) => {
      const room = await tx.gameRoom.create({
        data: {
          roomCode,
          status: RoomStatus.WAITING,
        },
      });

      const player1 = await tx.gamePlayer.create({
        data: {
          roomId: room.id,
          userId: params.userId ?? null,
          playerNumber: 1,
          playerName,
          sessionToken,
          socketId: params.socketId ?? null,
          connected: Boolean(params.socketId),
        },
      });

      await tx.gameMatch.create({
        data: {
          roomId: room.id,
          currentTurn: GAME_RULES.STARTING_TURN,
          turnNumber: 1,
          status: MatchStatus.WAITING,
          lastActionMessage: 'Room created. Waiting for Player 2 to join...',
        },
      });

      const gameState = await buildAuthoritativeGameState(room.id, tx);
      return { room, player1, gameState };
    });

    return {
      roomCode: created.room.roomCode,
      playerId: created.player1.id,
      playerNumber: 1,
      sessionToken,
      isReconnection: false,
      justStartedGame: false,
      gameState: created.gameState,
    };
  }

  throw new Error('Failed to generate a unique room code. Please try again.');
}

export async function joinOrReconnectRoom(params: {
  roomCode: string;
  playerName?: string;
  sessionToken?: string;
  userId?: string | null;
  socketId?: string | null;
}): Promise<RoomActionResult> {
  if (!params.roomCode || !isValidRoomCodeFormat(params.roomCode)) {
    throw new ValidationError(
      'Invalid room code. Please enter a valid 6-character alphanumeric code.',
      'INVALID_ROOM_CODE'
    );
  }

  const normalizedCode = normalizeRoomCode(params.roomCode);
  const incomingToken = params.sessionToken?.trim() || randomUUID();

  return prisma.$transaction(async (tx) => {
    const room = await tx.gameRoom.findUnique({
      where: { roomCode: normalizedCode },
      include: {
        players: { orderBy: { playerNumber: 'asc' } },
        match: true,
      },
    });

    if (!room) {
      throw new NotFoundError(
        'Room does not exist. Please check the room code.',
        'ROOM_NOT_FOUND'
      );
    }

    // Lock room row so concurrent joins cannot both become Player 2.
    await tx.$executeRaw`SELECT id FROM "GameRoom" WHERE id = ${room.id} FOR UPDATE`;

    const freshRoom = await tx.gameRoom.findUnique({
      where: { id: room.id },
      include: {
        players: { orderBy: { playerNumber: 'asc' } },
        match: true,
      },
    });

    if (!freshRoom || !freshRoom.match) {
      throw new NotFoundError('Room does not exist.', 'ROOM_NOT_FOUND');
    }

    if (freshRoom.status === RoomStatus.ABANDONED) {
      throw new RoomUnavailableError('This room is no longer available.');
    }

    // Reconnection path for an existing player session in this room
    const existingPlayer = freshRoom.players.find(
      (p) => p.sessionToken === incomingToken
    );

    if (existingPlayer) {
      await tx.gamePlayer.update({
        where: { id: existingPlayer.id },
        data: {
          connected: params.socketId ? true : existingPlayer.connected,
          socketId: params.socketId ?? existingPlayer.socketId,
          lastSeenAt: new Date(),
        },
      });

      const gameState = await buildAuthoritativeGameState(freshRoom.id, tx);
      return {
        roomCode: freshRoom.roomCode,
        playerId: existingPlayer.id,
        playerNumber: existingPlayer.playerNumber as 1 | 2,
        sessionToken: existingPlayer.sessionToken,
        isReconnection: true,
        justStartedGame: false,
        gameState,
      };
    }

    if (freshRoom.status === RoomStatus.COMPLETED) {
      throw new RoomUnavailableError(
        'This room is no longer available because the match has ended.'
      );
    }

    if (freshRoom.players.length >= GAME_RULES.MAX_PLAYERS_PER_ROOM) {
      throw new RoomFullError('This room is already full.');
    }

    const player1 = freshRoom.players[0];
    if (!player1) {
      throw new RoomUnavailableError('Room state is invalid.');
    }

    const player2Name = sanitizePlayerName(params.playerName, 'Player 2');

    const player2 = await tx.gamePlayer.create({
      data: {
        roomId: freshRoom.id,
        userId: params.userId ?? null,
        playerNumber: 2,
        playerName: player2Name,
        sessionToken: incomingToken,
        socketId: params.socketId ?? null,
        connected: Boolean(params.socketId),
      },
    });

    await initializeMatchCardsTx(
      tx,
      freshRoom.match.id,
      player1.id,
      player2.id
    );

    await tx.gameRoom.update({
      where: { id: freshRoom.id },
      data: { status: RoomStatus.IN_PROGRESS },
    });

    await tx.gameMatch.update({
      where: { id: freshRoom.match.id },
      data: {
        status: MatchStatus.IN_PROGRESS,
        currentTurn: GAME_RULES.STARTING_TURN,
        turnNumber: 1,
        lastActionMessage: `${player2Name} joined! ${player1.playerName} starts the game.`,
      },
    });

    const gameState = await buildAuthoritativeGameState(freshRoom.id, tx);

    return {
      roomCode: freshRoom.roomCode,
      playerId: player2.id,
      playerNumber: 2,
      sessionToken: incomingToken,
      isReconnection: false,
      justStartedGame: true,
      gameState,
    };
  });
}

export async function getRoomState(
  roomCode: string
): Promise<AuthoritativeGameState> {
  if (!roomCode || !isValidRoomCodeFormat(roomCode)) {
    throw new ValidationError(
      'Invalid room code format.',
      'INVALID_ROOM_CODE'
    );
  }

  const normalizedCode = normalizeRoomCode(roomCode);
  const room = await prisma.gameRoom.findUnique({
    where: { roomCode: normalizedCode },
    select: { id: true },
  });

  if (!room) {
    throw new NotFoundError('Room does not exist.', 'ROOM_NOT_FOUND');
  }

  return buildAuthoritativeGameState(room.id);
}

export async function markPlayerDisconnectedBySocket(socketId: string): Promise<{
  roomCode: string;
  playerId: string;
  playerNumber: 1 | 2;
  playerName: string;
  gameState: AuthoritativeGameState;
} | null> {
  const player = await prisma.gamePlayer.findFirst({
    where: { socketId },
    include: { room: true },
  });

  if (!player || !player.room) {
    return null;
  }

  const updated = await prisma.gamePlayer.updateMany({
    where: { id: player.id },
    data: {
      connected: false,
      socketId: null,
      lastSeenAt: new Date(),
    },
  });

  if (updated.count === 0) {
    return null;
  }

  const gameState = await buildAuthoritativeGameState(player.roomId);

  return {
    roomCode: player.room.roomCode,
    playerId: player.id,
    playerNumber: player.playerNumber as 1 | 2,
    playerName: player.playerName,
    gameState,
  };
}
