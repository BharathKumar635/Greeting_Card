import { createServer, Server as HttpServer } from 'http';
import { AddressInfo } from 'net';
import { io as ioc, Socket as ClientSocket } from 'socket.io-client';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { AuthoritativeGameState } from '../src/game/types';
import { prisma } from '../src/prisma/client';
import { setEmailSenderForTests } from '../src/services/emailService';
import { createSocketServer } from '../src/socket/socketServer';

function waitForEvent<T>(socket: ClientSocket, event: string): Promise<T> {
  return new Promise((resolve) => {
    socket.once(event, (data: T) => resolve(data));
  });
}

async function createVerifiedPlayerSession(
  baseUrl: string,
  name: string,
  email: string
): Promise<{ cookieHeader: string; userId: string }> {
  let verificationToken = '';
  setEmailSenderForTests(async (msg) => {
    const m = msg.text.match(/token=([a-f0-9]+)/i);
    if (m) verificationToken = m[1];
    return { id: 'integration-test-email-id' };
  });

  const password = 'PlayerPassword1!';
  const regRes = await request(baseUrl).post('/api/auth/register').send({
    name,
    email,
    password,
    confirmPassword: password,
  });
  expect(regRes.status).toBe(201);

  const verifyRes = await request(baseUrl).get(
    `/api/auth/verify-email?token=${verificationToken}`
  );
  expect(verifyRes.status).toBe(200);

  const loginRes = await request(baseUrl)
    .post('/api/auth/login')
    .send({ email, password });
  expect(loginRes.status).toBe(200);

  const rawCookie = loginRes.headers['set-cookie']?.[0] || '';
  const cookieHeader = rawCookie.split(';')[0];
  return { cookieHeader, userId: loginRes.body.data.user.id };
}

describe('Multiplayer Room, Accumulated Playing Piles, Match Found Popup, GET & Reconnection Integration', () => {
  let httpServer: HttpServer;
  let baseUrl: string;
  const createdRoomCodes: string[] = [];
  const createdEmails: string[] = [];
  let p1Cookie = '';
  let p2Cookie = '';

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

    const ts = Date.now();
    const email1 = `mp-p1-${ts}@example.com`;
    const email2 = `mp-p2-${ts}@example.com`;
    createdEmails.push(email1, email2);

    p1Cookie = (await createVerifiedPlayerSession(baseUrl, 'Player 1', email1))
      .cookieHeader;
    p2Cookie = (await createVerifiedPlayerSession(baseUrl, 'Player 2', email2))
      .cookieHeader;
  });

  afterAll(async () => {
    setEmailSenderForTests(null);
    for (const code of createdRoomCodes) {
      await prisma.gameRoom.deleteMany({ where: { roomCode: code } });
    }
    if (createdEmails.length > 0) {
      await prisma.user.deleteMany({
        where: { email: { in: createdEmails } },
      });
    }
    await new Promise<void>((resolve) => httpServer.close(() => resolve()));
    await prisma.$disconnect();
  });

  it('validates room creation, invalid/full room errors, accumulated piles in order, and out-of-turn blocking', async () => {
    const createRes = await request(baseUrl)
      .post('/api/rooms')
      .set('Cookie', p1Cookie)
      .send({ playerName: 'Player 1', sessionToken: 'test-token-p1' });

    expect(createRes.status).toBe(201);
    const roomCode: string = createRes.body.data.roomCode;
    createdRoomCodes.push(roomCode);

    const invalidFormatRes = await request(baseUrl)
      .post('/api/rooms/join')
      .set('Cookie', p2Cookie)
      .send({ roomCode: 'BAD!', sessionToken: 'test-token-p2' });
    expect(invalidFormatRes.status).toBe(400);

    const missingRoomRes = await request(baseUrl)
      .post('/api/rooms/join')
      .set('Cookie', p2Cookie)
      .send({ roomCode: 'ZZZZ99', sessionToken: 'test-token-p2' });
    expect(missingRoomRes.status).toBe(404);

    const socketA = ioc(baseUrl, {
      transports: ['websocket'],
      extraHeaders: { cookie: p1Cookie },
    });
    await new Promise<void>((resolve) => socketA.on('connect', () => resolve()));
    await new Promise<void>((r) =>
      socketA.emit('join_room', { roomCode, sessionToken: 'test-token-p1' }, () => r())
    );

    const socketB = ioc(baseUrl, {
      transports: ['websocket'],
      extraHeaders: { cookie: p2Cookie },
    });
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
      .set('Cookie', p2Cookie)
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

    // Player A draws first card; both screens see it in shared stack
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
      .set('Cookie', p1Cookie)
      .send({ playerName: 'Player 1', sessionToken: 'get-p1' });
    const roomCode: string = createRes.body.data.roomCode;
    createdRoomCodes.push(roomCode);

    const socketA = ioc(baseUrl, {
      transports: ['websocket'],
      extraHeaders: { cookie: p1Cookie },
    });
    const socketB = ioc(baseUrl, {
      transports: ['websocket'],
      extraHeaders: { cookie: p2Cookie },
    });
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

    await new Promise<void>((r) =>
      socketA.emit('draw_card', { roomCode, sessionToken: 'get-p1' }, () => r())
    );
    await new Promise<void>((r) =>
      socketB.emit('draw_card', { roomCode, sessionToken: 'get-p2' }, () => r())
    );
    await new Promise<void>((r) =>
      socketA.emit('draw_card', { roomCode, sessionToken: 'get-p1' }, () => r())
    );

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

    const drawWhilePendingAck = await new Promise<{ ok: boolean; error?: { code: string } }>(
      (r) => socketA.emit('draw_card', { roomCode, sessionToken: 'get-p1' }, r)
    );
    expect(drawWhilePendingAck.ok).toBe(false);
    expect(drawWhilePendingAck.error?.code).toBe('MATCH_PENDING_COLLECTION');

    const loserGetAck = await new Promise<{ ok: boolean; error?: { code: string } }>(
      (r) => socketA.emit('collect_match', { roomCode, sessionToken: 'get-p1' }, r)
    );
    expect(loserGetAck.ok).toBe(false);
    expect(loserGetAck.error?.code).toBe('NOT_ROUND_WINNER');

    socketB.disconnect();
    const socketBReconnected = ioc(baseUrl, {
      transports: ['websocket'],
      extraHeaders: { cookie: p2Cookie },
    });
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

    expect(collectedEv.gameState.players[0].totalCount).toBe(48);
    expect(collectedEv.gameState.players[0].lostCount).toBe(2);
    expect(collectedEv.gameState.players[0].earnedCount).toBe(0);
    expect(collectedEv.gameState.players[0].remainingPackCount).toBe(48);

    expect(collectedEv.gameState.players[1].totalCount).toBe(52);
    expect(collectedEv.gameState.players[1].lostCount).toBe(0);
    expect(collectedEv.gameState.players[1].earnedCount).toBe(2);
    expect(collectedEv.gameState.players[1].remainingPackCount).toBe(50);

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
