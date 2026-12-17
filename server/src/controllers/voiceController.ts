import { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { issueVoiceToken } from '../services/voiceService';
import { UnauthorizedError } from '../utils/errors';

const voiceTokenSchema = z.object({
  roomCode: z.string().trim().min(1, 'Room code is required.'),
  sessionToken: z.string().trim().min(1).optional(),
});

export async function handleCreateVoiceToken(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user?.id) {
      throw new UnauthorizedError(
        'Please sign in to access voice chat.',
        'AUTH_REQUIRED'
      );
    }

    const parsed = voiceTokenSchema.parse(req.body ?? {});
    const data = await issueVoiceToken({
      roomCode: parsed.roomCode,
      userId: req.user.id,
      sessionToken: parsed.sessionToken,
    });

    res.status(200).json({
      ok: true,
      data,
    });
  } catch (err) {
    next(err);
  }
}
