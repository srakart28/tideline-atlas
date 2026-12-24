// Tideline Atlas — hand-in program for the make.fun open-world bounty.
// Validates the entry, copies game/ + screenshots/ to the output directory
// (MAKEFUN_OUTPUT_DIR outside the grader, /output inside it) and writes the
// dossier with the kit's buildDossier. Deterministic: same input, same bytes.

import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const ROOT = dirname(fileURLToPath(import.meta.url));
const OUTPUT = process.env.MAKEFUN_OUTPUT_DIR
  ? resolve(process.env.MAKEFUN_OUTPUT_DIR)
  : '/output';

const EXPECTED_SCREENSHOTS = ['1-cover.jpg', '2-map.jpg', '3-quest.jpg', '4-cart.jpg'];
const MAX_SCREENSHOT_BYTES = 256 * 1024;

function fail(message: string): never {
  throw new Error('tideline-atlas hand-in: ' + message);
}

function listFiles(dir: string, base: string = dir): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listFiles(full, base));
    else if (entry.isFile()) out.push(relative(base, full));
    else fail('not a plain file: ' + relative(base, full));
  }
  return out.sort();
}

// --- Validate the game is fully offline -------------------------------------
// No http(s) references, no protocol-relative URLs, no bare imports: every
// script the page reaches must be a relative file inside game/.
function validateOffline(gameDir: string): void {
  const files = listFiles(gameDir);
  if (!files.includes('index.html')) fail('game/index.html is missing');
  for (const rel of files) {
    if (!/\.(html|js|mjs|css)$/.test(rel)) continue;
    const text = readFileSync(join(gameDir, rel), 'utf8');
    if (/https?:\/\//.test(text)) fail(rel + ' references a network URL');
    if (/(?:src|href)\s*=\s*["']\/\//.test(text)) {
      fail(rel + ' references a protocol-relative URL');
    }
    const imports = text.matchAll(
      /(?:from\s+|import\s*\(\s*|import\s+)['"]([^'"]+)['"]/g,
    );
    for (const match of imports) {
      const spec = match[1];
      if (!spec.startsWith('./') && !spec.startsWith('../')) {
        fail(rel + ' imports a non-relative specifier: ' + spec);
      }
      const target = resolve(dirname(join(gameDir, rel)), spec);
      if (!target.startsWith(gameDir + sep)) {
        fail(rel + ' imports outside game/: ' + spec);
      }
      if (!existsSync(target)) fail(rel + ' imports a missing file: ' + spec);
    }
  }
}

// --- Validate the four screenshots -------------------------------------------
function validateScreenshots(shotsDir: string): void {
  const present = readdirSync(shotsDir)
    .filter((name) => !name.startsWith('.'))
    .sort();
  if (JSON.stringify(present) !== JSON.stringify(EXPECTED_SCREENSHOTS)) {
    fail('screenshots/ must hold exactly ' + EXPECTED_SCREENSHOTS.join(', ') +
      '; found ' + present.join(', '));
  }
  for (const name of present) {
    const size = statSync(join(shotsDir, name)).size;
    if (size === 0) fail('screenshots/' + name + ' is empty');
    if (size > MAX_SCREENSHOT_BYTES) {
      fail('screenshots/' + name + ' is ' + size + ' bytes, over 256 KiB');
    }
    const head = readFileSync(join(shotsDir, name)).subarray(0, 3);
    const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
    if (!isJpeg) fail('screenshots/' + name + ' is not a JPEG');
  }
}

// --- Empty the output directory without deleting it --------------------------
function emptyOutputDir(dir: string): void {
  mkdirSync(dir, { recursive: true });
  for (const entry of readdirSync(dir)) {
    rmSync(join(dir, entry), { recursive: true, force: true });
  }
}

function copyTree(from: string, to: string): number {
  let count = 0;
  for (const rel of listFiles(from)) {
    const dest = join(to, rel);
    mkdirSync(dirname(dest), { recursive: true });
    copyFileSync(join(from, rel), dest);
    count++;
  }
  return count;
}

function main(): void {
  const gameDir = join(ROOT, 'game');
  const shotsDir = join(ROOT, 'screenshots');
  if (!existsSync(gameDir)) fail('game/ is missing');
  if (!existsSync(shotsDir)) fail('screenshots/ is missing');

  validateOffline(gameDir);
  validateScreenshots(shotsDir);

  emptyOutputDir(OUTPUT);
  const gameFiles = copyTree(gameDir, join(OUTPUT, 'game'));
  const shotFiles = copyTree(shotsDir, join(OUTPUT, 'screenshots'));

  const dossier = buildDossier(OUTPUT, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
  });
  writeFileSync(join(OUTPUT, 'dossier.json'), dossier);

  // Deterministic manifest: sorted paths, sizes only, no timestamps.
  const manifest = {
    game: 'tideline-atlas',
    files: listFiles(OUTPUT).map((rel) => ({
      path: rel.split(sep).join('/'),
      bytes: statSync(join(OUTPUT, rel)).size,
    })),
  };
  console.log(
    'tideline-atlas: copied ' + gameFiles + ' game files and ' + shotFiles +
    ' screenshots; dossier ' + Buffer.byteLength(dossier) + ' bytes; ' +
    manifest.files.length + ' output files',
  );
}

main();
