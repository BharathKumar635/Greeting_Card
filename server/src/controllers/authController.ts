import { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { extractSessionTokenFromRequest } from '../middleware/authMiddleware';
import {
  loginUser,
  logoutSession,
  registerUser,
} from '../services/authService';
import { clearSessionCookie, setSessionCookie } from '../utils/cookies';

const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters long.')
  .max(128, 'Password cannot exceed 128 characters.')
  .regex(/[A-Z]/, 'Password must contain at least one uppercase letter.')
  .regex(/[a-z]/, 'Password must contain at least one lowercase letter.')
  .regex(/[0-9]/, 'Password must contain at least one number.');

const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Name must be at least 2 characters.')
    .max(60, 'Name cannot exceed 60 characters.'),
  email: z.string().trim().email('Please enter a valid email address.'),
  password: passwordSchema,
});

const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
  password: z.string().min(1, 'Password is required.'),
  rememberMe: z.boolean().optional().default(true),
  tokenTransport: z.enum(['cookie', 'bearer']).optional(),
});

export async function handleRegister(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = registerSchema.parse(req.body ?? {});
    const result = await registerUser({
      name: parsed.name,
      email: parsed.email,
      password: parsed.password,
    });

    res.status(201).json({
      ok: true,
      message: 'Account created successfully! Please sign in.',
      data: {
        user: result.user,
        starterRewards: result.starterRewards,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function handleLogin(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = loginSchema.parse(req.body ?? {});
    const { user, rawSessionToken, rememberMe } = await loginUser({
      email: parsed.email,
      password: parsed.password,
      rememberMe: parsed.rememberMe,
    });

    setSessionCookie(req, res, rawSessionToken, rememberMe);

    const isMobileClient =
      req.headers['x-client-type'] === 'mobile' ||
      parsed.tokenTransport === 'bearer';

    res.status(200).json({
      ok: true,
      data: isMobileClient
        ? {
            user,
            accessToken: rawSessionToken,
          }
        : {
            user,
          },
    });
  } catch (err) {
    next(err);
  }
}

export async function handleLogout(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const rawToken = extractSessionTokenFromRequest(req);
    await logoutSession(rawToken);
    clearSessionCookie(req, res);

    res.status(200).json({
      ok: true,
      message: 'Signed out successfully.',
    });
  } catch (err) {
    next(err);
  }
}

export async function handleGetMe(
  req: Request,
  res: Response
): Promise<void> {
  res.status(200).json({
    ok: true,
    data: {
      user: req.user,
    },
  });
}
