import { Router } from 'express';
import {
  handleCreateRoom,
  handleGetRoom,
  handleJoinRoom,
} from '../controllers/roomController';

export const roomRouter = Router();

roomRouter.post('/', handleCreateRoom);
roomRouter.post('/join', handleJoinRoom);
roomRouter.get('/:roomCode', handleGetRoom);
