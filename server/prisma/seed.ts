import 'dotenv/config';
import { CardCategory, PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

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
    imageUrl: '/cards/prabhas.svg',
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
    imageUrl: '/cards/mahesh_babu.svg',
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
    imageUrl: '/cards/allu_arjun.svg',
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
    imageUrl: '/cards/jr_ntr.svg',
    taglines: [
      'Young Tiger Roaring Wishes!',
      'RRR Thunder Greeting!',
      'Devara Ocean Salute!',
      'Mass Dynamite Card!',
      'Tarak Festive Greetings!',
    ],
  },
  {
    characterId: 'samantha',
    characterName: 'Samantha',
    category: CardCategory.TOLLYWOOD_HEROINE,
    imageUrl: '/cards/samantha.svg',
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
    imageUrl: '/cards/rashmika.svg',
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
    imageUrl: '/cards/sai_pallavi.svg',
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
    imageUrl: '/cards/chhota_bheem.svg',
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
    imageUrl: '/cards/doraemon.svg',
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
    imageUrl: '/cards/shinchan.svg',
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
