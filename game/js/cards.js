// EMBERFALL DUEL — the card pool. Every card is original: name, art
// motif, numbers and flavour were invented for this game. A card is
// either a creature that holds the board or a spell that resolves once.
// Ability keys: guard (enemies must attack it first), swift (may attack
// the turn it is played), ember N (deal N to the enemy hero on play),
// mend N (heal your hero N on play), draw N, venom (destroys any
// creature it damages), blast N (spell damage to a chosen target),
// heal N / insight N (spell versions of mend / draw).

export const ABILITY_TEXT = {
  guard: "GUARD — foes must strike this first",
  swift: "SWIFT — may attack at once",
  venom: "VENOM — destroys what it wounds",
};

export const CARDS = [
  { id: "ember-imp",    name: "Ember Imp",     cost: 1, atk: 2, hp: 1, kind: "creature",
    element: "flame", rarity: "common", abilities: ["swift"], motif: "imp",
    flavour: "It laughs first. Then it burns." },
  { id: "cinder-fox",   name: "Cinder Fox",    cost: 2, atk: 3, hp: 2, kind: "creature",
    element: "flame", rarity: "common", abilities: [], motif: "fox",
    flavour: "Nine tails, all of them smoking." },
  { id: "stoneback",    name: "Stoneback",     cost: 2, atk: 1, hp: 5, kind: "creature",
    element: "stone", rarity: "common", abilities: ["guard"], motif: "turtle",
    flavour: "The mountain learned to walk slowly." },
  { id: "thorn-sprite", name: "Thorn Sprite",  cost: 2, atk: 2, hp: 3, kind: "creature",
    element: "leaf", rarity: "rare", abilities: ["venom"], motif: "sprite",
    flavour: "A kiss from the hedge is never free." },
  { id: "ashen-knight", name: "Ashen Knight",  cost: 3, atk: 4, hp: 3, kind: "creature",
    element: "stone", rarity: "common", abilities: [], motif: "knight",
    flavour: "His oath outlived his kingdom." },
  { id: "gloom-bat",    name: "Gloom Bat",     cost: 3, atk: 3, hp: 3, kind: "creature",
    element: "wave", rarity: "rare", abilities: ["swift"], motif: "bat",
    flavour: "It hears the duel before it starts." },
  { id: "tidecaller",   name: "Tidecaller",    cost: 3, atk: 2, hp: 4, kind: "creature",
    element: "wave", rarity: "rare", abilities: ["mend3"], motif: "wave",
    flavour: "She bargains with the drowning sea." },
  { id: "flame-oracle", name: "Flame Oracle",  cost: 4, atk: 3, hp: 5, kind: "creature",
    element: "flame", rarity: "epic", abilities: ["draw1"], motif: "oracle",
    flavour: "Every prophecy ends in fire." },
  { id: "river-serpent", name: "River Serpent", cost: 4, atk: 4, hp: 6, kind: "creature",
    element: "wave", rarity: "common", abilities: [], motif: "serpent",
    flavour: "The ford is closed. Permanently." },
  { id: "iron-golem",   name: "Iron Golem",    cost: 5, atk: 4, hp: 8, kind: "creature",
    element: "stone", rarity: "rare", abilities: ["guard"], motif: "golem",
    flavour: "Forged from a gate that never opened." },
  { id: "storm-roc",    name: "Storm Roc",     cost: 5, atk: 6, hp: 4, kind: "creature",
    element: "leaf", rarity: "epic", abilities: ["swift"], motif: "roc",
    flavour: "Thunder is just its wingbeat, late." },
  { id: "elder-dragon", name: "Elder Dragon",  cost: 7, atk: 8, hp: 8, kind: "creature",
    element: "flame", rarity: "legendary", abilities: ["ember4"], motif: "dragon",
    flavour: "The Ashen Court kneels, or burns." },
  { id: "spark-bolt",   name: "Spark Bolt",    cost: 2, atk: 0, hp: 0, kind: "spell",
    element: "flame", rarity: "common", abilities: ["blast3"], motif: "bolt",
    flavour: "Three points of pure punctuation." },
  { id: "mend-wounds",  name: "Mend Wounds",   cost: 2, atk: 0, hp: 0, kind: "spell",
    element: "leaf", rarity: "common", abilities: ["heal5"], motif: "mend",
    flavour: "Green light, steady hands." },
  { id: "deep-insight", name: "Deep Insight",  cost: 3, atk: 0, hp: 0, kind: "spell",
    element: "wave", rarity: "rare", abilities: ["insight2"], motif: "insight",
    flavour: "The deck whispers what comes next." },
];

// A duel deck: two copies of every card = 30 cards, shuffled per game.
export function buildDeck(rng) {
  const deck = [];
  for (const card of CARDS) deck.push(card.id, card.id);
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

export const cardById = (id) => CARDS.find((c) => c.id === id);

export function abilityLabel(ability) {
  if (ABILITY_TEXT[ability]) return ABILITY_TEXT[ability];
  const match = ability.match(/^([a-z]+)(\d+)$/);
  if (!match) return ability.toUpperCase();
  const [, verb, amount] = match;
  const words = {
    ember: `EMBER ${amount} — deal ${amount} to the enemy hero`,
    mend: `MEND ${amount} — heal your hero ${amount}`,
    draw: `DRAW ${amount} — draw ${amount} card`,
    blast: `BLAST ${amount} — deal ${amount} to a target`,
    heal: `HEAL ${amount} — restore ${amount} life`,
    insight: `INSIGHT ${amount} — draw ${amount} cards`,
  };
  return words[verb] || ability.toUpperCase();
}
