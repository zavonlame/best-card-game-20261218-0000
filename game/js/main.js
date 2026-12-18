// EMBERFALL DUEL — the table controller. Owns the live game state,
// turns clicks and keys into engine actions, replays the Warden's
// moves one at a time so they can be read and countered, and turns
// engine events into the log line, floating numbers and sound.

import { cardById } from "./cards.js";
import { attack, canPlay, endTurn, legalTargets, mulberry32, newGame, playCard }
  from "./engine.js";
import { DIFFICULTIES, aiStep } from "./ai.js";
import { cardBack, cardFace, manaPips } from "./render.js";
import { isMuted, setMuted, sfx } from "./audio.js";

const $ = (id) => document.getElementById(id);
const LIFE_BONUS = { apprentice: 0, warden: 4, ashlord: 7 };

let game = null;
let levelKey = "warden";
let selectedAttacker = null;   // uid of your creature ready to strike
let targetingHand = null;      // hand index of a blast spell awaiting a target
let aiBusy = false;
let rng = mulberry32(Date.now() % 2147483647);
const dealtUids = new Set();

function say(text) { $("log").textContent = text; }

function banner(text) {
  let el = $("turn-banner");
  if (!el) {
    el = document.createElement("div");
    el.id = "turn-banner";
    $("stage").appendChild(el);
  }
  el.textContent = text;
  el.classList.add("show");
  setTimeout(() => el.classList.remove("show"), 1050);
}

function floatNumber(anchorEl, text, kind = "") {
  if (!anchorEl) return;
  const stage = $("stage").getBoundingClientRect();
  const box = anchorEl.getBoundingClientRect();
  const el = document.createElement("div");
  el.className = `float-num ${kind}`;
  el.textContent = text;
  el.style.left = `${box.left - stage.left + box.width / 2}px`;
  el.style.top = `${box.top - stage.top + box.height / 2}px`;
  $("fx").appendChild(el);
  setTimeout(() => el.remove(), 1100);
}

function heroBar(sideIndex) {
  const side = game.sides[sideIndex];
  const isEnemy = sideIndex === 1;
  const level = DIFFICULTIES[levelKey];
  const targets = currentTargets();
  const heroTargetable = isEnemy && targets.some((t) => t.kind === "hero");
  const handBacks = isEnemy
    ? `<div class="enemy-hand">${cardBack().repeat(Math.min(side.hand.length, 8))}</div>`
    : "";
  return `<div class="portrait ${isEnemy ? "enemy" : "player"}"
      data-hero="${sideIndex}">${isEnemy ? "♞" : "♜"}</div>
    <div><div class="hero-name">${side.name}</div>
      <div class="hero-sub">${isEnemy ? level.blurb : "Challenger of the Ashen Court"}</div></div>
    <div class="life-orb" data-life="${sideIndex}"><b>${side.life}</b><span>LIFE</span></div>
    ${manaPips(side.mana, side.manaMax)}
    ${handBacks}
    <div class="deck-chip">DECK<br><b>${side.deck.length}</b></div>`;
}

function currentTargets() {
  if (!game || game.turn !== 0 || aiBusy) return [];
  if (selectedAttacker !== null || targetingHand !== null)
    return legalTargets(game, 0);
  return [];
}

function boardHtml(sideIndex) {
  const side = game.sides[sideIndex];
  const targets = currentTargets();
  return side.board.map((creature) => {
    const mine = sideIndex === 0;
    const targetable = !mine && targets.some(
      (t) => t.kind === "creature" && t.uid === creature.uid);
    const dealt = !dealtUids.has(creature.uid);
    dealtUids.add(creature.uid);
    return cardFace(creature.cardId, {
      hp: creature.hp,
      ready: mine && creature.ready && game.turn === 0 && !aiBusy,
      selected: mine && selectedAttacker === creature.uid,
      targetable,
      summoned: creature.summoned && !creature.ready,
      attrs: `data-uid="${creature.uid}" data-side="${sideIndex}"`,
    }).replace('class="card', `class="card${dealt ? " dealt" : ""}`);
  }).join("");
}

function handHtml() {
  const side = game.sides[0];
  return side.hand.map((id, index) => {
    const playable = game.turn === 0 && !aiBusy && canPlay(game, 0, index);
    return cardFace(id, {
      playable,
      dimmed: !playable,
      selected: targetingHand === index,
      attrs: `data-hand="${index}"`,
    }).replace(/<\/div>\s*$/, `<span class="hand-key">${index + 1}</span></div>`);
  }).join("");
}

function render() {
  if (!game) return;
  $("enemy-bar").innerHTML = heroBar(1);
  $("player-bar").innerHTML = heroBar(0);
  $("enemy-bar").classList.toggle("targetable",
    currentTargets().some((t) => t.kind === "hero"));
  $("enemy-board").innerHTML = boardHtml(1);
  $("player-board").innerHTML = boardHtml(0);
  $("hand").innerHTML = handHtml();
  $("round-chip").textContent = `ROUND ${game.round}`;
  const endBtn = $("end-turn");
  endBtn.disabled = game.turn !== 0 || aiBusy || game.winner !== null;
  endBtn.textContent = aiBusy ? "WARDEN'S TURN…" : "END TURN ▸";
  const anyReady = game.sides[0].board.some((c) => c.ready);
  const anyPlayable = game.sides[0].hand.some((_, i) => canPlay(game, 0, i));
  endBtn.classList.toggle("glow",
    game.turn === 0 && !aiBusy && !anyReady && !anyPlayable);
}

function describe(events) {
  for (const e of events) {
    if (e.type === "play") say(`${e.side} plays ${cardById(e.card).name}.`);
    if (e.type === "attack")
      say(`${cardById(e.card).name} strikes ${e.target.kind === "hero" ? "the hero" : "a creature"}!`);
    if (e.type === "death") say(`${cardById(e.card).name} falls to ash.`);
    if (e.type === "fatigue") say(`${e.side}'s deck is empty — fatigue burns for ${e.amount}!`);
    if (e.type === "burn") say(`${e.side}'s hand is full — ${cardById(e.card).name} burns away.`);
  }
}

function playEvents(events) {
  describe(events);
  for (const e of events) {
    if (e.type === "summon") sfx.summon();
    if (e.type === "play" && cardById(e.card).kind === "spell") sfx.play();
    if (e.type === "attack") sfx.attack();
    if (e.type === "death") sfx.death();
    if (e.type === "draw") sfx.draw();
    if (e.type === "heroHeal") sfx.heal();
    if (e.type === "heroDamage") {
      sfx.hurt();
      const idx = game.sides.findIndex((s) => s.name === e.side);
      floatNumber(document.querySelector(`[data-life="${idx}"]`), `-${e.amount}`);
    }
    if (e.type === "creatureDamage") {
      const el = document.querySelector(`[data-uid="${e.uid}"]`);
      if (el) { el.classList.add("hit"); floatNumber(el, `-${e.amount}`); }
    }
  }
}

function afterAction(events) {
  render();
  playEvents(events);
  if (game.winner !== null) setTimeout(showEnd, 900);
}

function clearSelection() { selectedAttacker = null; targetingHand = null; }

function tryPlayHand(index) {
  if (game.turn !== 0 || aiBusy || game.winner !== null) return;
  if (!canPlay(game, 0, index)) { sfx.error(); say("Not enough mana for that card."); return; }
  const card = cardById(game.sides[0].hand[index]);
  if (card.abilities.some((a) => a.startsWith("blast"))) {
    targetingHand = targetingHand === index ? null : index;
    selectedAttacker = null;
    say(targetingHand === null ? "Spell held back."
      : `${card.name}: choose a glowing target. Guard still protects.`);
    sfx.click();
    render();
    return;
  }
  clearSelection();
  const events = playCard(game, 0, index);
  if (events) afterAction(events);
}

function tryTarget(target) {
  if (targetingHand !== null) {
    const events = playCard(game, 0, targetingHand, target);
    clearSelection();
    if (events) afterAction(events);
    return true;
  }
  if (selectedAttacker !== null) {
    const events = attack(game, 0, selectedAttacker, target);
    clearSelection();
    if (events) afterAction(events);
    return true;
  }
  return false;
}

function onStageClick(event) {
  if (!game || game.winner !== null || aiBusy || game.turn !== 0) return;
  const heroEl = event.target.closest("[data-hero='1']");
  const cardEl = event.target.closest("[data-uid]");
  const handEl = event.target.closest("[data-hand]");
  if (heroEl && currentTargets().some((t) => t.kind === "hero")) {
    tryTarget({ kind: "hero" });
    return;
  }
  if (cardEl) {
    const uid = Number(cardEl.dataset.uid);
    const side = Number(cardEl.dataset.side);
    if (side === 1 && currentTargets().some(
        (t) => t.kind === "creature" && t.uid === uid)) {
      tryTarget({ kind: "creature", uid });
      return;
    }
    if (side === 0) {
      const creature = game.sides[0].board.find((c) => c.uid === uid);
      if (creature && creature.ready) {
        selectedAttacker = selectedAttacker === uid ? null : uid;
        targetingHand = null;
        say(selectedAttacker === null ? "Attack called off."
          : `${creature.name} readies — choose a glowing target.`);
        sfx.click();
        render();
      } else if (creature) {
        sfx.error();
        say(`${creature.name} cannot attack yet — it arrived this turn.`);
      }
      return;
    }
  }
  if (handEl) { tryPlayHand(Number(handEl.dataset.hand)); return; }
  if (selectedAttacker !== null || targetingHand !== null) {
    clearSelection();
    render();
  }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function runAiTurn() {
  aiBusy = true;
  clearSelection();
  render();
  banner(`${DIFFICULTIES[levelKey].title.toUpperCase()}`);
  await sleep(750);
  for (let step = 0; step < 40 && game.winner === null; step++) {
    const events = aiStep(game, 1, levelKey, rng);
    if (events === null) break;
    if (events.length) { render(); playEvents(events); await sleep(820); }
  }
  if (game.winner === null) {
    const events = endTurn(game) || [];
    aiBusy = false;
    render();
    playEvents(events);
    banner("YOUR TURN");
    sfx.turn();
    say("Your turn. Spend your mana, strike with ready creatures.");
  } else {
    aiBusy = false;
    render();
    setTimeout(showEnd, 900);
  }
}

function onEndTurn() {
  if (!game || game.turn !== 0 || aiBusy || game.winner !== null) return;
  clearSelection();
  const events = endTurn(game) || [];
  render();
  playEvents(events);
  if (game.winner !== null) { setTimeout(showEnd, 900); return; }
  runAiTurn();
}

function showEnd() {
  const won = game.winner === 0;
  const me = game.sides[0];
  const foe = game.sides[1];
  $("end-title").textContent = won ? "VICTORY" : "DEFEAT";
  $("end-title").classList.toggle("lost", !won);
  $("end-sub").textContent = won
    ? `${foe.name} kneels in the ash. The court is yours, challenger.`
    : `${foe.name} stands over the embers. Rise, and duel again.`;
  $("end-stats").innerHTML = [
    [`${game.round}`, "ROUNDS FOUGHT"],
    [`${me.stats.played}`, "CARDS PLAYED"],
    [`${me.stats.damageDealt}`, "DAMAGE DEALT"],
    [`${Math.max(me.life, 0)}`, "LIFE REMAINING"],
  ].map(([value, label]) =>
    `<div class="stat-box"><b>${value}</b><span>${label}</span></div>`).join("");
  $("end-screen").classList.remove("hidden");
  if (won) sfx.win(); else sfx.lose();
}

function startGame(level) {
  levelKey = level;
  const seed = (Date.now() % 2147483647) + Math.floor(Math.random() * 99991);
  rng = mulberry32(seed ^ 0x9e3779b9);
  dealtUids.clear();
  clearSelection();
  aiBusy = false;
  game = newGame(seed, ["You", DIFFICULTIES[level].title], [0, LIFE_BONUS[level]]);
  $("title-screen").classList.add("hidden");
  $("end-screen").classList.add("hidden");
  render();
  banner("YOUR TURN");
  say(`${DIFFICULTIES[level].title} accepts your challenge. You move first — play a glowing card.`);
  sfx.turn();
}

function buildTitle() {
  $("title-cards").innerHTML =
    ["elder-dragon", "ashen-knight", "thorn-sprite"]
      .map((id) => cardFace(id)).join("");
  $("difficulty-row").innerHTML = Object.entries(DIFFICULTIES).map(([key, level]) =>
    `<button class="difficulty" data-level="${key}">
       <b>${level.label} — ${level.title}</b>
       <span>${level.blurb}</span>
       <em>${LIFE_BONUS[key] ? `STARTS AT ${20 + LIFE_BONUS[key]} LIFE` : "STARTS AT 20 LIFE"} · DUEL ▸</em>
     </button>`).join("");
  document.querySelectorAll("[data-level]").forEach((btn) =>
    btn.addEventListener("click", () => startGame(btn.dataset.level)));
}

function seedEmbers() {
  const wrap = $("embers");
  for (let i = 0; i < 26; i++) {
    const ember = document.createElement("span");
    ember.className = "ember";
    const size = 3 + Math.random() * 5;
    ember.style.width = ember.style.height = `${size}px`;
    ember.style.left = `${Math.random() * 100}%`;
    ember.style.animationDuration = `${7 + Math.random() * 9}s`;
    ember.style.animationDelay = `${-Math.random() * 12}s`;
    wrap.appendChild(ember);
  }
}

// Deterministic staged states for screenshots: ?shot=1 table,
// 2 title, 3 victory, 4 defeat. Real engine states, real renders.
function stageShot(which) {
  buildTitle();
  if (which === "2") return;
  levelKey = "warden";
  rng = mulberry32(4242);
  game = newGame(20261218, ["You", DIFFICULTIES.warden.title], [0, LIFE_BONUS.warden]);
  const me = game.sides[0];
  const foe = game.sides[1];
  const summon = (side, cardId, hp, ready) => {
    const card = cardById(cardId);
    side.board.push({ uid: 9000 + side.board.length * 7 + (side === foe ? 3 : 0),
      cardId, name: card.name, atk: card.atk, hp, maxHp: card.hp,
      abilities: [...card.abilities], ready, summoned: !ready });
  };
  me.hand = ["ember-imp", "flame-oracle", "spark-bolt", "iron-golem", "cinder-fox"];
  foe.hand = ["gloom-bat", "mend-wounds", "storm-roc", "stoneback"];
  me.mana = me.manaMax = 5;
  foe.mana = foe.manaMax = 4;
  me.life = 16; foe.life = 19;
  summon(foe, "stoneback", 3, false);
  summon(foe, "ashen-knight", 3, false);
  summon(foe, "gloom-bat", 2, false);
  summon(me, "cinder-fox", 2, true);
  summon(me, "tidecaller", 4, true);
  summon(me, "thorn-sprite", 3, false);
  game.round = 5;
  $("title-screen").classList.add("hidden");
  selectedAttacker = me.board[0].uid;
  render();
  say("Cinder Fox readies — choose a glowing target. Stoneback's Guard protects the Warden.");
  if (which === "3" || which === "4") {
    clearSelection();
    game.winner = which === "3" ? 0 : 1;
    if (which === "3") { foe.life = 0; me.life = 9; }
    else { me.life = 0; foe.life = 7; }
    me.stats = { played: 17, damageDealt: 34, creaturesLost: 6 };
    game.round = 9;
    render();
    showEnd();
  }
}

function init() {
  seedEmbers();
  const shot = new URLSearchParams(location.search).get("shot");
  if (shot) { stageShot(shot); return; }
  buildTitle();
  // A quiet table behind the title so the court is never blank.
  levelKey = "warden";
  game = newGame(777, ["You", DIFFICULTIES.warden.title], [0, LIFE_BONUS.warden]);
  render();
  $("stage").addEventListener("click", onStageClick);
  $("end-turn").addEventListener("click", onEndTurn);
  $("rematch-btn").addEventListener("click", () => startGame(levelKey));
  $("menu-btn").addEventListener("click", () => {
    $("end-screen").classList.add("hidden");
    $("title-screen").classList.remove("hidden");
  });
  $("help-btn").addEventListener("click", () =>
    $("help-screen").classList.remove("hidden"));
  $("help-close").addEventListener("click", () =>
    $("help-screen").classList.add("hidden"));
  $("mute-btn").addEventListener("click", () => {
    setMuted(!isMuted());
    $("mute-btn").textContent = isMuted() ? "SOUND OFF" : "SOUND ON";
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "h" || event.key === "H")
      $("help-screen").classList.toggle("hidden");
    if (event.key === "m" || event.key === "M") $("mute-btn").click();
    if ((event.key === "r" || event.key === "R") &&
        !$("end-screen").classList.contains("hidden")) startGame(levelKey);
    if (event.key === "Escape") { clearSelection(); render(); }
    if (event.key === " ") { event.preventDefault(); onEndTurn(); }
    const digit = Number(event.key);
    if (digit >= 1 && digit <= 8 && game && digit <= game.sides[0].hand.length)
      tryPlayHand(digit - 1);
  });
}

init();
