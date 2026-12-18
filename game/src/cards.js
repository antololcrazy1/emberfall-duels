// cards.js — the Emberfall card pool: four factions, readable costs, keyword depth.
// Every card is original: names, numbers and art direction invented for this game.

export const FACTIONS = {
  ember:   { name: 'Ember',   color: '#ff7a3c', deep: '#7a2408', glow: 'rgba(255,122,60,.55)', icon: 'flame' },
  tide:    { name: 'Tide',    color: '#38c8e8', deep: '#0a4a63', glow: 'rgba(56,200,232,.55)', icon: 'wave' },
  verdant: { name: 'Verdant', color: '#7ed957', deep: '#265c14', glow: 'rgba(126,217,87,.5)',  icon: 'leaf' },
  umbral:  { name: 'Umbral',  color: '#b98cff', deep: '#3d1e6e', glow: 'rgba(185,140,255,.55)', icon: 'moon' },
};

// kind: 'ally' fights on the board, 'spell' resolves at once.
// keywords: guard (attacked first), swift (attacks immediately), drain (heals hero),
//           spark N (deal N to a random enemy ally, else the enemy hero, on play)
export const CARD_POOL = [
  { id: 'cinder-imp',     name: 'Cinder Imp',     faction: 'ember',   kind: 'ally',  cost: 1, atk: 2, hp: 1, rarity: 'common',    glyph: 'imp',    text: 'Small. Furious. Flammable.' },
  { id: 'ember-squire',   name: 'Ember Squire',   faction: 'ember',   kind: 'ally',  cost: 2, atk: 2, hp: 3, rarity: 'common',    glyph: 'shield', text: 'Holds the line, warms the soup.' },
  { id: 'ash-runner',     name: 'Ash Runner',     faction: 'ember',   kind: 'ally',  cost: 3, atk: 4, hp: 2, rarity: 'rare',      glyph: 'bolt',   keywords: ['swift'], text: 'Swift. Already behind you.' },
  { id: 'magma-brute',    name: 'Magma Brute',    faction: 'ember',   kind: 'ally',  cost: 5, atk: 6, hp: 5, rarity: 'rare',      glyph: 'brute',  text: 'The mountain, walking.' },
  { id: 'phoenix-warden', name: 'Phoenix Warden', faction: 'ember',   kind: 'ally',  cost: 7, atk: 7, hp: 7, rarity: 'legendary', glyph: 'phoenix', keywords: ['guard', 'spark:2'], text: 'Death is a suggestion.' },
  { id: 'tide-sprite',    name: 'Tide Sprite',    faction: 'tide',    kind: 'ally',  cost: 1, atk: 1, hp: 3, rarity: 'common',    glyph: 'drop',   keywords: ['drain'], text: 'Drain. A sip of the sea.' },
  { id: 'reef-guardian',  name: 'Reef Guardian',  faction: 'tide',    kind: 'ally',  cost: 3, atk: 2, hp: 6, rarity: 'common',    glyph: 'shell',  keywords: ['guard'], text: 'Guard. The reef remembers.' },
  { id: 'storm-eel',      name: 'Storm Eel',      faction: 'tide',    kind: 'ally',  cost: 4, atk: 4, hp: 4, rarity: 'rare',      glyph: 'eel',    keywords: ['spark:2'], text: 'Spark 2. It hums before it bites.' },
  { id: 'abyss-leviathan',name: 'Abyss Leviathan',faction: 'tide',    kind: 'ally',  cost: 8, atk: 9, hp: 9, rarity: 'legendary', glyph: 'whale',  keywords: ['guard'], text: 'Guard. The deep, surfaced.' },
  { id: 'thorn-sprout',   name: 'Thorn Sprout',   faction: 'verdant', kind: 'ally',  cost: 1, atk: 1, hp: 2, rarity: 'common',    glyph: 'sprout', keywords: ['guard'], text: 'Guard. Mind the thorns.' },
  { id: 'grove-ranger',   name: 'Grove Ranger',   faction: 'verdant', kind: 'ally',  cost: 3, atk: 3, hp: 4, rarity: 'common',    glyph: 'bow',    keywords: ['spark:1'], text: 'Spark 1. One arrow, well placed.' },
  { id: 'elder-treant',   name: 'Elder Treant',   faction: 'verdant', kind: 'ally',  cost: 6, atk: 5, hp: 9, rarity: 'rare',      glyph: 'tree',   keywords: ['guard', 'drain'], text: 'Guard. Drain. Older than the duel.' },
  { id: 'night-pickpocket',name:'Night Pickpocket',faction:'umbral',  kind: 'ally',  cost: 2, atk: 3, hp: 2, rarity: 'common',    glyph: 'mask',   keywords: ['swift'], text: 'Swift. Your purse, briefly.' },
  { id: 'gloom-acolyte',  name: 'Gloom Acolyte',  faction: 'umbral',  kind: 'ally',  cost: 3, atk: 3, hp: 3, rarity: 'rare',      glyph: 'candle', keywords: ['drain'], text: 'Drain. Prays in whispers.' },
  { id: 'void-reaper',    name: 'Void Reaper',    faction: 'umbral',  kind: 'ally',  cost: 6, atk: 7, hp: 5, rarity: 'legendary', glyph: 'reaper', keywords: ['swift', 'drain'], text: 'Swift. Drain. The last shadow.' },
  { id: 'ember-bolt',     name: 'Ember Bolt',     faction: 'ember',   kind: 'spell', cost: 2, rarity: 'common', glyph: 'bolt',   spell: 'damage:3', targeted: true,  text: 'Deal 3 damage to any target.' },
  { id: 'tide-surge',     name: 'Tide Surge',     faction: 'tide',    kind: 'spell', cost: 3, rarity: 'rare',   glyph: 'wave',   spell: 'healDraw:4', targeted: false, text: 'Restore 4 health. Draw a card.' },
  { id: 'wild-growth',    name: 'Wild Growth',    faction: 'verdant', kind: 'spell', cost: 3, rarity: 'rare',   glyph: 'leaf',   spell: 'buffAll:1', targeted: false, text: 'Give your allies +1/+1.' },
  { id: 'umbral-nova',    name: 'Umbral Nova',    faction: 'umbral',  kind: 'spell', cost: 5, rarity: 'rare',   glyph: 'nova',   spell: 'nova:2', targeted: false, text: 'Deal 2 damage to all enemy allies.' },
  { id: 'falling-star',   name: 'Falling Star',   faction: 'ember',   kind: 'spell', cost: 6, rarity: 'legendary', glyph: 'star', spell: 'damage:7', targeted: true, text: 'Deal 7 damage to any target.' },
];

export const cardById = (id) => CARD_POOL.find((c) => c.id === id);

export function buildDeck(rng) {
  const deck = [];
  for (const card of CARD_POOL) {
    const copies = card.rarity === 'legendary' ? 1 : 2;
    for (let i = 0; i < copies; i++) deck.push(card.id);
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
