// House of Stones — submission assembler.
// Copies game/ and screenshots/ beside this file into the output directory
// and writes dossier.json there. Node 22+, standard library only.
import { cpSync, mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

for (const part of ['game', 'screenshots']) {
  const src = join(here, part);
  if (!existsSync(src)) throw new Error(`missing ${part}/ beside main.ts`);
}
mkdirSync(out, { recursive: true });
// cpSync merges into existing directories, so a re-run over a previous
// output refreshes game/ and screenshots/ in place before the dossier
// is rebuilt from exactly what now sits in the output.
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

const dossier = buildDossier(out, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});
writeFileSync(join(out, 'dossier.json'), dossier);
const kb = (Buffer.byteLength(dossier) / 1024).toFixed(1);
console.log(`House of Stones: wrote game/, screenshots/ and dossier.json (${kb} KiB) to ${out}`);
