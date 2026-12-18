// EMBERFALL DUEL — pure rules engine. No DOM, no timers: the same
// functions drive the browser game, the AI opponent and the headless
// balance simulator, so a rule verified in simulation is the rule
// the player meets. Every action returns an event list the renderer
// turns into animation and sound; illegal actions return null and
// leave the state untouched.

import { buildDeck, cardById } from "./cards.js";

export const HERO_LIFE = 20;
export const BOARD_LIMIT = 5;
export const HAND_LIMIT = 8;
export const MANA_CAP = 8;

let nextUid = 1;

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeSide(name, rng, lifeBonus = 0) {
  return {
    name, life: HERO_LIFE + lifeBonus, maxLife: HERO_LIFE + lifeBonus, mana: 0, manaMax: 0, fatigue: 0,
    deck: buildDeck(rng), hand: [], board: [], graveyard: [],
    stats: { played: 0, damageDealt: 0, creaturesLost: 0 },
  };
}

export function newGame(seed, names = ["You", "The Ashen Warden"], lifeBonus = [0, 0]) {
  const rng = mulberry32(seed);
  const game = {
    sides: [makeSide(names[0], rng, lifeBonus[0]), makeSide(names[1], rng, lifeBonus[1])],
    turn: 0, round: 1, winner: null, log: [],
  };
  // The second duelist draws one extra card: simulation showed the
  // first player winning ~71% without it; difficulty life bonuses
  // (set by the caller) close the rest of the gap.
  game.sides.forEach((side, i) => {
    for (let n = 0; n < (i === 0 ? 4 : 5); n++) drawCard(game, side, []);
  });
  beginTurn(game, 0);
  return game;
}

export function drawCard(game, side, events) {
  if (game.winner !== null) return;
  if (side.deck.length === 0) {
    side.fatigue += 1;
    damageHero(game, side, side.fatigue, events, "fatigue");
    events.push({ type: "fatigue", side: side.name, amount: side.fatigue });
    return;
  }
  const id = side.deck.pop();
  if (side.hand.length >= HAND_LIMIT) {
    side.graveyard.push(id);
    events.push({ type: "burn", side: side.name, card: id });
  } else {
    side.hand.push(id);
    events.push({ type: "draw", side: side.name });
  }
}

export function beginTurn(game, who) {
  const side = game.sides[who];
  game.turn = who;
  if (who === 0 && game.round > 1) { /* round counted at endTurn */ }
  side.manaMax = Math.min(MANA_CAP, side.manaMax + 1);
  side.mana = side.manaMax;
  for (const c of side.board) { c.ready = true; c.summoned = false; }
  const events = [];
  if (!(game.round === 1 && who === 0)) drawCard(game, side, events);
  return events;
}

export function endTurn(game) {
  if (game.winner !== null) return null;
  const next = 1 - game.turn;
  if (next === 0) game.round += 1;
  const events = [{ type: "endTurn", side: game.sides[game.turn].name }];
  events.push(...beginTurn(game, next));
  return events;
}

function damageHero(game, side, amount, events, source) {
  side.life -= amount;
  events.push({ type: "heroDamage", side: side.name, amount, source, life: side.life });
  if (side.life <= 0 && game.winner === null) {
    game.winner = game.sides.indexOf(side) === 0 ? 1 : 0;
    events.push({ type: "gameOver", winner: game.sides[game.winner].name });
  }
}

function healHero(side, amount, events) {
  const healed = Math.max(0, Math.min(amount, side.maxLife - side.life));
  side.life += healed;
  events.push({ type: "heroHeal", side: side.name, amount: healed, life: side.life });
}

function killCreature(game, owner, creature, events) {
  owner.board = owner.board.filter((c) => c.uid !== creature.uid);
  owner.graveyard.push(creature.cardId);
  owner.stats.creaturesLost += 1;
  events.push({ type: "death", side: owner.name, card: creature.cardId, uid: creature.uid });
}

function woundCreature(game, owner, creature, amount, venom, events) {
  creature.hp -= amount;
  events.push({ type: "creatureDamage", side: owner.name, uid: creature.uid,
    card: creature.cardId, amount, hp: creature.hp });
  if (creature.hp <= 0 || (venom && amount > 0)) killCreature(game, owner, creature, events);
}

// Legal targets for an attacker or a blast spell. Guard creatures
// must be attacked before anything behind them.
export function legalTargets(game, attackerSide) {
  const defender = game.sides[1 - attackerSide];
  const guards = defender.board.filter((c) => c.abilities.includes("guard"));
  if (guards.length) return guards.map((c) => ({ kind: "creature", uid: c.uid }));
  return [
    ...defender.board.map((c) => ({ kind: "creature", uid: c.uid })),
    { kind: "hero" },
  ];
}

export function canPlay(game, who, handIndex) {
  if (game.winner !== null || game.turn !== who) return false;
  const side = game.sides[who];
  const card = cardById(side.hand[handIndex]);
  if (!card || card.cost > side.mana) return false;
  if (card.kind === "creature" && side.board.length >= BOARD_LIMIT) return false;
  return true;
}

// target: only for blast spells — {kind:"hero"} or {kind:"creature",uid}
// on the enemy side.
export function playCard(game, who, handIndex, target = null) {
  if (!canPlay(game, who, handIndex)) return null;
  const side = game.sides[who];
  const foe = game.sides[1 - who];
  const card = cardById(side.hand[handIndex]);
  const needsTarget = card.abilities.some((a) => a.startsWith("blast"));
  if (needsTarget) {
    const legal = legalTargets(game, who);
    const ok = target && legal.some((t) =>
      t.kind === target.kind && (t.kind === "hero" || t.uid === target.uid));
    if (!ok) return null;
  }
  side.hand.splice(handIndex, 1);
  side.mana -= card.cost;
  side.stats.played += 1;
  const events = [{ type: "play", side: side.name, card: card.id }];

  if (card.kind === "creature") {
    const creature = {
      uid: nextUid++, cardId: card.id, name: card.name,
      atk: card.atk, hp: card.hp, maxHp: card.hp,
      abilities: [...card.abilities],
      ready: card.abilities.includes("swift"), summoned: true,
    };
    side.board.push(creature);
    events.push({ type: "summon", side: side.name, uid: creature.uid, card: card.id });
  }
  for (const ability of card.abilities) {
    const m = ability.match(/^([a-z]+)(\d+)$/);
    if (!m) continue;
    const amount = Number(m[2]);
    if (m[1] === "ember") { side.stats.damageDealt += amount; damageHero(game, foe, amount, events, "ember"); }
    if (m[1] === "mend" || m[1] === "heal") healHero(side, amount, events);
    if (m[1] === "draw" || m[1] === "insight") for (let i = 0; i < amount; i++) drawCard(game, side, events);
    if (m[1] === "blast") {
      side.stats.damageDealt += amount;
      if (target.kind === "hero") damageHero(game, foe, amount, events, "blast");
      else {
        const victim = foe.board.find((c) => c.uid === target.uid);
        if (victim) woundCreature(game, foe, victim, amount, false, events);
      }
    }
  }
  if (card.kind === "spell") side.graveyard.push(card.id);
  return events;
}

export function attack(game, who, attackerUid, target) {
  if (game.winner !== null || game.turn !== who) return null;
  const side = game.sides[who];
  const foe = game.sides[1 - who];
  const attacker = side.board.find((c) => c.uid === attackerUid);
  if (!attacker || !attacker.ready) return null;
  const legal = legalTargets(game, who);
  const ok = target && legal.some((t) =>
    t.kind === target.kind && (t.kind === "hero" || t.uid === target.uid));
  if (!ok) return null;
  attacker.ready = false;
  const events = [{ type: "attack", side: side.name, uid: attackerUid,
    card: attacker.cardId, target }];
  side.stats.damageDealt += attacker.atk;
  if (target.kind === "hero") {
    damageHero(game, foe, attacker.atk, events, "attack");
  } else {
    const defender = foe.board.find((c) => c.uid === target.uid);
    const venomA = attacker.abilities.includes("venom");
    const venomD = defender.abilities.includes("venom");
    woundCreature(game, foe, defender, attacker.atk, venomA, events);
    if (side.board.includes(attacker))
      woundCreature(game, side, attacker, defender.atk, venomD, events);
  }
  return events;
}

// A compact, honest summary used by the AI and the simulator.
export function boardPower(side) {
  return side.board.reduce((sum, c) =>
    sum + c.atk * 1.4 + c.hp + (c.abilities.includes("guard") ? 1.5 : 0), 0);
}
