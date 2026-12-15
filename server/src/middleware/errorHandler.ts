import { NextFunction, Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import { ZodError } from 'zod';
import { AppError, EmailDeliveryError } from '../utils/errors';

export function formatErrorResponse(error: unknown): {
  statusCode: number;
  code: string;
  message: string;
  details?: Record<string, unknown>;
} {
  if (error instanceof EmailDeliveryError) {
    return {
      statusCode: error.statusCode,
      code: error.code,
      message: error.message,
      details: error.details,
    };
  }

  if (error instanceof AppError) {
    return {
      statusCode: error.statusCode,
      code: error.code,
      message: error.message,
    };
  }

  if (error instanceof ZodError) {
    const firstIssue = error.issues[0];
    return {
      statusCode: 400,
      code: 'VALIDATION_ERROR',
      message: firstIssue?.message ?? 'Invalid request payload.',
    };
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2002') {
      return {
        statusCode: 409,
        code: 'CONFLICT',
        message: 'A conflicting resource already exists.',
      };
    }
    if (error.code === 'P2025') {
      return {
        statusCode: 404,
        code: 'NOT_FOUND',
        message: 'Requested record was not found.',
      };
    }
    return {
      statusCode: 500,
      code: 'DATABASE_ERROR',
      message: 'A database error occurred. Please try again.',
    };
  }

  return {
    statusCode: 500,
    code: 'INTERNAL_SERVER_ERROR',
    message: 'An unexpected server error occurred. Please try again.',
  };
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  const formatted = formatErrorResponse(err);

  if (formatted.statusCode >= 500) {
    console.error('[Server Error]', err);
  }

  res.status(formatted.statusCode).json({
    ok: false,
    error: {
      code: formatted.code,
      message: formatted.message,
      ...(formatted.details ? { details: formatted.details } : {}),
    },
  });
}

export function notFoundHandler(_req: Request, res: Response): void {
  res.status(404).json({
    ok: false,
    error: {
      code: 'ROUTE_NOT_FOUND',
      message: 'The requested API endpoint does not exist.',
    },
  });
}
