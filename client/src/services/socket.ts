import { io, Socket } from 'socket.io-client';

const RAW_SOCKET_URL = (import.meta.env.VITE_SOCKET_URL || '')
  .trim()
  .replace(/\/+$/, '');
const SOCKET_URL = RAW_SOCKET_URL || window.location.origin;

let socketInstance: Socket | null = null;

export function getSocket(): Socket {
  if (!socketInstance) {
    socketInstance = io(SOCKET_URL, {
      autoConnect: false,
      withCredentials: true,
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
    });
  }
  return socketInstance;
}

export function disconnectSocket(): void {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
  }
}
