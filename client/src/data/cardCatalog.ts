import { CardCategoryType } from '../types/game';
import { CARD_ARTWORK_PATHS } from './mediaAssets';

export interface ShowcaseCardItem {
  characterId: string;
  characterName: string;
  subtitle: string;
  category: CardCategoryType;
  categoryLabel: string;
  tagline: string;
  imageUrl: string;
}

export const HERO_GREETING_CARDS: ShowcaseCardItem[] = [
  {
    characterId: 'mahesh_babu',
    characterName: 'Mahesh Babu',
    subtitle: 'SUPERSTAR',
    category: 'TOLLYWOOD_HERO',
    categoryLabel: 'Tollywood Hero',
    tagline: 'Superstar Golden Wishes!',
    imageUrl: CARD_ARTWORK_PATHS.mahesh_babu,
  },
  {
    characterId: 'allu_arjun',
    characterName: 'Allu Arjun',
    subtitle: 'ICON STAR',
    category: 'TOLLYWOOD_HERO',
    categoryLabel: 'Tollywood Hero',
    tagline: 'Icon Star Stylish Wishes!',
    imageUrl: CARD_ARTWORK_PATHS.allu_arjun,
  },
  {
    characterId: 'prabhas',
    characterName: 'Prabhas',
    subtitle: 'REBEL STAR',
    category: 'TOLLYWOOD_HERO',
    categoryLabel: 'Tollywood Hero',
    tagline: 'Baahubali Victory Salute!',
    imageUrl: CARD_ARTWORK_PATHS.prabhas,
  },
  {
    characterId: 'jr_ntr',
    characterName: 'Jr. NTR',
    subtitle: 'YOUNG TIGER',
    category: 'TOLLYWOOD_HERO',
    categoryLabel: 'Tollywood Hero',
    tagline: 'Young Tiger Roaring Wishes!',
    imageUrl: CARD_ARTWORK_PATHS.jr_ntr,
  },
  {
    characterId: 'ram_charan',
    characterName: 'Ram Charan',
    subtitle: 'GLOBAL STAR',
    category: 'TOLLYWOOD_HERO',
    categoryLabel: 'Tollywood Hero',
    tagline: 'Mega Power Festive Greeting!',
    imageUrl: CARD_ARTWORK_PATHS.ram_charan,
  },
  {
    characterId: 'chiranjeevi',
    characterName: 'Chiranjeevi',
    subtitle: 'MEGASTAR',
    category: 'TOLLYWOOD_HERO',
    categoryLabel: 'Tollywood Hero',
    tagline: 'Megastar Royal Wishes!',
    imageUrl: CARD_ARTWORK_PATHS.chiranjeevi,
  },
  {
    characterId: 'balakrishna',
    characterName: 'Balakrishna',
    subtitle: 'NATA SIMHAM',
    category: 'TOLLYWOOD_HERO',
    categoryLabel: 'Tollywood Hero',
    tagline: 'Nata Simham Roaring Wishes!',
    imageUrl: CARD_ARTWORK_PATHS.balakrishna,
  },
  {
    characterId: 'nagarjuna',
    characterName: 'Nagarjuna',
    subtitle: 'KING',
    category: 'TOLLYWOOD_HERO',
    categoryLabel: 'Tollywood Hero',
    tagline: 'King Stylish Wishes!',
    imageUrl: CARD_ARTWORK_PATHS.nagarjuna,
  },
  {
    characterId: 'vijay_deverakonda',
    characterName: 'Vijay Deverakonda',
    subtitle: 'ROWDY STAR',
    category: 'TOLLYWOOD_HERO',
    categoryLabel: 'Tollywood Hero',
    tagline: 'Rowdy Star Warm Wishes!',
    imageUrl: CARD_ARTWORK_PATHS.vijay_deverakonda,
  },
  {
    characterId: 'rajinikanth',
    characterName: 'Rajinikanth',
    subtitle: 'SUPERSTAR',
    category: 'TOLLYWOOD_HERO',
    categoryLabel: 'Tollywood Hero',
    tagline: 'Superstar Style Wishes!',
    imageUrl: CARD_ARTWORK_PATHS.rajinikanth,
  },
  {
    characterId: 'thalapathy_vijay',
    characterName: 'Thalapathy Vijay',
    subtitle: 'THALAPATHY',
    category: 'TOLLYWOOD_HERO',
    categoryLabel: 'Tollywood Hero',
    tagline: 'Thalapathy Golden Wishes!',
    imageUrl: CARD_ARTWORK_PATHS.thalapathy_vijay,
  },
  {
    characterId: 'raghava',
    characterName: 'Raghava Lawrence',
    subtitle: 'MASS HERO',
    category: 'TOLLYWOOD_HERO',
    categoryLabel: 'Tollywood Hero',
    tagline: 'Mass Dance Warm Wishes!',
    imageUrl: CARD_ARTWORK_PATHS.raghava,
  },
];
