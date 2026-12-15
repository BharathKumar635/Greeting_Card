import cors from 'cors';
import express from 'express';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { prisma } from './prisma/client';
import { roomRouter } from './routes/roomRoutes';

export function createApp(clientOrigin = process.env.CLIENT_URL || 'http://localhost:5173') {
  const app = express();

  app.use(
    cors({
      origin: clientOrigin,
      credentials: true,
    })
  );
  app.use(express.json());

  app.get('/api/health', async (_req, res, next) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.status(200).json({ ok: true, status: 'healthy', database: 'connected' });
    } catch (err) {
      next(err);
    }
  });

  app.use('/api/rooms', roomRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
