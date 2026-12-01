// BEACON — the make.fun entry program.
//
// This file is the whole hand-in step. It takes the two folders beside it, game/ and screenshots/,
// copies them into the output directory (/output when the grader runs it, MAKEFUN_OUTPUT_DIR when I
// run it locally) and has the vendored make.fun library write dossier.json: the manifest of every
// file, the source listing and the screenshot facts the judge reads. Node 22, standard library only,
// no build step, no install.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The game itself is plain static files: open /output/game/index.html in any desktop browser and it
// runs offline, with no network request and no dependency outside game/.
//
// The run is repeatable: the output's game/ and screenshots/ are rebuilt from scratch each time, so
// two runs over the same sources write byte-identical trees and a byte-identical dossier.json.

import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The caps the bounty's gate uses. Only text_max_bytes shapes the dossier bytes; the rest are here so
// a local run refuses exactly the entry the scorer would refuse, instead of writing a dossier the
// grader later throws away.
const CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

const JPEG = [0xff, 0xd8, 0xff];
const PNG = [0x89, 0x50, 0x4e, 0x47];

/** Every file under `source`, as '/'-separated paths relative to it, sorted for a stable copy order. */
function listFiles(source: string): string[] {
  const found: string[] = [];
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile()) found.push(relative(source, full).split(sep).join('/'));
    }
  };
  walk(source);
  return found.sort();
}

/** Copy a folder file by file, so the entry never carries a symlink or another special file. */
function copyTree(source: string, target: string): string[] {
  mkdirSync(target, { recursive: true });
  const files = listFiles(source);
  for (const file of files) {
    const parts = file.split('/');
    const destination = join(target, ...parts);
    mkdirSync(join(destination, '..'), { recursive: true });
    copyFileSync(join(source, ...parts), destination);
  }
  return files;
}

/** The size and image kind of a screenshot, read from its first four bytes. */
function readImage(path: string): { bytes: number; kind: 'JPEG' | 'PNG' | 'unknown' } {
  const bytes = statSync(path).size;
  const head = readFileSync(path).subarray(0, 4);
  const startsWith = (magic: number[]): boolean => magic.every((value, index) => head[index] === value);
  if (startsWith(JPEG)) return { bytes, kind: 'JPEG' };
  if (startsWith(PNG)) return { bytes, kind: 'PNG' };
  return { bytes, kind: 'unknown' };
}

function humanBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MiB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KiB`;
  return `${bytes} B`;
}

function main(): void {
  for (const required of ['game', 'screenshots']) {
    const path = join(repoRoot, required);
    if (!existsSync(path) || !statSync(path).isDirectory()) {
      console.error(`main.ts: ${required}/ is missing beside main.ts; nothing was handed in.`);
      process.exitCode = 1;
      return;
    }
  }

  // Rebuild the two handed-in trees from scratch: a file deleted from the sources must not survive
  // in the output, and a second run must produce the same entry as the first.
  for (const folder of ['game', 'screenshots']) {
    const target = join(outputDir, folder);
    rmSync(target, { recursive: true, force: true });
  }

  mkdirSync(outputDir, { recursive: true });
  const gameFiles = copyTree(join(repoRoot, 'game'), join(outputDir, 'game'));
  const shotFiles = copyTree(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'));

  let dossier: Uint8Array;
  try {
    dossier = buildDossier(outputDir, CAPS);
  } catch (error) {
    if (error instanceof DossierError) {
      console.error(`main.ts: dossier refused: ${error.message}`);
      process.exitCode = 1;
      return;
    }
    throw error;
  }
  writeFileSync(join(outputDir, 'dossier.json'), dossier);

  // Report what was handed in: the cover first, since it is the screenshot the judge opens.
  const shots = shotFiles.map((file) => ({
    name: file,
    ...readImage(join(outputDir, 'screenshots', ...file.split('/'))),
  }));
  const gameBytes = listFiles(join(outputDir, 'game')).reduce(
    (sum, file) => sum + statSync(join(outputDir, 'game', ...file.split('/'))).size,
    0,
  );

  console.log(`BEACON entry written to ${outputDir}`);
  console.log(`  game/         ${gameFiles.length} files, ${humanBytes(gameBytes)}`);
  console.log(`  screenshots/  ${shotFiles.length} files`);
  for (const shot of shots) {
    const cover = shot.name === shots[0]?.name ? ' (cover)' : '';
    console.log(`    ${shot.name.padEnd(14)} ${shot.kind.padEnd(7)} ${humanBytes(shot.bytes)}${cover}`);
  }
  console.log(`  dossier.json  ${humanBytes(dossier.byteLength)}`);
}

main();
