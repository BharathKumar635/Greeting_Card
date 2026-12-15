import { Router } from 'express';
import {
  handleGetMe,
  handleLogin,
  handleLogout,
  handleRegister,
} from '../controllers/authController';
import { requireAuth } from '../middleware/authMiddleware';

export const authRouter = Router();

authRouter.post('/register', handleRegister);
authRouter.post('/login', handleLogin);
authRouter.post('/logout', handleLogout);
authRouter.get('/me', requireAuth, handleGetMe);
