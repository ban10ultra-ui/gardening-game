// PETAL & PAIL hand-in program.
//
// Runs on Node 22 with the standard library only. It takes the two folders
// that make up the entry — game/ (the static browser game) and
// screenshots/ (its renders) — copies them from beside this file into the
// output folder, then asks the vendored library to describe that output
// as dossier.json. The output folder is /output in the grader; anywhere
// else MAKEFUN_OUTPUT_DIR stands in for it.
//
// The copy is deliberately plain: directories are recreated, regular
// files are copied byte for byte, and anything else (a symlink, a socket,
// a device) stops the run, because the gate only accepts plain files.
// After copying, the program walks the copied tree once to collect every
// path that is past a cap, so a refusal can name all of them at once
// instead of only the first one the library trips over.

import {
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { DossierError, buildDossier } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

/** The caps this bounty grades against; buildDossier enforces them. */
const CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** The repository root: the folder this file sits in. */
const REPO_DIR = dirname(fileURLToPath(import.meta.url));

/** Where the entry is handed in. */
const OUTPUT_DIR = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

/** The two folders that make up an entry, in copy order. */
const ENTRY_FOLDERS = ['game', 'screenshots'] as const;

/** One way the copied tree breaks a cap, ready to print. */
interface CapBreach {
  where: string;
  detail: string;
}

/** Raised for problems this program finds before the library does. */
class HandInRefusal extends Error {
  readonly breaches: CapBreach[];
  constructor(message: string, breaches: CapBreach[] = []) {
    super(message);
    this.name = 'HandInRefusal';
    this.breaches = breaches;
  }
}

/** Sorted directory entries, so every run walks a tree the same way. */
function entriesOf(dir: string) {
  return readdirSync(dir, { withFileTypes: true }).sort((a, b) =>
    a.name < b.name ? -1 : a.name > b.name ? 1 : 0,
  );
}

/**
 * Copy one entry folder into the output, replacing whatever a previous
 * local run left there. Returns how many files were copied.
 */
function copyFolder(name: string): number {
  const from = join(REPO_DIR, name);
  const to = join(OUTPUT_DIR, name);
  if (!existsSync(from) || !lstatSync(from).isDirectory()) {
    throw new HandInRefusal(`${name}/ is missing beside main.ts: an entry is game/ plus screenshots/`);
  }
  rmSync(to, { recursive: true, force: true });
  let copied = 0;
  const walk = (rel: string): void => {
    mkdirSync(join(to, rel), { recursive: true });
    for (const entry of entriesOf(join(from, rel))) {
      const childRel = rel === '' ? entry.name : `${rel}/${entry.name}`;
      const src = join(from, childRel);
      if (entry.isDirectory()) {
        walk(childRel);
      } else if (entry.isFile()) {
        copyFileSync(src, join(to, childRel));
        copied++;
      } else {
        throw new HandInRefusal(`${name}/${childRel} is not a plain file or directory, so it cannot be handed in`);
      }
    }
  };
  walk('');
  return copied;
}

/** UTF-8 length of a path, the way the path cap counts it. */
function pathBytes(path: string): number {
  return Buffer.byteLength(path, 'utf8');
}

/**
 * Walk the copied game/ and screenshots/ and collect every breach of the
 * caps, so a refusal report can list each over-cap path.
 */
function collectBreaches(): CapBreach[] {
  const breaches: CapBreach[] = [];

  // game/: entry count, total bytes, and each path's length.
  const gameDir = join(OUTPUT_DIR, 'game');
  let gameEntries = 0;
  let gameBytes = 0;
  const walkGame = (rel: string): void => {
    for (const entry of entriesOf(join(gameDir, rel))) {
      const childRel = rel === '' ? entry.name : `${rel}/${entry.name}`;
      gameEntries++;
      const len = pathBytes(childRel);
      if (len > CAPS.game_path_max_bytes!) {
        breaches.push({
          where: `game/${childRel}`,
          detail: `path is ${len} bytes, over the ${CAPS.game_path_max_bytes} allowed`,
        });
      }
      const full = join(gameDir, childRel);
      if (entry.isDirectory()) {
        walkGame(childRel);
      } else if (entry.isFile()) {
        gameBytes += lstatSync(full).size;
      } else {
        breaches.push({ where: `game/${childRel}`, detail: 'not a plain file or directory' });
      }
    }
  };
  if (existsSync(gameDir)) walkGame('');
  if (gameEntries > CAPS.game_max_files!) {
    breaches.push({
      where: 'game/',
      detail: `holds ${gameEntries} files and directories, over the ${CAPS.game_max_files} allowed`,
    });
  }
  if (gameBytes > CAPS.game_max_bytes!) {
    breaches.push({
      where: 'game/',
      detail: `its files come to ${gameBytes} bytes, over the ${CAPS.game_max_bytes} allowed`,
    });
  }

  // screenshots/: how many images, and each one's size.
  const shotsDir = join(OUTPUT_DIR, 'screenshots');
  if (existsSync(shotsDir)) {
    const images = entriesOf(shotsDir).filter((e) => e.isFile() && !e.name.startsWith('.'));
    if (images.length > CAPS.screenshots!.max) {
      breaches.push({
        where: 'screenshots/',
        detail: `holds ${images.length} images, over the ${CAPS.screenshots!.max} allowed`,
      });
    }
    for (const image of images) {
      const size = lstatSync(join(shotsDir, image.name)).size;
      if (size > CAPS.screenshots!.max_bytes) {
        breaches.push({
          where: `screenshots/${image.name}`,
          detail: `${size} bytes, over the ${CAPS.screenshots!.max_bytes} allowed`,
        });
      }
    }
  }
  return breaches;
}

/** Print a refusal: what failed, which cap, and every over-cap path. */
function reportRefusal(headline: string, limit: string | null, breaches: CapBreach[]): void {
  console.error(`PETAL & PAIL hand-in refused: ${headline}`);
  if (limit !== null) console.error(`Cap that refused: ${limit}`);
  if (breaches.length > 0) {
    console.error('Over-cap paths:');
    for (const breach of breaches) console.error(`  - ${breach.where}: ${breach.detail}`);
  }
}

function main(): void {
  mkdirSync(OUTPUT_DIR, { recursive: true });
  const counts = new Map<string, number>();
  for (const folder of ENTRY_FOLDERS) counts.set(folder, copyFolder(folder));

  let dossier: Uint8Array;
  try {
    dossier = buildDossier(OUTPUT_DIR, CAPS);
  } catch (err) {
    if (err instanceof DossierError) {
      reportRefusal(err.message, err.limit, collectBreaches());
      process.exit(1);
    }
    throw err;
  }

  writeFileSync(join(OUTPUT_DIR, 'dossier.json'), dossier);
  console.log(
    `PETAL & PAIL handed in: ${counts.get('game')} game files, ` +
      `${counts.get('screenshots')} screenshots, dossier.json ${dossier.length} bytes -> ${OUTPUT_DIR}`,
  );
}

try {
  main();
} catch (err) {
  if (err instanceof HandInRefusal) {
    reportRefusal(err.message, null, err.breaches);
    process.exit(1);
  }
  throw err;
}
