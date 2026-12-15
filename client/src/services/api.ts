import { AuthoritativeGameState, RoomSessionCredentials } from '../types/game';

const API_BASE = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');

interface RoomSuccessResponse {
  ok: true;
  data: {
    roomCode: string;
    playerId: string;
    playerNumber: 1 | 2;
    sessionToken: string;
    isReconnection?: boolean;
    gameState: AuthoritativeGameState;
  };
}

interface GetRoomSuccessResponse {
  ok: true;
  data: {
    gameState: AuthoritativeGameState;
  };
}

async function parseJsonResponse<T>(res: Response): Promise<T> {
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    const message =
      json?.error?.message || `Request failed with status ${res.status}`;
    throw new Error(message);
  }
  return json as T;
}

export async function createRoomApi(params: {
  playerName?: string;
  sessionToken?: string;
}): Promise<RoomSuccessResponse['data']> {
  const res = await fetch(`${API_BASE}/api/rooms`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const parsed = await parseJsonResponse<RoomSuccessResponse>(res);
  return parsed.data;
}

export async function joinRoomApi(params: {
  roomCode: string;
  playerName?: string;
  sessionToken?: string;
}): Promise<RoomSuccessResponse['data']> {
  const res = await fetch(`${API_BASE}/api/rooms/join`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const parsed = await parseJsonResponse<RoomSuccessResponse>(res);
  return parsed.data;
}

export async function getRoomApi(
  roomCode: string
): Promise<AuthoritativeGameState> {
  const res = await fetch(
    `${API_BASE}/api/rooms/${encodeURIComponent(roomCode)}`
  );
  const parsed = await parseJsonResponse<GetRoomSuccessResponse>(res);
  return parsed.data.gameState;
}

const SESSION_STORAGE_KEY_PREFIX = 'greeting_card_session_';

export function saveRoomSession(creds: RoomSessionCredentials): void {
  const key = `${SESSION_STORAGE_KEY_PREFIX}${creds.roomCode.toUpperCase()}`;
  sessionStorage.setItem(key, JSON.stringify(creds));
}

export function loadRoomSession(
  roomCode: string
): RoomSessionCredentials | null {
  const key = `${SESSION_STORAGE_KEY_PREFIX}${roomCode.toUpperCase()}`;
  const raw = sessionStorage.getItem(key);
  if (!raw) {
    return null;
  }
  try {
    return JSON.parse(raw) as RoomSessionCredentials;
  } catch {
    return null;
  }
}

export function getOrCreateClientToken(): string {
  const tokenKey = 'greeting_card_client_token';
  const existing = sessionStorage.getItem(tokenKey);
  if (existing) {
    return existing;
  }
  const generated =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
  sessionStorage.setItem(tokenKey, generated);
  return generated;
}
