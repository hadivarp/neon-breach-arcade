// NEON BREACH — make.fun entry program (Node 22, standard library only).
//
// The game itself is game/: plain static files a desktop browser opens offline, no build step and
// no network request. This program is only the hand-in. It copies game/ and screenshots/ from
// beside itself into /output and writes /output/dossier.json with the kit's buildDossier, which is
// what the judge reads.
//
// Play it locally:   node serve.ts        then open http://localhost:8080
// Rehearse a hand-in: mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, lstatSync, writeFileSync } from 'node:fs';
import { openSync, readSync, closeSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps (RULES.txt, "The gate"). text_max_bytes is the only one that shapes the
// bytes written; the rest make this program refuse an entry the sealed scorer would refuse anyway.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  reportCut(dossier);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at its first refusal. The grader keeps a run's output from us, so print
  // every reason we can find here: a local run is the only place these are ever read.
  for (const line of auditOutput(out, caps)) console.error(`  ${line}`);
  console.error(`main.ts: no dossier.json written (buildDossier stopped at: ${err.message})`);
  process.exitCode = 1;
}

/**
 * The text cap silently drops whole files from what the judge is shown, and buildDossier says so
 * only inside the document. Surface it here: a local run is the only place anyone reads this.
 */
function reportCut(dossier: Uint8Array): void {
  const text = JSON.parse(Buffer.from(dossier).toString('utf8')).text as string;
  const cut = text.split('\n').find((line) => line.startsWith('[Cut at '));
  const shown = text.split('\n').filter((line) => line.startsWith('### ')).length;
  if (cut === undefined) {
    console.log(`dossier: all ${shown} source files reach the judge`);
    return;
  }
  console.warn(`dossier: ${shown} source files reach the judge, and some do not — ${cut}`);
  console.warn('  the cap is 163,840 bytes of text; shrink game/, or reorder the imports that set dossier order');
}

/** Every rule of the gate that /output breaks, one line each, in the order the gate reads them. */
function auditOutput(dir: string, limits: DossierCaps): string[] {
  const faults: string[] = [];
  const gameDir = join(dir, 'game');
  if (!isDir(gameDir)) {
    faults.push('game/ is missing or is not a directory');
  } else {
    let entries = 0;
    let bytes = 0;
    let hasIndex = false;
    const stack = [''];
    while (stack.length > 0) {
      const rel = stack.pop()!;
      for (const e of readdirSync(rel === '' ? gameDir : join(gameDir, rel), { withFileTypes: true })) {
        const path = rel === '' ? e.name : `${rel}/${e.name}`;
        entries++;
        if (Buffer.byteLength(path) > (limits.game_path_max_bytes ?? 1000)) faults.push(`game/${path}: path too long`);
        const st = lstatSync(join(gameDir, path));
        if (st.isDirectory()) stack.push(path);
        else if (st.isFile()) {
          bytes += st.size;
          if (path === 'index.html') hasIndex = true;
        } else faults.push(`game/${path} is a link or special file; game/ holds plain files only`);
      }
    }
    if (!hasIndex) faults.push('game/index.html is missing (it is the page the browser opens)');
    if (entries > (limits.game_max_files ?? Infinity)) faults.push(`game/ holds ${entries} entries (max ${limits.game_max_files})`);
    if (bytes > (limits.game_max_bytes ?? Infinity)) faults.push(`game/ holds ${bytes} bytes (max ${limits.game_max_bytes})`);
  }

  const shotsDir = join(dir, 'screenshots');
  if (!isDir(shotsDir)) {
    faults.push('screenshots/ is missing; an entry hands in 3 or 4 renders of its own game');
    return faults;
  }
  const shots = readdirSync(shotsDir, { withFileTypes: true }).filter((e) => e.isFile() && !e.name.startsWith('.')).map((e) => e.name).sort();
  if (shots.length < 3 || shots.length > (limits.screenshots?.max ?? 4)) faults.push(`screenshots/ holds ${shots.length} images; the gate wants 3 or 4`);
  for (const name of shots) {
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) faults.push(`screenshots/${name}: letters, digits and . _ - only`);
    const size = lstatSync(join(shotsDir, name)).size;
    if (size > (limits.screenshots?.max_bytes ?? Infinity)) faults.push(`screenshots/${name} is ${size} bytes (max ${limits.screenshots?.max_bytes})`);
    if (!isPngOrJpeg(join(shotsDir, name))) faults.push(`screenshots/${name} is neither a PNG nor a JPEG`);
  }
  return faults;
}

function isDir(path: string): boolean {
  try {
    return lstatSync(path).isDirectory();
  } catch {
    return false;
  }
}

function isPngOrJpeg(path: string): boolean {
  const head = Buffer.alloc(8);
  const fd = openSync(path, 'r');
  try {
    readSync(fd, head, 0, 8, 0);
  } finally {
    closeSync(fd);
  }
  if (head.equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return true;
  return head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
}
