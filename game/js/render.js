// EMBERFALL DUEL — rendering. Cards are DOM with inline SVG art:
// each motif is an original silhouette over an element sky, so the
// whole game is text files and every value stays crisp at any size.
// Cost sits in a blue gem, attack in a bronze sword badge, health in
// a red heart badge — readable across the table and in a screenshot.

import { abilityLabel, cardById } from "./cards.js";

export const ELEMENTS = {
  flame: { sky: ["#3a0d12", "#8f1d1d", "#e86a2a"], glyph: "M50 8 C58 26 74 34 74 54 A24 24 0 1 1 26 54 C26 40 36 32 40 20 C44 30 48 34 52 36 C50 26 48 16 50 8 Z", label: "FLAME" },
  wave:  { sky: ["#06263d", "#0b4f71", "#1b9aaa"], glyph: "M8 62 C22 44 36 44 50 62 C64 80 78 80 92 62 L92 78 C78 94 64 94 50 78 C36 62 22 62 8 78 Z M8 38 C22 22 36 22 50 38 C64 54 78 54 92 38 L92 50 C78 64 64 64 50 50 C36 36 22 36 8 50 Z", label: "TIDE" },
  leaf:  { sky: ["#0c2b16", "#1d5c33", "#57a773"], glyph: "M50 6 C78 22 88 48 78 76 C66 94 40 98 24 84 C12 58 24 22 50 6 Z M30 86 C42 58 58 38 76 24 C60 44 44 66 36 88 Z", label: "THORN" },
  stone: { sky: ["#241a2e", "#4a3566", "#8d6e9f"], glyph: "M50 6 L86 38 L72 90 L28 90 L14 38 Z M50 6 L50 90 M14 38 L86 38", label: "STONE" },
};

// Original silhouettes, drawn on a 100x100 stage.
const MOTIFS = {
  imp: "M50 22 L38 6 L42 26 A20 20 0 1 0 58 26 L62 6 Z M34 62 L18 84 L36 78 L40 96 L50 80 L60 96 L64 78 L82 84 L66 62 A22 16 0 0 1 34 62 Z",
  fox: "M22 18 L40 34 A26 22 0 0 1 60 34 L78 18 L72 48 L58 78 L50 88 L42 78 L28 48 Z M70 70 C88 62 94 78 84 92 C74 100 58 94 62 80 Z",
  turtle: "M14 66 A38 30 0 0 1 86 66 L92 74 L8 74 Z M84 58 A10 10 0 1 1 84 78 A10 10 0 1 1 84 58 M24 74 L20 90 L34 90 L36 74 M64 74 L66 90 L80 90 L76 74",
  sprite: "M50 30 A13 13 0 1 1 50 56 A13 13 0 1 1 50 30 M50 56 L38 92 L50 80 L62 92 Z M38 44 C18 30 8 40 14 54 C20 66 34 62 40 54 M62 44 C82 30 92 40 86 54 C80 66 66 62 60 54",
  knight: "M50 8 L66 20 L66 44 L50 58 L34 44 L34 20 Z M42 30 L58 30 L58 36 L42 36 Z M30 62 L70 62 L76 96 L24 96 Z M50 62 L50 96",
  bat: "M50 34 A11 11 0 1 1 50 56 A11 11 0 1 1 50 34 M42 40 C26 22 10 24 6 38 C16 40 18 48 14 58 C26 56 36 62 42 56 M58 40 C74 22 90 24 94 38 C84 40 82 48 86 58 C74 56 64 62 58 56 M44 56 L40 74 L50 64 L60 74 L56 56",
  wave: "M10 78 C24 58 38 58 50 78 C62 98 76 98 90 78 L90 94 L10 94 Z M50 8 C62 26 74 36 74 50 A24 20 0 1 1 26 50 C26 36 38 26 50 8 Z",
  oracle: "M50 10 A16 16 0 1 1 50 42 A16 16 0 1 1 50 10 M34 44 L66 44 L78 96 L22 96 Z M50 52 A9 9 0 1 1 50 70 A9 9 0 1 1 50 52",
  serpent: "M16 84 C34 66 30 50 48 44 C68 38 66 24 82 14 L90 26 C76 34 80 48 62 56 C44 64 48 78 32 92 Z M82 14 L94 8 L88 22",
  golem: "M36 14 L64 14 L70 36 L30 36 Z M24 40 L76 40 L82 96 L18 96 Z M24 44 L8 78 L20 84 L28 58 M76 44 L92 78 L80 84 L72 58 M42 24 L46 24 L46 28 L42 28 M54 24 L58 24 L58 28 L54 28",
  roc: "M50 30 A12 12 0 1 1 50 54 A12 12 0 1 1 50 30 M44 44 C28 20 12 16 4 26 C16 34 20 46 16 58 C28 54 40 58 46 54 M56 44 C72 20 88 16 96 26 C84 34 80 46 84 58 C72 54 60 58 54 54 M42 58 L36 84 L50 70 L64 84 L58 58",
  dragon: "M62 12 L84 4 L76 24 C88 34 88 52 76 60 L88 84 L66 76 L58 96 L46 74 L24 84 L32 58 C16 50 12 32 24 20 L14 34 L8 12 L28 24 A30 26 0 0 1 62 12 Z",
  bolt: "M56 4 L22 56 L44 56 L36 96 L78 40 L54 40 Z",
  mend: "M50 84 C24 64 14 48 14 34 A18 18 0 0 1 50 26 A18 18 0 0 1 86 34 C86 48 76 64 50 84 Z M44 38 L56 38 L56 46 L64 46 L64 58 L56 58 L56 66 L44 66 L44 58 L36 58 L36 46 L44 46 Z",
  insight: "M8 50 C26 26 74 26 92 50 C74 74 26 74 8 50 Z M50 34 A16 16 0 1 1 50 66 A16 16 0 1 1 50 34 M50 44 A6 6 0 1 1 50 56 A6 6 0 1 1 50 44",
};

export function cardArt(card) {
  const el = ELEMENTS[card.element];
  const gid = `sky-${card.id}`;
  return `<svg class="art" viewBox="0 0 100 100" aria-hidden="true">
    <defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${el.sky[0]}"/>
      <stop offset="0.55" stop-color="${el.sky[1]}"/>
      <stop offset="1" stop-color="${el.sky[2]}"/>
    </linearGradient></defs>
    <rect width="100" height="100" fill="url(#${gid})"/>
    <circle cx="78" cy="20" r="11" fill="#f7e7c3" opacity="0.85"/>
    <path d="M0 84 L26 66 L48 80 L72 62 L100 78 L100 100 L0 100 Z" fill="#000" opacity="0.28"/>
    <circle cx="50" cy="52" r="34" fill="#ffe9c4" opacity="0.16"/>
    <path d="${MOTIFS[card.motif]}" fill="#1c1026" stroke="#f0c75e" stroke-width="1.6" opacity="0.96"/>
  </svg>`;
}

const RARITY_GEM = { common: "#b8c4ce", rare: "#4db2ff", epic: "#c77dff", legendary: "#ffb703" };

// One card face. opts: {hp, ready, selected, targetable, playable,
// dimmed, small} — board creatures show current hp, hand cards base.
export function cardFace(cardId, opts = {}) {
  const card = cardById(cardId);
  const hp = opts.hp !== undefined ? opts.hp : card.hp;
  const hurt = opts.hp !== undefined && opts.hp < card.hp;
  const classes = ["card", `rarity-${card.rarity}`];
  if (opts.ready) classes.push("ready");
  if (opts.selected) classes.push("selected");
  if (opts.targetable) classes.push("targetable");
  if (opts.playable) classes.push("playable");
  if (opts.dimmed) classes.push("dimmed");
  if (opts.summoned) classes.push("summoned");
  const abilities = card.abilities.map(abilityLabel).join("<br>");
  const stats = card.kind === "creature"
    ? `<span class="badge atk" title="Attack">${card.atk}</span>
       <span class="badge hp${hurt ? " hurt" : ""}" title="Health">${hp}</span>`
    : `<span class="badge spell-badge">SPELL</span>`;
  return `<div class="${classes.join(" ")}" ${opts.attrs || ""} role="button"
      aria-label="${card.name}, cost ${card.cost}${card.kind === "creature" ? `, attack ${card.atk}, health ${hp}` : ""}">
    <div class="cost-gem">${card.cost}</div>
    <div class="card-name">${card.name}</div>
    ${cardArt(card)}
    <div class="card-type">${ELEMENTS[card.element].label} ${card.kind.toUpperCase()}
      <span class="rarity-gem" style="background:${RARITY_GEM[card.rarity]}"></span></div>
    <div class="card-text">${abilities || "&nbsp;"}</div>
    <div class="card-flavour">${card.flavour}</div>
    ${stats}
  </div>`;
}

export function cardBack() {
  return `<div class="card-back" aria-hidden="true">
    <svg viewBox="0 0 100 100"><path d="${ELEMENTS.flame.glyph}" fill="#e86a2a"/>
    <circle cx="50" cy="50" r="44" fill="none" stroke="#c9a227" stroke-width="3"/>
    <circle cx="50" cy="50" r="36" fill="none" stroke="#c9a227" stroke-width="1.5" opacity="0.6"/></svg>
  </div>`;
}

export function manaPips(mana, manaMax) {
  let pips = "";
  for (let i = 0; i < 8; i++)
    pips += `<span class="pip${i < mana ? " full" : i < manaMax ? " spent" : " locked"}"></span>`;
  return `<span class="mana" title="Mana ${mana} of ${manaMax}">${pips}<b>${mana}/${manaMax}</b></span>`;
}
