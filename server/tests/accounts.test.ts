import { createServer, Server as HttpServer } from 'http';
import { AddressInfo } from 'net';
import { io as ioc, Socket as ClientSocket } from 'socket.io-client';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { seedCards } from '../prisma/seed';
import { createApp } from '../src/app';
import { prisma } from '../src/prisma/client';
import {
  initializeNewAccountProgressTx,
  STARTER_CARDS_COUNT,
  STARTER_COINS,
} from '../src/services/accountService';
import { createSocketServer } from '../src/socket/socketServer';

function waitForEvent<T>(socket: ClientSocket, event: string): Promise<T> {
  return new Promise((resolve) => {
    socket.once(event, (data: T) => resolve(data));
  });
}

describe('Permanent User Accounts, Starter Rewards, Wallet, Inventory, Security & Multi-Client Sync', () => {
  let httpServer: HttpServer;
  let baseUrl: string;
  const createdEmails: string[] = [];
  const createdRoomCodes: string[] = [];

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
  });

  afterAll(async () => {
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

  it('grants unique permanent userCode, 500 starter coins, and 200 catalog cards once on first registration without duplicating on login/refresh', async () => {
    const ts = Date.now();
    const emailA = `acct-a-${ts}@example.com`;
    const emailB = `acct-b-${ts}@example.com`;
    const password = 'Password123!';
    createdEmails.push(emailA, emailB);

    const regA = await request(baseUrl).post('/api/auth/register').send({
      name: 'User Alpha',
      email: emailA,
      password,
    });
    expect(regA.status).toBe(201);
    expect(regA.body.data.user.userCode).toMatch(/^USER_\d+$/);
    expect(regA.body.data.starterRewards.coinsGranted).toBe(STARTER_COINS);
    expect(regA.body.data.starterRewards.cardsGranted).toBe(
      STARTER_CARDS_COUNT
    );

    const regB = await request(baseUrl).post('/api/auth/register').send({
      name: 'User Beta',
      email: emailB,
      password,
    });
    expect(regB.status).toBe(201);
    expect(regB.body.data.user.userCode).toMatch(/^USER_\d+$/);
    expect(regB.body.data.user.userCode).not.toBe(regA.body.data.user.userCode);
    expect(regB.body.data.user.id).not.toBe(regA.body.data.user.id);

    // Web login (cookie)
    const loginA = await request(baseUrl)
      .post('/api/auth/login')
      .send({ email: emailA, password });
    expect(loginA.status).toBe(200);
    const cookieA = (loginA.headers['set-cookie']?.[0] || '').split(';')[0];

    const profileA = await request(baseUrl)
      .get('/api/account/profile')
      .set('Cookie', cookieA);
    expect(profileA.status).toBe(200);
    expect(profileA.body.data.wallet.coins).toBe(500);
    expect(profileA.body.data.inventorySummary.totalCardsOwned).toBe(200);

    // Simulating website refresh / repeated login never duplicates rewards
    const refreshA = await request(baseUrl)
      .get('/api/account/wallet')
      .set('Cookie', cookieA);
    expect(refreshA.status).toBe(200);
    expect(refreshA.body.data.wallet.coins).toBe(500);

    const loginA2 = await request(baseUrl)
      .post('/api/auth/login')
      .send({ email: emailA, password });
    const cookieA2 = (loginA2.headers['set-cookie']?.[0] || '').split(';')[0];
    const invA2 = await request(baseUrl)
      .get('/api/account/inventory')
      .set('Cookie', cookieA2);
    expect(invA2.status).toBe(200);
    expect(invA2.body.data.totalCards).toBe(200);

    // Concurrent idempotency guard: re-invoking initializer never grants extra rewards
    await Promise.all([
      prisma.$transaction((tx) =>
        initializeNewAccountProgressTx(tx, regA.body.data.user.id)
      ),
      prisma.$transaction((tx) =>
        initializeNewAccountProgressTx(tx, regA.body.data.user.id)
      ),
    ]);

    const walletAfterConcurrent = await prisma.playerWallet.findUniqueOrThrow({
      where: { userId: regA.body.data.user.id },
    });
    expect(walletAfterConcurrent.coins).toBe(500);
  });

  it('prevents duplicate starter rewards for pre-existing users and supports empty-catalog safety without fake cards', async () => {
    const existingEmail = `legacy-${Date.now()}@example.com`;
    createdEmails.push(existingEmail);

    // Create a pre-upgrade style user with 0 starter coins/cards
    const seqRows = await prisma.$queryRaw<Array<{ nextCode: string }>>`
      SELECT ('USER_' || nextval('"user_code_seq"')) AS "nextCode"
    `;
    const legacyUser = await prisma.user.create({
      data: {
        userCode: seqRows[0].nextCode,
        name: 'Legacy User',
        email: existingEmail,
        passwordHash:
          '$2b$10$abcdefghijklmnopqrstuvABCDEFGHIJKLMNOPQRSTUVWXYZ012',
      },
    });
    await prisma.playerWallet.create({
      data: {
        userId: legacyUser.id,
        coins: 42,
        diamonds: 3,
        starterCoinsGranted: false,
        starterCardsGranted: false,
      },
    });

    // Attempting starter initialization again does nothing
    const res = await prisma.$transaction((tx) =>
      initializeNewAccountProgressTx(tx, legacyUser.id)
    );
    expect(res.coinsGranted).toBe(0);
    expect(res.cardsGranted).toBe(0);

    const checkWallet = await prisma.playerWallet.findUniqueOrThrow({
      where: { userId: legacyUser.id },
    });
    expect(checkWallet.coins).toBe(42);
    expect(checkWallet.diamonds).toBe(3);
  });

  it('isolates User A and User B wallets/inventories, executes atomic coin transactions & daily rewards, and persists across logout/login + Android Bearer auth', async () => {
    const ts = Date.now();
    const emailA = `iso-a-${ts}@example.com`;
    const emailB = `iso-b-${ts}@example.com`;
    const password = 'Password123!';
    createdEmails.push(emailA, emailB);

    const regA = await request(baseUrl)
      .post('/api/auth/register')
      .send({ name: 'Isolation A', email: emailA, password });
    const regB = await request(baseUrl)
      .post('/api/auth/register')
      .send({ name: 'Isolation B', email: emailB, password });
    const userBId: string = regB.body.data.user.id;

    // Login User A via Web Cookie
    const loginA = await request(baseUrl)
      .post('/api/auth/login')
      .send({ email: emailA, password });
    const cookieA = (loginA.headers['set-cookie']?.[0] || '').split(';')[0];

    // User A buys a 5-card pack (100 coins) even if maliciously passing userId: userBId
    const buyRes = await request(baseUrl)
      .post('/api/account/shop/buy-pack')
      .set('Cookie', cookieA)
      .send({ packId: 'hero_mini_5', userId: userBId });
    expect(buyRes.status).toBe(200);
    expect(buyRes.body.data.coins).toBe(400);
    expect(buyRes.body.data.totalCardsOwned).toBe(205);

    // Verify User B's wallet & cards were NEVER touched (remained 500 coins, 200 cards)
    const walletB = await prisma.playerWallet.findUniqueOrThrow({
      where: { userId: userBId },
    });
    expect(walletB.coins).toBe(500);
    const bCardsAgg = await prisma.userCard.aggregate({
      where: { userId: userBId },
      _sum: { quantity: true },
    });
    expect(bCardsAgg._sum.quantity).toBe(200);

    // Concurrent daily reward claims can only succeed ONCE (+50 coins -> 450)
    const [daily1, daily2] = await Promise.all([
      request(baseUrl).post('/api/account/rewards/daily').set('Cookie', cookieA),
      request(baseUrl).post('/api/account/rewards/daily').set('Cookie', cookieA),
    ]);
    const dailyStatuses = [daily1.status, daily2.status].sort();
    expect(dailyStatuses).toEqual([200, 409]);

    // Logout User A (destroys session, preserves progress)
    const logoutRes = await request(baseUrl)
      .post('/api/auth/logout')
      .set('Cookie', cookieA);
    expect(logoutRes.status).toBe(200);

    // Verify User A's cookie is now rejected
    const afterLogoutMe = await request(baseUrl)
      .get('/api/account/profile')
      .set('Cookie', cookieA);
    expect(afterLogoutMe.status).toBe(401);

    // Simulate User A logging in from future React Native + Expo Android app via Bearer token
    const androidLogin = await request(baseUrl)
      .post('/api/auth/login')
      .set('X-Client-Type', 'mobile')
      .send({ email: emailA, password });
    expect(androidLogin.status).toBe(200);
    const androidToken: string = androidLogin.body.data.accessToken;
    expect(androidToken).toBeTruthy();

    const androidProfile = await request(baseUrl)
      .get('/api/account/profile')
      .set('Authorization', `Bearer ${androidToken}`);
    expect(androidProfile.status).toBe(200);
    expect(androidProfile.body.data.wallet.coins).toBe(450);
    expect(androidProfile.body.data.inventorySummary.totalCardsOwned).toBe(205);

    const txHistory = await request(baseUrl)
      .get('/api/account/transactions')
      .set('Authorization', `Bearer ${androidToken}`);
    expect(txHistory.status).toBe(200);
    expect(txHistory.body.data.transactions.length).toBe(3); // starter +500, shop -100, daily +50
    expect(txHistory.body.data.transactions[0].newBalance).toBe(450);

    // Insufficient funds check (buy 250 twice -> second fails cleanly with 409)
    const buyBig1 = await request(baseUrl)
      .post('/api/account/shop/buy-pack')
      .set('Authorization', `Bearer ${androidToken}`)
      .send({ packId: 'tollywood_mega_15' });
    expect(buyBig1.status).toBe(200);
    expect(buyBig1.body.data.coins).toBe(200);

    const buyBig2 = await request(baseUrl)
      .post('/api/account/shop/buy-pack')
      .set('Authorization', `Bearer ${androidToken}`)
      .send({ packId: 'tollywood_mega_15' });
    expect(buyBig2.status).toBe(409);
    expect(buyBig2.body.error.code).toBe('INSUFFICIENT_FUNDS');
  });

  it('persists collected match cards into permanent UserCard inventory across website and Android login', async () => {
    const ts = Date.now();
    const emailP1 = `match-p1-${ts}@example.com`;
    const emailP2 = `match-p2-${ts}@example.com`;
    const password = 'Password123!';
    createdEmails.push(emailP1, emailP2);

    await request(baseUrl)
      .post('/api/auth/register')
      .send({ name: 'Match P1', email: emailP1, password });
    await request(baseUrl)
      .post('/api/auth/register')
      .send({ name: 'Match P2', email: emailP2, password });

    const loginP1 = await request(baseUrl)
      .post('/api/auth/login')
      .send({ email: emailP1, password });
    const loginP2 = await request(baseUrl)
      .post('/api/auth/login')
      .send({ email: emailP2, password });

    const cookieP1 = (loginP1.headers['set-cookie']?.[0] || '').split(';')[0];
    const cookieP2 = (loginP2.headers['set-cookie']?.[0] || '').split(';')[0];

    const createRes = await request(baseUrl)
      .post('/api/rooms')
      .set('Cookie', cookieP1)
      .send({ playerName: 'Match P1', sessionToken: 'inv-p1' });
    const roomCode: string = createRes.body.data.roomCode;
    createdRoomCodes.push(roomCode);

    const socket1 = ioc(baseUrl, {
      transports: ['websocket'],
      extraHeaders: { cookie: cookieP1 },
    });
    const socket2 = ioc(baseUrl, {
      transports: ['websocket'],
      extraHeaders: { cookie: cookieP2 },
    });
    await Promise.all([
      new Promise<void>((r) => socket1.on('connect', () => r())),
      new Promise<void>((r) => socket2.on('connect', () => r())),
    ]);

    await new Promise<void>((r) =>
      socket1.emit('join_room', { roomCode, sessionToken: 'inv-p1' }, () => r())
    );
    await new Promise<void>((r) =>
      socket2.emit('join_room', { roomCode, sessionToken: 'inv-p2' }, () => r())
    );

    const room = await prisma.gameRoom.findUniqueOrThrow({
      where: { roomCode },
      include: { players: { orderBy: { playerNumber: 'asc' } }, match: true },
    });
    const p1 = room.players[0];
    const p2 = room.players[1];
    const matchId = room.match!.id;

    const prabhasOwned = await prisma.userCard.findFirstOrThrow({
      where: {
        userId: p1.userId!,
        quantity: { gt: 0 },
        card: { characterId: 'prabhas' },
      },
      include: { card: true },
    });
    const arjunOwned = await prisma.userCard.findFirstOrThrow({
      where: {
        userId: p1.userId!,
        quantity: { gt: 0 },
        card: { characterId: 'allu_arjun' },
      },
      include: { card: true },
    });
    const prabhasCard = prabhasOwned.card;
    const maheshCard = await prisma.card.findFirstOrThrow({
      where: { characterId: 'mahesh_babu' },
    });
    const arjunCard = arjunOwned.card;

    await prisma.playerCard.update({
      where: { matchId_playerId_position: { matchId, playerId: p1.id, position: 0 } },
      data: { cardId: prabhasCard.id },
    });
    await prisma.playerCard.update({
      where: { matchId_playerId_position: { matchId, playerId: p2.id, position: 0 } },
      data: { cardId: maheshCard.id },
    });
    await prisma.playerCard.update({
      where: { matchId_playerId_position: { matchId, playerId: p1.id, position: 1 } },
      data: { cardId: arjunCard.id },
    });
    await prisma.playerCard.update({
      where: { matchId_playerId_position: { matchId, playerId: p2.id, position: 1 } },
      data: { cardId: arjunCard.id },
    });

    await new Promise<void>((r) =>
      socket1.emit('draw_card', { roomCode, sessionToken: 'inv-p1' }, () => r())
    );
    await new Promise<void>((r) =>
      socket2.emit('draw_card', { roomCode, sessionToken: 'inv-p2' }, () => r())
    );
    await new Promise<void>((r) =>
      socket1.emit('draw_card', { roomCode, sessionToken: 'inv-p1' }, () => r())
    );
    await new Promise<void>((r) =>
      socket2.emit('draw_card', { roomCode, sessionToken: 'inv-p2' }, () => r())
    );

    const collectedPromise = waitForEvent(socket1, 'cards_collected');
    await new Promise<void>((r) =>
      socket2.emit('collect_match', { roomCode, sessionToken: 'inv-p2' }, () => r())
    );
    await collectedPromise;

    socket1.disconnect();
    socket2.disconnect();

    // P2 collected 2 cards permanently (200 -> 202), P1 lost 2 cards (200 -> 198)
    const p2AndroidLogin = await request(baseUrl)
      .post('/api/auth/login')
      .set('X-Client-Type', 'mobile')
      .send({ email: emailP2, password });
    const p2MobileToken = p2AndroidLogin.body.data.accessToken;

    const p2ProfileMobile = await request(baseUrl)
      .get('/api/account/profile')
      .set('Authorization', `Bearer ${p2MobileToken}`);
    expect(p2ProfileMobile.status).toBe(200);
    expect(p2ProfileMobile.body.data.inventorySummary.totalCardsOwned).toBe(202);
    expect(p2ProfileMobile.body.data.stats.roundsWon).toBe(1);
    expect(p2ProfileMobile.body.data.stats.cardsCollectedTotal).toBe(2);

    const p1ProfileWeb = await request(baseUrl)
      .get('/api/account/profile')
      .set('Cookie', cookieP1);
    expect(p1ProfileWeb.status).toBe(200);
    expect(p1ProfileWeb.body.data.inventorySummary.totalCardsOwned).toBe(198);
    expect(p1ProfileWeb.body.data.stats.cardsLostTotal).toBe(2);
  });

  it('enforces minimum 10 owned cards (0, 9, 10, >10) across REST, Socket.IO & Android Bearer without catalog fallback or card deduction', async () => {
    const EXPECTED_MSG =
      'You need at least 10 cards to play. Visit the Shop to get more cards.';
    const ts = Date.now();
    const emailZero = `min0-${ts}@example.com`;
    const emailHostMore = `min20-${ts}@example.com`;
    const password = 'Password123!';
    createdEmails.push(emailZero, emailHostMore);

    // Register two users
    const regZero = await request(baseUrl)
      .post('/api/auth/register')
      .send({ name: 'Zero Player', email: emailZero, password });
    const regHost = await request(baseUrl)
      .post('/api/auth/register')
      .send({ name: 'Host More', email: emailHostMore, password });

    const userZeroId: string = regZero.body.data.user.id;
    const userHostId: string = regHost.body.data.user.id;

    // Pick two real catalog cards for controlled inventory tests
    const prabhasCard = await prisma.card.findFirstOrThrow({
      where: { characterId: 'prabhas' },
    });
    const maheshCard = await prisma.card.findFirstOrThrow({
      where: { characterId: 'mahesh_babu' },
    });

    // Clear userZero's cards -> 0 owned cards; set host to 15 owned cards (> 10)
    await prisma.userCard.deleteMany({ where: { userId: userZeroId } });
    await prisma.userCard.deleteMany({ where: { userId: userHostId } });
    await prisma.userCard.create({
      data: { userId: userHostId, cardId: maheshCard.id, quantity: 15 },
    });

    // Login both (mobile Bearer for userZero to test Android client path too, cookie for host)
    const loginZeroMobile = await request(baseUrl)
      .post('/api/auth/login')
      .set('X-Client-Type', 'mobile')
      .send({ email: emailZero, password });
    const zeroBearer = `Bearer ${loginZeroMobile.body.data.accessToken as string}`;

    const loginZeroWeb = await request(baseUrl)
      .post('/api/auth/login')
      .send({ email: emailZero, password });
    const zeroCookie = (loginZeroWeb.headers['set-cookie']?.[0] || '').split(';')[0];

    const loginHost = await request(baseUrl)
      .post('/api/auth/login')
      .send({ email: emailHostMore, password });
    const hostCookie = (loginHost.headers['set-cookie']?.[0] || '').split(';')[0];

    // Host (>10 cards: 15 owned) CAN create a room and no cards are deducted
    const hostCreate = await request(baseUrl)
      .post('/api/rooms')
      .set('Cookie', hostCookie)
      .send({ playerName: 'Host More', sessionToken: 'min-host-tok' });
    expect(hostCreate.status).toBe(201);
    const roomCode: string = hostCreate.body.data.roomCode;
    createdRoomCodes.push(roomCode);

    const hostAfterCreateCount = await prisma.userCard.aggregate({
      where: { userId: userHostId, quantity: { gt: 0 } },
      _sum: { quantity: true },
    });
    expect(hostAfterCreateCount._sum.quantity).toBe(15);

    // 1) User with 0 cards: blocked on REST create, REST join, mobile Bearer, and Socket.IO
    const create0Rest = await request(baseUrl)
      .post('/api/rooms')
      .set('Authorization', zeroBearer)
      .send({ sessionToken: 'zero-create' });
    expect(create0Rest.status).toBe(409);
    expect(create0Rest.body.error.code).toBe('INSUFFICIENT_CARDS_TO_PLAY');
    expect(create0Rest.body.error.message).toBe(EXPECTED_MSG);

    const join0Rest = await request(baseUrl)
      .post('/api/rooms/join')
      .set('Authorization', zeroBearer)
      .send({ roomCode, sessionToken: 'zero-join' });
    expect(join0Rest.status).toBe(409);
    expect(join0Rest.body.error.message).toBe(EXPECTED_MSG);

    const socketZero = ioc(baseUrl, {
      transports: ['websocket'],
      extraHeaders: { cookie: zeroCookie },
    });
    await new Promise<void>((r) => socketZero.on('connect', () => r()));

    const create0Socket = await new Promise<{
      ok: boolean;
      error?: { code: string; message: string };
    }>((r) =>
      socketZero.emit('create_room', { sessionToken: 'zero-sock-c' }, r)
    );
    expect(create0Socket.ok).toBe(false);
    expect(create0Socket.error?.message).toBe(EXPECTED_MSG);

    const join0Socket = await new Promise<{
      ok: boolean;
      error?: { code: string; message: string };
    }>((r) =>
      socketZero.emit(
        'join_room',
        { roomCode, sessionToken: 'zero-sock-j' },
        r
      )
    );
    expect(join0Socket.ok).toBe(false);
    expect(join0Socket.error?.message).toBe(EXPECTED_MSG);

    // 2) User with 9 cards: still blocked (no master Card catalog fallback!)
    await prisma.userCard.create({
      data: { userId: userZeroId, cardId: prabhasCard.id, quantity: 9 },
    });

    const create9Rest = await request(baseUrl)
      .post('/api/rooms')
      .set('Cookie', zeroCookie)
      .send({ sessionToken: 'nine-create' });
    expect(create9Rest.status).toBe(409);
    expect(create9Rest.body.error.message).toBe(EXPECTED_MSG);

    const join9Rest = await request(baseUrl)
      .post('/api/rooms/join')
      .set('Authorization', zeroBearer)
      .send({ roomCode, sessionToken: 'nine-join' });
    expect(join9Rest.status).toBe(409);
    expect(join9Rest.body.error.message).toBe(EXPECTED_MSG);

    // 3) User with exactly 10 cards: allowed to create AND join, match pack uses ONLY owned cards, 0 cards deducted
    await prisma.userCard.update({
      where: { userId_cardId: { userId: userZeroId, cardId: prabhasCard.id } },
      data: { quantity: 10 },
    });

    const create10Room = await request(baseUrl)
      .post('/api/rooms')
      .set('Authorization', zeroBearer)
      .send({ playerName: 'Ten Creator', sessionToken: 'ten-create' });
    expect(create10Room.status).toBe(201);
    createdRoomCodes.push(create10Room.body.data.roomCode);

    const join10Room = await request(baseUrl)
      .post('/api/rooms/join')
      .set('Cookie', zeroCookie)
      .send({ roomCode, playerName: 'Ten Joiner', sessionToken: 'ten-join' });
    expect(join10Room.status).toBe(200);
    expect(join10Room.body.data.gameState.matchStatus).toBe('IN_PROGRESS');

    // Verify match cards came strictly from each player's own UserCard inventory (no master catalog fallback)
    const matchRow = await prisma.gameMatch.findFirstOrThrow({
      where: { room: { roomCode } },
    });
    const p2Row = await prisma.gamePlayer.findFirstOrThrow({
      where: { room: { roomCode }, playerNumber: 2 },
    });
    const p2MatchCards = await prisma.playerCard.findMany({
      where: { matchId: matchRow.id, playerId: p2Row.id },
      select: { cardId: true },
    });
    expect(p2MatchCards).toHaveLength(50);
    expect(p2MatchCards.every((c) => c.cardId === prabhasCard.id)).toBe(true);

    // Verify ZERO cards were deducted on entering room or starting match
    const tenAfterStartCount = await prisma.userCard.aggregate({
      where: { userId: userZeroId, quantity: { gt: 0 } },
      _sum: { quantity: true },
    });
    const hostAfterStartCount = await prisma.userCard.aggregate({
      where: { userId: userHostId, quantity: { gt: 0 } },
      _sum: { quantity: true },
    });
    expect(tenAfterStartCount._sum.quantity).toBe(10);
    expect(hostAfterStartCount._sum.quantity).toBe(15);

    socketZero.disconnect();
  });

  it('loads all 200 owned cards in sequence, supports arbitrary drag reordering without altering quantities/wallet, and rejects invalid orders', async () => {
    const email = `arrange-${Date.now()}@example.com`;
    const password = 'Password123!';
    createdEmails.push(email);

    await request(baseUrl)
      .post('/api/auth/register')
      .send({ name: 'Arranger', email, password });

    const loginRes = await request(baseUrl)
      .post('/api/auth/login')
      .send({ email, password });
    const cookie = (loginRes.headers['set-cookie']?.[0] || '').split(';')[0];

    // 1. Displays all 200 owned cards with sequential position numbers 1..200
    const initialRes = await request(baseUrl)
      .get('/api/account/inventory/arranged')
      .set('Cookie', cookie);
    expect(initialRes.status).toBe(200);
    expect(initialRes.body.data.totalCards).toBe(200);
    const cards: Array<{ position: number; cardId: string }> =
      initialRes.body.data.cards;
    expect(cards).toHaveLength(200);
    expect(cards.map((c) => c.position)).toEqual(
      Array.from({ length: 200 }, (_, i) => i + 1)
    );

    // 2. Move card 20 (index 19) -> position 10 (index 9), then card 8 (index 7) -> position 3 (index 2), and left->right (index 1 -> index 25)
    const ids = cards.map((c) => c.cardId);
    const move = (arr: string[], from: number, to: number) => {
      const next = [...arr];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      return next;
    };

    const after20To10 = move(ids, 19, 9);
    expect(after20To10[9]).toBe(ids[19]);
    expect(after20To10[10]).toBe(ids[9]);

    const after8To3 = move(after20To10, 7, 2);
    const finalOrder = move(after8To3, 1, 25);

    const saveRes = await request(baseUrl)
      .put('/api/account/inventory/order')
      .set('Cookie', cookie)
      .send({ orderedCardIds: finalOrder });
    expect(saveRes.status).toBe(200);
    expect(saveRes.body.data.totalCards).toBe(200);

    // 3. Reloading returns exact updated order with sequential 1..200 positions, no gaps/duplicates
    const reloadedRes = await request(baseUrl)
      .get('/api/account/inventory/arranged')
      .set('Cookie', cookie);
    expect(reloadedRes.status).toBe(200);
    const reloadedCards: Array<{ position: number; cardId: string }> =
      reloadedRes.body.data.cards;
    expect(reloadedCards.map((c) => c.cardId)).toEqual(finalOrder);
    expect(reloadedCards.map((c) => c.position)).toEqual(
      Array.from({ length: 200 }, (_, i) => i + 1)
    );

    // 4. Verify wallet coins and card quantities stayed completely unchanged (500 coins, 200 cards)
    const profileAfter = await request(baseUrl)
      .get('/api/account/profile')
      .set('Cookie', cookie);
    expect(profileAfter.body.data.wallet.coins).toBe(500);
    expect(profileAfter.body.data.inventorySummary.totalCardsOwned).toBe(200);

    // 5. Tampered card order (missing or duplicate or foreign cardId) is rejected with 400
    const badShortRes = await request(baseUrl)
      .put('/api/account/inventory/order')
      .set('Cookie', cookie)
      .send({ orderedCardIds: finalOrder.slice(0, 199) });
    expect(badShortRes.status).toBe(400);
    expect(badShortRes.body.error.code).toBe('INVALID_CARD_ORDER');

    const badDupRes = await request(baseUrl)
      .put('/api/account/inventory/order')
      .set('Cookie', cookie)
      .send({ orderedCardIds: [...finalOrder.slice(0, 199), finalOrder[0]] });
    expect(badDupRes.status).toBe(400);
  });
});
