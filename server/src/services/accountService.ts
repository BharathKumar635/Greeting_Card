import { randomInt } from 'crypto';
import {
  Card,
  Prisma,
  WalletCurrency,
  WalletTransactionType,
} from '@prisma/client';
import { shuffleArray } from '../game/deck';
import { GAME_RULES } from '../game/rules';
import { prisma } from '../prisma/client';
import {
  AppError,
  InvalidActionError,
  NotFoundError,
  ValidationError,
} from '../utils/errors';

type TxClient = Prisma.TransactionClient;

export const STARTER_COINS = 500;
export const STARTER_DIAMONDS = 0;
export const STARTER_CARDS_COUNT = 200;
export const DAILY_REWARD_COINS = 50;
export const DAILY_REWARD_COOLDOWN_MS = 24 * 60 * 60 * 1000;

export const MATCH_WIN_COINS = 50;
export const MATCH_DRAW_COINS = 20;
export const MATCH_PARTICIPATION_COINS = 10;
export const MATCH_WIN_XP = 100;
export const MATCH_DRAW_XP = 50;
export const MATCH_LOSS_XP = 25;
export const XP_PER_LEVEL = 250;

export interface ShopPackDefinition {
  id: string;
  name: string;
  description: string;
  priceCoins: number;
  cardCount: number;
}

export const SHOP_PACKS: readonly ShopPackDefinition[] = [
  {
    id: 'hero_mini_5',
    name: 'Hero Starter Pack',
    description: 'Contains 5 cards randomly drawn from your uploaded catalog.',
    priceCoins: 100,
    cardCount: 5,
  },
  {
    id: 'tollywood_mega_15',
    name: 'Tollywood Mega Pack',
    description: 'Contains 15 cards randomly drawn from your uploaded catalog.',
    priceCoins: 250,
    cardCount: 15,
  },
];

export interface AccountProfileView {
  user: {
    id: string;
    userCode: string;
    name: string;
    email: string;
    createdAt: string;
    lastLoginAt: string | null;
  };
  wallet: {
    id: string;
    coins: number;
    diamonds: number;
    starterCoinsGranted: boolean;
    starterCardsGranted: boolean;
    starterGrantedAt: string | null;
    lastDailyRewardAt: string | null;
    canClaimDailyReward: boolean;
    nextDailyRewardAt: string | null;
  };
  stats: {
    gamesPlayed: number;
    gamesWon: number;
    gamesLost: number;
    gamesDrawn: number;
    roundsWon: number;
    cardsCollectedTotal: number;
    cardsLostTotal: number;
    xp: number;
    level: number;
    xpIntoLevel: number;
    xpForNextLevel: number;
  };
  inventorySummary: {
    totalCardsOwned: number;
    uniqueCardsOwned: number;
  };
  catalogStatus: {
    uploadedCatalogCount: number;
    starterCardsTarget: number;
  };
}

export async function getUserOwnedCardCount(
  db: TxClient | typeof prisma,
  userId: string
): Promise<number> {
  const agg = await db.userCard.aggregate({
    where: { userId, quantity: { gt: 0 } },
    _sum: { quantity: true },
  });
  return agg._sum.quantity ?? 0;
}

export async function assertMinimumCardsToPlay(
  db: TxClient | typeof prisma,
  userId?: string | null
): Promise<number> {
  if (!userId) {
    throw new InvalidActionError(
      GAME_RULES.MIN_CARDS_TO_PLAY_MESSAGE,
      'INSUFFICIENT_CARDS_TO_PLAY'
    );
  }

  const ownedCount = await getUserOwnedCardCount(db, userId);
  if (ownedCount < GAME_RULES.MIN_CARDS_TO_PLAY) {
    throw new InvalidActionError(
      GAME_RULES.MIN_CARDS_TO_PLAY_MESSAGE,
      'INSUFFICIENT_CARDS_TO_PLAY'
    );
  }

  return ownedCount;
}

export function calculateLevelFromXp(xp: number): {
  level: number;
  xpIntoLevel: number;
  xpForNextLevel: number;
} {
  const safeXp = Math.max(0, Math.floor(xp));
  return {
    level: Math.floor(safeXp / XP_PER_LEVEL) + 1,
    xpIntoLevel: safeXp % XP_PER_LEVEL,
    xpForNextLevel: XP_PER_LEVEL,
  };
}

/**
 * Fetches actual uploaded cards (backed by image assets under /cards/).
 * Never generates fake cards when the catalog is empty.
 */
export async function getUploadedCatalogCardsTx(
  db: TxClient | typeof prisma = prisma
): Promise<Card[]> {
  return db.card.findMany({
    where: {
      imageUrl: {
        startsWith: '/cards/',
      },
    },
    orderBy: { cardCode: 'asc' },
  });
}

/**
 * Distributes `targetTotal` card quantities evenly across real uploaded catalog cards.
 * - When catalog.length >= targetTotal (e.g. 200+ distinct cards), assigns 1 each for 200 cards.
 * - When 0 < catalog.length < targetTotal (e.g. 60 real cards from 12 hero photos),
 *   assigns balanced quantities summing to exactly 200 without inventing fake cards.
 */
export function buildStarterCardAllocation(
  catalogCards: readonly Card[],
  targetTotal = STARTER_CARDS_COUNT
): Array<{ cardId: string; quantity: number }> {
  if (catalogCards.length === 0 || targetTotal <= 0) {
    return [];
  }

  if (catalogCards.length >= targetTotal) {
    // Shuffle the entire uploaded catalog so late-sorted heroes/batches are
    // represented equally, covering every unique characterId first before
    // sampling remaining distinct designs up to targetTotal.
    const shuffled = shuffleArray(catalogCards);
    const selected: Card[] = [];
    const seenCardIds = new Set<string>();
    const seenCharacters = new Set<string>();

    for (const card of shuffled) {
      if (selected.length >= targetTotal) break;
      if (!seenCharacters.has(card.characterId)) {
        seenCharacters.add(card.characterId);
        seenCardIds.add(card.id);
        selected.push(card);
      }
    }

    for (const card of shuffled) {
      if (selected.length >= targetTotal) break;
      if (!seenCardIds.has(card.id)) {
        seenCardIds.add(card.id);
        selected.push(card);
      }
    }

    return selected.map((card) => ({
      cardId: card.id,
      quantity: 1,
    }));
  }

  const baseQty = Math.floor(targetTotal / catalogCards.length);
  const remainder = targetTotal % catalogCards.length;

  return shuffleArray(catalogCards).map((card, index) => ({
    cardId: card.id,
    quantity: baseQty + (index < remainder ? 1 : 0),
  }));
}

/**
 * Initializes PlayerWallet, UserStats, 500 starter coins, and 200 starter cards
 * inside the registration transaction. Guarded idempotently so it can never be granted twice.
 */
export async function initializeNewAccountProgressTx(
  tx: TxClient,
  userId: string
): Promise<{
  coinsGranted: number;
  cardsGranted: number;
}> {
  const existingWallet = await tx.playerWallet.findUnique({
    where: { userId },
  });

  if (existingWallet) {
    return { coinsGranted: 0, cardsGranted: 0 };
  }

  const uploadedCatalog = await getUploadedCatalogCardsTx(tx);
  const allocation = buildStarterCardAllocation(
    uploadedCatalog,
    STARTER_CARDS_COUNT
  );
  const totalStarterCards = allocation.reduce(
    (sum, item) => sum + item.quantity,
    0
  );
  const now = new Date();

  await tx.playerWallet.create({
    data: {
      userId,
      coins: STARTER_COINS,
      diamonds: STARTER_DIAMONDS,
      starterCoinsGranted: true,
      starterCardsGranted: totalStarterCards >= STARTER_CARDS_COUNT,
      starterGrantedAt: now,
    },
  });

  await tx.userStats.create({
    data: {
      userId,
      gamesPlayed: 0,
      gamesWon: 0,
      gamesLost: 0,
      gamesDrawn: 0,
      roundsWon: 0,
      cardsCollectedTotal: 0,
      cardsLostTotal: 0,
      xp: 0,
      level: 1,
    },
  });

  await tx.walletTransaction.create({
    data: {
      userId,
      type: WalletTransactionType.STARTER_REWARD,
      currency: WalletCurrency.COINS,
      amount: STARTER_COINS,
      previousBalance: 0,
      newBalance: STARTER_COINS,
      description: 'New player welcome bonus: 500 starter coins',
      referenceId: `starter:${userId}`,
    },
  });

  if (allocation.length > 0) {
    await tx.userCard.createMany({
      data: allocation.map((entry) => ({
        userId,
        cardId: entry.cardId,
        quantity: entry.quantity,
        acquiredAt: now,
      })),
      skipDuplicates: true,
    });
  }

  return {
    coinsGranted: STARTER_COINS,
    cardsGranted: totalStarterCards,
  };
}

/**
 * Ensures an existing pre-upgrade user has wallet & stats rows without granting starter rewards.
 * Never grants starter coins or starter cards to returning/existing accounts.
 */
async function ensureWalletAndStatsExistTx(
  tx: TxClient,
  userId: string
): Promise<void> {
  await tx.playerWallet.upsert({
    where: { userId },
    update: {},
    create: {
      userId,
      coins: 0,
      diamonds: 0,
      starterCoinsGranted: false,
      starterCardsGranted: false,
    },
  });

  await tx.userStats.upsert({
    where: { userId },
    update: {},
    create: {
      userId,
    },
  });
}

/**
 * Atomically applies a coin or diamond balance change with a row lock and transaction log.
 */
export async function applyWalletMutationTx(
  tx: TxClient,
  params: {
    userId: string;
    currency: WalletCurrency;
    amount: number;
    type: WalletTransactionType;
    description: string;
    referenceId?: string;
  }
): Promise<{
  previousBalance: number;
  newBalance: number;
}> {
  if (!Number.isInteger(params.amount) || params.amount === 0) {
    throw new ValidationError('Transaction amount must be a non-zero integer.');
  }

  await ensureWalletAndStatsExistTx(tx, params.userId);
  await tx.$executeRaw`SELECT id FROM "PlayerWallet" WHERE "userId" = ${params.userId} FOR UPDATE`;

  const wallet = await tx.playerWallet.findUniqueOrThrow({
    where: { userId: params.userId },
  });

  const previousBalance =
    params.currency === WalletCurrency.COINS ? wallet.coins : wallet.diamonds;
  const newBalance = previousBalance + params.amount;

  if (newBalance < 0) {
    throw new InvalidActionError(
      params.currency === WalletCurrency.COINS
        ? 'Insufficient coins balance for this operation.'
        : 'Insufficient diamonds balance for this operation.',
      'INSUFFICIENT_FUNDS'
    );
  }

  await tx.playerWallet.update({
    where: { userId: params.userId },
    data:
      params.currency === WalletCurrency.COINS
        ? { coins: newBalance }
        : { diamonds: newBalance },
  });

  await tx.walletTransaction.create({
    data: {
      userId: params.userId,
      type: params.type,
      currency: params.currency,
      amount: params.amount,
      previousBalance,
      newBalance,
      description: params.description,
      referenceId: params.referenceId ?? null,
    },
  });

  return { previousBalance, newBalance };
}

/**
 * Synchronizes permanent UserCard ownership and round stats when a player clicks GET.
 * Runs inside the same PostgreSQL transaction as the match collection update.
 */
export async function syncRoundCollectionToInventoryTx(
  tx: TxClient,
  params: {
    winnerUserId: string | null;
    loserUserId: string | null;
    collectedCardIds: string[];
    matchId: string;
  }
): Promise<void> {
  if (params.collectedCardIds.length === 0) {
    return;
  }

  // Group counts per cardId in deterministic sorted order to prevent deadlocks
  const countsByCard = new Map<string, number>();
  for (const cardId of params.collectedCardIds) {
    countsByCard.set(cardId, (countsByCard.get(cardId) ?? 0) + 1);
  }
  const sortedCardEntries = Array.from(countsByCard.entries()).sort(([a], [b]) =>
    a.localeCompare(b)
  );

  if (params.winnerUserId) {
    await ensureWalletAndStatsExistTx(tx, params.winnerUserId);

    for (const [cardId, qty] of sortedCardEntries) {
      await tx.userCard.upsert({
        where: {
          userId_cardId: {
            userId: params.winnerUserId,
            cardId,
          },
        },
        update: {
          quantity: { increment: qty },
        },
        create: {
          userId: params.winnerUserId,
          cardId,
          quantity: qty,
        },
      });
    }

    await tx.userStats.update({
      where: { userId: params.winnerUserId },
      data: {
        roundsWon: { increment: 1 },
        cardsCollectedTotal: { increment: params.collectedCardIds.length },
      },
    });
  }

  if (params.loserUserId && params.loserUserId !== params.winnerUserId) {
    await ensureWalletAndStatsExistTx(tx, params.loserUserId);

    for (const [cardId, qty] of sortedCardEntries) {
      const existing = await tx.userCard.findUnique({
        where: {
          userId_cardId: {
            userId: params.loserUserId,
            cardId,
          },
        },
      });
      if (existing && existing.quantity > 0) {
        await tx.userCard.update({
          where: { id: existing.id },
          data: {
            quantity: Math.max(0, existing.quantity - qty),
          },
        });
      }
    }

    await tx.userStats.update({
      where: { userId: params.loserUserId },
      data: {
        cardsLostTotal: { increment: params.collectedCardIds.length },
      },
    });
  }
}

/**
 * Credits match-end XP, win/loss/draw stats, and Coin rewards atomically once per match.
 */
export async function settleMatchCompletionRewardsTx(
  tx: TxClient,
  params: {
    matchId: string;
    overallWinnerPlayerId: string | null;
    players: Array<{ id: string; userId: string | null; playerName: string }>;
  }
): Promise<void> {
  const lockedMatch = await tx.gameMatch.findUnique({
    where: { id: params.matchId },
    select: { id: true, rewardsSettled: true },
  });

  if (!lockedMatch || lockedMatch.rewardsSettled) {
    return;
  }

  await tx.gameMatch.update({
    where: { id: params.matchId },
    data: { rewardsSettled: true },
  });

  const isDraw = params.overallWinnerPlayerId === null;

  for (const player of params.players) {
    if (!player.userId) continue;

    await ensureWalletAndStatsExistTx(tx, player.userId);

    const isWinner = !isDraw && player.id === params.overallWinnerPlayerId;
    const xpGain = isDraw
      ? MATCH_DRAW_XP
      : isWinner
        ? MATCH_WIN_XP
        : MATCH_LOSS_XP;
    const coinReward = isDraw
      ? MATCH_DRAW_COINS
      : isWinner
        ? MATCH_WIN_COINS
        : MATCH_PARTICIPATION_COINS;

    const currentStats = await tx.userStats.findUniqueOrThrow({
      where: { userId: player.userId },
    });
    const nextXp = currentStats.xp + xpGain;
    const nextLevel = calculateLevelFromXp(nextXp).level;

    await tx.userStats.update({
      where: { userId: player.userId },
      data: {
        gamesPlayed: { increment: 1 },
        gamesWon: isWinner ? { increment: 1 } : undefined,
        gamesLost: !isDraw && !isWinner ? { increment: 1 } : undefined,
        gamesDrawn: isDraw ? { increment: 1 } : undefined,
        xp: nextXp,
        level: nextLevel,
      },
    });

    await applyWalletMutationTx(tx, {
      userId: player.userId,
      currency: WalletCurrency.COINS,
      amount: coinReward,
      type: WalletTransactionType.MATCH_REWARD,
      description: isDraw
        ? `Match draw reward (+${coinReward} Coins)`
        : isWinner
          ? `Match victory reward (+${coinReward} Coins)`
          : `Match participation reward (+${coinReward} Coins)`,
      referenceId: `match:${params.matchId}:player:${player.id}`,
    });
  }
}

export async function getAccountProfile(
  userId: string
): Promise<AccountProfileView> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      wallet: true,
      stats: true,
    },
  });

  if (!user) {
    throw new NotFoundError('User account not found.', 'USER_NOT_FOUND');
  }

  // Ensure wallet/stats exist safely without triggering starter rewards
  let wallet = user.wallet;
  let stats = user.stats;
  if (!wallet || !stats) {
    await prisma.$transaction(async (tx) => {
      await ensureWalletAndStatsExistTx(tx, user.id);
    });
    wallet = await prisma.playerWallet.findUniqueOrThrow({
      where: { userId: user.id },
    });
    stats = await prisma.userStats.findUniqueOrThrow({
      where: { userId: user.id },
    });
  }

  const [inventoryAgg, uniqueCardCount, uploadedCatalogCount] =
    await Promise.all([
      prisma.userCard.aggregate({
        where: { userId: user.id, quantity: { gt: 0 } },
        _sum: { quantity: true },
      }),
      prisma.userCard.count({
        where: { userId: user.id, quantity: { gt: 0 } },
      }),
      prisma.card.count({
        where: { imageUrl: { startsWith: '/cards/' } },
      }),
    ]);

  const nowMs = Date.now();
  const lastDailyMs = wallet.lastDailyRewardAt?.getTime() ?? null;
  const nextDailyMs =
    lastDailyMs !== null ? lastDailyMs + DAILY_REWARD_COOLDOWN_MS : null;
  const canClaimDailyReward = nextDailyMs === null || nowMs >= nextDailyMs;
  const levelInfo = calculateLevelFromXp(stats.xp);

  return {
    user: {
      id: user.id,
      userCode: user.userCode,
      name: user.name,
      email: user.email,
      createdAt: user.createdAt.toISOString(),
      lastLoginAt: user.lastLoginAt ? user.lastLoginAt.toISOString() : null,
    },
    wallet: {
      id: wallet.id,
      coins: wallet.coins,
      diamonds: wallet.diamonds,
      starterCoinsGranted: wallet.starterCoinsGranted,
      starterCardsGranted: wallet.starterCardsGranted,
      starterGrantedAt: wallet.starterGrantedAt
        ? wallet.starterGrantedAt.toISOString()
        : null,
      lastDailyRewardAt: wallet.lastDailyRewardAt
        ? wallet.lastDailyRewardAt.toISOString()
        : null,
      canClaimDailyReward,
      nextDailyRewardAt:
        nextDailyMs !== null && !canClaimDailyReward
          ? new Date(nextDailyMs).toISOString()
          : null,
    },
    stats: {
      gamesPlayed: stats.gamesPlayed,
      gamesWon: stats.gamesWon,
      gamesLost: stats.gamesLost,
      gamesDrawn: stats.gamesDrawn,
      roundsWon: stats.roundsWon,
      cardsCollectedTotal: stats.cardsCollectedTotal,
      cardsLostTotal: stats.cardsLostTotal,
      xp: stats.xp,
      level: levelInfo.level,
      xpIntoLevel: levelInfo.xpIntoLevel,
      xpForNextLevel: levelInfo.xpForNextLevel,
    },
    inventorySummary: {
      totalCardsOwned: inventoryAgg._sum.quantity ?? 0,
      uniqueCardsOwned: uniqueCardCount,
    },
    catalogStatus: {
      uploadedCatalogCount,
      starterCardsTarget: STARTER_CARDS_COUNT,
    },
  };
}

export async function getWalletForUser(userId: string) {
  const profile = await getAccountProfile(userId);
  return profile.wallet;
}

export async function getCardInventoryForUser(userId: string) {
  const rows = await prisma.userCard.findMany({
    where: {
      userId,
      quantity: { gt: 0 },
    },
    include: {
      card: true,
    },
    orderBy: [{ card: { characterName: 'asc' } }, { card: { cardCode: 'asc' } }],
  });

  const totalCards = rows.reduce((sum, row) => sum + row.quantity, 0);

  return {
    totalCards,
    uniqueCards: rows.length,
    cards: rows.map((row) => ({
      id: row.id,
      cardId: row.card.id,
      cardCode: row.card.cardCode,
      characterId: row.card.characterId,
      characterName: row.card.characterName,
      category: row.card.category,
      tagline: row.card.tagline,
      imageUrl: row.card.imageUrl,
      quantity: row.quantity,
      acquiredAt: row.acquiredAt.toISOString(),
    })),
  };
}

export async function getWalletTransactionsForUser(
  userId: string,
  params?: { limit?: number; offset?: number }
) {
  const limit = Math.min(Math.max(params?.limit ?? 30, 1), 100);
  const offset = Math.max(params?.offset ?? 0, 0);

  const [transactions, total] = await Promise.all([
    prisma.walletTransaction.findMany({
      where: { userId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit,
      skip: offset,
    }),
    prisma.walletTransaction.count({
      where: { userId },
    }),
  ]);

  return {
    total,
    limit,
    offset,
    transactions: transactions.map((tx) => ({
      id: tx.id,
      type: tx.type,
      currency: tx.currency,
      amount: tx.amount,
      previousBalance: tx.previousBalance,
      newBalance: tx.newBalance,
      description: tx.description,
      referenceId: tx.referenceId,
      createdAt: tx.createdAt.toISOString(),
    })),
  };
}

export async function purchaseCardPackForUser(params: {
  userId: string;
  packId: string;
}) {
  const pack = SHOP_PACKS.find((p) => p.id === params.packId);
  if (!pack) {
    throw new NotFoundError('Selected shop pack does not exist.', 'PACK_NOT_FOUND');
  }

  return prisma.$transaction(async (tx) => {
    const uploadedCatalog = await getUploadedCatalogCardsTx(tx);
    if (uploadedCatalog.length === 0) {
      throw new AppError(
        'Card catalog is not uploaded yet. Upload card assets before purchasing packs.',
        503,
        'CARD_CATALOG_EMPTY'
      );
    }

    const balanceChange = await applyWalletMutationTx(tx, {
      userId: params.userId,
      currency: WalletCurrency.COINS,
      amount: -pack.priceCoins,
      type: WalletTransactionType.SHOP_PURCHASE,
      description: `Purchased ${pack.name} (${pack.cardCount} cards)`,
      referenceId: `pack:${pack.id}:${Date.now()}`,
    });

    const drawnCounts = new Map<string, number>();
    const awardedCards: Array<{
      cardId: string;
      cardCode: string;
      characterName: string;
      tagline: string;
      imageUrl: string;
    }> = [];

    for (let i = 0; i < pack.cardCount; i += 1) {
      const picked = uploadedCatalog[randomInt(0, uploadedCatalog.length)];
      drawnCounts.set(picked.id, (drawnCounts.get(picked.id) ?? 0) + 1);
      awardedCards.push({
        cardId: picked.id,
        cardCode: picked.cardCode,
        characterName: picked.characterName,
        tagline: picked.tagline,
        imageUrl: picked.imageUrl,
      });
    }

    const sortedEntries = Array.from(drawnCounts.entries()).sort(([a], [b]) =>
      a.localeCompare(b)
    );
    for (const [cardId, qty] of sortedEntries) {
      await tx.userCard.upsert({
        where: {
          userId_cardId: {
            userId: params.userId,
            cardId,
          },
        },
        update: {
          quantity: { increment: qty },
        },
        create: {
          userId: params.userId,
          cardId,
          quantity: qty,
        },
      });
    }

    const totalCardsAgg = await tx.userCard.aggregate({
      where: { userId: params.userId, quantity: { gt: 0 } },
      _sum: { quantity: true },
    });

    return {
      pack,
      coins: balanceChange.newBalance,
      previousCoins: balanceChange.previousBalance,
      totalCardsOwned: totalCardsAgg._sum.quantity ?? 0,
      awardedCards,
    };
  });
}

export async function claimDailyCoinRewardForUser(userId: string) {
  return prisma.$transaction(async (tx) => {
    await ensureWalletAndStatsExistTx(tx, userId);
    await tx.$executeRaw`SELECT id FROM "PlayerWallet" WHERE "userId" = ${userId} FOR UPDATE`;

    const wallet = await tx.playerWallet.findUniqueOrThrow({
      where: { userId },
    });

    const now = new Date();
    if (wallet.lastDailyRewardAt) {
      const nextEligibleAt =
        wallet.lastDailyRewardAt.getTime() + DAILY_REWARD_COOLDOWN_MS;
      if (now.getTime() < nextEligibleAt) {
        throw new InvalidActionError(
          'Daily reward already claimed. Come back after 24 hours.',
          'DAILY_REWARD_COOLDOWN'
        );
      }
    }

    await tx.playerWallet.update({
      where: { userId },
      data: { lastDailyRewardAt: now },
    });

    const balanceChange = await applyWalletMutationTx(tx, {
      userId,
      currency: WalletCurrency.COINS,
      amount: DAILY_REWARD_COINS,
      type: WalletTransactionType.DAILY_REWARD,
      description: `Daily check-in reward (+${DAILY_REWARD_COINS} Coins)`,
      referenceId: `daily:${now.toISOString().slice(0, 10)}`,
    });

    return {
      rewardCoins: DAILY_REWARD_COINS,
      coins: balanceChange.newBalance,
      previousCoins: balanceChange.previousBalance,
      claimedAt: now.toISOString(),
    };
  });
}

export interface ArrangedCardSlot {
  position: number;
  instanceId: string;
  cardId: string;
  cardCode: string;
  characterId: string;
  characterName: string;
  imageUrl: string;
}

/**
 * Reconciles a saved cardId sequence against authoritative UserCard quantities.
 * - Preserves existing saved ordering up to each cardId's current owned quantity.
 * - Drops excess occurrences if cards were lost.
 * - Appends newly acquired cards cleanly at the end.
 */
export function reconcileOrderedCardIds(
  ownedRows: Array<{ cardId: string; quantity: number }>,
  savedOrder: readonly string[]
): string[] {
  const remainingByCardId = new Map<string, number>();
  for (const row of ownedRows) {
    if (row.quantity > 0) {
      remainingByCardId.set(
        row.cardId,
        (remainingByCardId.get(row.cardId) ?? 0) + row.quantity
      );
    }
  }

  const result: string[] = [];

  for (const cardId of savedOrder) {
    const remaining = remainingByCardId.get(cardId) ?? 0;
    if (remaining > 0) {
      result.push(cardId);
      remainingByCardId.set(cardId, remaining - 1);
    }
  }

  for (const row of ownedRows) {
    const remaining = remainingByCardId.get(row.cardId) ?? 0;
    for (let i = 0; i < remaining; i += 1) {
      result.push(row.cardId);
    }
    remainingByCardId.set(row.cardId, 0);
  }

  return result;
}

export async function getArrangedInventoryForUser(userId: string): Promise<{
  totalCards: number;
  updatedAt: string | null;
  cards: ArrangedCardSlot[];
}> {
  const [ownedRows, arrangement] = await Promise.all([
    prisma.userCard.findMany({
      where: { userId, quantity: { gt: 0 } },
      include: { card: true },
      orderBy: [{ card: { characterName: 'asc' } }, { card: { cardCode: 'asc' } }],
    }),
    prisma.userCardArrangement.findUnique({
      where: { userId },
      select: { orderedCardIds: true, updatedAt: true },
    }),
  ]);

  const cardMetaMap = new Map(ownedRows.map((row) => [row.cardId, row.card]));
  const orderedCardIds = reconcileOrderedCardIds(
    ownedRows,
    arrangement?.orderedCardIds ?? []
  );

  const occurrenceCounter = new Map<string, number>();
  const cards: ArrangedCardSlot[] = [];

  orderedCardIds.forEach((cardId, idx) => {
    const card = cardMetaMap.get(cardId);
    if (!card) return;
    const occurrence = (occurrenceCounter.get(cardId) ?? 0) + 1;
    occurrenceCounter.set(cardId, occurrence);

    cards.push({
      position: idx + 1,
      instanceId: `${card.id}#${occurrence}`,
      cardId: card.id,
      cardCode: card.cardCode,
      characterId: card.characterId,
      characterName: card.characterName,
      imageUrl: card.imageUrl,
    });
  });

  return {
    totalCards: cards.length,
    updatedAt: arrangement?.updatedAt
      ? arrangement.updatedAt.toISOString()
      : null,
    cards,
  };
}

export async function saveArrangedInventoryOrderForUser(
  userId: string,
  submittedCardIds: string[]
): Promise<{
  totalCards: number;
  updatedAt: string;
}> {
  return prisma.$transaction(async (tx) => {
    await ensureWalletAndStatsExistTx(tx, userId);
    await tx.$executeRaw`SELECT id FROM "PlayerWallet" WHERE "userId" = ${userId} FOR UPDATE`;

    const ownedRows = await tx.userCard.findMany({
      where: { userId, quantity: { gt: 0 } },
      select: { cardId: true, quantity: true },
    });

    const expectedCounts = new Map<string, number>();
    let expectedTotal = 0;
    for (const row of ownedRows) {
      expectedCounts.set(row.cardId, row.quantity);
      expectedTotal += row.quantity;
    }

    if (submittedCardIds.length !== expectedTotal) {
      throw new ValidationError(
        `Submitted card arrangement length (${submittedCardIds.length}) does not match your owned inventory (${expectedTotal}).`,
        'INVALID_CARD_ORDER'
      );
    }

    const submittedCounts = new Map<string, number>();
    for (const cardId of submittedCardIds) {
      if (!expectedCounts.has(cardId)) {
        throw new ValidationError(
          'Card arrangement contains a card you do not own.',
          'INVALID_CARD_ORDER'
        );
      }
      submittedCounts.set(cardId, (submittedCounts.get(cardId) ?? 0) + 1);
    }

    for (const [cardId, expectedQty] of expectedCounts.entries()) {
      if ((submittedCounts.get(cardId) ?? 0) !== expectedQty) {
        throw new ValidationError(
          'Submitted card arrangement quantities do not match your owned inventory.',
          'INVALID_CARD_ORDER'
        );
      }
    }

    const saved = await tx.userCardArrangement.upsert({
      where: { userId },
      update: { orderedCardIds: submittedCardIds },
      create: { userId, orderedCardIds: submittedCardIds },
    });

    return {
      totalCards: expectedTotal,
      updatedAt: saved.updatedAt.toISOString(),
    };
  });
}

export interface UserCatalogAuditEntry {
  userId: string;
  userCode: string;
  name: string;
  starterCardsGranted: boolean;
  uniqueOwnedTotal: number;
  uniqueUploadedOwned: number;
  totalQuantityOwned: number;
  missingUploadedCount: number;
  missingUploadedCardIds: string[];
}

export interface CatalogCoverageAuditReport {
  totalCatalogCards: number;
  uploadedCatalogCards: number;
  nonUploadedPlaceholderCards: number;
  users: UserCatalogAuditEntry[];
}

/**
 * Audits every user's UserCard inventory against the complete uploaded Card catalog (/cards/).
 */
export async function auditUserCatalogCoverage(
  db: TxClient | typeof prisma = prisma
): Promise<CatalogCoverageAuditReport> {
  const [totalCatalogCards, uploadedCatalog, users] = await Promise.all([
    db.card.count(),
    getUploadedCatalogCardsTx(db),
    db.user.findMany({
      select: {
        id: true,
        userCode: true,
        name: true,
        wallet: { select: { starterCardsGranted: true } },
        inventory: {
          select: { cardId: true, quantity: true },
        },
      },
      orderBy: { createdAt: 'asc' },
    }),
  ]);

  const uploadedIds = new Set(uploadedCatalog.map((c) => c.id));

  const userEntries: UserCatalogAuditEntry[] = users.map((u) => {
    const existingRecordSet = new Set(u.inventory.map((r) => r.cardId));
    const activeRows = u.inventory.filter((r) => r.quantity > 0);
    const activeOwnedSet = new Set(activeRows.map((r) => r.cardId));
    const uniqueUploadedOwned = activeRows.filter((r) =>
      uploadedIds.has(r.cardId)
    ).length;
    const totalQuantityOwned = activeRows.reduce((s, r) => s + r.quantity, 0);
    const missingUploadedCardIds = uploadedCatalog
      .filter((c) => !existingRecordSet.has(c.id))
      .map((c) => c.id);

    return {
      userId: u.id,
      userCode: u.userCode,
      name: u.name,
      starterCardsGranted: Boolean(u.wallet?.starterCardsGranted),
      uniqueOwnedTotal: activeOwnedSet.size,
      uniqueUploadedOwned,
      totalQuantityOwned,
      missingUploadedCount: missingUploadedCardIds.length,
      missingUploadedCardIds,
    };
  });

  return {
    totalCatalogCards,
    uploadedCatalogCards: uploadedCatalog.length,
    nonUploadedPlaceholderCards: totalCatalogCards - uploadedCatalog.length,
    users: userEntries,
  };
}

export interface SyncMissingCardsReport {
  uploadedCatalogCards: number;
  usersChecked: number;
  usersUpdated: number;
  totalMissingCardsInserted: number;
  perUser: Array<{
    userCode: string;
    name: string;
    missingBefore: number;
    insertedCount: number;
    missingAfter: number;
  }>;
}

/**
 * Explicitly inserts quantity = 1 UserCard rows ONLY for uploaded catalog cardIds
 * that are completely missing from starter-granted users' inventories.
 * Never modifies existing UserCard quantities, never duplicates existing cards,
 * and skips users without starterCardsGranted = true.
 */
export async function syncMissingUploadedCardsForExistingUsers(
  targetUserIds?: readonly string[]
): Promise<SyncMissingCardsReport> {
  const beforeAudit = await auditUserCatalogCoverage(prisma);
  const now = new Date();
  let usersUpdated = 0;
  let totalMissingCardsInserted = 0;
  const perUser: SyncMissingCardsReport['perUser'] = [];

  for (const userEntry of beforeAudit.users) {
    if (targetUserIds && !targetUserIds.includes(userEntry.userId)) {
      continue;
    }

    if (!userEntry.starterCardsGranted) {
      continue;
    }

    if (userEntry.missingUploadedCardIds.length === 0) {
      perUser.push({
        userCode: userEntry.userCode,
        name: userEntry.name,
        missingBefore: 0,
        insertedCount: 0,
        missingAfter: 0,
      });
      continue;
    }

    const result = await prisma.userCard.createMany({
      data: userEntry.missingUploadedCardIds.map((cardId) => ({
        userId: userEntry.userId,
        cardId,
        quantity: 1,
        acquiredAt: now,
      })),
      skipDuplicates: true,
    });

    if (result.count > 0) {
      usersUpdated += 1;
      totalMissingCardsInserted += result.count;
    }

    perUser.push({
      userCode: userEntry.userCode,
      name: userEntry.name,
      missingBefore: userEntry.missingUploadedCount,
      insertedCount: result.count,
      missingAfter: userEntry.missingUploadedCount - result.count,
    });
  }

  return {
    uploadedCatalogCards: beforeAudit.uploadedCatalogCards,
    usersChecked: perUser.length,
    usersUpdated,
    totalMissingCardsInserted,
    perUser,
  };
}
