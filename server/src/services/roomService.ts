import { randomUUID } from 'crypto';
import { MatchStatus, RoomStatus } from '@prisma/client';
import { GAME_RULES } from '../game/rules';
import { AuthoritativeGameState } from '../game/types';
import { prisma } from '../prisma/client';
import {
  ForbiddenError,
  InvalidActionError,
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
import { assertMinimumCardsToPlay } from './accountService';
import { closeVoiceRoom, removeVoiceParticipant } from './voiceService';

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
  await assertMinimumCardsToPlay(prisma, params.userId);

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
      if (
        existingPlayer.userId &&
        params.userId &&
        existingPlayer.userId !== params.userId
      ) {
        throw new ForbiddenError(
          'This room session belongs to another user account.',
          'NOT_ROOM_MEMBER'
        );
      }

      if (freshRoom.status === RoomStatus.WAITING) {
        await assertMinimumCardsToPlay(tx, existingPlayer.userId ?? params.userId);
      }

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

    // Prevent the same permanent User account from joining the same room from a different tab/device/session
    const sameUserInRoom = params.userId
      ? freshRoom.players.find((p) => p.userId === params.userId)
      : undefined;

    if (sameUserInRoom) {
      throw new InvalidActionError(
        'You cannot play against yourself. Ask another player to join your room.',
        'SELF_PLAY_NOT_ALLOWED'
      );
    }

    if (freshRoom.status === RoomStatus.COMPLETED) {
      throw new RoomUnavailableError(
        'This room is no longer available because the match has ended.'
      );
    }

    if (freshRoom.players.length >= GAME_RULES.MAX_PLAYERS_PER_ROOM) {
      throw new RoomFullError('This room is already full.');
    }

    await assertMinimumCardsToPlay(tx, params.userId);

    const player1 = freshRoom.players[0];
    if (!player1) {
      throw new RoomUnavailableError('Room state is invalid.');
    }

    if (player1.userId && params.userId && player1.userId === params.userId) {
      throw new InvalidActionError(
        'You cannot play against yourself. Ask another player to join your room.',
        'SELF_PLAY_NOT_ALLOWED'
      );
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

export interface LeaveRoomResult {
  roomCode: string;
  roomId: string;
  playerId: string;
  playerNumber: 1 | 2;
  playerName: string;
  roomClosed: boolean;
  gameState: AuthoritativeGameState;
}

export async function leaveOrCloseRoom(params: {
  roomCode: string;
  userId?: string | null;
  sessionToken?: string;
  closeRoom?: boolean;
}): Promise<LeaveRoomResult> {
  if (!params.roomCode || !isValidRoomCodeFormat(params.roomCode)) {
    throw new ValidationError(
      'Invalid room code format.',
      'INVALID_ROOM_CODE'
    );
  }

  const normalizedCode = normalizeRoomCode(params.roomCode);

  const txResult = await prisma.$transaction(async (tx) => {
    const room = await tx.gameRoom.findUnique({
      where: { roomCode: normalizedCode },
      select: { id: true },
    });

    if (!room) {
      throw new NotFoundError('Room does not exist.', 'ROOM_NOT_FOUND');
    }

    await tx.$executeRaw`SELECT id FROM "GameRoom" WHERE id = ${room.id} FOR UPDATE`;

    const freshRoom = await tx.gameRoom.findUnique({
      where: { id: room.id },
      include: {
        players: { orderBy: { playerNumber: 'asc' } },
        match: true,
      },
    });

    if (!freshRoom) {
      throw new NotFoundError('Room does not exist.', 'ROOM_NOT_FOUND');
    }

    const trimmedSession = params.sessionToken?.trim();
    const actingPlayer = trimmedSession
      ? freshRoom.players.find((p) => p.sessionToken === trimmedSession)
      : freshRoom.players.find((p) => params.userId && p.userId === params.userId);

    if (!actingPlayer) {
      throw new ForbiddenError(
        'You are not a member of this game room.',
        'NOT_ROOM_MEMBER'
      );
    }

    if (
      actingPlayer.userId &&
      params.userId &&
      actingPlayer.userId !== params.userId
    ) {
      throw new ForbiddenError(
        'You are not authorized for this player seat.',
        'NOT_ROOM_MEMBER'
      );
    }

    if (params.closeRoom && actingPlayer.playerNumber !== 1) {
      throw new ForbiddenError(
        'Only the room host can close the room for all players.',
        'HOST_ONLY'
      );
    }

    await tx.gamePlayer.update({
      where: { id: actingPlayer.id },
      data: {
        connected: false,
        socketId: null,
        lastSeenAt: new Date(),
      },
    });

    const shouldCloseRoom =
      freshRoom.status !== RoomStatus.ABANDONED &&
      freshRoom.status !== RoomStatus.COMPLETED &&
      Boolean(
        params.closeRoom ||
          (actingPlayer.playerNumber === 1 &&
            freshRoom.status === RoomStatus.WAITING)
      );

    if (shouldCloseRoom) {
      await tx.gameRoom.update({
        where: { id: freshRoom.id },
        data: { status: RoomStatus.ABANDONED },
      });

      if (freshRoom.match) {
        await tx.gameMatch.update({
          where: { id: freshRoom.match.id },
          data: {
            lastActionMessage: `${actingPlayer.playerName} closed the room.`,
          },
        });
      }
    }

    const gameState = await buildAuthoritativeGameState(freshRoom.id, tx);

    return {
      roomCode: freshRoom.roomCode,
      roomId: freshRoom.id,
      playerId: actingPlayer.id,
      playerNumber: actingPlayer.playerNumber as 1 | 2,
      playerName: actingPlayer.playerName,
      roomClosed:
        shouldCloseRoom ||
        freshRoom.status === RoomStatus.ABANDONED ||
        freshRoom.status === RoomStatus.COMPLETED,
      gameState,
    };
  });

  if (txResult.roomClosed) {
    await closeVoiceRoom(txResult.roomCode, txResult.roomId);
  } else {
    await removeVoiceParticipant(
      txResult.roomCode,
      txResult.roomId,
      txResult.playerId
    );
  }

  return txResult;
}
