import { Router } from 'express';
import {
  handleForgotPassword,
  handleGetMe,
  handleLogin,
  handleLogout,
  handleRegister,
  handleResendVerification,
  handleResetPassword,
  handleVerifyEmail,
} from '../controllers/authController';
import { requireAuth } from '../middleware/authMiddleware';

export const authRouter = Router();

authRouter.post('/register', handleRegister);
authRouter.post('/login', handleLogin);
authRouter.post('/logout', handleLogout);
authRouter.get('/verify-email', handleVerifyEmail);
authRouter.post('/verify-email', handleVerifyEmail);
authRouter.post('/resend-verification', handleResendVerification);
authRouter.post('/forgot-password', handleForgotPassword);
authRouter.post('/reset-password', handleResetPassword);
authRouter.get('/me', requireAuth, handleGetMe);
