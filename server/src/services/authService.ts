import { prisma } from '../prisma/client';
import {
  SESSION_TTL_PERSISTENT_MS,
  SESSION_TTL_STANDARD_MS,
} from '../utils/cookies';
import {
  ConflictError,
  EmailDeliveryError,
  ForbiddenError,
  RateLimitError,
  UnauthorizedError,
  ValidationError,
} from '../utils/errors';
import {
  generateSecureToken,
  hashPassword,
  hashToken,
  verifyPassword,
} from '../utils/security';
import {
  sendPasswordResetEmail,
  sendResendVerificationEmail,
  sendVerificationEmail,
} from './emailService';

const VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000;
const PASSWORD_RESET_TTL_MS = 60 * 60 * 1000;
const RESEND_COOLDOWN_MS = 60 * 1000;

export interface AuthUserView {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  createdAt: string;
  lastLoginAt: string | null;
}

function toAuthUserView(user: {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  createdAt: Date;
  lastLoginAt: Date | null;
}): AuthUserView {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    emailVerified: user.emailVerified,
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
}): Promise<{ user: AuthUserView; emailId: string; emailSent: true }> {
  const email = normalizeEmail(params.email);
  const name = params.name.trim();

  const existing = await prisma.user.findUnique({
    where: { email },
    select: { id: true, emailVerified: true },
  });

  if (existing) {
    throw new ConflictError(
      existing.emailVerified
        ? 'An account with this email address already exists.'
        : 'An account with this email address already exists and is awaiting verification. Please use Resend Verification Email.',
      'EMAIL_ALREADY_EXISTS'
    );
  }

  const passwordHash = await hashPassword(params.password);
  const rawToken = generateSecureToken();
  const tokenHash = hashToken(rawToken);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + VERIFICATION_TTL_MS);

  const user = await prisma.user.create({
    data: {
      name,
      email,
      passwordHash,
      emailVerified: false,
      verificationTokenHash: tokenHash,
      verificationTokenExpiresAt: expiresAt,
      lastVerificationSentAt: null,
    },
  });

  try {
    const sendResult = await sendVerificationEmail({
      to: user.email,
      name: user.name,
      token: rawToken,
    });

    await prisma.user.update({
      where: { id: user.id },
      data: { lastVerificationSentAt: new Date() },
    });

    return {
      user: toAuthUserView(user),
      emailId: sendResult.id,
      emailSent: true,
    };
  } catch (err) {
    if (err instanceof EmailDeliveryError) {
      throw new EmailDeliveryError(
        `Account created, but ${err.message}`,
        err.code,
        err.statusCode,
        {
          ...(err.details ?? {}),
          email: user.email,
          canResend: true,
        }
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
      'Invalid email or password.',
      'INVALID_CREDENTIALS'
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

  if (!user.emailVerified) {
    throw new ForbiddenError(
      'Please verify your email address before signing in.',
      'EMAIL_NOT_VERIFIED'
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

export async function verifyEmailToken(rawToken: string): Promise<void> {
  const trimmed = rawToken.trim();
  if (!trimmed) {
    throw new ValidationError(
      'Verification token is required.',
      'INVALID_VERIFICATION_TOKEN'
    );
  }

  const tokenHash = hashToken(trimmed);

  await prisma.$transaction(async (tx) => {
    const user = await tx.user.findFirst({
      where: { verificationTokenHash: tokenHash },
    });

    if (!user) {
      throw new ValidationError(
        'Invalid or already used verification link.',
        'INVALID_VERIFICATION_TOKEN'
      );
    }

    if (
      !user.verificationTokenExpiresAt ||
      user.verificationTokenExpiresAt.getTime() <= Date.now()
    ) {
      throw new ValidationError(
        'This verification link has expired. Please request a new verification email.',
        'VERIFICATION_TOKEN_EXPIRED'
      );
    }

    const updated = await tx.user.updateMany({
      where: {
        id: user.id,
        verificationTokenHash: tokenHash,
      },
      data: {
        emailVerified: true,
        verificationTokenHash: null,
        verificationTokenExpiresAt: null,
      },
    });

    if (updated.count === 0) {
      throw new ValidationError(
        'This verification link has already been used.',
        'INVALID_VERIFICATION_TOKEN'
      );
    }
  });
}

export async function resendVerificationEmail(
  rawEmail: string
): Promise<{ emailSent: boolean; emailId?: string }> {
  const email = normalizeEmail(rawEmail);
  const user = await prisma.user.findUnique({
    where: { email },
  });

  if (!user || user.emailVerified) {
    return { emailSent: false };
  }

  const now = new Date();
  if (user.lastVerificationSentAt) {
    const elapsedMs = now.getTime() - user.lastVerificationSentAt.getTime();
    if (elapsedMs < RESEND_COOLDOWN_MS) {
      const waitSeconds = Math.ceil((RESEND_COOLDOWN_MS - elapsedMs) / 1000);
      throw new RateLimitError(
        `Please wait ${waitSeconds} seconds before requesting another verification email.`,
        'VERIFICATION_RESEND_RATE_LIMITED'
      );
    }
  }

  const rawToken = generateSecureToken();
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(now.getTime() + VERIFICATION_TTL_MS);

  await prisma.user.update({
    where: { id: user.id },
    data: {
      verificationTokenHash: tokenHash,
      verificationTokenExpiresAt: expiresAt,
    },
  });

  const sendResult = await sendResendVerificationEmail({
    to: user.email,
    name: user.name,
    token: rawToken,
  });

  await prisma.user.update({
    where: { id: user.id },
    data: { lastVerificationSentAt: new Date() },
  });

  return { emailSent: true, emailId: sendResult.id };
}

export async function requestPasswordReset(rawEmail: string): Promise<void> {
  const email = normalizeEmail(rawEmail);
  const user = await prisma.user.findUnique({
    where: { email },
  });

  if (!user) {
    return;
  }

  const rawToken = generateSecureToken();
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + PASSWORD_RESET_TTL_MS);

  await prisma.user.update({
    where: { id: user.id },
    data: {
      passwordResetTokenHash: tokenHash,
      passwordResetExpiresAt: expiresAt,
    },
  });

  await sendPasswordResetEmail({
    to: user.email,
    name: user.name,
    token: rawToken,
  });
}

export async function resetPasswordWithToken(params: {
  token: string;
  password: string;
}): Promise<void> {
  const trimmed = params.token.trim();
  if (!trimmed) {
    throw new ValidationError(
      'Password reset token is required.',
      'INVALID_RESET_TOKEN'
    );
  }

  const tokenHash = hashToken(trimmed);
  const user = await prisma.user.findFirst({
    where: { passwordResetTokenHash: tokenHash },
  });

  if (
    !user ||
    !user.passwordResetExpiresAt ||
    user.passwordResetExpiresAt.getTime() <= Date.now()
  ) {
    throw new ValidationError(
      'This password reset link is invalid or has expired.',
      'INVALID_RESET_TOKEN'
    );
  }

  const newPasswordHash = await hashPassword(params.password);

  await prisma.$transaction(async (tx) => {
    const updated = await tx.user.updateMany({
      where: {
        id: user.id,
        passwordResetTokenHash: tokenHash,
      },
      data: {
        passwordHash: newPasswordHash,
        passwordResetTokenHash: null,
        passwordResetExpiresAt: null,
      },
    });

    if (updated.count === 0) {
      throw new ValidationError(
        'This password reset link has already been used.',
        'INVALID_RESET_TOKEN'
      );
    }

    await tx.userSession.deleteMany({
      where: { userId: user.id },
    });
  });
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

  if (!session.user.emailVerified) {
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
