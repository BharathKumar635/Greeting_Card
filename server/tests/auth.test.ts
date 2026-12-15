import { createServer, Server as HttpServer } from 'http';
import { AddressInfo } from 'net';
import { io as ioc } from 'socket.io-client';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { prisma } from '../src/prisma/client';
import { createSocketServer } from '../src/socket/socketServer';

describe('Simple Email & Password Authentication, Sessions & Protected Routes', () => {
  let httpServer: HttpServer;
  let baseUrl: string;
  const testEmails: string[] = [];

  beforeAll(async () => {
    await prisma.$connect();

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
    if (testEmails.length > 0) {
      await prisma.user.deleteMany({
        where: { email: { in: testEmails } },
      });
    }
    await new Promise<void>((resolve) => httpServer.close(() => resolve()));
    await prisma.$disconnect();
  });

  it('registers a user, prevents duplicate email, hashes password with bcrypt, logs in immediately, persists session, and logs out', async () => {
    const email = `alice.${Date.now()}@example.com`;
    testEmails.push(email);
    const password = 'Password123!';

    // 1. Register new user (name, email, password)
    const regRes = await request(baseUrl).post('/api/auth/register').send({
      name: 'Alice Player',
      email,
      password,
    });
    expect(regRes.status).toBe(201);
    expect(regRes.body.ok).toBe(true);
    expect(regRes.body.data.user.email).toBe(email);
    expect(regRes.body.data.user.name).toBe('Alice Player');

    // 2. Password hashed in PostgreSQL (never stored plaintext)
    const dbUser = await prisma.user.findUniqueOrThrow({ where: { email } });
    expect(dbUser.passwordHash).not.toBe(password);
    expect(dbUser.passwordHash.startsWith('$2')).toBe(true);

    // 3. Duplicate email prevented
    const dupRes = await request(baseUrl).post('/api/auth/register').send({
      name: 'Alice Duplicate',
      email,
      password,
    });
    expect(dupRes.status).toBe(409);

    // 4. Login immediately succeeds without email verification
    const loginRes = await request(baseUrl)
      .post('/api/auth/login')
      .send({ email, password, rememberMe: true });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.data.user.email).toBe(email);
    expect(loginRes.body.data.user.name).toBe('Alice Player');

    const setCookieHeader = loginRes.headers['set-cookie']?.[0];
    expect(setCookieHeader).toBeDefined();
    expect(setCookieHeader).toContain('HttpOnly');
    expect(setCookieHeader).toContain('gc_session=');
    const cookieHeader = setCookieHeader.split(';')[0];

    // 5. Session persists across /api/auth/me
    const meRes = await request(baseUrl)
      .get('/api/auth/me')
      .set('Cookie', cookieHeader);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.email).toBe(email);

    // 6. Protected route accepts authenticated session
    const createRoomRes = await request(baseUrl)
      .post('/api/rooms')
      .set('Cookie', cookieHeader)
      .send({});
    expect(createRoomRes.status).toBe(201);
    const createdCode: string = createRoomRes.body.data.roomCode;
    expect(createdCode).toMatch(/^[A-Z0-9]{6}$/);
    await prisma.gameRoom.deleteMany({ where: { roomCode: createdCode } });

    // 7. Logout invalidates the session
    const logoutRes = await request(baseUrl)
      .post('/api/auth/logout')
      .set('Cookie', cookieHeader);
    expect(logoutRes.status).toBe(200);

    const meAfterLogout = await request(baseUrl)
      .get('/api/auth/me')
      .set('Cookie', cookieHeader);
    expect(meAfterLogout.status).toBe(401);
  });

  it('returns exact error messages for unregistered email and incorrect password', async () => {
    const email = `bob.${Date.now()}@example.com`;
    testEmails.push(email);
    const password = 'ValidPassword1!';

    // 1. Unregistered email -> exact message
    const missingEmailRes = await request(baseUrl)
      .post('/api/auth/login')
      .send({ email: `nonexistent.${Date.now()}@example.com`, password });
    expect(missingEmailRes.status).toBe(401);
    expect(missingEmailRes.body.error.code).toBe('ACCOUNT_NOT_FOUND');
    expect(missingEmailRes.body.error.message).toBe(
      "You don't have an account. Create an account."
    );

    // 2. Register user, then attempt login with wrong password -> exact message
    const regRes = await request(baseUrl).post('/api/auth/register').send({
      name: 'Bob Player',
      email,
      password,
    });
    expect(regRes.status).toBe(201);

    const wrongPassRes = await request(baseUrl)
      .post('/api/auth/login')
      .send({ email, password: 'WrongPassword99!' });
    expect(wrongPassRes.status).toBe(401);
    expect(wrongPassRes.body.error.code).toBe('INVALID_CREDENTIALS');
    expect(wrongPassRes.body.error.message).toBe('Invalid email or password.');
  });

  it('rejects expired sessions, unauthenticated API requests, and unauthenticated Socket.IO connections', async () => {
    const email = `charlie.${Date.now()}@example.com`;
    testEmails.push(email);
    const password = 'CharliePass1!';

    await request(baseUrl).post('/api/auth/register').send({
      name: 'Charlie',
      email,
      password,
    });

    const loginRes = await request(baseUrl)
      .post('/api/auth/login')
      .send({ email, password });
    expect(loginRes.status).toBe(200);
    const cookieHeader = loginRes.headers['set-cookie'][0].split(';')[0];

    // Protected REST routes reject unauthenticated access
    const unauthMe = await request(baseUrl).get('/api/auth/me');
    expect(unauthMe.status).toBe(401);

    const unauthRoom = await request(baseUrl).post('/api/rooms').send({});
    expect(unauthRoom.status).toBe(401);

    const unauthJoin = await request(baseUrl)
      .post('/api/rooms/join')
      .send({ roomCode: 'AB1234' });
    expect(unauthJoin.status).toBe(401);

    // Socket.IO rejects unauthenticated connections
    const socketErrMsg = await new Promise<string>((resolve, reject) => {
      const sock = ioc(baseUrl, {
        transports: ['websocket'],
        reconnection: false,
      });
      sock.on('connect', () => {
        sock.disconnect();
        reject(new Error('Expected unauthenticated socket to be rejected'));
      });
      sock.on('connect_error', (err) => {
        sock.disconnect();
        resolve(err.message);
      });
    });
    expect(socketErrMsg).toBe('AUTH_REQUIRED');

    // Socket.IO accepts authenticated session cookie
    await expect(
      new Promise<void>((resolve, reject) => {
        const sock = ioc(baseUrl, {
          transports: ['websocket'],
          reconnection: false,
          extraHeaders: {
            Cookie: cookieHeader,
          },
        });
        sock.on('connect', () => {
          sock.disconnect();
          resolve();
        });
        sock.on('connect_error', (err) => {
          sock.disconnect();
          reject(err);
        });
      })
    ).resolves.toBeUndefined();

    // Force-expire session in DB and confirm rejection
    const user = await prisma.user.findUniqueOrThrow({ where: { email } });
    await prisma.userSession.updateMany({
      where: { userId: user.id },
      data: { expiresAt: new Date(Date.now() - 60_000) },
    });

    const expiredMe = await request(baseUrl)
      .get('/api/auth/me')
      .set('Cookie', cookieHeader);
    expect(expiredMe.status).toBe(401);
  });

  it('does not expose removed email verification or password reset endpoints', async () => {
    const verifyRes = await request(baseUrl).get('/api/auth/verify-email?token=abc');
    expect(verifyRes.status).toBe(404);

    const resendRes = await request(baseUrl)
      .post('/api/auth/resend-verification')
      .send({ email: 'test@example.com' });
    expect(resendRes.status).toBe(404);

    const forgotRes = await request(baseUrl)
      .post('/api/auth/forgot-password')
      .send({ email: 'test@example.com' });
    expect(forgotRes.status).toBe(404);

    const resetRes = await request(baseUrl)
      .post('/api/auth/reset-password')
      .send({ token: 'abc', password: 'Password1!' });
    expect(resetRes.status).toBe(404);
  });
});
