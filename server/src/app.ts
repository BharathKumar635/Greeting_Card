import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { prisma } from './prisma/client';
import { accountRouter } from './routes/accountRoutes';
import { authRouter } from './routes/authRoutes';
import { cardRouter } from './routes/cardRoutes';
import { roomRouter } from './routes/roomRoutes';
import { voiceRouter } from './routes/voiceRoutes';

export function resolveConfiguredOrigins(explicitOrigin?: string): string {
  if (explicitOrigin) {
    return explicitOrigin;
  }

  const combined = [process.env.FRONTEND_URL, process.env.CLIENT_URL]
    .filter((v): v is string => Boolean(v && v.trim()))
    .join(',');

  return combined || 'http://localhost:5173';
}

export function parseAllowedOrigins(rawOrigin?: string): string | string[] {
  const value = (rawOrigin || 'http://localhost:5173').trim();
  if (value === '*') {
    return '*';
  }

  const origins = Array.from(
    new Set(
      value
        .split(',')
        .map((origin) => origin.trim().replace(/\/+$/, ''))
        .filter(Boolean)
    )
  );

  if (origins.length <= 1) {
    return origins[0] ?? 'http://localhost:5173';
  }
  return origins;
}

export function createApp(clientOrigin = resolveConfiguredOrigins()) {
  const app = express();
  const allowedOrigins = parseAllowedOrigins(clientOrigin);

  app.set('trust proxy', 1);

  app.use(
    cors({
      origin: allowedOrigins,
      credentials: true,
    })
  );
  app.use(express.json());
  app.use(cookieParser());

  app.get('/api/health', async (_req, res, next) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.status(200).json({ ok: true, status: 'healthy', database: 'connected' });
    } catch (err) {
      next(err);
    }
  });

  app.use('/api/auth', authRouter);
  app.use('/api/account', accountRouter);
  app.use('/api/cards', cardRouter);
  app.use('/api/rooms', roomRouter);
  app.use('/api/voice', voiceRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
