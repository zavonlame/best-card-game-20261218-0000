// EMBERFALL DUEL — the Ashen Warden's mind. Three difficulties share
// one readable heuristic so the player can learn its habits and
// counter them: it develops its board, removes threats it can kill
// profitably, hides behind Guard, and goes for the hero when ahead
// or when lethal is on the table. Lower levels add hesitation and
// mistakes; the Ashlord level also holds removal for big threats.

import { cardById } from "./cards.js";
import { attack, boardPower, canPlay, legalTargets, playCard } from "./engine.js";

export const DIFFICULTIES = {
  apprentice: { label: "Apprentice", title: "Pell, the Apprentice",
    blurb: "Learning the court. Forgiving trades, slow to punish.",
    mistake: 0.35, faceBias: -1.5, holdsRemoval: false },
  warden: { label: "Warden", title: "The Ashen Warden",
    blurb: "The court's keeper. Fair trades, real pressure.",
    mistake: 0.12, faceBias: 0, holdsRemoval: false },
  ashlord: { label: "Ashlord", title: "Vael, the Ashlord",
    blurb: "He counts your hand. Lethal is never missed.",
    mistake: 0, faceBias: 1.2, holdsRemoval: true },
};

function cardValue(card, game, who) {
  const side = game.sides[who];
  let value = card.cost * 2;
  if (card.kind === "creature") {
    value += card.atk * 1.3 + card.hp * 0.8;
    if (card.abilities.includes("guard")) value += side.life < 12 ? 4 : 2;
    if (card.abilities.includes("swift")) value += 1.5;
    if (card.abilities.includes("venom")) value += 2;
  }
  for (const ability of card.abilities) {
    const m = ability.match(/^([a-z]+)(\d+)$/);
    if (!m) continue;
    const amount = Number(m[2]);
    if (m[1] === "ember") value += amount * 1.6;
    if (m[1] === "mend" || m[1] === "heal")
      value += Math.min(amount, 20 - side.life) * (side.life < 10 ? 1.4 : 0.5);
    if (m[1] === "draw" || m[1] === "insight") value += amount * 2.2;
    if (m[1] === "blast") value += amount * 1.2;
  }
  return value;
}

// Best blast target: kill the biggest creature it can, else the hero
// when that is lethal or nearly so.
function blastTarget(game, who, amount, holdsRemoval) {
  const foe = game.sides[1 - who];
  const legal = legalTargets(game, who);
  const creatures = legal.filter((t) => t.kind === "creature")
    .map((t) => foe.board.find((c) => c.uid === t.uid));
  const killable = creatures.filter((c) => c.hp <= amount)
    .sort((a, b) => b.atk - a.atk)[0];
  if (killable && (!holdsRemoval || killable.atk >= 3 || foe.board.length > 2))
    return { kind: "creature", uid: killable.uid };
  if (foe.life <= amount) return { kind: "hero" };
  if (holdsRemoval && creatures.length) return null; // keep it for later
  const biggest = creatures.sort((a, b) => b.atk - a.atk)[0];
  if (biggest && biggest.atk >= 4) return { kind: "creature", uid: biggest.uid };
  return legal.some((t) => t.kind === "hero") ? { kind: "hero" } : null;
}

function choosePlay(game, who, level, rng) {
  const side = game.sides[who];
  const options = [];
  side.hand.forEach((id, index) => {
    if (!canPlay(game, who, index)) return;
    const card = cardById(id);
    let target = null;
    const blast = card.abilities.find((a) => a.startsWith("blast"));
    if (blast) {
      target = blastTarget(game, who, Number(blast.slice(5)), level.holdsRemoval);
      if (!target) return;
    }
    // Do not waste a heal at full life or insight with a full hand.
    if (card.id === "mend-wounds" && side.life > 16) return;
    if (card.id === "deep-insight" && side.hand.length > 6) return;
    options.push({ index, target, score: cardValue(card, game, who) / (card.cost + 0.6) });
  });
  if (!options.length) return null;
  options.sort((a, b) => b.score - a.score);
  if (rng() < level.mistake && options.length > 1)
    return options[Math.floor(rng() * options.length)];
  return options[0];
}

function chooseAttack(game, who, creature, level, rng) {
  const side = game.sides[who];
  const foe = game.sides[1 - who];
  const legal = legalTargets(game, who);
  const readyDamage = side.board.filter((c) => c.ready)
    .reduce((sum, c) => sum + c.atk, 0);
  const heroOpen = legal.some((t) => t.kind === "hero");

  // Lethal is never missed above Apprentice.
  if (heroOpen && readyDamage >= foe.life && level.mistake < 0.3)
    return { kind: "hero" };

  const trades = legal.filter((t) => t.kind === "creature")
    .map((t) => foe.board.find((c) => c.uid === t.uid))
    .map((defender) => {
      const kills = creature.hp && (creature.atk >= defender.hp ||
        creature.abilities.includes("venom"));
      const dies = defender.atk >= creature.hp ||
        defender.abilities.includes("venom");
      let score = 0;
      if (kills) score += defender.atk * 1.5 + defender.hp * 0.5;
      if (dies) score -= creature.atk * 1.2 + creature.hp * 0.4;
      if (defender.abilities.includes("guard")) score += 2;
      return { defender, score };
    })
    .sort((a, b) => b.score - a.score);

  const ahead = boardPower(side) - boardPower(foe);
  const faceScore = creature.atk * (1.1 + level.faceBias * 0.3)
    + (foe.life <= 10 ? 3 : 0) + (ahead > 4 ? 2.5 : 0);

  if (rng() < level.mistake) {
    const all = [...legal];
    return all[Math.floor(rng() * all.length)];
  }
  if (trades.length && trades[0].score > faceScore)
    return { kind: "creature", uid: trades[0].defender.uid };
  if (heroOpen) return { kind: "hero" };
  return trades.length ? { kind: "creature", uid: trades[0].defender.uid } : null;
}

// One AI action (a card play or one attack), or null when the AI is
// done. The browser calls this with pauses so each move is readable;
// the simulator loops it instantly. Same choices either way.
export function aiStep(game, who, levelKey, rng) {
  const level = DIFFICULTIES[levelKey] || DIFFICULTIES.warden;
  if (game.winner !== null) return null;
  const play = choosePlay(game, who, level, rng);
  if (play) {
    const played = playCard(game, who, play.index, play.target);
    if (played) return played;
  }
  const ready = game.sides[who].board.find((c) => c.ready);
  if (ready) {
    const target = chooseAttack(game, who, ready, level, rng);
    const swung = target && attack(game, who, ready.uid, target);
    if (swung) return swung;
    ready.ready = false;
    return [];
  }
  return null;
}

export function aiTakeTurn(game, who, levelKey, rng) {
  const events = [];
  for (let step = 0; step < 40 && game.winner === null; step++) {
    const acted = aiStep(game, who, levelKey, rng);
    if (acted === null) break;
    events.push(...acted);
  }
  return events;
}
