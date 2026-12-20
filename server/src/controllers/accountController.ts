import { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import {
  claimDailyCoinRewardForUser,
  getAccountProfile,
  getArrangedInventoryForUser,
  getCardInventoryForUser,
  getWalletForUser,
  getWalletTransactionsForUser,
  purchaseCardPackForUser,
  saveArrangedInventoryOrderForUser,
  SHOP_PACKS,
} from '../services/accountService';
import { UnauthorizedError } from '../utils/errors';

const buyPackSchema = z.object({
  packId: z.string().trim().min(1, 'packId is required.'),
});

const saveOrderSchema = z.object({
  orderedCardIds: z.array(z.string().trim().min(1)),
});

function requireAuthenticatedUserId(req: Request): string {
  if (!req.user?.id) {
    throw new UnauthorizedError(
      'Please sign in to access your account.',
      'AUTH_REQUIRED'
    );
  }
  return req.user.id;
}

export async function handleGetAccountProfile(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = requireAuthenticatedUserId(req);
    const profile = await getAccountProfile(userId);
    res.status(200).json({ ok: true, data: profile });
  } catch (err) {
    next(err);
  }
}

export async function handleGetWallet(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = requireAuthenticatedUserId(req);
    const wallet = await getWalletForUser(userId);
    res.status(200).json({ ok: true, data: { wallet } });
  } catch (err) {
    next(err);
  }
}

export async function handleGetInventory(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = requireAuthenticatedUserId(req);
    const inventory = await getCardInventoryForUser(userId);
    res.status(200).json({ ok: true, data: inventory });
  } catch (err) {
    next(err);
  }
}

export async function handleGetArrangedInventory(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = requireAuthenticatedUserId(req);
    const arranged = await getArrangedInventoryForUser(userId);
    res.status(200).json({ ok: true, data: arranged });
  } catch (err) {
    next(err);
  }
}

export async function handleSaveArrangedInventoryOrder(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = requireAuthenticatedUserId(req);
    const parsed = saveOrderSchema.parse(req.body ?? {});
    const result = await saveArrangedInventoryOrderForUser(
      userId,
      parsed.orderedCardIds
    );
    res.status(200).json({
      ok: true,
      message: 'Card arrangement saved.',
      data: result,
    });
  } catch (err) {
    next(err);
  }
}

export async function handleGetTransactions(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = requireAuthenticatedUserId(req);
    const limit = Number(req.query.limit ?? 30);
    const offset = Number(req.query.offset ?? 0);
    const result = await getWalletTransactionsForUser(userId, {
      limit: Number.isFinite(limit) ? limit : 30,
      offset: Number.isFinite(offset) ? offset : 0,
    });
    res.status(200).json({ ok: true, data: result });
  } catch (err) {
    next(err);
  }
}

export async function handleListShopPacks(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    requireAuthenticatedUserId(req);
    res.status(200).json({
      ok: true,
      data: {
        packs: SHOP_PACKS,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function handleBuyShopPack(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = requireAuthenticatedUserId(req);
    const parsed = buyPackSchema.parse(req.body ?? {});
    const result = await purchaseCardPackForUser({
      userId,
      packId: parsed.packId,
    });
    res.status(200).json({
      ok: true,
      message: `Purchased ${result.pack.name}! Added ${result.awardedCards.length} cards to your collection.`,
      data: result,
    });
  } catch (err) {
    next(err);
  }
}

export async function handleClaimDailyReward(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = requireAuthenticatedUserId(req);
    const result = await claimDailyCoinRewardForUser(userId);
    res.status(200).json({
      ok: true,
      message: `Claimed +${result.rewardCoins} daily coins!`,
      data: result,
    });
  } catch (err) {
    next(err);
  }
}
