import { AuthUser } from '../types/auth';
import { AuthoritativeGameState, RoomSessionCredentials } from '../types/game';

const API_BASE = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');

export class ApiRequestError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: Record<string, unknown>;

  constructor(
    message: string,
    status: number,
    code = 'REQUEST_ERROR',
    details?: Record<string, unknown>
  ) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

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
    const code = json?.error?.code || 'REQUEST_ERROR';
    const details = json?.error?.details as Record<string, unknown> | undefined;
    throw new ApiRequestError(message, res.status, code, details);
  }
  return json as T;
}

export async function registerApi(params: {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
}): Promise<{
  message: string;
  emailSent: boolean;
  emailId?: string;
  user: AuthUser;
}> {
  const res = await fetch(`${API_BASE}/api/auth/register`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const parsed = await parseJsonResponse<{
    ok: true;
    emailSent: boolean;
    emailId?: string;
    message: string;
    data: { user: AuthUser };
  }>(res);
  return {
    message: parsed.message,
    emailSent: Boolean(parsed.emailSent),
    emailId: parsed.emailId,
    user: parsed.data.user,
  };
}

export async function loginApi(params: {
  email: string;
  password: string;
  rememberMe?: boolean;
}): Promise<AuthUser> {
  const res = await fetch(`${API_BASE}/api/auth/login`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const parsed = await parseJsonResponse<{
    ok: true;
    data: { user: AuthUser };
  }>(res);
  return parsed.data.user;
}

export async function logoutApi(): Promise<void> {
  const res = await fetch(`${API_BASE}/api/auth/logout`, {
    method: 'POST',
    credentials: 'include',
  });
  await parseJsonResponse<{ ok: true }>(res);
}

export async function getMeApi(): Promise<AuthUser | null> {
  const res = await fetch(`${API_BASE}/api/auth/me`, {
    method: 'GET',
    credentials: 'include',
  });
  if (res.status === 401) {
    return null;
  }
  const parsed = await parseJsonResponse<{
    ok: true;
    data: { user: AuthUser };
  }>(res);
  return parsed.data.user;
}

const inFlightVerifyTokens = new Map<string, Promise<string>>();

export async function verifyEmailApi(token: string): Promise<string> {
  const trimmed = token.trim();
  const existing = inFlightVerifyTokens.get(trimmed);
  if (existing) {
    return existing;
  }

  const requestPromise = (async () => {
    const res = await fetch(`${API_BASE}/api/auth/verify-email`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: trimmed }),
    });
    const parsed = await parseJsonResponse<{ ok: true; message: string }>(res);
    return parsed.message;
  })();

  inFlightVerifyTokens.set(trimmed, requestPromise);
  try {
    return await requestPromise;
  } finally {
    window.setTimeout(() => inFlightVerifyTokens.delete(trimmed), 2000);
  }
}

export async function resendVerificationApi(email: string): Promise<{
  message: string;
  emailSent: boolean;
  emailId?: string;
}> {
  const res = await fetch(`${API_BASE}/api/auth/resend-verification`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });
  const parsed = await parseJsonResponse<{
    ok: true;
    emailSent: boolean;
    emailId?: string;
    message: string;
  }>(res);
  return {
    message: parsed.message,
    emailSent: Boolean(parsed.emailSent),
    emailId: parsed.emailId,
  };
}

export async function forgotPasswordApi(email: string): Promise<string> {
  const res = await fetch(`${API_BASE}/api/auth/forgot-password`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });
  const parsed = await parseJsonResponse<{ ok: true; message: string }>(res);
  return parsed.message;
}

export async function resetPasswordApi(params: {
  token: string;
  password: string;
  confirmPassword: string;
}): Promise<string> {
  const res = await fetch(`${API_BASE}/api/auth/reset-password`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const parsed = await parseJsonResponse<{ ok: true; message: string }>(res);
  return parsed.message;
}

export async function createRoomApi(params: {
  playerName?: string;
  sessionToken?: string;
}): Promise<RoomSuccessResponse['data']> {
  const res = await fetch(`${API_BASE}/api/rooms`, {
    method: 'POST',
    credentials: 'include',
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
    credentials: 'include',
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
    `${API_BASE}/api/rooms/${encodeURIComponent(roomCode)}`,
    {
      method: 'GET',
      credentials: 'include',
    }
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
