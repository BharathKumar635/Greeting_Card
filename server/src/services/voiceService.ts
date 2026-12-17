import { RoomStatus } from '@prisma/client';
import {
  AccessToken,
  RoomServiceClient,
  TrackSource,
} from 'livekit-server-sdk';
import { prisma } from '../prisma/client';
import {
  AppError,
  ForbiddenError,
  NotFoundError,
  RoomUnavailableError,
  ValidationError,
} from '../utils/errors';
import { isValidRoomCodeFormat, normalizeRoomCode } from '../utils/roomCode';

export interface LiveKitConfig {
  url: string;
  httpUrl: string;
  apiKey: string;
  apiSecret: string;
}

export interface VoiceTokenResponseData {
  token: string;
  url: string;
  roomName: string;
  identity: string;
  playerId: string;
  playerNumber: 1 | 2;
  participantName: string;
  expiresInSeconds: number;
}

const VOICE_TOKEN_TTL_SECONDS = 7200; // 2 hours

/**
 * Converts a WebSocket LiveKit URL (wss:// / ws://) into an HTTP(S) URL
 * required by LiveKit's RoomServiceClient REST API.
 */
export function toLiveKitHttpUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim().replace(/\/+$/, '');
  if (trimmed.startsWith('wss://')) {
    return `https://${trimmed.slice('wss://'.length)}`;
  }
  if (trimmed.startsWith('ws://')) {
    return `http://${trimmed.slice('ws://'.length)}`;
  }
  return trimmed;
}

/**
 * Reads LiveKit credentials from environment variables.
 * Returns null if voice chat is not configured.
 */
export function getLiveKitConfig(): LiveKitConfig | null {
  const url = (process.env.LIVEKIT_URL || '').trim().replace(/\/+$/, '');
  const apiKey = (process.env.LIVEKIT_API_KEY || '').trim();
  const apiSecret = (process.env.LIVEKIT_API_SECRET || '').trim();

  if (!url || !apiKey || !apiSecret) {
    return null;
  }

  if (
    !url.startsWith('wss://') &&
    !url.startsWith('ws://') &&
    !url.startsWith('https://') &&
    !url.startsWith('http://')
  ) {
    return null;
  }

  return {
    url,
    httpUrl: toLiveKitHttpUrl(url),
    apiKey,
    apiSecret,
  };
}

/**
 * Deterministic, collision-safe LiveKit room name bound to the database GameRoom.
 */
export function buildLiveKitRoomName(roomCode: string, roomId: string): string {
  const normalizedCode = normalizeRoomCode(roomCode);
  return `greeting-card-${normalizedCode}-${roomId.slice(0, 8)}`;
}

/**
 * Deterministic LiveKit participant identity bound to a specific GamePlayer seat.
 */
export function buildVoiceParticipantIdentity(playerId: string): string {
  return `player:${playerId}`;
}

function createRoomServiceClient(config: LiveKitConfig): RoomServiceClient {
  return new RoomServiceClient(config.httpUrl, config.apiKey, config.apiSecret);
}

/**
 * Issues a short-lived, least-privilege LiveKit JWT access token for an
 * authenticated player belonging to an active GameRoom.
 */
export async function issueVoiceToken(params: {
  roomCode: string;
  userId: string;
  sessionToken?: string;
}): Promise<VoiceTokenResponseData> {
  const config = getLiveKitConfig();
  if (!config) {
    throw new AppError(
      'Voice chat is not configured on this server. Set LIVEKIT_URL, LIVEKIT_API_KEY, and LIVEKIT_API_SECRET.',
      503,
      'VOICE_NOT_CONFIGURED'
    );
  }

  if (!params.roomCode || !isValidRoomCodeFormat(params.roomCode)) {
    throw new ValidationError(
      'Invalid room code format.',
      'INVALID_ROOM_CODE'
    );
  }

  const normalizedCode = normalizeRoomCode(params.roomCode);

  const room = await prisma.gameRoom.findUnique({
    where: { roomCode: normalizedCode },
    include: {
      players: { orderBy: { playerNumber: 'asc' } },
    },
  });

  if (!room) {
    throw new NotFoundError('Game room does not exist.', 'ROOM_NOT_FOUND');
  }

  if (room.status === RoomStatus.ABANDONED) {
    throw new RoomUnavailableError(
      'This room has been closed and voice chat is no longer available.'
    );
  }

  if (room.status === RoomStatus.COMPLETED) {
    throw new RoomUnavailableError(
      'This match has ended and voice chat is closed.'
    );
  }

  const trimmedSessionToken = params.sessionToken?.trim();

  // Verify the authenticated user actually owns a seat in this room.
  let member = trimmedSessionToken
    ? room.players.find((p) => p.sessionToken === trimmedSessionToken)
    : undefined;

  if (trimmedSessionToken && !member) {
    throw new ForbiddenError(
      'You are not an authorized member of this game room.',
      'NOT_ROOM_MEMBER'
    );
  }

  if (member) {
    if (member.userId && member.userId !== params.userId) {
      throw new ForbiddenError(
        'This room seat belongs to another player.',
        'NOT_ROOM_MEMBER'
      );
    }
  } else {
    member = room.players.find((p) => p.userId === params.userId);
  }

  if (!member) {
    throw new ForbiddenError(
      'You must join this game room before connecting to voice chat.',
      'NOT_ROOM_MEMBER'
    );
  }

  const livekitRoomName = buildLiveKitRoomName(room.roomCode, room.id);
  const identity = buildVoiceParticipantIdentity(member.id);

  const accessToken = new AccessToken(config.apiKey, config.apiSecret, {
    identity,
    name: member.playerName,
    metadata: JSON.stringify({
      playerId: member.id,
      playerNumber: member.playerNumber,
    }),
    ttl: VOICE_TOKEN_TTL_SECONDS,
  });

  accessToken.addGrant({
    roomJoin: true,
    room: livekitRoomName,
    canPublish: true,
    canSubscribe: true,
    canPublishData: false,
    canPublishSources: [TrackSource.MICROPHONE],
  });

  const jwt = await accessToken.toJwt();

  return {
    token: jwt,
    url: config.url,
    roomName: livekitRoomName,
    identity,
    playerId: member.id,
    playerNumber: member.playerNumber as 1 | 2,
    participantName: member.playerName,
    expiresInSeconds: VOICE_TOKEN_TTL_SECONDS,
  };
}

/**
 * Disconnects a specific player from the LiveKit room and revokes tokens
 * issued prior to this removal. Fails safely so game state transitions never fail
 * if LiveKit is unconfigured or the participant is already disconnected.
 */
export async function removeVoiceParticipant(
  roomCode: string,
  roomId: string,
  playerId: string
): Promise<void> {
  const config = getLiveKitConfig();
  if (!config) {
    return;
  }

  const livekitRoomName = buildLiveKitRoomName(roomCode, roomId);
  const identity = buildVoiceParticipantIdentity(playerId);

  try {
    const client = createRoomServiceClient(config);
    await client.removeParticipant(livekitRoomName, identity, {
      revokeTokenTs: BigInt(Math.floor(Date.now() / 1000)),
    });
  } catch (err) {
    // LiveKit returns 404 when the room or participant does not exist yet — safe to ignore.
    const message = err instanceof Error ? err.message : String(err);
    if (!message.toLowerCase().includes('not found')) {
      console.warn('[Voice] Failed to remove participant from LiveKit:', message);
    }
  }
}

/**
 * Deletes the LiveKit room when a game room closes or match completes,
 * forcefully disconnecting all voice participants on the SFU.
 */
export async function closeVoiceRoom(
  roomCode: string,
  roomId: string
): Promise<void> {
  const config = getLiveKitConfig();
  if (!config) {
    return;
  }

  const livekitRoomName = buildLiveKitRoomName(roomCode, roomId);

  try {
    const client = createRoomServiceClient(config);
    await client.deleteRoom(livekitRoomName);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (!message.toLowerCase().includes('not found')) {
      console.warn('[Voice] Failed to delete LiveKit room:', message);
    }
  }
}
