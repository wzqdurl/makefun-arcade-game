// NOVA DRIFT — the hand-in program (Node 22, standard library only).
//
// It takes this repository's game/ (plain static files: the arcade game
// itself) and screenshots/ (three frames of the game running) and hands them
// to the grader: it copies both trees into the output directory and writes
// /output/dossier.json there, the summary the judge reads, built by the
// vendored make.fun library in vendor/makefun-game.ts (the kit's copy,
// unchanged).
//
// The grader runs this program twice in a fresh container with no network
// and keeps both runs' output: both must write the same bytes and exit 0.
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// Caps (the gate's own numbers): the dossier text is capped at 160 KiB,
// screenshots at 4 files of 256 KiB, game/ at 993 entries and 48 MiB, and
// every path under game/ at 1,000 bytes. A refusal prints why on stderr
// and exits 1; fix the files, not this program.

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

// Where this file lives is the repository root; where the grader reads is
// /output, or MAKEFUN_OUTPUT_DIR when run by hand.
const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The gate's caps, as plain numbers with a comment each so a reader can see
// which limit is which without opening the scorer's reference.
const dossierCaps: DossierCaps = {
  text_max_bytes: 163840, // dossier text cap: 160 KiB of game source
  screenshots: { max: 4, max_bytes: 262144 }, // at most 4 shots, 256 KiB each
  game_max_files: 993, // game/ entries (files + directories together)
  game_max_bytes: 50331648, // game/ bytes in all: 48 MiB
  game_path_max_bytes: 1000, // every path under game/, in UTF-8 bytes
};

// Count the plain files under a directory, depth-first, in sorted order so
// the count (and the summary line below) is the same on every run.
function countFiles(dir: string): number {
  let total = 0;
  const stack = [dir];
  while (stack.length > 0) {
    const current = stack.pop()!;
    for (const entry of readdirSync(current, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
      const path = join(current, entry.name);
      if (entry.isDirectory()) stack.push(path);
      else if (entry.isFile()) total += 1;
    }
  }
  return total;
}

function handIn(): number {
  // Start from a clean output directory so a stale file from an earlier run
  // can never ride along into this one.
  rmSync(outputDir, { recursive: true, force: true });
  mkdirSync(outputDir, { recursive: true });

  const gameDir = join(repoRoot, 'game');
  if (!existsSync(gameDir)) {
    console.error('main.ts: game/ is missing from the repository');
    return 1;
  }
  cpSync(gameDir, join(outputDir, 'game'), { recursive: true });

  const shotsDir = join(repoRoot, 'screenshots');
  mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
  if (existsSync(shotsDir)) cpSync(shotsDir, join(outputDir, 'screenshots'), { recursive: true });

  let dossier: Uint8Array;
  try {
    dossier = buildDossier(outputDir, dossierCaps);
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`main.ts: dossier refused: ${err.message}`);
      return 1;
    }
    throw err;
  }
  writeFileSync(join(outputDir, 'dossier.json'), dossier);

  const files = countFiles(join(outputDir, 'game'));
  const shots = countFiles(join(outputDir, 'screenshots'));
  const dossierBytes = statSync(join(outputDir, 'dossier.json')).size;
  console.log(`nova-drift: handed in ${files} game files and ${shots} screenshots; dossier.json is ${dossierBytes} bytes`);
  return 0;
}

process.exitCode = handIn();
