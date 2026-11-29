// Ember vs Tide — entry program (Node 22, standard library only).
// Copies game/ and screenshots/ from this repository into the output
// directory and writes /output/dossier.json with buildDossier from
// vendor/makefun-game.ts. Both runs write byte-identical output: files are
// copied in sorted path order and the dossier is built from the same bytes.
import { cpSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)));
const OUT_DIR = resolve(process.env.MAKEFUN_OUTPUT_DIR || '/output');

const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 256 * 1024 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

function copyTreeSorted(srcDir, destDir) {
  mkdirSync(destDir, { recursive: true });
  const entries = readdirSync(srcDir).sort();
  for (const name of entries) {
    const src = join(srcDir, name);
    const dest = join(destDir, name);
    const st = statSync(src);
    if (st.isDirectory()) copyTreeSorted(src, dest);
    else if (st.isFile()) cpSync(src, dest);
  }
}

mkdirSync(OUT_DIR, { recursive: true });
for (const child of ['game', 'screenshots', 'dossier.json']) {
  rmSync(join(OUT_DIR, child), { recursive: true, force: true });
}
const indexHtml = join(REPO_ROOT, 'game', 'index.html');
if (!statSync(indexHtml, { throwIfNoEntry: false })) {
  throw new Error('game/index.html is missing; cannot build the entry');
}
copyTreeSorted(join(REPO_ROOT, 'game'), join(OUT_DIR, 'game'));
copyTreeSorted(join(REPO_ROOT, 'screenshots'), join(OUT_DIR, 'screenshots'));
const dossier = buildDossier(OUT_DIR, CAPS);
writeFileSync(join(OUT_DIR, 'dossier.json'), dossier);
console.log(`wrote ${OUT_DIR}: game/ + screenshots/ + dossier.json (${dossier.length} bytes)`);
