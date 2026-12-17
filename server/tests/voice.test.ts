import { createServer, Server as HttpServer } from 'http';
import { AddressInfo } from 'net';
import { TokenVerifier } from 'livekit-server-sdk';
import { io as ioc, Socket as ClientSocket } from 'socket.io-client';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { seedCards } from '../prisma/seed';
import { createApp } from '../src/app';
import { prisma } from '../src/prisma/client';
import { createSocketServer } from '../src/socket/socketServer';

function waitForEvent<T>(socket: ClientSocket, event: string): Promise<T> {
  return new Promise((resolve) => {
    socket.once(event, (data: T) => resolve(data));
  });
}

async function createAuthedUser(
  baseUrl: string,
  name: string,
  email: string
): Promise<{ cookieHeader: string; userId: string }> {
  const password = 'VoiceTestPassword1!';
  const regRes = await request(baseUrl).post('/api/auth/register').send({
    name,
    email,
    password,
  });
  expect(regRes.status).toBe(201);

  const loginRes = await request(baseUrl)
    .post('/api/auth/login')
    .send({ email, password });
  expect(loginRes.status).toBe(200);

  const rawCookie = loginRes.headers['set-cookie']?.[0] || '';
  return {
    cookieHeader: rawCookie.split(';')[0],
    userId: loginRes.body.data.user.id,
  };
}

describe('LiveKit Voice Chat Token Security & Room Lifecycle Synchronization', () => {
  let httpServer: HttpServer;
  let baseUrl: string;
  const createdRoomCodes: string[] = [];
  const createdEmails: string[] = [];

  let p1Cookie = '';
  let p2Cookie = '';
  let outsiderCookie = '';

  const TEST_LIVEKIT_URL = 'wss://test-greeting-card.livekit.cloud';
  const TEST_LIVEKIT_KEY = 'devkey_greeting_card_test';
  const TEST_LIVEKIT_SECRET = 'super_secret_livekit_signing_key_at_least_32_chars';

  beforeAll(async () => {
    await prisma.$connect();
    await seedCards();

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
    const email1 = `voice-p1-${ts}@example.com`;
    const email2 = `voice-p2-${ts}@example.com`;
    const email3 = `voice-p3-${ts}@example.com`;
    createdEmails.push(email1, email2, email3);

    p1Cookie = (await createAuthedUser(baseUrl, 'Host Hero', email1)).cookieHeader;
    p2Cookie = (await createAuthedUser(baseUrl, 'Guest Hero', email2)).cookieHeader;
    outsiderCookie = (await createAuthedUser(baseUrl, 'Outsider', email3))
      .cookieHeader;
  });

  beforeEach(() => {
    process.env.LIVEKIT_URL = TEST_LIVEKIT_URL;
    process.env.LIVEKIT_API_KEY = TEST_LIVEKIT_KEY;
    process.env.LIVEKIT_API_SECRET = TEST_LIVEKIT_SECRET;
  });

  afterAll(async () => {
    delete process.env.LIVEKIT_URL;
    delete process.env.LIVEKIT_API_KEY;
    delete process.env.LIVEKIT_API_SECRET;

    for (const code of createdRoomCodes) {
      await prisma.gameRoom.deleteMany({ where: { roomCode: code } });
    }
    if (createdEmails.length > 0) {
      await prisma.user.deleteMany({
        where: { email: { in: createdEmails } },
      });
    }
    if (httpServer) {
      await new Promise<void>((resolve) => httpServer.close(() => resolve()));
    }
    await prisma.$disconnect();
  });

  it('rejects unauthenticated requests, unconfigured server env, and unauthorized room non-members', async () => {
    const createRes = await request(baseUrl)
      .post('/api/rooms')
      .set('Cookie', p1Cookie)
      .send({ playerName: 'Host Hero', sessionToken: 'voice-sec-p1' });
    expect(createRes.status).toBe(201);
    const roomCode: string = createRes.body.data.roomCode;
    createdRoomCodes.push(roomCode);

    // 1. Unauthenticated request blocked
    const unauthRes = await request(baseUrl)
      .post('/api/voice/token')
      .send({ roomCode });
    expect(unauthRes.status).toBe(401);

    // 2. Non-member cannot obtain token for an existing active room
    const outsiderRes = await request(baseUrl)
      .post('/api/voice/token')
      .set('Cookie', outsiderCookie)
      .send({ roomCode });
    expect(outsiderRes.status).toBe(403);
    expect(outsiderRes.body.error.code).toBe('NOT_ROOM_MEMBER');

    // 3. Spoofed sessionToken belonging to Player 1 rejected for Outsider
    const spoofRes = await request(baseUrl)
      .post('/api/voice/token')
      .set('Cookie', outsiderCookie)
      .send({ roomCode, sessionToken: 'voice-sec-p1' });
    expect(spoofRes.status).toBe(403);

    // 4. Invalid room format & missing room rejected
    const invalidRes = await request(baseUrl)
      .post('/api/voice/token')
      .set('Cookie', p1Cookie)
      .send({ roomCode: 'BAD!' });
    expect(invalidRes.status).toBe(400);

    const missingRes = await request(baseUrl)
      .post('/api/voice/token')
      .set('Cookie', p1Cookie)
      .send({ roomCode: 'ZZZZ88' });
    expect(missingRes.status).toBe(404);

    // 5. Missing LiveKit credentials returns 503 cleanly without exposing secrets
    delete process.env.LIVEKIT_API_SECRET;
    const unconfiguredRes = await request(baseUrl)
      .post('/api/voice/token')
      .set('Cookie', p1Cookie)
      .send({ roomCode, sessionToken: 'voice-sec-p1' });
    expect(unconfiguredRes.status).toBe(503);
    expect(unconfiguredRes.body.error.code).toBe('VOICE_NOT_CONFIGURED');
  });

  it('issues valid scoped LiveKit JWTs for players in the same room and isolates separate rooms', async () => {
    const createRoom1 = await request(baseUrl)
      .post('/api/rooms')
      .set('Cookie', p1Cookie)
      .send({ playerName: 'Host Hero', sessionToken: 'lk-r1-p1' });
    expect(createRoom1.status).toBe(201);
    const room1Code: string = createRoom1.body.data.roomCode;
    createdRoomCodes.push(room1Code);

    const joinRoom1 = await request(baseUrl)
      .post('/api/rooms/join')
      .set('Cookie', p2Cookie)
      .send({
        roomCode: room1Code,
        playerName: 'Guest Hero',
        sessionToken: 'lk-r1-p2',
      });
    expect(joinRoom1.status).toBe(200);

    // Separate second room
    const createRoom2 = await request(baseUrl)
      .post('/api/rooms')
      .set('Cookie', p1Cookie)
      .send({ playerName: 'Host Hero', sessionToken: 'lk-r2-p1' });
    expect(createRoom2.status).toBe(201);
    const room2Code: string = createRoom2.body.data.roomCode;
    createdRoomCodes.push(room2Code);

    const token1Res = await request(baseUrl)
      .post('/api/voice/token')
      .set('Cookie', p1Cookie)
      .send({ roomCode: room1Code, sessionToken: 'lk-r1-p1' });
    const token2Res = await request(baseUrl)
      .post('/api/voice/token')
      .set('Cookie', p2Cookie)
      .send({ roomCode: room1Code, sessionToken: 'lk-r1-p2' });
    const tokenOtherRoomRes = await request(baseUrl)
      .post('/api/voice/token')
      .set('Cookie', p1Cookie)
      .send({ roomCode: room2Code, sessionToken: 'lk-r2-p1' });

    expect(token1Res.status).toBe(200);
    expect(token2Res.status).toBe(200);
    expect(tokenOtherRoomRes.status).toBe(200);

    // Same LiveKit room for P1 & P2 in room 1, distinct identities, never expose secret
    expect(token1Res.body.data.roomName).toBe(token2Res.body.data.roomName);
    expect(token1Res.body.data.identity).not.toBe(token2Res.body.data.identity);
    expect(token1Res.body.data.roomName).not.toBe(
      tokenOtherRoomRes.body.data.roomName
    );
    expect(JSON.stringify(token1Res.body)).not.toContain(TEST_LIVEKIT_SECRET);
    expect(JSON.stringify(token1Res.body)).not.toContain(TEST_LIVEKIT_KEY);

    // Verify JWT signature and least-privilege grants
    const verifier = new TokenVerifier(TEST_LIVEKIT_KEY, TEST_LIVEKIT_SECRET);
    const claims1 = await verifier.verify(token1Res.body.data.token);
    expect(claims1.sub).toBe(token1Res.body.data.identity);
    expect(claims1.video?.roomJoin).toBe(true);
    expect(claims1.video?.room).toBe(token1Res.body.data.roomName);
    expect(claims1.video?.canPublish).toBe(true);
    expect(claims1.video?.canSubscribe).toBe(true);
    expect(claims1.video?.canPublishData).toBe(false);
    expect(claims1.video?.canPublishSources).toEqual(['microphone']);
  });

  it('synchronizes player leave and host room close and rejects voice tokens once closed or completed', async () => {
    const createRes = await request(baseUrl)
      .post('/api/rooms')
      .set('Cookie', p1Cookie)
      .send({ playerName: 'Host Hero', sessionToken: 'sync-p1' });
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
      socketA.emit('join_room', { roomCode, sessionToken: 'sync-p1' }, () => r())
    );
    await new Promise<void>((r) =>
      socketB.emit('join_room', { roomCode, sessionToken: 'sync-p2' }, () => r())
    );

    // Non-host cannot force-close room for everyone
    const nonHostCloseRes = await request(baseUrl)
      .post(`/api/rooms/${roomCode}/leave`)
      .set('Cookie', p2Cookie)
      .send({ sessionToken: 'sync-p2', closeRoom: true });
    expect(nonHostCloseRes.status).toBe(403);
    expect(nonHostCloseRes.body.error.code).toBe('HOST_ONLY');

    // Player 2 leaving emits player_left and keeps room IN_PROGRESS
    const leftPromise = waitForEvent<{ playerNumber: number }>(
      socketA,
      'player_left'
    );
    const p2LeaveRes = await request(baseUrl)
      .post(`/api/rooms/${roomCode}/leave`)
      .set('Cookie', p2Cookie)
      .send({ sessionToken: 'sync-p2', closeRoom: false });
    expect(p2LeaveRes.status).toBe(200);
    expect(p2LeaveRes.body.data.roomClosed).toBe(false);
    const leftEv = await leftPromise;
    expect(leftEv.playerNumber).toBe(2);

    // Re-join B briefly on socket to observe room_closed when host closes
    await new Promise<void>((r) =>
      socketB.emit('join_room', { roomCode, sessionToken: 'sync-p2' }, () => r())
    );

    const closedPromise = waitForEvent<{
      roomCode: string;
      closedByPlayerNumber: number;
    }>(socketB, 'room_closed');

    const closeAck = await new Promise<{ ok: boolean; roomClosed?: boolean }>(
      (r) =>
        socketA.emit(
          'leave_room',
          { roomCode, sessionToken: 'sync-p1', closeRoom: true },
          r
        )
    );
    expect(closeAck.ok).toBe(true);
    expect(closeAck.roomClosed).toBe(true);

    const closedEv = await closedPromise;
    expect(closedEv.roomCode).toBe(roomCode);
    expect(closedEv.closedByPlayerNumber).toBe(1);

    // Voice token requests must now be rejected because the room is ABANDONED
    const afterCloseTokenRes = await request(baseUrl)
      .post('/api/voice/token')
      .set('Cookie', p1Cookie)
      .send({ roomCode, sessionToken: 'sync-p1' });
    expect(afterCloseTokenRes.status).toBe(410);

    // Completed rooms must also reject voice tokens
    await prisma.gameRoom.update({
      where: { roomCode },
      data: { status: 'COMPLETED' },
    });
    const afterCompleteTokenRes = await request(baseUrl)
      .post('/api/voice/token')
      .set('Cookie', p2Cookie)
      .send({ roomCode, sessionToken: 'sync-p2' });
    expect(afterCompleteTokenRes.status).toBe(410);

    socketA.disconnect();
    socketB.disconnect();
  });
});
