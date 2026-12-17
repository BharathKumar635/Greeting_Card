import { Router } from 'express';
import { handleCreateVoiceToken } from '../controllers/voiceController';
import { requireAuth } from '../middleware/authMiddleware';

export const voiceRouter = Router();

voiceRouter.use(requireAuth);
voiceRouter.post('/token', handleCreateVoiceToken);
