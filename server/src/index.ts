import 'dotenv/config';
import { createServer } from 'http';
import { seedCards } from '../prisma/seed';
import { createApp, resolveConfiguredOrigins } from './app';
import { prisma } from './prisma/client';
import { createSocketServer } from './socket/socketServer';

const PORT = Number(process.env.PORT) || 3001;
const HOST = '0.0.0.0';
const CLIENT_URL = resolveConfiguredOrigins();

async function bootstrap() {
  await prisma.$connect();
  await seedCards();

  const app = createApp(CLIENT_URL);
  const httpServer = createServer(app);
  const io = createSocketServer(httpServer, CLIENT_URL);
  app.set('io', io);

  httpServer.listen(PORT, HOST, () => {
    console.log(`Greeting Card Game server listening on http://${HOST}:${PORT}`);
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
