// Entrypoint for make.fun submission packaging (Node 22, stdlib only).
// Reads game/ and screenshots/ from the repo directory and writes game/, screenshots/, and dossier.json to MAKEFUN_OUTPUT_DIR or /output.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoDir = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const GATE_CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(outDir, { recursive: true });
cpSync(join(repoDir, 'game'), join(outDir, 'game'), { recursive: true });

const destShots = join(outDir, 'screenshots');
mkdirSync(destShots, { recursive: true });
const srcShots = join(repoDir, 'screenshots');
if (existsSync(srcShots)) {
  cpSync(srcShots, destShots, { recursive: true });
}

try {
  const dossierJson = buildDossier(outDir, GATE_CAPS);
  writeFileSync(join(outDir, 'dossier.json'), dossierJson);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: failed to build dossier (${err.limit ?? 'validation'}): ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
