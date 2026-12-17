import { Router } from 'express';
import {
  handleCreateRoom,
  handleGetRoom,
  handleJoinRoom,
  handleLeaveRoom,
} from '../controllers/roomController';
import { requireAuth } from '../middleware/authMiddleware';

export const roomRouter = Router();

roomRouter.use(requireAuth);

roomRouter.post('/', handleCreateRoom);
roomRouter.post('/join', handleJoinRoom);
roomRouter.post('/:roomCode/leave', handleLeaveRoom);
roomRouter.get('/:roomCode', handleGetRoom);
