import { createServer, Server as HttpServer } from 'http';
import { AddressInfo } from 'net';
import { io as ioc, Socket as ClientSocket } from 'socket.io-client';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { seedCards } from '../prisma/seed';
import { buildMatchPackFromOwnedInventory } from '../src/game/deck';
import { GAME_RULES } from '../src/game/rules';
import { prisma } from '../src/prisma/client';
import {
  buildStarterCardAllocation,
  getUploadedCatalogCardsTx,
  syncMissingUploadedCardsForExistingUsers,
} from '../src/services/accountService';
import { createApp } from '../src/app';
import { createSocketServer } from '../src/socket/socketServer';

function waitForEvent<T>(socket: ClientSocket, event: string): Promise<T> {
  return new Promise((resolve) => {
    socket.once(event, (data: T) => resolve(data));
  });
}

describe('Deck Eligibility, Random Diversity, Inventory Sync & Same-Hero Matching', () => {
  let httpServer: HttpServer;
  let io: ReturnType<typeof createSocketServer>;
  let baseUrl: string;
  const createdEmails: string[] = [];
  const createdRoomCodes: string[] = [];

  beforeAll(async () => {
    await prisma.$connect();
    await seedCards();

    const app = createApp('*');
    httpServer = createServer(app);
    io = createSocketServer(httpServer, '*');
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
    if (io) {
      await new Promise<void>((resolve) => io.close(() => resolve()));
    } else if (httpServer) {
      await new Promise<void>((resolve) => httpServer.close(() => resolve()));
    }
    await prisma.$disconnect();
  });

  it('never repeats individual cardIds while unused distinct owned cards remain, and makes all 275 designs selectable', () => {
    const ownedRows = Array.from({ length: 275 }, (_, i) => ({
      cardId: `card-design-${String(i).padStart(3, '0')}`,
      quantity: i < 60 ? 3 : 1,
    }));

    const seenAcrossPacks = new Set<string>();
    for (let trial = 0; trial < 80; trial += 1) {
      const pack = buildMatchPackFromOwnedInventory(
        ownedRows,
        null,
        GAME_RULES.PACK_SIZE
      );
      expect(pack).toHaveLength(GAME_RULES.PACK_SIZE);
      expect(new Set(pack).size).toBe(GAME_RULES.PACK_SIZE);
      pack.forEach((id) => seenAcrossPacks.add(id));
    }

    // All 275 distinct designs should be reachable across packs (no index-50 cutoff)
    expect(seenAcrossPacks.size).toBe(275);
  });

  it('respects saved arrangement ordering while still keeping late-arranged cards eligible without duplicates', () => {
    const ownedRows = Array.from({ length: 275 }, (_, i) => ({
      cardId: `arr-card-${String(i).padStart(3, '0')}`,
      quantity: i % 5 === 0 ? 2 : 1,
    }));
    const savedOrder: string[] = [];
    for (const row of ownedRows) {
      for (let q = 0; q < row.quantity; q += 1) {
        savedOrder.push(row.cardId);
      }
    }

    let firstTenHits = 0;
    let tailFiftyHits = 0;
    for (let trial = 0; trial < 30; trial += 1) {
      const pack = buildMatchPackFromOwnedInventory(
        ownedRows,
        savedOrder,
        GAME_RULES.PACK_SIZE
      );
      expect(pack).toHaveLength(GAME_RULES.PACK_SIZE);
      expect(new Set(pack).size).toBe(GAME_RULES.PACK_SIZE);

      for (let i = 0; i < 10; i += 1) {
        if (pack.includes(`arr-card-${String(i).padStart(3, '0')}`)) {
          firstTenHits += 1;
        }
      }
      for (let i = 225; i < 275; i += 1) {
        if (pack.includes(`arr-card-${String(i).padStart(3, '0')}`)) {
          tailFiftyHits += 1;
        }
      }
    }

    expect(firstTenHits).toBeGreaterThan(0);
    expect(tailFiftyHits).toBeGreaterThan(0);
  });

  it('exhausts all unique designs in Layer 1 before drawing extra owned copies when distinct count < 50', () => {
    const ownedRows = Array.from({ length: 20 }, (_, i) => ({
      cardId: `small-card-${i}`,
      quantity: 3,
    }));

    const pack = buildMatchPackFromOwnedInventory(
      ownedRows,
      null,
      GAME_RULES.PACK_SIZE
    );
    expect(pack).toHaveLength(GAME_RULES.PACK_SIZE);
    // Every single one of the 20 distinct designs must appear at least once
    expect(new Set(pack).size).toBe(20);
  });

  it('ensures every uploaded hero image across original, 117-batch, and 98-batch is eligible in starter sampling and safely syncs legacy starter accounts without altering existing quantities', async () => {
    const uploadedCatalog = await getUploadedCatalogCardsTx(prisma);
    expect(uploadedCatalog.length).toBeGreaterThanOrEqual(275);

    // 1. Starter allocation can draw across the entire uploaded catalog and covers all unique characters
    const uniqueCharacters = new Set(uploadedCatalog.map((c) => c.characterId));
    const sampledCards = new Set<string>();
    for (let i = 0; i < 20; i += 1) {
      const alloc = buildStarterCardAllocation(uploadedCatalog, 200);
      expect(alloc.reduce((s, x) => s + x.quantity, 0)).toBe(200);
      alloc.forEach((a) => sampledCards.add(a.cardId));

      const allocatedIds = new Set(alloc.map((a) => a.cardId));
      const allocatedChars = new Set(
        uploadedCatalog
          .filter((c) => allocatedIds.has(c.id))
          .map((c) => c.characterId)
      );
      expect(allocatedChars.size).toBe(uniqueCharacters.size);
    }
    expect(sampledCards.size).toBeGreaterThan(250);

    // 2. Simulate an older account missing batch-1 and batch-2 uploaded cards
    const emailLegacy = `sync-legacy-${Date.now()}@example.com`;
    const password = 'Password123!';
    createdEmails.push(emailLegacy);

    const regRes = await request(baseUrl).post('/api/auth/register').send({
      name: 'Legacy Sync Check',
      email: emailLegacy,
      password,
    });
    expect(regRes.status).toBe(201);
    const userId: string = regRes.body.data.user.id;

    // Trim UserCard down to only the 60 base /cards/ rows with custom quantities (3 on first 5, 1 on rest)
    const baseCards = uploadedCatalog.filter(
      (c) => !c.cardCode.includes('_BUNDLE_') && !c.cardCode.includes('_ADD_')
    );
    expect(baseCards.length).toBeGreaterThanOrEqual(60);

    await prisma.userCard.deleteMany({ where: { userId } });
    await prisma.userCard.createMany({
      data: baseCards.map((c, idx) => ({
        userId,
        cardId: c.id,
        quantity: idx < 5 ? 3 : 1,
      })),
    });

    const syncReport1 = await syncMissingUploadedCardsForExistingUsers([userId]);
    expect(syncReport1.usersUpdated).toBe(1);
    expect(syncReport1.totalMissingCardsInserted).toBe(
      uploadedCatalog.length - baseCards.length
    );

    const rowsAfterSync = await prisma.userCard.findMany({ where: { userId } });
    expect(rowsAfterSync.length).toBe(uploadedCatalog.length);

    // Verify existing card quantities were NOT altered (still 3 on first 5 cards, 1 on rest)
    const qtyById = new Map(rowsAfterSync.map((r) => [r.cardId, r.quantity]));
    baseCards.forEach((c, idx) => {
      expect(qtyById.get(c.id)).toBe(idx < 5 ? 3 : 1);
    });

    // Re-running sync is strictly idempotent (0 new inserts, 0 duplicates)
    const syncReport2 = await syncMissingUploadedCardsForExistingUsers([userId]);
    expect(syncReport2.totalMissingCardsInserted).toBe(0);
  });

  it('builds diverse 50-card match packs across all uploaded batches, synchronizes draws via Socket.IO, matches same-actor distinct images, and keeps inventory unchanged', async () => {
    const ts = Date.now();
    const emailP1 = `deck-p1-${ts}@example.com`;
    const emailP2 = `deck-p2-${ts}@example.com`;
    const password = 'Password123!';
    createdEmails.push(emailP1, emailP2);

    const regP1 = await request(baseUrl)
      .post('/api/auth/register')
      .send({ name: 'Deck P1', email: emailP1, password });
    const regP2 = await request(baseUrl)
      .post('/api/auth/register')
      .send({ name: 'Deck P2', email: emailP2, password });

    const p1UserId: string = regP1.body.data.user.id;
    const p2UserId: string = regP2.body.data.user.id;

    // Ensure both users own all 275 uploaded designs without modifying existing quantities
    await syncMissingUploadedCardsForExistingUsers([p1UserId, p2UserId]);

    const uploadedCatalog = await getUploadedCatalogCardsTx(prisma);
    const p1InvBefore = await prisma.userCard.aggregate({
      where: { userId: p1UserId, quantity: { gt: 0 } },
      _sum: { quantity: true },
    });
    const p2InvBefore = await prisma.userCard.aggregate({
      where: { userId: p2UserId, quantity: { gt: 0 } },
      _sum: { quantity: true },
    });
    expect(p1InvBefore._sum.quantity).toBe(uploadedCatalog.length);
    expect(p2InvBefore._sum.quantity).toBe(uploadedCatalog.length);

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
      .send({ playerName: 'Deck P1', sessionToken: 'deck-p1-tok' });
    expect(createRes.status).toBe(201);
    const roomCode: string = createRes.body.data.roomCode;
    createdRoomCodes.push(roomCode);

    const joinRes = await request(baseUrl)
      .post('/api/rooms/join')
      .set('Cookie', cookieP2)
      .send({
        roomCode,
        playerName: 'Deck P2',
        sessionToken: 'deck-p2-tok',
      });
    expect(joinRes.status).toBe(200);

    const matchRow = await prisma.gameMatch.findFirstOrThrow({
      where: { room: { roomCode } },
      include: { room: { include: { players: true } } },
    });
    const p1Player = matchRow.room.players.find((p) => p.playerNumber === 1)!;
    const p2Player = matchRow.room.players.find((p) => p.playerNumber === 2)!;

    const p1MatchCards = await prisma.playerCard.findMany({
      where: { matchId: matchRow.id, playerId: p1Player.id },
      orderBy: { position: 'asc' },
      include: { card: true },
    });
    const p2MatchCards = await prisma.playerCard.findMany({
      where: { matchId: matchRow.id, playerId: p2Player.id },
      orderBy: { position: 'asc' },
      include: { card: true },
    });

    // Each player has 50 strictly distinct individual card designs (0 repeated cardIds) across many heroes
    expect(p1MatchCards).toHaveLength(50);
    expect(p2MatchCards).toHaveLength(50);
    expect(new Set(p1MatchCards.map((c) => c.cardId)).size).toBe(50);
    expect(new Set(p2MatchCards.map((c) => c.cardId)).size).toBe(50);
    expect(new Set(p1MatchCards.map((c) => c.card.characterId)).size).toBeGreaterThanOrEqual(15);
    expect(new Set(p2MatchCards.map((c) => c.card.characterId)).size).toBeGreaterThanOrEqual(15);

    // Connect both sockets and test synchronized draw + characterId matching across 2 different images of Mahesh Babu
    const maheshCards = uploadedCatalog.filter(
      (c) => c.characterId === 'mahesh_babu'
    );
    const maheshCardA = maheshCards[0];
    const maheshCardB = maheshCards.find(
      (c) => c.imageUrl !== maheshCardA.imageUrl
    )!;
    expect(maheshCardA).toBeDefined();
    expect(maheshCardB).toBeDefined();
    expect(maheshCardA.id).not.toBe(maheshCardB.id);
    expect(maheshCardA.imageUrl).not.toBe(maheshCardB.imageUrl);

    // Guarantee P1 draws maheshCardA and P2 draws maheshCardB as position 0
    await prisma.playerCard.update({
      where: { id: p1MatchCards[0].id },
      data: { cardId: maheshCardA.id },
    });
    await prisma.playerCard.update({
      where: { id: p2MatchCards[0].id },
      data: { cardId: maheshCardB.id },
    });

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

    await Promise.all([
      new Promise<void>((r) =>
        socket1.emit(
          'join_room',
          { roomCode, playerName: 'Deck P1', sessionToken: 'deck-p1-tok' },
          () => r()
        )
      ),
      new Promise<void>((r) =>
        socket2.emit(
          'join_room',
          { roomCode, playerName: 'Deck P2', sessionToken: 'deck-p2-tok' },
          () => r()
        )
      ),
    ]);

    // P1 draws maheshCardA; both players receive synchronized draw event with exact cardId & imageUrl
    const p1DrawSync = waitForEvent<{
      drawnCard: { cardId: string; characterId: string; imageUrl: string };
    }>(socket1, 'card_drawn');
    const p2DrawSync = waitForEvent<{
      drawnCard: { cardId: string; characterId: string; imageUrl: string };
    }>(socket2, 'card_drawn');

    const ack1 = await new Promise<{ ok: boolean }>((r) =>
      socket1.emit('draw_card', { roomCode, sessionToken: 'deck-p1-tok' }, r)
    );
    expect(ack1.ok).toBe(true);

    const [ev1, ev2] = await Promise.all([p1DrawSync, p2DrawSync]);
    expect(ev1.drawnCard.cardId).toBe(maheshCardA.id);
    expect(ev2.drawnCard.cardId).toBe(maheshCardA.id);
    expect(ev1.drawnCard.imageUrl).toBe(maheshCardA.imageUrl);
    expect(ev2.drawnCard.imageUrl).toBe(maheshCardA.imageUrl);

    // P2 draws maheshCardB (different design & imageUrl, SAME characterId = 'mahesh_babu') -> triggers MATCH FOUND
    const matchFoundP1 = waitForEvent<{
      pendingMatch: { characterId: string; winnerPlayerNumber: number };
    }>(socket1, 'match_detected');
    const matchFoundP2 = waitForEvent<{
      pendingMatch: { characterId: string; winnerPlayerNumber: number };
    }>(socket2, 'match_detected');

    const ack2 = await new Promise<{ ok: boolean }>((r) =>
      socket2.emit('draw_card', { roomCode, sessionToken: 'deck-p2-tok' }, r)
    );
    expect(ack2.ok).toBe(true);

    const [m1, m2] = await Promise.all([matchFoundP1, matchFoundP2]);
    expect(m1.pendingMatch.characterId).toBe('mahesh_babu');
    expect(m2.pendingMatch.characterId).toBe('mahesh_babu');
    expect(m1.pendingMatch.winnerPlayerNumber).toBe(2);
    expect(m2.pendingMatch.winnerPlayerNumber).toBe(2);

    // Inventory totals remain completely unchanged before GET collection
    const p1InvAfter = await prisma.userCard.aggregate({
      where: { userId: p1UserId, quantity: { gt: 0 } },
      _sum: { quantity: true },
    });
    const p2InvAfter = await prisma.userCard.aggregate({
      where: { userId: p2UserId, quantity: { gt: 0 } },
      _sum: { quantity: true },
    });
    expect(p1InvAfter._sum.quantity).toBe(uploadedCatalog.length);
    expect(p2InvAfter._sum.quantity).toBe(uploadedCatalog.length);

    socket1.disconnect();
    socket2.disconnect();
  });
});
