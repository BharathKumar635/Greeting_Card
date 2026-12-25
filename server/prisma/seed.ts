import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { CardCategory } from '@prisma/client';
import { prisma } from '../src/prisma/client';
import { importCardsFromManifest } from './importCards';

interface CharacterSeed {
  characterId: string;
  characterName: string;
  category: CardCategory;
  imageUrl: string;
  taglines: string[];
}

export const CHARACTER_CATALOG: CharacterSeed[] = [
  {
    characterId: 'prabhas',
    characterName: 'Prabhas',
    category: CardCategory.TOLLYWOOD_HERO,
    imageUrl: '/cards/prabhas.jpeg',
    taglines: [
      'Rebel Star Warm Wishes!',
      'Darling Festive Greeting!',
      'Baahubali Victory Salute!',
      'Blockbuster Celebration!',
      'Royal Hero Greeting!',
    ],
  },
  {
    characterId: 'mahesh_babu',
    characterName: 'Mahesh Babu',
    category: CardCategory.TOLLYWOOD_HERO,
    imageUrl: '/cards/bob.jpeg',
    taglines: [
      'Superstar Golden Wishes!',
      'Prince Classic Greeting!',
      'Blockbuster Charm Card!',
      'Pokiri Power Greetings!',
      'Srimanthudu Joyful Note!',
    ],
  },
  {
    characterId: 'allu_arjun',
    characterName: 'Allu Arjun',
    category: CardCategory.TOLLYWOOD_HERO,
    imageUrl: '/cards/bhaai.jpeg',
    taglines: [
      'Icon Star Stylish Wishes!',
      'Pushpa Fire Greeting!',
      'Bunny Dance Celebration!',
      'Ala Vaikunthapurramuloo Joy!',
      'Mega Energy Greeting!',
    ],
  },
  {
    characterId: 'jr_ntr',
    characterName: 'Jr. NTR',
    category: CardCategory.TOLLYWOOD_HERO,
    imageUrl: '/cards/ntr.jpeg',
    taglines: [
      'Young Tiger Roaring Wishes!',
      'RRR Thunder Greeting!',
      'Devara Ocean Salute!',
      'Mass Dynamite Card!',
      'Tarak Festive Greetings!',
    ],
  },
  {
    characterId: 'ram_charan',
    characterName: 'Ram Charan',
    category: CardCategory.TOLLYWOOD_HERO,
    imageUrl: '/cards/rc.jpeg',
    taglines: [
      'Global Star Warm Wishes!',
      'Mega Power Festive Greeting!',
      'RRR Fire & Pride Card!',
      'Rangasthalam Celebration!',
      'Magadheera Royal Salute!',
    ],
  },
  {
    characterId: 'chiranjeevi',
    characterName: 'Chiranjeevi',
    category: CardCategory.TOLLYWOOD_HERO,
    imageUrl: '/cards/chiru.jpg',
    taglines: [
      'Megastar Royal Wishes!',
      'Boss Is Back Celebration!',
      'Indra Mass Greeting!',
      'Waltair Veerayya Joy!',
      'Evergreen Legend Note!',
    ],
  },
  {
    characterId: 'balakrishna',
    characterName: 'Balakrishna',
    category: CardCategory.TOLLYWOOD_HERO,
    imageUrl: '/cards/nbk.webp',
    taglines: [
      'Nata Simham Roaring Wishes!',
      'Akhanda Thunder Greeting!',
      'Legend Mass Celebration!',
      'Jai Balayya Festive Card!',
      'Veera Simha Salute!',
    ],
  },
  {
    characterId: 'nagarjuna',
    characterName: 'Nagarjuna',
    category: CardCategory.TOLLYWOOD_HERO,
    imageUrl: '/cards/nagarjuna.avif',
    taglines: [
      'King Stylish Wishes!',
      'Manmadhudu Warm Greeting!',
      'Annamayya Grace Card!',
      'Bangarraju Festive Note!',
      'Evergreen Charm Salute!',
    ],
  },
  {
    characterId: 'vijay_deverakonda',
    characterName: 'Vijay Deverakonda',
    category: CardCategory.TOLLYWOOD_HERO,
    imageUrl: '/cards/vijay%20dev.jpg',
    taglines: [
      'Rowdy Star Warm Wishes!',
      'Geetha Govindam Greeting!',
      'Dear Comrade Note!',
      'Kushi Joyful Celebration!',
      'Youth Icon Card!',
    ],
  },
  {
    characterId: 'rajinikanth',
    characterName: 'Rajinikanth',
    category: CardCategory.TOLLYWOOD_HERO,
    imageUrl: '/cards/rajini.jpg',
    taglines: [
      'Superstar Style Wishes!',
      'Jailer Blockbuster Greeting!',
      'Baasha Royal Salute!',
      'Enthiran Spark Celebration!',
      'Timeless Swag Card!',
    ],
  },
  {
    characterId: 'thalapathy_vijay',
    characterName: 'Thalapathy Vijay',
    category: CardCategory.TOLLYWOOD_HERO,
    imageUrl: '/cards/vijaythala.jpg',
    taglines: [
      'Thalapathy Golden Wishes!',
      'Leo Power Greeting!',
      'Master Celebration Card!',
      'Mersal Festive Wishes!',
      'Mass Leader Note!',
    ],
  },
  {
    characterId: 'raghava',
    characterName: 'Raghava Lawrence',
    category: CardCategory.TOLLYWOOD_HERO,
    imageUrl: '/cards/ragava.webp',
    taglines: [
      'Mass Dance Warm Wishes!',
      'Kanchana Energy Greeting!',
      'Muni Power Celebration!',
      'Jigarthanda DoubleX Card!',
      'Rhythm & Joy Wishes!',
    ],
  },
  {
    characterId: 'samantha',
    characterName: 'Samantha',
    category: CardCategory.TOLLYWOOD_HEROINE,
    imageUrl: '/assets/cards/samantha.svg',
    taglines: [
      'Queen of Hearts Wishes!',
      'Eega Sparkle Greeting!',
      'Oh Baby Cheerful Note!',
      'Radiant Star Greeting!',
      'Grace & Joy Wishes!',
    ],
  },
  {
    characterId: 'rashmika',
    characterName: 'Rashmika Mandanna',
    category: CardCategory.TOLLYWOOD_HEROINE,
    imageUrl: '/assets/cards/rashmika.svg',
    taglines: [
      'Srivalli Sweetest Wishes!',
      'Geetha Govindam Smiles!',
      'National Crush Greeting!',
      'Golden Sunshine Card!',
      'Vibrant Festive Note!',
    ],
  },
  {
    characterId: 'sai_pallavi',
    characterName: 'Sai Pallavi',
    category: CardCategory.TOLLYWOOD_HEROINE,
    imageUrl: '/assets/cards/sai_pallavi.svg',
    taglines: [
      'Fidaa Heartfelt Wishes!',
      'Rowdy Baby Joy Card!',
      'Natural Grace Greeting!',
      'Shyam Singha Roy Glow!',
      'Warm Melody Greetings!',
    ],
  },
  {
    characterId: 'chhota_bheem',
    characterName: 'Chhota Bheem',
    category: CardCategory.ANIMATED_CHARACTER,
    imageUrl: '/assets/cards/chhota_bheem.svg',
    taglines: [
      'Dholakpur Laddoo Wishes!',
      'Super Strength Greeting!',
      'Brave Hero Adventure!',
      'Happy Friendship Card!',
      'Mighty Smile Greetings!',
    ],
  },
  {
    characterId: 'doraemon',
    characterName: 'Doraemon',
    category: CardCategory.ANIMATED_CHARACTER,
    imageUrl: '/assets/cards/doraemon.svg',
    taglines: [
      '4D Pocket Surprise!',
      'Anywhere Door Wishes!',
      'Dorayaki Sweet Greeting!',
      'Future Fun Celebration!',
      'Blue Buddy Joy Card!',
    ],
  },
  {
    characterId: 'shinchan',
    characterName: 'Shinchan',
    category: CardCategory.ANIMATED_CHARACTER,
    imageUrl: '/assets/cards/shinchan.svg',
    taglines: [
      'Kasukabe Mischief Wishes!',
      'Chocobi Party Greeting!',
      'Action Bastard Cheer!',
      'Giggle Time Greeting!',
      'Playful Spirit Card!',
    ],
  },
];

export async function seedCards() {
  let count = 0;

  for (const character of CHARACTER_CATALOG) {
    for (let i = 0; i < character.taglines.length; i += 1) {
      const edition = String(i + 1).padStart(2, '0');
      const cardCode = `${character.characterId.toUpperCase()}_${edition}`;

      await prisma.card.upsert({
        where: { cardCode },
        update: {
          characterId: character.characterId,
          characterName: character.characterName,
          category: character.category,
          tagline: character.taglines[i],
          imageUrl: character.imageUrl,
        },
        create: {
          cardCode,
          characterId: character.characterId,
          characterName: character.characterName,
          category: character.category,
          tagline: character.taglines[i],
          imageUrl: character.imageUrl,
        },
      });
      count += 1;
    }
  }

  const manifests: Array<{ filename: string; codePrefix: string }> = [
    { filename: 'card-import-manifest.csv', codePrefix: 'BUNDLE' },
    { filename: 'additional-card-import-manifest.csv', codePrefix: 'ADD' },
  ];

  for (const item of manifests) {
    const manifestPath = path.resolve(__dirname, item.filename);
    if (fs.existsSync(manifestPath)) {
      const bundleReport = await importCardsFromManifest({
        manifestPath,
        codePrefix: item.codePrefix,
        verifyClientPublicFiles: false,
      });
      count += bundleReport.insertedCount;
    }
  }

  return count;
}

if (require.main === module) {
  seedCards()
    .then((count) => {
      console.log(`Seeded ${count} greeting cards successfully.`);
    })
    .catch((err) => {
      console.error('Failed to seed cards:', err);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
