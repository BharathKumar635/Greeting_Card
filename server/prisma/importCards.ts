import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { CardCategory } from '@prisma/client';
import { prisma } from '../src/prisma/client';

export interface ManifestRow {
  heroName: string;
  imageFile: string;
  imageUrl: string;
  originalFilename: string;
}

export interface ImportCardsReport {
  manifestCount: number;
  uniqueHeroNames: number;
  insertedCount: number;
  skippedDuplicates: number;
  totalCatalogCardsAfter: number;
}

const CHARACTER_ID_ALIASES: Record<string, string> = {
  nandamuri_balakrishna: 'balakrishna',
};

export function normalizeCharacterId(heroName: string): string {
  const normalized = heroName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');

  return CHARACTER_ID_ALIASES[normalized] ?? normalized;
}

export function parseImportManifestCsv(csvContent: string): ManifestRow[] {
  const lines = csvContent
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length <= 1) {
    return [];
  }

  const header = lines[0].toLowerCase();
  if (!header.startsWith('heroname,imagefile,imageurl')) {
    throw new Error(`Unexpected manifest CSV header: ${lines[0]}`);
  }

  const rows: ManifestRow[] = [];
  for (let i = 1; i < lines.length; i += 1) {
    const parts = lines[i].split(',').map((cell) => cell.trim());
    if (parts.length < 4) {
      throw new Error(`Malformed CSV row at line ${i + 1}: ${lines[i]}`);
    }
    const [heroName, imageFile, imageUrl, originalFilename] = parts;
    if (!heroName || !imageFile || !imageUrl) {
      throw new Error(`Incomplete CSV fields at line ${i + 1}: ${lines[i]}`);
    }
    rows.push({
      heroName,
      imageFile,
      imageUrl,
      originalFilename,
    });
  }

  return rows;
}

export async function importCardsFromManifest(options?: {
  manifestPath?: string;
  verifyClientPublicFiles?: boolean;
  codePrefix?: string;
}): Promise<ImportCardsReport> {
  const manifestPath =
    options?.manifestPath ??
    path.resolve(__dirname, 'card-import-manifest.csv');
  const codePrefix = (options?.codePrefix ?? 'BUNDLE')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_');

  if (!fs.existsSync(manifestPath)) {
    throw new Error(`Manifest CSV not found at ${manifestPath}`);
  }

  const csvContent = fs.readFileSync(manifestPath, 'utf8');
  const rows = parseImportManifestCsv(csvContent);

  const clientPublicCardsDir = path.resolve(
    __dirname,
    '..',
    '..',
    'client',
    'public',
    'cards'
  );
  const shouldVerifyFiles =
    options?.verifyClientPublicFiles ?? fs.existsSync(clientPublicCardsDir);

  if (shouldVerifyFiles) {
    for (const row of rows) {
      const diskPath = path.join(clientPublicCardsDir, row.imageFile);
      if (!fs.existsSync(diskPath)) {
        throw new Error(`Missing image file in client/public/cards: ${diskPath}`);
      }
    }
  }

  const existingCards = await prisma.card.findMany({
    select: { cardCode: true, imageUrl: true },
  });
  const existingCodes = new Set(existingCards.map((c) => c.cardCode));
  const existingUrls = new Set(existingCards.map((c) => c.imageUrl));

  const heroEditionCount = new Map<string, number>();
  const uniqueHeroes = new Set<string>();
  let insertedCount = 0;
  let skippedDuplicates = 0;

  for (let idx = 0; idx < rows.length; idx += 1) {
    const row = rows[idx];
    uniqueHeroes.add(row.heroName);

    const characterId = normalizeCharacterId(row.heroName);
    const editionNum = (heroEditionCount.get(characterId) ?? 0) + 1;
    heroEditionCount.set(characterId, editionNum);

    const seqPrefix = String(idx + 1).padStart(3, '0');
    const cardCode = `${characterId.toUpperCase()}_${codePrefix}_${seqPrefix}`;

    if (existingUrls.has(row.imageUrl) || existingCodes.has(cardCode)) {
      skippedDuplicates += 1;
      continue;
    }

    await prisma.card.create({
      data: {
        cardCode,
        characterId,
        characterName: row.heroName,
        category: CardCategory.TOLLYWOOD_HERO,
        tagline: `${row.heroName} Collector Card #${editionNum}`,
        imageUrl: row.imageUrl,
      },
    });

    existingUrls.add(row.imageUrl);
    existingCodes.add(cardCode);
    insertedCount += 1;
  }

  const totalCatalogCardsAfter = await prisma.card.count();

  return {
    manifestCount: rows.length,
    uniqueHeroNames: uniqueHeroes.size,
    insertedCount,
    skippedDuplicates,
    totalCatalogCardsAfter,
  };
}

async function runCli(): Promise<void> {
  const args = process.argv.slice(2);
  const getArg = (flag: string): string | undefined => {
    const idx = args.indexOf(flag);
    return idx >= 0 && idx + 1 < args.length ? args[idx + 1] : undefined;
  };

  const explicitManifest = getArg('--manifest');
  const explicitPrefix = getArg('--prefix');

  if (explicitManifest) {
    const report = await importCardsFromManifest({
      manifestPath: path.resolve(process.cwd(), explicitManifest),
      codePrefix: explicitPrefix ?? 'BUNDLE',
    });
    console.log('CARD_IMPORT_REPORT:', JSON.stringify(report));
    return;
  }

  const manifests: Array<{ filename: string; codePrefix: string }> = [
    { filename: 'card-import-manifest.csv', codePrefix: 'BUNDLE' },
    { filename: 'additional-card-import-manifest.csv', codePrefix: 'ADD' },
  ];

  for (const item of manifests) {
    const resolvedPath = path.resolve(__dirname, item.filename);
    if (!fs.existsSync(resolvedPath)) {
      continue;
    }
    const report = await importCardsFromManifest({
      manifestPath: resolvedPath,
      codePrefix: item.codePrefix,
    });
    console.log(
      `CARD_IMPORT_REPORT (${item.filename}):`,
      JSON.stringify(report),
    );
  }
}

if (require.main === module) {
  runCli()
    .catch((err) => {
      console.error('Failed to import cards:', err);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
