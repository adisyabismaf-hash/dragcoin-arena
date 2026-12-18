// Hands in Dragcoin Arena (Node 22, standard library only). The game is game/: static files a desktop browser
// opens offline, no build step and no network. This copies game/ and screenshots/ into the output folder and
// writes dossier.json, the summary the judge reads, with the vendored make.fun library (vendor/, unchanged).
// Locally: MAKEFUN_OUTPUT_DIR=out node main.ts   (play: node tools/serve.ts, then http://127.0.0.1:8123)
import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps: 160 KiB of source text, up to 4 screenshots of 256 KiB each, 993 files and 48 MiB in game/.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(join(out, 'screenshots'), { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  const cut = new TextDecoder().decode(dossier).includes('[Cut at ');
  console.log(`dossier.json: ${dossier.length} bytes${cut ? ' (source text was cut: trim game/ to fit)' : ', every source file whole'}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
}
