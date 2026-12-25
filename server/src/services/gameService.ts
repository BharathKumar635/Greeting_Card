import { CardStatus, Prisma } from '@prisma/client';
import { buildMatchPackFromOwnedInventory } from '../game/deck';
import { resolveCollectMatchAction, resolveDrawAction } from '../game/engine';
import {
  reconcileOrderedCardIds,
  settleMatchCompletionRewardsTx,
  syncRoundCollectionToInventoryTx,
} from './accountService';
import { closeVoiceRoom } from './voiceService';
import { GAME_RULES } from '../game/rules';
import {
  AuthoritativeGameState,
  BenchCardView,
  CardCategoryType,
  CardStatusType,
  EngineCardItem,
  EngineCollectOutcome,
  EngineDrawOutcome,
  LastMatchEventView,
  MatchStatusType,
  PendingMatchView,
  PlayerStateView,
  RoomStatusType,
  SharedBenchCardView,
} from '../game/types';
import { prisma } from '../prisma/client';
import { InvalidActionError, NotFoundError } from '../utils/errors';
import { normalizeRoomCode } from '../utils/roomCode';

type TxClient = Prisma.TransactionClient;

async function buildPlayerMatchPack(
  tx: TxClient,
  playerId: string,
  packSize = GAME_RULES.PACK_SIZE
): Promise<string[]> {
  const player = await tx.gamePlayer.findUnique({
    where: { id: playerId },
    select: { userId: true },
  });

  if (!player?.userId) {
    throw new InvalidActionError(
      GAME_RULES.MIN_CARDS_TO_PLAY_MESSAGE,
      'INSUFFICIENT_CARDS_TO_PLAY'
    );
  }

  const [ownedRows, arrangement] = await Promise.all([
    tx.userCard.findMany({
      where: {
        userId: player.userId,
        quantity: { gt: 0 },
      },
      select: {
        cardId: true,
        quantity: true,
      },
      orderBy: { cardId: 'asc' },
    }),
    tx.userCardArrangement.findUnique({
      where: { userId: player.userId },
      select: { orderedCardIds: true },
    }),
  ]);

  const totalOwned = ownedRows.reduce((sum, row) => sum + row.quantity, 0);
  if (totalOwned < GAME_RULES.MIN_CARDS_TO_PLAY) {
    throw new InvalidActionError(
      GAME_RULES.MIN_CARDS_TO_PLAY_MESSAGE,
      'INSUFFICIENT_CARDS_TO_PLAY'
    );
  }

  const reconciledOrder =
    arrangement && arrangement.orderedCardIds.length > 0
      ? reconcileOrderedCardIds(ownedRows, arrangement.orderedCardIds)
      : null;

  return buildMatchPackFromOwnedInventory(ownedRows, reconciledOrder, packSize);
}

export async function initializeMatchCardsTx(
  tx: TxClient,
  matchId: string,
  player1Id: string,
  player2Id: string
): Promise<void> {
  const existingCount = await tx.playerCard.count({
    where: { matchId },
  });

  if (existingCount > 0) {
    return;
  }

  const [pack1, pack2] = await Promise.all([
    buildPlayerMatchPack(tx, player1Id, GAME_RULES.PACK_SIZE),
    buildPlayerMatchPack(tx, player2Id, GAME_RULES.PACK_SIZE),
  ]);

  const playerCardsData: Prisma.PlayerCardCreateManyInput[] = [];

  pack1.forEach((cardId, index) => {
    playerCardsData.push({
      matchId,
      playerId: player1Id,
      cardId,
      position: index,
      status: CardStatus.IN_PACK,
    });
  });

  pack2.forEach((cardId, index) => {
    playerCardsData.push({
      matchId,
      playerId: player2Id,
      cardId,
      position: index,
      status: CardStatus.IN_PACK,
    });
  });

  await tx.playerCard.createMany({
    data: playerCardsData,
  });
}

export async function buildAuthoritativeGameState(
  roomId: string,
  db: TxClient | typeof prisma = prisma
): Promise<AuthoritativeGameState> {
  const room = await db.gameRoom.findUnique({
    where: { id: roomId },
    include: {
      players: {
        orderBy: { playerNumber: 'asc' },
      },
      match: true,
    },
  });

  if (!room) {
    throw new NotFoundError('Game room not found.');
  }

  const match = room.match;

  let playerViews: PlayerStateView[] = [];
  const benchMap = new Map<string, BenchCardView[]>();
  const sharedBenchCards: SharedBenchCardView[] = [];

  if (match) {
    const [packCounts, earnedCounts, lostCounts, benchRows] = await Promise.all([
      db.playerCard.groupBy({
        by: ['playerId'],
        where: { matchId: match.id, status: CardStatus.IN_PACK },
        _count: { _all: true },
      }),
      db.playerCard.groupBy({
        by: ['collectedByPlayerId'],
        where: {
          matchId: match.id,
          status: CardStatus.COLLECTED,
          collectedByPlayerId: { not: null },
        },
        _count: { _all: true },
      }),
      db.playerCard.groupBy({
        by: ['playerId'],
        where: {
          matchId: match.id,
          status: CardStatus.COLLECTED,
          collectedByPlayerId: { not: null },
        },
        _count: { _all: true },
      }),
      db.playerCard.findMany({
        where: { matchId: match.id, status: CardStatus.ON_BENCH },
        orderBy: [{ benchOrder: 'asc' }, { position: 'asc' }],
        include: { card: true },
      }),
    ]);

    const packCountMap = new Map<string, number>();
    for (const row of packCounts) {
      packCountMap.set(row.playerId, row._count._all);
    }

    const earnedCountMap = new Map<string, number>();
    for (const row of earnedCounts) {
      if (row.collectedByPlayerId) {
        earnedCountMap.set(row.collectedByPlayerId, row._count._all);
      }
    }

    const lostCountMap = new Map<string, number>();
    for (const row of lostCounts) {
      lostCountMap.set(row.playerId, row._count._all);
    }

    const playerInfoMap = new Map(
      room.players.map((p) => [
        p.id,
        { playerNumber: p.playerNumber as 1 | 2, playerName: p.playerName },
      ])
    );

    for (const row of benchRows) {
      const list = benchMap.get(row.playerId) ?? [];
      const order = row.benchOrder ?? sharedBenchCards.length + 1;
      const view: BenchCardView = {
        playerCardId: row.id,
        cardId: row.card.id,
        cardCode: row.card.cardCode,
        characterId: row.card.characterId,
        characterName: row.card.characterName,
        category: row.card.category as CardCategoryType,
        tagline: row.card.tagline,
        imageUrl: row.card.imageUrl,
        position: row.position,
        benchOrder: order,
      };
      list.push(view);
      benchMap.set(row.playerId, list);

      const ownerInfo = playerInfoMap.get(row.playerId);
      if (ownerInfo) {
        sharedBenchCards.push({
          ...view,
          playerId: row.playerId,
          playerNumber: ownerInfo.playerNumber,
          playerName: ownerInfo.playerName,
        });
      }
    }

    playerViews = room.players.map((p) => {
      const remainingPackCount = packCountMap.get(p.id) ?? 0;
      const earnedCount = earnedCountMap.get(p.id) ?? 0;
      const lostCount = lostCountMap.get(p.id) ?? 0;
      const benchCards = benchMap.get(p.id) ?? [];
      const totalCount = remainingPackCount + benchCards.length + earnedCount;

      return {
        id: p.id,
        playerNumber: p.playerNumber as 1 | 2,
        playerName: p.playerName,
        connected: p.connected,
        remainingPackCount,
        totalCount,
        lostCount,
        earnedCount,
        collectedCount: earnedCount,
        benchCards,
        benchCard:
          benchCards.length > 0 ? benchCards[benchCards.length - 1] : null,
      };
    });
  } else {
    playerViews = room.players.map((p) => ({
      id: p.id,
      playerNumber: p.playerNumber as 1 | 2,
      playerName: p.playerName,
      connected: p.connected,
      remainingPackCount: 0,
      totalCount: 0,
      lostCount: 0,
      earnedCount: 0,
      collectedCount: 0,
      benchCards: [],
      benchCard: null,
    }));
  }

  let pendingMatch: PendingMatchView | null = null;
  if (
    match &&
    match.status === 'PENDING_COLLECTION' &&
    match.pendingWinnerId &&
    match.pendingCharacterId &&
    match.pendingCharacterName
  ) {
    const winner = playerViews.find((p) => p.id === match.pendingWinnerId);
    const loser = playerViews.find((p) => p.id !== match.pendingWinnerId);

    if (winner && loser) {
      const actorCard =
        winner.benchCards.find(
          (c) => c.playerCardId === match.pendingActorCardId
        ) ?? winner.benchCard;
      const opponentCard =
        loser.benchCards.find(
          (c) => c.playerCardId === match.pendingOpponentCardId
        ) ?? loser.benchCard;

      pendingMatch = {
        winnerPlayerId: winner.id,
        winnerPlayerNumber: winner.playerNumber,
        winnerName: winner.playerName,
        loserPlayerId: loser.id,
        loserPlayerNumber: loser.playerNumber,
        loserName: loser.playerName,
        characterId: match.pendingCharacterId,
        characterName: match.pendingCharacterName,
        imageUrl: match.pendingImageUrl ?? '',
        actorCard,
        opponentCard,
        opponentPileCount: loser.benchCards.length,
        winnerPileCount: winner.benchCards.length,
      };
    }
  }

  let lastMatchEvent: LastMatchEventView | null = null;
  if (
    match?.lastRoundWinnerId &&
    match.lastMatchedCharacterId &&
    match.lastMatchedCharacterName
  ) {
    const roundWinner = room.players.find(
      (p) => p.id === match.lastRoundWinnerId
    );
    if (roundWinner) {
      lastMatchEvent = {
        winnerPlayerId: roundWinner.id,
        winnerPlayerNumber: roundWinner.playerNumber as 1 | 2,
        winnerName: roundWinner.playerName,
        characterId: match.lastMatchedCharacterId,
        characterName: match.lastMatchedCharacterName,
        imageUrl: match.lastMatchedImageUrl ?? '',
        collectedCardsAwarded: 0,
        returnedOwnCardsCount: 0,
      };
    }
  }

  return {
    roomId: room.id,
    roomCode: room.roomCode,
    roomStatus: room.status as RoomStatusType,
    matchId: match?.id ?? null,
    matchStatus: (match?.status ?? 'WAITING') as MatchStatusType,
    currentTurn: (match?.currentTurn ?? 1) as 1 | 2,
    turnNumber: match?.turnNumber ?? 1,
    connectedPlayerCount: room.players.filter((p) => p.connected).length,
    totalPlayerCount: room.players.length,
    winnerId: match?.winnerId ?? null,
    lastActionMessage: match?.lastActionMessage ?? null,
    pendingMatch,
    lastMatchEvent,
    sharedBenchCards,
    players: playerViews,
  };
}

function toEngineCardItem(row: {
  id: string;
  playerId: string;
  cardId: string;
  position: number;
  benchOrder: number | null;
  status: CardStatus;
  card: {
    characterId: string;
    characterName: string;
    category: string;
    tagline: string;
    imageUrl: string;
  };
}): EngineCardItem {
  return {
    playerCardId: row.id,
    playerId: row.playerId,
    cardId: row.cardId,
    characterId: row.card.characterId,
    characterName: row.card.characterName,
    category: row.card.category as CardCategoryType,
    tagline: row.card.tagline,
    imageUrl: row.card.imageUrl,
    position: row.position,
    benchOrder: row.benchOrder,
    status: row.status as CardStatusType,
  };
}

export interface DrawCardTransactionResult {
  outcome: EngineDrawOutcome;
  drawnBenchCard: BenchCardView;
  actingPlayerId: string;
  actingPlayerNumber: 1 | 2;
  gameState: AuthoritativeGameState;
}

export async function executeDrawCard(params: {
  roomCode: string;
  sessionToken: string;
}): Promise<DrawCardTransactionResult> {
  const code = normalizeRoomCode(params.roomCode);

  const txResult = await prisma.$transaction(async (tx) => {
    const room = await tx.gameRoom.findUnique({
      where: { roomCode: code },
      include: {
        players: { orderBy: { playerNumber: 'asc' } },
        match: true,
      },
    });

    if (!room || !room.match) {
      throw new NotFoundError('Game room or active match not found.');
    }

    await tx.$executeRaw`SELECT id FROM "GameMatch" WHERE id = ${room.match.id} FOR UPDATE`;

    const lockedMatch = await tx.gameMatch.findUnique({
      where: { id: room.match.id },
    });
    if (!lockedMatch) {
      throw new NotFoundError('Game match not found.');
    }

    const actingPlayer = room.players.find(
      (p) => p.sessionToken === params.sessionToken
    );
    if (!actingPlayer) {
      throw new InvalidActionError(
        'You are not an authorized player in this room.',
        'UNAUTHORIZED_PLAYER'
      );
    }

    const opponentPlayer = room.players.find((p) => p.id !== actingPlayer.id);
    if (!opponentPlayer) {
      throw new InvalidActionError(
        'Waiting for the second player to join before drawing cards.',
        'OPPONENT_NOT_JOINED'
      );
    }

    const [
      actorRemainingCount,
      opponentRemainingCount,
      actorEarnedCount,
      opponentEarnedCount,
      actorNextCardRow,
      benchRows,
    ] = await Promise.all([
      tx.playerCard.count({
        where: {
          matchId: lockedMatch.id,
          playerId: actingPlayer.id,
          status: CardStatus.IN_PACK,
        },
      }),
      tx.playerCard.count({
        where: {
          matchId: lockedMatch.id,
          playerId: opponentPlayer.id,
          status: CardStatus.IN_PACK,
        },
      }),
      tx.playerCard.count({
        where: {
          matchId: lockedMatch.id,
          collectedByPlayerId: actingPlayer.id,
          status: CardStatus.COLLECTED,
        },
      }),
      tx.playerCard.count({
        where: {
          matchId: lockedMatch.id,
          collectedByPlayerId: opponentPlayer.id,
          status: CardStatus.COLLECTED,
        },
      }),
      tx.playerCard.findFirst({
        where: {
          matchId: lockedMatch.id,
          playerId: actingPlayer.id,
          status: CardStatus.IN_PACK,
        },
        orderBy: { position: 'asc' },
        include: { card: true },
      }),
      tx.playerCard.findMany({
        where: {
          matchId: lockedMatch.id,
          status: CardStatus.ON_BENCH,
        },
        orderBy: [{ benchOrder: 'asc' }, { position: 'asc' }],
        include: { card: true },
      }),
    ]);

    const actorBenchRows = benchRows
      .filter((r) => r.playerId === actingPlayer.id)
      .map(toEngineCardItem);
    const opponentBenchRows = benchRows
      .filter((r) => r.playerId === opponentPlayer.id)
      .map(toEngineCardItem);

    const outcome = resolveDrawAction({
      matchStatus: lockedMatch.status as MatchStatusType,
      currentTurn: lockedMatch.currentTurn as 1 | 2,
      turnNumber: lockedMatch.turnNumber,
      actingPlayer: {
        id: actingPlayer.id,
        playerNumber: actingPlayer.playerNumber as 1 | 2,
        playerName: actingPlayer.playerName,
        remainingPackCount: actorRemainingCount,
        earnedCount: actorEarnedCount,
        benchCards: actorBenchRows,
        nextPackCard: actorNextCardRow ? toEngineCardItem(actorNextCardRow) : null,
      },
      opponentPlayer: {
        id: opponentPlayer.id,
        playerNumber: opponentPlayer.playerNumber as 1 | 2,
        playerName: opponentPlayer.playerName,
        remainingPackCount: opponentRemainingCount,
        earnedCount: opponentEarnedCount,
        benchCards: opponentBenchRows,
      },
    });

    await tx.playerCard.update({
      where: { id: outcome.drawnCard.playerCardId },
      data: {
        status: CardStatus.ON_BENCH,
        benchOrder: outcome.assignedBenchOrder,
      },
    });

    if (outcome.isMatch) {
      await tx.gameMatch.update({
        where: { id: lockedMatch.id },
        data: {
          status: 'PENDING_COLLECTION',
          pendingWinnerId: actingPlayer.id,
          pendingCharacterId: outcome.matchedCharacterId,
          pendingCharacterName: outcome.matchedCharacterName,
          pendingImageUrl: outcome.matchedImageUrl,
          pendingActorCardId: outcome.drawnCard.playerCardId,
          pendingOpponentCardId: outcome.matchedOpponentCardId,
          lastActionMessage: outcome.actionMessage,
        },
      });
    } else {
      await tx.gameMatch.update({
        where: { id: lockedMatch.id },
        data: {
          currentTurn: outcome.nextTurn,
          turnNumber: outcome.nextTurnNumber,
          status: outcome.nextMatchStatus,
          winnerId: outcome.overallWinnerId,
          lastActionMessage: outcome.actionMessage,
        },
      });

      if (outcome.nextMatchStatus === 'COMPLETED') {
        await tx.gameRoom.update({
          where: { id: room.id },
          data: { status: 'COMPLETED' },
        });
        await settleMatchCompletionRewardsTx(tx, {
          matchId: lockedMatch.id,
          overallWinnerPlayerId: outcome.overallWinnerId,
          players: room.players,
        });
      }
    }

    const gameState = await buildAuthoritativeGameState(room.id, tx);

    const drawnBenchCard: BenchCardView = {
      playerCardId: actorNextCardRow!.id,
      cardId: actorNextCardRow!.card.id,
      cardCode: actorNextCardRow!.card.cardCode,
      characterId: actorNextCardRow!.card.characterId,
      characterName: actorNextCardRow!.card.characterName,
      category: actorNextCardRow!.card.category as CardCategoryType,
      tagline: actorNextCardRow!.card.tagline,
      imageUrl: actorNextCardRow!.card.imageUrl,
      position: actorNextCardRow!.position,
      benchOrder: outcome.assignedBenchOrder,
    };

    return {
      outcome,
      drawnBenchCard,
      actingPlayerId: actingPlayer.id,
      actingPlayerNumber: actingPlayer.playerNumber as 1 | 2,
      gameState,
    };
  });

  if (txResult.outcome.nextMatchStatus === 'COMPLETED') {
    await closeVoiceRoom(txResult.gameState.roomCode, txResult.gameState.roomId);
  }

  return txResult;
}

export interface CollectMatchTransactionResult {
  outcome: EngineCollectOutcome;
  matchEvent: LastMatchEventView;
  gameState: AuthoritativeGameState;
}

export async function executeCollectMatch(params: {
  roomCode: string;
  sessionToken: string;
}): Promise<CollectMatchTransactionResult> {
  const code = normalizeRoomCode(params.roomCode);

  const txResult = await prisma.$transaction(async (tx) => {
    const room = await tx.gameRoom.findUnique({
      where: { roomCode: code },
      include: {
        players: { orderBy: { playerNumber: 'asc' } },
        match: true,
      },
    });

    if (!room || !room.match) {
      throw new NotFoundError('Game room or active match not found.');
    }

    await tx.$executeRaw`SELECT id FROM "GameMatch" WHERE id = ${room.match.id} FOR UPDATE`;

    const lockedMatch = await tx.gameMatch.findUnique({
      where: { id: room.match.id },
    });
    if (!lockedMatch) {
      throw new NotFoundError('Game match not found.');
    }

    const actingPlayer = room.players.find(
      (p) => p.sessionToken === params.sessionToken
    );
    if (!actingPlayer) {
      throw new InvalidActionError(
        'You are not an authorized player in this room.',
        'UNAUTHORIZED_PLAYER'
      );
    }

    const opponentPlayer = room.players.find((p) => p.id !== actingPlayer.id);
    if (!opponentPlayer) {
      throw new InvalidActionError(
        'Opponent not found in this room.',
        'OPPONENT_NOT_JOINED'
      );
    }

    const [
      actorRemainingCount,
      opponentRemainingCount,
      actorEarnedCount,
      opponentEarnedCount,
      benchRows,
      maxPosResult,
    ] = await Promise.all([
      tx.playerCard.count({
        where: {
          matchId: lockedMatch.id,
          playerId: actingPlayer.id,
          status: CardStatus.IN_PACK,
        },
      }),
      tx.playerCard.count({
        where: {
          matchId: lockedMatch.id,
          playerId: opponentPlayer.id,
          status: CardStatus.IN_PACK,
        },
      }),
      tx.playerCard.count({
        where: {
          matchId: lockedMatch.id,
          collectedByPlayerId: actingPlayer.id,
          status: CardStatus.COLLECTED,
        },
      }),
      tx.playerCard.count({
        where: {
          matchId: lockedMatch.id,
          collectedByPlayerId: opponentPlayer.id,
          status: CardStatus.COLLECTED,
        },
      }),
      tx.playerCard.findMany({
        where: {
          matchId: lockedMatch.id,
          status: CardStatus.ON_BENCH,
        },
        orderBy: [{ benchOrder: 'asc' }, { position: 'asc' }],
        include: { card: true },
      }),
      tx.playerCard.aggregate({
        where: {
          matchId: lockedMatch.id,
          playerId: actingPlayer.id,
        },
        _max: { position: true },
      }),
    ]);

    const actorBenchRows = benchRows
      .filter((r) => r.playerId === actingPlayer.id)
      .map(toEngineCardItem);
    const opponentBenchRows = benchRows
      .filter((r) => r.playerId === opponentPlayer.id)
      .map(toEngineCardItem);

    const outcome = resolveCollectMatchAction({
      matchStatus: lockedMatch.status as MatchStatusType,
      currentTurn: lockedMatch.currentTurn as 1 | 2,
      turnNumber: lockedMatch.turnNumber,
      pendingWinnerId: lockedMatch.pendingWinnerId,
      actingPlayer: {
        id: actingPlayer.id,
        playerNumber: actingPlayer.playerNumber as 1 | 2,
        playerName: actingPlayer.playerName,
        remainingPackCount: actorRemainingCount,
        earnedCount: actorEarnedCount,
        benchCards: actorBenchRows,
      },
      opponentPlayer: {
        id: opponentPlayer.id,
        playerNumber: opponentPlayer.playerNumber as 1 | 2,
        playerName: opponentPlayer.playerName,
        remainingPackCount: opponentRemainingCount,
        earnedCount: opponentEarnedCount,
        benchCards: opponentBenchRows,
      },
    });

    // 1. Transfer opponent's entire current-round pile to winner's Earned (COLLECTED) pile
    if (outcome.opponentCollectedCardIds.length > 0) {
      await tx.playerCard.updateMany({
        where: {
          id: { in: outcome.opponentCollectedCardIds },
          matchId: lockedMatch.id,
        },
        data: {
          status: CardStatus.COLLECTED,
          collectedByPlayerId: actingPlayer.id,
          benchOrder: null,
        },
      });

      const collectedSet = new Set(outcome.opponentCollectedCardIds);
      const collectedCardDesignIds = benchRows
        .filter((r) => collectedSet.has(r.id))
        .map((r) => r.cardId);

      await syncRoundCollectionToInventoryTx(tx, {
        winnerUserId: actingPlayer.userId,
        loserUserId: opponentPlayer.userId,
        collectedCardIds: collectedCardDesignIds,
        matchId: lockedMatch.id,
      });
    }

    // 2. Return winner's own played cards to the bottom of winner's remaining pack
    let nextPackPosition = (maxPosResult._max.position ?? -1) + 1;
    for (const cardId of outcome.winnerReturnedCardIds) {
      await tx.playerCard.update({
        where: { id: cardId },
        data: {
          status: CardStatus.IN_PACK,
          benchOrder: null,
          position: nextPackPosition,
        },
      });
      nextPackPosition += 1;
    }

    const matchedCharId = lockedMatch.pendingCharacterId ?? '';
    const matchedCharName = lockedMatch.pendingCharacterName ?? '';
    const matchedImageUrl = lockedMatch.pendingImageUrl ?? '';

    await tx.gameMatch.update({
      where: { id: lockedMatch.id },
      data: {
        currentTurn: outcome.nextTurn,
        turnNumber: outcome.nextTurnNumber,
        status: outcome.nextMatchStatus,
        winnerId: outcome.overallWinnerId,
        lastRoundWinnerId: actingPlayer.id,
        lastMatchedCharacterId: matchedCharId,
        lastMatchedCharacterName: matchedCharName,
        lastMatchedImageUrl: matchedImageUrl,
        pendingWinnerId: null,
        pendingCharacterId: null,
        pendingCharacterName: null,
        pendingImageUrl: null,
        pendingActorCardId: null,
        pendingOpponentCardId: null,
        lastActionMessage: outcome.actionMessage,
      },
    });

    if (outcome.nextMatchStatus === 'COMPLETED') {
      await tx.gameRoom.update({
        where: { id: room.id },
        data: { status: 'COMPLETED' },
      });
      await settleMatchCompletionRewardsTx(tx, {
        matchId: lockedMatch.id,
        overallWinnerPlayerId: outcome.overallWinnerId,
        players: room.players,
      });
    }

    const gameState = await buildAuthoritativeGameState(room.id, tx);

    const matchEvent: LastMatchEventView = {
      winnerPlayerId: actingPlayer.id,
      winnerPlayerNumber: actingPlayer.playerNumber as 1 | 2,
      winnerName: actingPlayer.playerName,
      characterId: matchedCharId,
      characterName: matchedCharName,
      imageUrl: matchedImageUrl,
      collectedCardsAwarded: outcome.earnedCountAwarded,
      returnedOwnCardsCount: outcome.returnedOwnCardsCount,
    };

    return {
      outcome,
      matchEvent,
      gameState,
    };
  });

  if (txResult.outcome.nextMatchStatus === 'COMPLETED') {
    await closeVoiceRoom(txResult.gameState.roomCode, txResult.gameState.roomId);
  }

  return txResult;
}
