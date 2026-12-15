import { CookieOptions, Request, Response } from 'express';

export const SESSION_COOKIE_NAME = 'gc_session';
export const SESSION_TTL_PERSISTENT_MS = 30 * 24 * 60 * 60 * 1000;
export const SESSION_TTL_STANDARD_MS = 24 * 60 * 60 * 1000;

function isCrossSiteHttpsEnvironment(req: Request): boolean {
  if (process.env.COOKIE_SECURE === 'true') {
    return true;
  }
  if (process.env.COOKIE_SECURE === 'false') {
    return false;
  }

  if (req.secure || req.headers['x-forwarded-proto'] === 'https') {
    return true;
  }

  const configuredFrontend =
    process.env.FRONTEND_URL || process.env.CLIENT_URL || '';
  return configuredFrontend
    .split(',')
    .some((origin) => origin.trim().startsWith('https://'));
}

export function getSessionCookieOptions(
  req: Request,
  rememberMe = true
): CookieOptions {
  const secure = isCrossSiteHttpsEnvironment(req);
  const envSameSite = process.env.COOKIE_SAME_SITE?.trim().toLowerCase();
  const sameSite: 'lax' | 'strict' | 'none' =
    envSameSite === 'none' || envSameSite === 'strict' || envSameSite === 'lax'
      ? envSameSite
      : secure
        ? 'none'
        : 'lax';

  const options: CookieOptions = {
    httpOnly: true,
    secure,
    sameSite,
    path: '/',
  };

  if (rememberMe) {
    options.maxAge = SESSION_TTL_PERSISTENT_MS;
  }

  return options;
}

export function setSessionCookie(
  req: Request,
  res: Response,
  rawToken: string,
  rememberMe = true
): void {
  res.cookie(
    SESSION_COOKIE_NAME,
    rawToken,
    getSessionCookieOptions(req, rememberMe)
  );
}

export function clearSessionCookie(req: Request, res: Response): void {
  const opts = getSessionCookieOptions(req, true);
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: opts.httpOnly,
    secure: opts.secure,
    sameSite: opts.sameSite,
    path: opts.path,
  });
}

export function parseCookieHeader(
  cookieHeader: string | undefined
): Record<string, string> {
  const parsed: Record<string, string> = {};
  if (!cookieHeader) {
    return parsed;
  }

  for (const part of cookieHeader.split(';')) {
    const eqIndex = part.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = part.slice(0, eqIndex).trim();
    const val = part.slice(eqIndex + 1).trim();
    try {
      parsed[key] = decodeURIComponent(val);
    } catch {
      parsed[key] = val;
    }
  }

  return parsed;
}
