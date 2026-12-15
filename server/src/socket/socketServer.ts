import { Server as HttpServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';
import { parseAllowedOrigins } from '../app';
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

  io.on('connection', (socket) => {
    registerSocketHandlers(io, socket);
  });

  return io;
}
