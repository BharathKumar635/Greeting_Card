import { CardCategoryType } from './game';

export interface AuthUser {
  id: string;
  userCode: string;
  name: string;
  email: string;
  createdAt: string;
  lastLoginAt: string | null;
}

export interface AuthResponse {
  ok: true;
  message?: string;
  data?: {
    user: AuthUser;
    starterRewards?: {
      coinsGranted: number;
      cardsGranted: number;
    };
  };
}

export interface PlayerWalletDto {
  id: string;
  coins: number;
  diamonds: number;
  starterCoinsGranted: boolean;
  starterCardsGranted: boolean;
  starterGrantedAt: string | null;
  lastDailyRewardAt: string | null;
  canClaimDailyReward: boolean;
  nextDailyRewardAt: string | null;
}

export interface UserStatsDto {
  gamesPlayed: number;
  gamesWon: number;
  gamesLost: number;
  gamesDrawn: number;
  roundsWon: number;
  cardsCollectedTotal: number;
  cardsLostTotal: number;
  xp: number;
  level: number;
  xpIntoLevel: number;
  xpForNextLevel: number;
}

export interface AccountProfileDto {
  user: AuthUser;
  wallet: PlayerWalletDto;
  stats: UserStatsDto;
  inventorySummary: {
    totalCardsOwned: number;
    uniqueCardsOwned: number;
  };
  catalogStatus: {
    uploadedCatalogCount: number;
    starterCardsTarget: number;
  };
}

export interface UserInventoryCardDto {
  id: string;
  cardId: string;
  cardCode: string;
  characterId: string;
  characterName: string;
  category: CardCategoryType;
  tagline: string;
  imageUrl: string;
  quantity: number;
  acquiredAt: string;
}

export interface WalletTransactionDto {
  id: string;
  type:
    | 'STARTER_REWARD'
    | 'DAILY_REWARD'
    | 'MATCH_REWARD'
    | 'SHOP_PURCHASE'
    | 'CARD_PURCHASE'
    | 'ADMIN_ADJUSTMENT';
  currency: 'COINS' | 'DIAMONDS';
  amount: number;
  previousBalance: number;
  newBalance: number;
  description: string;
  referenceId: string | null;
  createdAt: string;
}

export interface ShopPackDto {
  id: string;
  name: string;
  description: string;
  priceCoins: number;
  cardCount: number;
}

export interface ArrangedCardSlotDto {
  position: number;
  instanceId: string;
  cardId: string;
  cardCode: string;
  characterId: string;
  characterName: string;
  imageUrl: string;
}
