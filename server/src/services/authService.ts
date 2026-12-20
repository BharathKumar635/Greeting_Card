import { Prisma } from '@prisma/client';
import { prisma } from '../prisma/client';
import {
  SESSION_TTL_PERSISTENT_MS,
  SESSION_TTL_STANDARD_MS,
} from '../utils/cookies';
import { ConflictError, UnauthorizedError } from '../utils/errors';
import {
  generateSecureToken,
  hashPassword,
  hashToken,
  verifyPassword,
} from '../utils/security';
import { initializeNewAccountProgressTx } from './accountService';

export interface AuthUserView {
  id: string;
  userCode: string;
  name: string;
  email: string;
  createdAt: string;
  lastLoginAt: string | null;
}

function toAuthUserView(user: {
  id: string;
  userCode: string;
  name: string;
  email: string;
  createdAt: Date;
  lastLoginAt: Date | null;
}): AuthUserView {
  return {
    id: user.id,
    userCode: user.userCode,
    name: user.name,
    email: user.email,
    createdAt: user.createdAt.toISOString(),
    lastLoginAt: user.lastLoginAt ? user.lastLoginAt.toISOString() : null,
  };
}

export function normalizeEmail(rawEmail: string): string {
  return rawEmail.trim().toLowerCase();
}

export async function registerUser(params: {
  name: string;
  email: string;
  password: string;
}): Promise<{
  user: AuthUserView;
  starterRewards: { coinsGranted: number; cardsGranted: number };
}> {
  const email = normalizeEmail(params.email);
  const name = params.name.trim();

  const existing = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });

  if (existing) {
    throw new ConflictError(
      'An account with this email address already exists.',
      'EMAIL_ALREADY_EXISTS'
    );
  }

  const passwordHash = await hashPassword(params.password);

  try {
    const created = await prisma.$transaction(async (tx) => {
      const seqRows = await tx.$queryRaw<Array<{ nextCode: string }>>`
        SELECT ('USER_' || nextval('"user_code_seq"')) AS "nextCode"
      `;
      const userCode = seqRows[0]?.nextCode;
      if (!userCode) {
        throw new Error('Failed to generate permanent user account code.');
      }

      const user = await tx.user.create({
        data: {
          userCode,
          name,
          email,
          passwordHash,
        },
      });

      const starterRewards = await initializeNewAccountProgressTx(tx, user.id);

      return { user, starterRewards };
    });

    return {
      user: toAuthUserView(created.user),
      starterRewards: created.starterRewards,
    };
  } catch (err) {
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === 'P2002'
    ) {
      throw new ConflictError(
        'An account with this email address already exists.',
        'EMAIL_ALREADY_EXISTS'
      );
    }
    throw err;
  }
}

export async function loginUser(params: {
  email: string;
  password: string;
  rememberMe?: boolean;
}): Promise<{
  user: AuthUserView;
  rawSessionToken: string;
  rememberMe: boolean;
}> {
  const email = normalizeEmail(params.email);
  const rememberMe = params.rememberMe ?? true;

  const user = await prisma.user.findUnique({
    where: { email },
  });

  if (!user) {
    throw new UnauthorizedError(
      "You don't have an account. Create an account.",
      'ACCOUNT_NOT_FOUND'
    );
  }

  const passwordMatches = await verifyPassword(
    params.password,
    user.passwordHash
  );
  if (!passwordMatches) {
    throw new UnauthorizedError(
      'Invalid email or password.',
      'INVALID_CREDENTIALS'
    );
  }

  const rawSessionToken = generateSecureToken();
  const sessionTokenHash = hashToken(rawSessionToken);
  const now = new Date();
  const ttlMs = rememberMe
    ? SESSION_TTL_PERSISTENT_MS
    : SESSION_TTL_STANDARD_MS;
  const expiresAt = new Date(now.getTime() + ttlMs);

  const updatedUser = await prisma.$transaction(async (tx) => {
    await tx.userSession.create({
      data: {
        userId: user.id,
        tokenHash: sessionTokenHash,
        expiresAt,
        lastUsedAt: now,
      },
    });

    return tx.user.update({
      where: { id: user.id },
      data: { lastLoginAt: now },
    });
  });

  return {
    user: toAuthUserView(updatedUser),
    rawSessionToken,
    rememberMe,
  };
}

export async function getUserBySessionToken(
  rawSessionToken: string | undefined
): Promise<AuthUserView | null> {
  if (!rawSessionToken || !rawSessionToken.trim()) {
    return null;
  }

  const tokenHash = hashToken(rawSessionToken.trim());
  const session = await prisma.userSession.findUnique({
    where: { tokenHash },
    include: { user: true },
  });

  if (!session) {
    return null;
  }

  if (session.expiresAt.getTime() <= Date.now()) {
    await prisma.userSession
      .delete({ where: { id: session.id } })
      .catch(() => {});
    return null;
  }

  await prisma.userSession
    .update({
      where: { id: session.id },
      data: { lastUsedAt: new Date() },
    })
    .catch(() => {});

  return toAuthUserView(session.user);
}

export async function logoutSession(
  rawSessionToken: string | undefined
): Promise<void> {
  if (!rawSessionToken || !rawSessionToken.trim()) {
    return;
  }
  const tokenHash = hashToken(rawSessionToken.trim());
  await prisma.userSession.deleteMany({
    where: { tokenHash },
  });
}
