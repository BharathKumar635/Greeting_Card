import { Server, Socket } from 'socket.io';
import { z } from 'zod';
import { formatErrorResponse } from '../middleware/errorHandler';
import { executeCollectMatch, executeDrawCard } from '../services/gameService';
import {
  createRoom,
  joinOrReconnectRoom,
  leaveOrCloseRoom,
  markPlayerDisconnectedBySocket,
} from '../services/roomService';
import { RoomJoinedAck } from '../types/socket';

const createRoomSocketSchema = z.object({
  playerName: z.string().trim().max(24).optional(),
  sessionToken: z.string().trim().min(1).optional(),
});

const joinRoomSocketSchema = z.object({
  roomCode: z.string().trim().min(1, 'Room code is required.'),
  playerName: z.string().trim().max(24).optional(),
  sessionToken: z.string().trim().min(1).optional(),
});

const playerActionSocketSchema = z.object({
  roomCode: z.string().trim().min(1, 'Room code is required.'),
  sessionToken: z.string().trim().min(1, 'Session token is required.'),
});

const leaveRoomSocketSchema = z.object({
  roomCode: z.string().trim().min(1, 'Room code is required.'),
  sessionToken: z.string().trim().min(1).optional(),
  closeRoom: z.boolean().optional(),
});

function emitSocketError(
  socket: Socket,
  error: unknown,
  ack?: (res: RoomJoinedAck) => void
): void {
  const formatted = formatErrorResponse(error);
  const payload = {
    code: formatted.code,
    message: formatted.message,
  };

  socket.emit('room_error', payload);
  if (typeof ack === 'function') {
    ack({ ok: false, error: payload });
  }
}

export function registerSocketHandlers(io: Server, socket: Socket): void {
  socket.on(
    'create_room',
    async (rawPayload: unknown, ack?: (res: RoomJoinedAck) => void) => {
      try {
        const parsed = createRoomSocketSchema.parse(rawPayload ?? {});
        const result = await createRoom({
          playerName: parsed.playerName || socket.data.user?.name,
          sessionToken: parsed.sessionToken,
          userId: socket.data.user?.id,
          socketId: socket.id,
        });

        await socket.join(result.roomCode);

        const response: RoomJoinedAck = {
          ok: true,
          roomCode: result.roomCode,
          playerId: result.playerId,
          playerNumber: result.playerNumber,
          sessionToken: result.sessionToken,
          gameState: result.gameState,
        };

        socket.emit('game_state_updated', result.gameState);
        if (typeof ack === 'function') {
          ack(response);
        }
      } catch (err) {
        emitSocketError(socket, err, ack);
      }
    }
  );

  socket.on(
    'join_room',
    async (rawPayload: unknown, ack?: (res: RoomJoinedAck) => void) => {
      try {
        const parsed = joinRoomSocketSchema.parse(rawPayload ?? {});
        const result = await joinOrReconnectRoom({
          roomCode: parsed.roomCode,
          playerName: parsed.playerName || socket.data.user?.name,
          sessionToken: parsed.sessionToken,
          userId: socket.data.user?.id,
          socketId: socket.id,
        });

        await socket.join(result.roomCode);

        const actingPlayer = result.gameState.players.find(
          (p) => p.id === result.playerId
        );

        if (result.justStartedGame) {
          if (actingPlayer) {
            io.to(result.roomCode).emit('player_joined', {
              roomCode: result.roomCode,
              playerId: actingPlayer.id,
              playerNumber: actingPlayer.playerNumber,
              playerName: actingPlayer.playerName,
              connected: true,
              gameState: result.gameState,
            });
          }
          io.to(result.roomCode).emit('game_started', {
            roomCode: result.roomCode,
            gameState: result.gameState,
          });
        } else if (result.isReconnection && actingPlayer) {
          socket.to(result.roomCode).emit('player_reconnected', {
            roomCode: result.roomCode,
            playerId: actingPlayer.id,
            playerNumber: actingPlayer.playerNumber,
            playerName: actingPlayer.playerName,
            connected: true,
            gameState: result.gameState,
          });
        }

        io.to(result.roomCode).emit('game_state_updated', result.gameState);

        const response: RoomJoinedAck = {
          ok: true,
          roomCode: result.roomCode,
          playerId: result.playerId,
          playerNumber: result.playerNumber,
          sessionToken: result.sessionToken,
          gameState: result.gameState,
        };

        if (typeof ack === 'function') {
          ack(response);
        }
      } catch (err) {
        emitSocketError(socket, err, ack);
      }
    }
  );

  socket.on(
    'draw_card',
    async (
      rawPayload: unknown,
      ack?: (res: { ok: boolean; error?: { code: string; message: string } }) => void
    ) => {
      try {
        const parsed = playerActionSocketSchema.parse(rawPayload ?? {});
        const result = await executeDrawCard({
          roomCode: parsed.roomCode,
          sessionToken: parsed.sessionToken,
        });

        io.to(result.gameState.roomCode).emit('card_drawn', {
          roomCode: result.gameState.roomCode,
          actingPlayerId: result.actingPlayerId,
          actingPlayerNumber: result.actingPlayerNumber,
          drawnCard: result.drawnBenchCard,
          gameState: result.gameState,
        });

        if (result.outcome.isMatch && result.gameState.pendingMatch) {
          io.to(result.gameState.roomCode).emit('match_detected', {
            roomCode: result.gameState.roomCode,
            pendingMatch: result.gameState.pendingMatch,
            gameState: result.gameState,
          });
        } else {
          io.to(result.gameState.roomCode).emit('turn_changed', {
            roomCode: result.gameState.roomCode,
            currentTurn: result.gameState.currentTurn,
            turnNumber: result.gameState.turnNumber,
          });
        }

        io.to(result.gameState.roomCode).emit(
          'game_state_updated',
          result.gameState
        );

        if (typeof ack === 'function') {
          ack({ ok: true });
        }
      } catch (err) {
        const formatted = formatErrorResponse(err);
        const payload = {
          code: formatted.code,
          message: formatted.message,
        };
        socket.emit('room_error', payload);
        if (typeof ack === 'function') {
          ack({ ok: false, error: payload });
        }
      }
    }
  );

  socket.on(
    'collect_match',
    async (
      rawPayload: unknown,
      ack?: (res: { ok: boolean; error?: { code: string; message: string } }) => void
    ) => {
      try {
        const parsed = playerActionSocketSchema.parse(rawPayload ?? {});
        const result = await executeCollectMatch({
          roomCode: parsed.roomCode,
          sessionToken: parsed.sessionToken,
        });

        io.to(result.gameState.roomCode).emit('cards_collected', {
          roomCode: result.gameState.roomCode,
          winnerPlayerId: result.outcome.winnerId,
          winnerPlayerNumber: result.outcome.winnerNumber,
          collectedCountAwarded: result.outcome.earnedCountAwarded,
          returnedOwnCardsCount: result.outcome.returnedOwnCardsCount,
          match: result.matchEvent,
          gameState: result.gameState,
        });

        io.to(result.gameState.roomCode).emit('turn_changed', {
          roomCode: result.gameState.roomCode,
          currentTurn: result.gameState.currentTurn,
          turnNumber: result.gameState.turnNumber,
        });

        io.to(result.gameState.roomCode).emit(
          'game_state_updated',
          result.gameState
        );

        if (typeof ack === 'function') {
          ack({ ok: true });
        }
      } catch (err) {
        const formatted = formatErrorResponse(err);
        const payload = {
          code: formatted.code,
          message: formatted.message,
        };
        socket.emit('room_error', payload);
        if (typeof ack === 'function') {
          ack({ ok: false, error: payload });
        }
      }
    }
  );

  socket.on(
    'leave_room',
    async (
      rawPayload: unknown,
      ack?: (res: { ok: boolean; roomClosed?: boolean; error?: { code: string; message: string } }) => void
    ) => {
      try {
        const parsed = leaveRoomSocketSchema.parse(rawPayload ?? {});
        const result = await leaveOrCloseRoom({
          roomCode: parsed.roomCode,
          userId: socket.data.user?.id,
          sessionToken: parsed.sessionToken,
          closeRoom: parsed.closeRoom,
        });

        await socket.leave(result.roomCode);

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

        if (typeof ack === 'function') {
          ack({ ok: true, roomClosed: result.roomClosed });
        }
      } catch (err) {
        const formatted = formatErrorResponse(err);
        const payload = {
          code: formatted.code,
          message: formatted.message,
        };
        socket.emit('room_error', payload);
        if (typeof ack === 'function') {
          ack({ ok: false, error: payload });
        }
      }
    }
  );

  socket.on('disconnect', async () => {
    try {
      const disconnected = await markPlayerDisconnectedBySocket(socket.id);
      if (!disconnected) {
        return;
      }

      io.to(disconnected.roomCode).emit('player_disconnected', {
        roomCode: disconnected.roomCode,
        playerId: disconnected.playerId,
        playerNumber: disconnected.playerNumber,
        playerName: disconnected.playerName,
        connected: false,
        gameState: disconnected.gameState,
      });

      io.to(disconnected.roomCode).emit(
        'game_state_updated',
        disconnected.gameState
      );
    } catch (err) {
      console.error('[Socket disconnect error]', err);
    }
  });
}
