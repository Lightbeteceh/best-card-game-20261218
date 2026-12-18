/* The Ninth Ledger — Node 22 entry point.
   Validates the deliverable bundle (game/, screenshots/) and writes a
   manifest to out/. The vendor/makefun-game.ts dossier step is wired in
   once the official kit file is in place; until then this program fails
   loudly on a malformed bundle instead of guessing the kit's API. */
import { existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('.', import.meta.url).pathname;
const required = [
  'game/index.html', 'game/style.css', 'game/cards.js',
  'game/engine.js', 'game/app.js', 'LICENSE', 'README.md',
];
const missing = required.filter((p) => !existsSync(join(root, p)));
const shots = existsSync(join(root, 'screenshots'))
  ? readdirSync(join(root, 'screenshots')).filter((f) => f.endsWith('.png'))
  : [];
if (missing.length || shots.length < 3 || shots.length > 4) {
  console.error('Bundle incomplete. Missing:', missing, 'Screenshots:', shots);
  process.exit(1);
}
const files: Record<string, number> = {};
for (const dir of ['game', 'screenshots']) {
  for (const f of readdirSync(join(root, dir), { recursive: true }) as string[]) {
    const p = join(root, dir, f);
    if (statSync(p).isFile()) files[`${dir}/${f}`] = statSync(p).size;
  }
}
mkdirSync(join(root, 'out'), { recursive: true });
writeFileSync(join(root, 'out', 'manifest.json'),
  JSON.stringify({ game: 'The Ninth Ledger', screenshots: shots, files }, null, 2));
console.log(`OK: ${Object.keys(files).length} files, ${shots.length} screenshots. Manifest in out/.`);
