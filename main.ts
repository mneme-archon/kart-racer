// Node 22 entry: deterministic, offline, static output; no build dependencies.
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { resolve, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const root = dirname(fileURLToPath(import.meta.url));
const output = resolve(process.env.MAKEFUN_OUTPUT_DIR || '/output');
if (output === root || output === join(root, 'game') || output === join(root, 'screenshots')) {
  throw new Error('Output must not overwrite source files.');
}
mkdirSync(output, { recursive: true });
for (const directory of ['game', 'screenshots']) {
  rmSync(join(output, directory), { recursive: true, force: true });
  cpSync(join(root, directory), join(output, directory), { recursive: true });
}
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000
};
writeFileSync(join(output, 'dossier.json'), buildDossier(output, caps));
console.log(`BALLAST GP packaged at ${output}`);
