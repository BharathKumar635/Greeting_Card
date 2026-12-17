import { NextFunction, Request, Response } from 'express';
import { Server as SocketIOServer } from 'socket.io';
import { z } from 'zod';
import {
  createRoom,
  getRoomState,
  joinOrReconnectRoom,
  leaveOrCloseRoom,
} from '../services/roomService';

const createRoomSchema = z.object({
  playerName: z.string().trim().max(24).optional(),
  sessionToken: z.string().trim().min(1).optional(),
});

const joinRoomSchema = z.object({
  roomCode: z.string().trim().min(1, 'Room code is required.'),
  playerName: z.string().trim().max(24).optional(),
  sessionToken: z.string().trim().min(1).optional(),
});

const leaveRoomSchema = z.object({
  sessionToken: z.string().trim().min(1).optional(),
  closeRoom: z.boolean().optional(),
});

export async function handleCreateRoom(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = createRoomSchema.parse(req.body ?? {});
    const result = await createRoom({
      playerName: parsed.playerName || req.user?.name,
      sessionToken: parsed.sessionToken,
      userId: req.user?.id,
    });

    res.status(201).json({
      ok: true,
      data: {
        roomCode: result.roomCode,
        playerId: result.playerId,
        playerNumber: result.playerNumber,
        sessionToken: result.sessionToken,
        gameState: result.gameState,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function handleJoinRoom(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = joinRoomSchema.parse(req.body ?? {});
    const result = await joinOrReconnectRoom({
      roomCode: parsed.roomCode,
      playerName: parsed.playerName || req.user?.name,
      sessionToken: parsed.sessionToken,
      userId: req.user?.id,
    });

    const io = req.app.get('io') as SocketIOServer | undefined;
    if (io && result.justStartedGame) {
      const joinedPlayer = result.gameState.players.find(
        (p) => p.id === result.playerId
      );
      if (joinedPlayer) {
        io.to(result.roomCode).emit('player_joined', {
          roomCode: result.roomCode,
          playerId: joinedPlayer.id,
          playerNumber: joinedPlayer.playerNumber,
          playerName: joinedPlayer.playerName,
          connected: joinedPlayer.connected,
          gameState: result.gameState,
        });
      }
      io.to(result.roomCode).emit('game_started', {
        roomCode: result.roomCode,
        gameState: result.gameState,
      });
      io.to(result.roomCode).emit('game_state_updated', result.gameState);
    }

    res.status(200).json({
      ok: true,
      data: {
        roomCode: result.roomCode,
        playerId: result.playerId,
        playerNumber: result.playerNumber,
        sessionToken: result.sessionToken,
        isReconnection: result.isReconnection,
        gameState: result.gameState,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function handleGetRoom(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const roomCode = String(req.params.roomCode ?? '');
    const gameState = await getRoomState(roomCode);

    res.status(200).json({
      ok: true,
      data: {
        gameState,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function handleLeaveRoom(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const roomCode = String(req.params.roomCode ?? '');
    const parsed = leaveRoomSchema.parse(req.body ?? {});

    const result = await leaveOrCloseRoom({
      roomCode,
      userId: req.user?.id,
      sessionToken: parsed.sessionToken,
      closeRoom: parsed.closeRoom,
    });

    const io = req.app.get('io') as SocketIOServer | undefined;
    if (io) {
      if (result.roomClosed) {
        io.to(result.roomCode).emit('room_closed', {
          roomCode: result.roomCode,
          closedByPlayerId: result.playerId,
          closedByPlayerNumber: result.playerNumber,
          closedByName: result.playerName,
          gameState: result.gameState,
        });
      } else {
        io.to(result.roomCode).emit('player_left', {
          roomCode: result.roomCode,
          playerId: result.playerId,
          playerNumber: result.playerNumber,
          playerName: result.playerName,
          connected: false,
          gameState: result.gameState,
        });
      }
      io.to(result.roomCode).emit('game_state_updated', result.gameState);
    }

    res.status(200).json({
      ok: true,
      data: {
        roomCode: result.roomCode,
        roomClosed: result.roomClosed,
        gameState: result.gameState,
      },
    });
  } catch (err) {
    next(err);
  }
}
