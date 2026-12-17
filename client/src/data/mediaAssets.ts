/**
 * Centralized Media Asset Mapping
 *
 * Assets live under client/public/ for straightforward replacement:
 * - client/public/assets/characters/  (Transparent Central Character PNG)
 * - client/public/assets/backgrounds/ (Glowing Earth horizon + dark space backdrop)
 * - client/public/cards/              (User-provided hero greeting card photos)
 * - client/public/assets/features/    (Game mode panel artwork)
 */

export const CENTRAL_CHARACTER_IMAGE = '/assets/characters/boy-character.png';

export const EARTH_HORIZON_IMAGE = '/assets/backgrounds/earth-horizon.jpg';

export const SPACE_BACKGROUND_IMAGE = '/assets/backgrounds/space-nebula.svg';

export const FEATURE_ARTWORK_PATHS = {
  playFriends: '/assets/features/playwithfriends.png',
  onlineBattle: '/assets/features/online-battle.svg',
};

export const CARD_ARTWORK_PATHS: Record<string, string> = {
  mahesh_babu: '/cards/bob.jpeg',
  allu_arjun: '/cards/bhaai.jpeg',
  prabhas: '/cards/prabhas.jpeg',
  jr_ntr: '/cards/ntr.jpeg',
  ram_charan: '/cards/rc.jpeg',
  chiranjeevi: '/cards/chiru.jpg',
  balakrishna: '/cards/nbk.webp',
  nagarjuna: '/cards/nagarjuna.avif',
  vijay_deverakonda: '/cards/vijay%20dev.jpg',
  rajinikanth: '/cards/rajini.jpg',
  thalapathy_vijay: '/cards/vijaythala.jpg',
  raghava: '/cards/ragava.webp',
};
