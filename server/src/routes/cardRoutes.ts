import { Router } from 'express';
import { handleListShowcaseCards } from '../controllers/cardController';
import { requireAuth } from '../middleware/authMiddleware';

export const cardRouter = Router();

cardRouter.use(requireAuth);

cardRouter.get('/', handleListShowcaseCards);
