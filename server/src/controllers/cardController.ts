import { CardCategory } from '@prisma/client';
import { NextFunction, Request, Response } from 'express';
import { prisma } from '../prisma/client';

export async function handleListShowcaseCards(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const heroCards = await prisma.card.findMany({
      where: {
        category: CardCategory.TOLLYWOOD_HERO,
        imageUrl: {
          startsWith: '/cards/',
        },
      },
      orderBy: { cardCode: 'asc' },
    });

    const uniqueByCharacter = new Map<string, (typeof heroCards)[number]>();
    for (const card of heroCards) {
      if (!uniqueByCharacter.has(card.characterId)) {
        uniqueByCharacter.set(card.characterId, card);
      }
    }

    const showcase = Array.from(uniqueByCharacter.values())
      .sort((a, b) => a.characterName.localeCompare(b.characterName))
      .map((card) => ({
        id: card.id,
        cardCode: card.cardCode,
        characterId: card.characterId,
        characterName: card.characterName,
        category: card.category,
        tagline: card.tagline,
        imageUrl: card.imageUrl,
      }));

    res.status(200).json({
      ok: true,
      data: {
        cards: showcase,
      },
    });
  } catch (err) {
    next(err);
  }
}
