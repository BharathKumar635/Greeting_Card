import { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import {
  loginUser,
  logoutSession,
  registerUser,
  requestPasswordReset,
  resendVerificationEmail,
  resetPasswordWithToken,
  verifyEmailToken,
} from '../services/authService';
import {
  clearSessionCookie,
  SESSION_COOKIE_NAME,
  setSessionCookie,
} from '../utils/cookies';

const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters long.')
  .max(128, 'Password cannot exceed 128 characters.')
  .regex(/[A-Z]/, 'Password must contain at least one uppercase letter.')
  .regex(/[a-z]/, 'Password must contain at least one lowercase letter.')
  .regex(/[0-9]/, 'Password must contain at least one number.');

const registerSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Full name must be at least 2 characters.')
      .max(60, 'Full name cannot exceed 60 characters.'),
    email: z.string().trim().email('Please enter a valid email address.'),
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Password and confirm password do not match.',
    path: ['confirmPassword'],
  });

const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
  password: z.string().min(1, 'Password is required.'),
  rememberMe: z.boolean().optional().default(true),
});

const emailOnlySchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
});

const verifyTokenSchema = z.object({
  token: z.string().trim().min(1, 'Verification token is required.'),
});

const resetPasswordSchema = z
  .object({
    token: z.string().trim().min(1, 'Reset token is required.'),
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Password and confirm password do not match.',
    path: ['confirmPassword'],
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
      emailSent: result.emailSent,
      emailId: result.emailId,
      message: 'Verification email sent successfully.',
      data: {
        user: result.user,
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

    res.status(200).json({
      ok: true,
      data: {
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
    const rawToken = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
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

export async function handleVerifyEmail(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const rawToken =
      typeof req.query.token === 'string'
        ? req.query.token
        : (req.body?.token as string | undefined);
    const parsed = verifyTokenSchema.parse({ token: rawToken ?? '' });

    await verifyEmailToken(parsed.token);

    res.status(200).json({
      ok: true,
      message: 'Your email has been verified! You can now sign in.',
    });
  } catch (err) {
    next(err);
  }
}

export async function handleResendVerification(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = emailOnlySchema.parse(req.body ?? {});
    const result = await resendVerificationEmail(parsed.email);

    res.status(200).json({
      ok: true,
      emailSent: result.emailSent,
      ...(result.emailId ? { emailId: result.emailId } : {}),
      message: result.emailSent
        ? 'Verification email sent successfully. Please check your inbox and spam folder.'
        : 'If an unverified account exists for that email, a verification link has been sent.',
    });
  } catch (err) {
    next(err);
  }
}

export async function handleForgotPassword(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = emailOnlySchema.parse(req.body ?? {});
    await requestPasswordReset(parsed.email);

    res.status(200).json({
      ok: true,
      message:
        'If an account with that email exists, a password reset link has been sent.',
    });
  } catch (err) {
    next(err);
  }
}

export async function handleResetPassword(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = resetPasswordSchema.parse(req.body ?? {});
    await resetPasswordWithToken({
      token: parsed.token,
      password: parsed.password,
    });

    res.status(200).json({
      ok: true,
      message:
        'Your password has been updated. Please sign in with your new password.',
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
