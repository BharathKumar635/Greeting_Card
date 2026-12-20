import { Server as HttpServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';
import { parseAllowedOrigins } from '../app';
import { getUserBySessionToken } from '../services/authService';
import { parseCookieHeader, SESSION_COOKIE_NAME } from '../utils/cookies';
import { registerSocketHandlers } from './handlers';

export function createSocketServer(
  httpServer: HttpServer,
  clientOrigin: string
): SocketIOServer {
  const allowedOrigins = parseAllowedOrigins(clientOrigin);

  const io = new SocketIOServer(httpServer, {
    cors: {
      origin: allowedOrigins,
      methods: ['GET', 'POST'],
      credentials: true,
    },
  });

  io.use(async (socket, next) => {
    try {
      const cookies = parseCookieHeader(socket.handshake.headers.cookie);
      let rawToken = cookies[SESSION_COOKIE_NAME];

      if (!rawToken) {
        const authToken = socket.handshake.auth?.token;
        if (typeof authToken === 'string' && authToken.trim()) {
          rawToken = authToken.trim();
        }
      }

      if (!rawToken) {
        const authHeader = socket.handshake.headers.authorization;
        if (
          typeof authHeader === 'string' &&
          authHeader.startsWith('Bearer ')
        ) {
          rawToken = authHeader.slice('Bearer '.length).trim();
        }
      }

      const user = await getUserBySessionToken(rawToken);

      if (!user) {
        return next(new Error('AUTH_REQUIRED'));
      }

      socket.data.user = user;
      return next();
    } catch (err) {
      return next(
        err instanceof Error ? err : new Error('Authentication failed.')
      );
    }
  });

  io.on('connection', (socket) => {
    registerSocketHandlers(io, socket);
  });

  return io;
}
