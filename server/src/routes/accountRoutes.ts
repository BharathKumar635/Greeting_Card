import { Router } from 'express';
import {
  handleBuyShopPack,
  handleClaimDailyReward,
  handleGetAccountProfile,
  handleGetArrangedInventory,
  handleGetInventory,
  handleGetTransactions,
  handleGetWallet,
  handleListShopPacks,
  handleSaveArrangedInventoryOrder,
} from '../controllers/accountController';
import { requireAuth } from '../middleware/authMiddleware';

export const accountRouter = Router();

accountRouter.use(requireAuth);

accountRouter.get('/profile', handleGetAccountProfile);
accountRouter.get('/wallet', handleGetWallet);
accountRouter.get('/inventory', handleGetInventory);
accountRouter.get('/inventory/arranged', handleGetArrangedInventory);
accountRouter.put('/inventory/order', handleSaveArrangedInventoryOrder);
accountRouter.get('/transactions', handleGetTransactions);
accountRouter.get('/shop/packs', handleListShopPacks);
accountRouter.post('/shop/buy-pack', handleBuyShopPack);
accountRouter.post('/rewards/daily', handleClaimDailyReward);
