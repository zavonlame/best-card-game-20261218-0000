// Emberfall Duel — hand-in program for the make.fun card game bounty.
// Copies the static game and its screenshots into the output folder
// and writes the dossier the judge reads, using the kit's own
// buildDossier so the bytes match the gate's rebuild exactly.
// Paths resolve from this file's location, never the working folder,
// and nothing here needs a browser: the screenshots are committed.

import { cpSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const here = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";

// The dossier caps this competition publishes: 160 KiB of source
// text, at most 4 screenshots of at most 256 KiB each.
const CAPS = {
  text_max_bytes: 163_840,
  screenshots: { max: 4, max_bytes: 262_144 },
};

function stageEntry(): void {
  mkdirSync(outDir, { recursive: true });
  cpSync(join(here, "game"), join(outDir, "game"), { recursive: true });
  cpSync(join(here, "screenshots"), join(outDir, "screenshots"),
    { recursive: true });
}

function writeDossier(): number {
  const dossier = buildDossier(here, CAPS);
  writeFileSync(join(outDir, "dossier.json"), dossier);
  return dossier.byteLength;
}

stageEntry();
const bytes = writeDossier();
console.log(`Emberfall Duel handed in: game/, screenshots/, ` +
  `dossier.json (${bytes} bytes) -> ${outDir}`);
