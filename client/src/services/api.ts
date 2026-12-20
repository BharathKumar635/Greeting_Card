import {
  AccountProfileDto,
  ArrangedCardSlotDto,
  AuthUser,
  ShopPackDto,
  UserInventoryCardDto,
  WalletTransactionDto,
} from '../types/auth';
import {
  AuthoritativeGameState,
  CardCategoryType,
  RoomSessionCredentials,
} from '../types/game';
import { VoiceTokenData } from '../types/voice';

export interface CatalogCardDto {
  id: string;
  cardCode: string;
  characterId: string;
  characterName: string;
  category: CardCategoryType;
  tagline: string;
  imageUrl: string;
}

const API_BASE = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');

export class ApiRequestError extends Error {
  public readonly status: number;
  public readonly code: string;

  constructor(message: string, status: number, code = 'REQUEST_ERROR') {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
    this.code = code;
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
    throw new ApiRequestError(message, res.status, code);
  }
  return json as T;
}

export async function registerApi(params: {
  name: string;
  email: string;
  password: string;
}): Promise<{ message: string; user: AuthUser }> {
  const res = await fetch(`${API_BASE}/api/auth/register`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const parsed = await parseJsonResponse<{
    ok: true;
    message: string;
    data: { user: AuthUser };
  }>(res);
  return {
    message: parsed.message,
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

export async function getCardsApi(): Promise<CatalogCardDto[]> {
  const res = await fetch(`${API_BASE}/api/cards`, {
    method: 'GET',
    credentials: 'include',
  });
  const parsed = await parseJsonResponse<{
    ok: true;
    data: { cards: CatalogCardDto[] };
  }>(res);
  return parsed.data.cards;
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

export async function leaveRoomApi(params: {
  roomCode: string;
  sessionToken?: string;
  closeRoom?: boolean;
}): Promise<{
  roomCode: string;
  roomClosed: boolean;
  gameState: AuthoritativeGameState;
}> {
  const res = await fetch(
    `${API_BASE}/api/rooms/${encodeURIComponent(params.roomCode)}/leave`,
    {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sessionToken: params.sessionToken,
        closeRoom: params.closeRoom,
      }),
    }
  );
  const parsed = await parseJsonResponse<{
    ok: true;
    data: {
      roomCode: string;
      roomClosed: boolean;
      gameState: AuthoritativeGameState;
    };
  }>(res);
  return parsed.data;
}

export async function getVoiceTokenApi(params: {
  roomCode: string;
  sessionToken?: string;
}): Promise<VoiceTokenData> {
  const res = await fetch(`${API_BASE}/api/voice/token`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const parsed = await parseJsonResponse<{
    ok: true;
    data: VoiceTokenData;
  }>(res);
  return parsed.data;
}

export async function getAccountProfileApi(): Promise<AccountProfileDto> {
  const res = await fetch(`${API_BASE}/api/account/profile`, {
    method: 'GET',
    credentials: 'include',
  });
  const parsed = await parseJsonResponse<{
    ok: true;
    data: AccountProfileDto;
  }>(res);
  return parsed.data;
}

export async function getInventoryApi(): Promise<{
  totalCards: number;
  uniqueCards: number;
  cards: UserInventoryCardDto[];
}> {
  const res = await fetch(`${API_BASE}/api/account/inventory`, {
    method: 'GET',
    credentials: 'include',
  });
  const parsed = await parseJsonResponse<{
    ok: true;
    data: {
      totalCards: number;
      uniqueCards: number;
      cards: UserInventoryCardDto[];
    };
  }>(res);
  return parsed.data;
}

export async function getArrangedInventoryApi(): Promise<{
  totalCards: number;
  updatedAt: string | null;
  cards: ArrangedCardSlotDto[];
}> {
  const res = await fetch(`${API_BASE}/api/account/inventory/arranged`, {
    method: 'GET',
    credentials: 'include',
  });
  const parsed = await parseJsonResponse<{
    ok: true;
    data: {
      totalCards: number;
      updatedAt: string | null;
      cards: ArrangedCardSlotDto[];
    };
  }>(res);
  return parsed.data;
}

export async function saveArrangedInventoryOrderApi(
  orderedCardIds: string[]
): Promise<{
  totalCards: number;
  updatedAt: string;
}> {
  const res = await fetch(`${API_BASE}/api/account/inventory/order`, {
    method: 'PUT',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ orderedCardIds }),
  });
  const parsed = await parseJsonResponse<{
    ok: true;
    data: {
      totalCards: number;
      updatedAt: string;
    };
  }>(res);
  return parsed.data;
}

export async function getTransactionsApi(limit = 30): Promise<{
  total: number;
  transactions: WalletTransactionDto[];
}> {
  const res = await fetch(
    `${API_BASE}/api/account/transactions?limit=${encodeURIComponent(String(limit))}`,
    {
      method: 'GET',
      credentials: 'include',
    }
  );
  const parsed = await parseJsonResponse<{
    ok: true;
    data: {
      total: number;
      transactions: WalletTransactionDto[];
    };
  }>(res);
  return parsed.data;
}

export async function getShopPacksApi(): Promise<ShopPackDto[]> {
  const res = await fetch(`${API_BASE}/api/account/shop/packs`, {
    method: 'GET',
    credentials: 'include',
  });
  const parsed = await parseJsonResponse<{
    ok: true;
    data: { packs: ShopPackDto[] };
  }>(res);
  return parsed.data.packs;
}

export async function buyShopPackApi(packId: string): Promise<{
  message: string;
  coins: number;
  totalCardsOwned: number;
  awardedCards: Array<{
    cardId: string;
    cardCode: string;
    characterName: string;
    tagline: string;
    imageUrl: string;
  }>;
}> {
  const res = await fetch(`${API_BASE}/api/account/shop/buy-pack`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ packId }),
  });
  const parsed = await parseJsonResponse<{
    ok: true;
    message: string;
    data: {
      coins: number;
      totalCardsOwned: number;
      awardedCards: Array<{
        cardId: string;
        cardCode: string;
        characterName: string;
        tagline: string;
        imageUrl: string;
      }>;
    };
  }>(res);
  return {
    message: parsed.message,
    ...parsed.data,
  };
}

export async function claimDailyRewardApi(): Promise<{
  message: string;
  rewardCoins: number;
  coins: number;
}> {
  const res = await fetch(`${API_BASE}/api/account/rewards/daily`, {
    method: 'POST',
    credentials: 'include',
  });
  const parsed = await parseJsonResponse<{
    ok: true;
    message: string;
    data: {
      rewardCoins: number;
      coins: number;
    };
  }>(res);
  return {
    message: parsed.message,
    ...parsed.data,
  };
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
