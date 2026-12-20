import { NextFunction, Request, Response } from 'express';
import { AuthUserView, getUserBySessionToken } from '../services/authService';
import { SESSION_COOKIE_NAME } from '../utils/cookies';
import { UnauthorizedError } from '../utils/errors';

declare global {
  namespace Express {
    interface Request {
      user?: AuthUserView;
    }
  }
}

export function extractSessionTokenFromRequest(
  req: Request
): string | undefined {
  const cookieToken = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  if (cookieToken && cookieToken.trim()) {
    return cookieToken.trim();
  }

  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice('Bearer '.length).trim();
    if (bearer) {
      return bearer;
    }
  }

  return undefined;
}

export async function requireAuth(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const rawToken = extractSessionTokenFromRequest(req);
    const user = await getUserBySessionToken(rawToken);

    if (!user) {
      throw new UnauthorizedError(
        'Please sign in to access this resource.',
        'AUTH_REQUIRED'
      );
    }

    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}
