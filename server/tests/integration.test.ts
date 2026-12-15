import { createServer, Server as HttpServer } from 'http';
import { AddressInfo } from 'net';
import { io as ioc, Socket as ClientSocket } from 'socket.io-client';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { AuthoritativeGameState } from '../src/game/types';
import { prisma } from '../src/prisma/client';
import { createSocketServer } from '../src/socket/socketServer';

function waitForEvent<T>(socket: ClientSocket, event: string): Promise<T> {
  return new Promise((resolve) => {
    socket.once(event, (data: T) => resolve(data));
  });
}

describe('Multiplayer Room, Accumulated Playing Piles, Match Found Popup, GET & Reconnection Integration', () => {
  let httpServer: HttpServer;
  let baseUrl: string;
  const createdRoomCodes: string[] = [];

  beforeAll(async () => {
    await prisma.$connect();
    const cardCount = await prisma.card.count();
    if (cardCount < 50) {
      throw new Error('Database must be seeded with 50 cards before running integration tests.');
    }

    const app = createApp('*');
    httpServer = createServer(app);
    const io = createSocketServer(httpServer, '*');
    app.set('io', io);

    await new Promise<void>((resolve) => {
      httpServer.listen(0, '127.0.0.1', () => resolve());
    });

    const addr = httpServer.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  afterAll(async () => {
    for (const code of createdRoomCodes) {
      await prisma.gameRoom.deleteMany({ where: { roomCode: code } });
    }
    await new Promise<void>((resolve) => httpServer.close(() => resolve()));
    await prisma.$disconnect();
  });

  it('validates room creation, invalid/full room errors, accumulated piles in order, and out-of-turn blocking', async () => {
    const createRes = await request(baseUrl)
      .post('/api/rooms')
      .send({ playerName: 'Player 1', sessionToken: 'test-token-p1' });

    expect(createRes.status).toBe(201);
    const roomCode: string = createRes.body.data.roomCode;
    createdRoomCodes.push(roomCode);

    const invalidFormatRes = await request(baseUrl)
      .post('/api/rooms/join')
      .send({ roomCode: 'BAD!', sessionToken: 'test-token-p2' });
    expect(invalidFormatRes.status).toBe(400);

    const missingRoomRes = await request(baseUrl)
      .post('/api/rooms/join')
      .send({ roomCode: 'ZZZZ99', sessionToken: 'test-token-p2' });
    expect(missingRoomRes.status).toBe(404);

    const socketA = ioc(baseUrl, { transports: ['websocket'] });
    await new Promise<void>((resolve) => socketA.on('connect', () => resolve()));
    await new Promise<void>((r) =>
      socketA.emit('join_room', { roomCode, sessionToken: 'test-token-p1' }, () => r())
    );

    const socketB = ioc(baseUrl, { transports: ['websocket'] });
    await new Promise<void>((resolve) => socketB.on('connect', () => resolve()));

    const gameStartedPromise = waitForEvent<{ gameState: AuthoritativeGameState }>(
      socketA,
      'game_started'
    );
    const ackB = await new Promise<{ ok: boolean; gameState: AuthoritativeGameState }>(
      (resolve) => {
        socketB.emit(
          'join_room',
          { roomCode, sessionToken: 'test-token-p2' },
          resolve
        );
      }
    );
    expect(ackB.ok).toBe(true);
    const startedEv = await gameStartedPromise;

    expect(startedEv.gameState.players[0].totalCount).toBe(50);
    expect(startedEv.gameState.players[0].lostCount).toBe(0);
    expect(startedEv.gameState.players[0].earnedCount).toBe(0);

    const thirdPlayerRes = await request(baseUrl)
      .post('/api/rooms/join')
      .send({ roomCode, sessionToken: 'test-token-p3' });
    expect(thirdPlayerRes.status).toBe(409);

    // Player B cannot draw during Player A's turn
    const outOfTurnAck = await new Promise<{ ok: boolean; error?: { code: string } }>(
      (resolve) => {
        socketB.emit(
          'draw_card',
          { roomCode, sessionToken: 'test-token-p2' },
          resolve
        );
      }
    );
    expect(outOfTurnAck.ok).toBe(false);
    expect(outOfTurnAck.error?.code).toBe('NOT_YOUR_TURN');

    // Player A draws first card; both screens see it in P1's playing pile
    const stateP1Promise = waitForEvent<AuthoritativeGameState>(
      socketB,
      'game_state_updated'
    );
    await new Promise<void>((r) =>
      socketA.emit('draw_card', { roomCode, sessionToken: 'test-token-p1' }, () => r())
    );
    const stateAfterP1 = await stateP1Promise;
    expect(stateAfterP1.players[0].benchCards).toHaveLength(1);
    expect(stateAfterP1.players[0].benchCards[0].benchOrder).toBe(1);
    expect(stateAfterP1.players[0].remainingPackCount).toBe(49);
    expect(stateAfterP1.players[0].totalCount).toBe(50);

    socketA.disconnect();
    socketB.disconnect();
  });

  it('triggers MATCH FOUND popup without removing cards, blocks loser GET & extra draws, preserves pending state across reconnect, and collects only on winner GET', async () => {
    const createRes = await request(baseUrl)
      .post('/api/rooms')
      .send({ playerName: 'Player 1', sessionToken: 'get-p1' });
    const roomCode: string = createRes.body.data.roomCode;
    createdRoomCodes.push(roomCode);

    const socketA = ioc(baseUrl, { transports: ['websocket'] });
    const socketB = ioc(baseUrl, { transports: ['websocket'] });
    await Promise.all([
      new Promise<void>((r) => socketA.on('connect', () => r())),
      new Promise<void>((r) => socketB.on('connect', () => r())),
    ]);

    await new Promise<void>((r) =>
      socketA.emit('join_room', { roomCode, sessionToken: 'get-p1' }, () => r())
    );
    const joinedB = await new Promise<{ ok: boolean; gameState: AuthoritativeGameState }>(
      (r) => socketB.emit('join_room', { roomCode, sessionToken: 'get-p2' }, r)
    );
    expect(joinedB.ok).toBe(true);

    // Force a deterministic guaranteed match on turn 4 (P1 plays 2 cards, P2 plays 2 cards where P2's 2nd matches P1's 2nd)
    const room = await prisma.gameRoom.findUnique({
      where: { roomCode },
      include: { players: { orderBy: { playerNumber: 'asc' } }, match: true },
    });
    const p1 = room!.players[0];
    const p2 = room!.players[1];
    const matchId = room!.match!.id;

    const prabhasCard = await prisma.card.findFirstOrThrow({ where: { characterId: 'prabhas' } });
    const samanthaCard = await prisma.card.findFirstOrThrow({ where: { characterId: 'samantha' } });
    const doraemonCard = await prisma.card.findFirstOrThrow({ where: { characterId: 'doraemon' } });

    await prisma.playerCard.update({
      where: { matchId_playerId_position: { matchId, playerId: p1.id, position: 0 } },
      data: { cardId: prabhasCard.id },
    });
    await prisma.playerCard.update({
      where: { matchId_playerId_position: { matchId, playerId: p2.id, position: 0 } },
      data: { cardId: doraemonCard.id },
    });
    await prisma.playerCard.update({
      where: { matchId_playerId_position: { matchId, playerId: p1.id, position: 1 } },
      data: { cardId: samanthaCard.id },
    });
    await prisma.playerCard.update({
      where: { matchId_playerId_position: { matchId, playerId: p2.id, position: 1 } },
      data: { cardId: samanthaCard.id },
    });

    // Turn 1: P1 plays Prabhas
    await new Promise<void>((r) =>
      socketA.emit('draw_card', { roomCode, sessionToken: 'get-p1' }, () => r())
    );
    // Turn 2: P2 plays Doraemon
    await new Promise<void>((r) =>
      socketB.emit('draw_card', { roomCode, sessionToken: 'get-p2' }, () => r())
    );
    // Turn 3: P1 plays Samantha (P1 pile: [Prabhas, Samantha])
    await new Promise<void>((r) =>
      socketA.emit('draw_card', { roomCode, sessionToken: 'get-p1' }, () => r())
    );

    // Turn 4: P2 plays Samantha -> MATCH FOUND!
    const matchDetectedP1 = waitForEvent<{ pendingMatch: { winnerPlayerId: string } }>(
      socketA,
      'match_detected'
    );
    const matchDetectedP2 = waitForEvent<{ pendingMatch: { winnerPlayerId: string } }>(
      socketB,
      'match_detected'
    );
    const stateOnMatchPromise = waitForEvent<AuthoritativeGameState>(
      socketA,
      'game_state_updated'
    );

    await new Promise<void>((r) =>
      socketB.emit('draw_card', { roomCode, sessionToken: 'get-p2' }, () => r())
    );

    const [evP1, evP2, stateOnMatch] = await Promise.all([
      matchDetectedP1,
      matchDetectedP2,
      stateOnMatchPromise,
    ]);

    expect(evP1.pendingMatch.winnerPlayerId).toBe(p2.id);
    expect(evP2.pendingMatch.winnerPlayerId).toBe(p2.id);
    expect(stateOnMatch.matchStatus).toBe('PENDING_COLLECTION');

    // Cards MUST remain visible in the shared central stack BEFORE GET is clicked!
    expect(stateOnMatch.sharedBenchCards).toHaveLength(4);
    expect(stateOnMatch.sharedBenchCards.map((c) => c.playerNumber)).toEqual([
      1, 2, 1, 2,
    ]);
    expect(stateOnMatch.sharedBenchCards.map((c) => c.benchOrder)).toEqual([
      1, 2, 3, 4,
    ]);
    expect(stateOnMatch.players[0].benchCards).toHaveLength(2);
    expect(stateOnMatch.players[1].benchCards).toHaveLength(2);
    expect(stateOnMatch.players[0].lostCount).toBe(0);
    expect(stateOnMatch.players[1].earnedCount).toBe(0);

    // Drawing cards while match is pending is rejected
    const drawWhilePendingAck = await new Promise<{ ok: boolean; error?: { code: string } }>(
      (r) => socketA.emit('draw_card', { roomCode, sessionToken: 'get-p1' }, r)
    );
    expect(drawWhilePendingAck.ok).toBe(false);
    expect(drawWhilePendingAck.error?.code).toBe('MATCH_PENDING_COLLECTION');

    // Losing player (P1) CANNOT click GET
    const loserGetAck = await new Promise<{ ok: boolean; error?: { code: string } }>(
      (r) => socketA.emit('collect_match', { roomCode, sessionToken: 'get-p1' }, r)
    );
    expect(loserGetAck.ok).toBe(false);
    expect(loserGetAck.error?.code).toBe('NOT_ROUND_WINNER');

    // Winner (P2) disconnects before clicking GET, then reconnects -> pendingMatch is preserved!
    socketB.disconnect();
    const socketBReconnected = ioc(baseUrl, { transports: ['websocket'] });
    await new Promise<void>((r) => socketBReconnected.on('connect', () => r()));

    const reconnectAck = await new Promise<{
      ok: boolean;
      gameState: AuthoritativeGameState;
    }>((r) =>
      socketBReconnected.emit('join_room', { roomCode, sessionToken: 'get-p2' }, r)
    );
    expect(reconnectAck.ok).toBe(true);
    expect(reconnectAck.gameState.matchStatus).toBe('PENDING_COLLECTION');
    expect(reconnectAck.gameState.pendingMatch?.winnerPlayerId).toBe(p2.id);

    // Winner (P2) clicks GET -> collects P1's 2 cards, returns P2's 2 cards to pack, clears piles
    const collectedPromise = waitForEvent<{
      collectedCountAwarded: number;
      returnedOwnCardsCount: number;
      gameState: AuthoritativeGameState;
    }>(socketA, 'cards_collected');

    const winnerGetAck = await new Promise<{ ok: boolean }>((r) =>
      socketBReconnected.emit('collect_match', { roomCode, sessionToken: 'get-p2' }, r)
    );
    expect(winnerGetAck.ok).toBe(true);

    const collectedEv = await collectedPromise;
    expect(collectedEv.collectedCountAwarded).toBe(2);
    expect(collectedEv.returnedOwnCardsCount).toBe(2);
    expect(collectedEv.gameState.matchStatus).toBe('IN_PROGRESS');
    expect(collectedEv.gameState.pendingMatch).toBeNull();
    expect(collectedEv.gameState.sharedBenchCards).toHaveLength(0);
    expect(collectedEv.gameState.players[0].benchCards).toHaveLength(0);
    expect(collectedEv.gameState.players[1].benchCards).toHaveLength(0);

    // Verify counts: P1 lost 2 (Total 48, Lost 2, Earned 0, Pack 48) | P2 earned 2 & got own 2 back in pack (Total 52, Lost 0, Earned 2, Pack 50)
    expect(collectedEv.gameState.players[0].totalCount).toBe(48);
    expect(collectedEv.gameState.players[0].lostCount).toBe(2);
    expect(collectedEv.gameState.players[0].earnedCount).toBe(0);
    expect(collectedEv.gameState.players[0].remainingPackCount).toBe(48);

    expect(collectedEv.gameState.players[1].totalCount).toBe(52);
    expect(collectedEv.gameState.players[1].lostCount).toBe(0);
    expect(collectedEv.gameState.players[1].earnedCount).toBe(2);
    expect(collectedEv.gameState.players[1].remainingPackCount).toBe(50);

    // Duplicate GET is rejected safely
    const duplicateGetAck = await new Promise<{ ok: boolean; error?: { code: string } }>(
      (r) =>
        socketBReconnected.emit(
          'collect_match',
          { roomCode, sessionToken: 'get-p2' },
          r
        )
    );
    expect(duplicateGetAck.ok).toBe(false);
    expect(duplicateGetAck.error?.code).toBe('NO_PENDING_MATCH');

    const totalCardsInMatch = await prisma.playerCard.count({
      where: { matchId },
    });
    expect(totalCardsInMatch).toBe(100);

    socketA.disconnect();
    socketBReconnected.disconnect();
  });
});
