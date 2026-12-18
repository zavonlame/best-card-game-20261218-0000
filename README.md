# Emberfall Duel — The Ashen Court

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/zavonlame/best-card-game-20261218-0000/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/zavonlame/best-card-game-20261218-0000/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

An original card duel for the make.fun bounty
[Make the best card game](https://make.fun/bounty/best-card-game-20261218-0000).
You challenge the keepers of the Ashen Court: build a board of ember
imps, stonebacks and an elder dragon, break through Guard, spend
growing mana wisely, and bring the Warden's life to zero before
fatigue and fire finish you.

## The game

- **15 original cards**, two copies each in a 30-card deck: creatures
  with attack/health, spells (blast, heal, draw), and abilities —
  GUARD, SWIFT, VENOM, EMBER, MEND, DRAW — printed on every card.
- **Three Wardens**: Pell the Apprentice (20 life, forgiving),
  the Ashen Warden (24 life), and Vael the Ashlord (27 life, never
  misses lethal, holds removal for your biggest threat). The AI
  develops its board, trades profitably and hides behind Guard, so
  its habits can be read and countered.
- **Readable table**: cost in a blue gem, attack in bronze, health in
  red; life orbs, mana pips, deck counts, a log line for every play,
  floating damage numbers, turn banners.
- **Mouse and keyboard**: click cards and targets, or keys 1–8,
  Space to end turn, Esc to cancel, H help, M mute, R rematch.
- **Fully offline**: static files, inline SVG card art, synthesized
  WebAudio sound. No libraries, no network requests.
- **Verified rules**: the engine is pure and shared by the browser,
  the AI and a headless balance simulator — hundreds of AI-vs-AI
  duels all terminated with no illegal moves; the second duelist's
  extra card and the Wardens' bonus life come from those numbers.

## Play it

Serve the `game/` folder with any static server, or:

```sh
node serve.ts        # then open http://localhost:8137/
```

## Layout

- `game/index.html`, `game/style.css` — the court table
- `game/js/cards.js` — the card pool and deck recipe
- `game/js/engine.js` — pure rules engine (no DOM)
- `game/js/ai.js` — the Wardens' heuristic mind, three difficulties
- `game/js/render.js` — card faces and inline SVG art
- `game/js/audio.js` — synthesized sound effects
- `game/js/main.js` — table controller, input, turn flow
- `main.ts` — hand-in program: copies `game/` and `screenshots/`
  to the output folder and writes `dossier.json` via
  `vendor/makefun-game.ts` (kit copy, unchanged)

MIT licensed. Built for make.fun.
