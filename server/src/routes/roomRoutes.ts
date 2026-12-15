import { Router } from 'express';
import {
  handleCreateRoom,
  handleGetRoom,
  handleJoinRoom,
} from '../controllers/roomController';
import { requireAuth } from '../middleware/authMiddleware';

export const roomRouter = Router();

roomRouter.use(requireAuth);

roomRouter.post('/', handleCreateRoom);
roomRouter.post('/join', handleJoinRoom);
roomRouter.get('/:roomCode', handleGetRoom);
