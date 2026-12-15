import { describe, expect, it } from 'vitest';
import { parseAllowedOrigins } from '../src/app';
import { buildShuffledPack } from '../src/game/deck';
import {
  checkCharacterMatch,
  determineOverallWinner,
  resolveCollectMatchAction,
  resolveDrawAction,
  validateTurnForDraw,
} from '../src/game/engine';
import { GAME_RULES } from '../src/game/rules';
import { EngineCardItem } from '../src/game/types';
import { EmptyPackError, InvalidActionError, TurnError } from '../src/utils/errors';

function makeCard(
  overrides: Partial<EngineCardItem> & { playerCardId: string; characterId: string }
): EngineCardItem {
  return {
    playerId: 'p1',
    cardId: `card-${overrides.characterId}`,
    characterName: overrides.characterId.toUpperCase(),
    category: 'TOLLYWOOD_HERO',
    tagline: 'Test greeting',
    imageUrl: `/cards/${overrides.characterId}.svg`,
    position: 0,
    benchOrder: null,
    status: 'IN_PACK',
    ...overrides,
  };
}

describe('Deck Builder', () => {
  it('builds a 50-card pack with equivalent items in shuffled order', () => {
    const catalog = Array.from({ length: 50 }, (_, i) => ({
      id: `c-${i}`,
      characterId: `char-${i % 10}`,
    }));

    const packA = buildShuffledPack(catalog, GAME_RULES.PACK_SIZE);
    const packB = buildShuffledPack(catalog, GAME_RULES.PACK_SIZE);

    expect(packA).toHaveLength(50);
    expect(packB).toHaveLength(50);

    const idsA = packA.map((c) => c.id).sort();
    const idsB = packB.map((c) => c.id).sort();
    expect(idsA).toEqual(idsB);
  });
});

describe('Turn Validation', () => {
  it('allows drawing when match is IN_PROGRESS, turn matches player, and pack has cards', () => {
    expect(() =>
      validateTurnForDraw({
        matchStatus: 'IN_PROGRESS',
        currentTurn: 1,
        actingPlayerNumber: 1,
        remainingPackCount: 50,
      })
    ).not.toThrow();
  });

  it('rejects drawing outside the player turn', () => {
    expect(() =>
      validateTurnForDraw({
        matchStatus: 'IN_PROGRESS',
        currentTurn: 1,
        actingPlayerNumber: 2,
        remainingPackCount: 50,
      })
    ).toThrow(TurnError);
  });

  it('rejects drawing when pack is empty', () => {
    expect(() =>
      validateTurnForDraw({
        matchStatus: 'IN_PROGRESS',
        currentTurn: 2,
        actingPlayerNumber: 2,
        remainingPackCount: 0,
      })
    ).toThrow(EmptyPackError);
  });

  it('rejects drawing before match starts, while pending GET, or after completion', () => {
    expect(() =>
      validateTurnForDraw({
        matchStatus: 'WAITING',
        currentTurn: 1,
        actingPlayerNumber: 1,
        remainingPackCount: 50,
      })
    ).toThrow(InvalidActionError);

    expect(() =>
      validateTurnForDraw({
        matchStatus: 'PENDING_COLLECTION',
        currentTurn: 1,
        actingPlayerNumber: 1,
        remainingPackCount: 40,
      })
    ).toThrow(InvalidActionError);

    expect(() =>
      validateTurnForDraw({
        matchStatus: 'COMPLETED',
        currentTurn: 1,
        actingPlayerNumber: 1,
        remainingPackCount: 10,
      })
    ).toThrow(InvalidActionError);
  });
});

describe('Character Matching, Pending Match & GET Collection', () => {
  it('matches by stable characterId even when imageUrl differs', () => {
    const a = makeCard({
      playerCardId: 'pc-1',
      characterId: 'prabhas',
      characterName: 'Prabhas',
      imageUrl: '/cards/prabhas_v1.svg',
    });
    const b = makeCard({
      playerCardId: 'pc-2',
      characterId: 'prabhas',
      characterName: 'Prabhas',
      imageUrl: '/cards/prabhas_v2.svg',
    });

    const res = checkCharacterMatch(a, b);
    expect(res.isMatch).toBe(true);
    expect(res.characterId).toBe('prabhas');
  });

  it('enters PENDING_COLLECTION on match without immediately removing or transferring cards', () => {
    const p1Bench1 = makeCard({
      playerCardId: 'p1-bench-1',
      playerId: 'p1',
      characterId: 'prabhas',
      characterName: 'Prabhas',
      benchOrder: 1,
      status: 'ON_BENCH',
    });
    const p2Bench1 = makeCard({
      playerCardId: 'p2-bench-1',
      playerId: 'p2',
      characterId: 'doraemon',
      characterName: 'Doraemon',
      benchOrder: 2,
      status: 'ON_BENCH',
    });
    const p1Bench2 = makeCard({
      playerCardId: 'p1-bench-2',
      playerId: 'p1',
      characterId: 'samantha',
      characterName: 'Samantha',
      benchOrder: 3,
      status: 'ON_BENCH',
    });
    const p2Next = makeCard({
      playerCardId: 'p2-pack-2',
      playerId: 'p2',
      characterId: 'samantha',
      characterName: 'Samantha',
      status: 'IN_PACK',
    });

    const outcome = resolveDrawAction({
      matchStatus: 'IN_PROGRESS',
      currentTurn: 2,
      turnNumber: 4,
      actingPlayer: {
        id: 'p2',
        playerNumber: 2,
        playerName: 'Player 2',
        remainingPackCount: 49,
        earnedCount: 0,
        benchCards: [p2Bench1],
        nextPackCard: p2Next,
      },
      opponentPlayer: {
        id: 'p1',
        playerNumber: 1,
        playerName: 'Player 1',
        remainingPackCount: 48,
        earnedCount: 0,
        benchCards: [p1Bench1, p1Bench2],
      },
    });

    expect(outcome.isMatch).toBe(true);
    expect(outcome.nextMatchStatus).toBe('PENDING_COLLECTION');
    expect(outcome.roundWinnerId).toBe('p2');
    expect(outcome.assignedBenchOrder).toBe(4);
    expect(outcome.matchedOpponentCardId).toBe('p1-bench-2');
  });

  it('allows ONLY the round winner to execute GET, collecting entire opponent pile and returning own pile', () => {
    const p1Cards = [
      makeCard({ playerCardId: 'p1-b1', playerId: 'p1', characterId: 'prabhas', benchOrder: 1, status: 'ON_BENCH' }),
      makeCard({ playerCardId: 'p1-b2', playerId: 'p1', characterId: 'samantha', benchOrder: 2, status: 'ON_BENCH' }),
    ];
    const p2Cards = [
      makeCard({ playerCardId: 'p2-b1', playerId: 'p2', characterId: 'doraemon', benchOrder: 1, status: 'ON_BENCH' }),
      makeCard({ playerCardId: 'p2-b2', playerId: 'p2', characterId: 'samantha', benchOrder: 2, status: 'ON_BENCH' }),
    ];

    expect(() =>
      resolveCollectMatchAction({
        matchStatus: 'PENDING_COLLECTION',
        currentTurn: 2,
        turnNumber: 4,
        pendingWinnerId: 'p2',
        actingPlayer: {
          id: 'p1',
          playerNumber: 1,
          playerName: 'Player 1',
          remainingPackCount: 48,
          earnedCount: 0,
          benchCards: p1Cards,
        },
        opponentPlayer: {
          id: 'p2',
          playerNumber: 2,
          playerName: 'Player 2',
          remainingPackCount: 48,
          earnedCount: 0,
          benchCards: p2Cards,
        },
      })
    ).toThrow(InvalidActionError);

    const collectOutcome = resolveCollectMatchAction({
      matchStatus: 'PENDING_COLLECTION',
      currentTurn: 2,
      turnNumber: 4,
      pendingWinnerId: 'p2',
      actingPlayer: {
        id: 'p2',
        playerNumber: 2,
        playerName: 'Player 2',
        remainingPackCount: 48,
        earnedCount: 0,
        benchCards: p2Cards,
      },
      opponentPlayer: {
        id: 'p1',
        playerNumber: 1,
        playerName: 'Player 1',
        remainingPackCount: 48,
        earnedCount: 0,
        benchCards: p1Cards,
      },
    });

    expect(collectOutcome.opponentCollectedCardIds).toEqual(['p1-b1', 'p1-b2']);
    expect(collectOutcome.winnerReturnedCardIds).toEqual(['p2-b1', 'p2-b2']);
    expect(collectOutcome.earnedCountAwarded).toBe(2);
    expect(collectOutcome.returnedOwnCardsCount).toBe(2);
    expect(collectOutcome.nextMatchStatus).toBe('IN_PROGRESS');
    expect(collectOutcome.nextTurn).toBe(1);
  });

  it('determines overall winner by highest total score or null on draw', () => {
    expect(
      determineOverallWinner([
        { id: 'p1', totalScore: 54 },
        { id: 'p2', totalScore: 46 },
      ])
    ).toBe('p1');

    expect(
      determineOverallWinner([
        { id: 'p1', totalScore: 50 },
        { id: 'p2', totalScore: 50 },
      ])
    ).toBeNull();
  });

  it('normalizes trailing slashes and supports comma-separated CORS origins', () => {
    expect(parseAllowedOrigins('https://greeting-card.onrender.com/')).toBe(
      'https://greeting-card.onrender.com'
    );
    expect(
      parseAllowedOrigins(
        'https://greeting-card.onrender.com/, http://localhost:5173/'
      )
    ).toEqual(['https://greeting-card.onrender.com', 'http://localhost:5173']);
  });
});
