// engine.js — pure duel rules: turns, mana, combat, keywords, win and loss.
// No DOM here; render.js draws whatever this state says, ai.js picks foe moves.

import { buildDeck, cardById, mulberry32 } from './cards.js';

let uid = 1;

export function newDuel(seed = Date.now() % 2147483647) {
  const rng = mulberry32(seed);
  const mk = (name, hero) => ({
    name, hero, hp: 30, maxHp: 30, mana: 0, maxMana: 0,
    deck: buildDeck(rng), hand: [], board: [], fatigue: 0,
  });
  const state = {
    rng, round: 1, turn: 'you', phase: 'title', winner: null,
    you: mk('You', 'Kael, Ember Duelist'),
    foe: mk('Rival', 'Vesper, Umbral Duelist'),
    log: [], lastEvent: null,
  };
  draw(state, 'you', 4);
  draw(state, 'foe', 4);
  return state;
}

export const side = (state, who) => state[who];
export const other = (who) => (who === 'you' ? 'foe' : 'you');

export function log(state, text) {
  state.log.unshift(text);
  state.log = state.log.slice(0, 7);
}

export function draw(state, who, n = 1) {
  const p = side(state, who);
  for (let i = 0; i < n; i++) {
    if (p.deck.length === 0) {
      p.fatigue += 1;
      damageHero(state, who, p.fatigue, 'fatigue');
      log(state, `${p.name} draws from an empty deck — ${p.fatigue} fatigue!`);
    } else if (p.hand.length < 8) {
      p.hand.push(p.deck.pop());
    } else {
      p.deck.pop();
      log(state, `${p.name}'s hand is full — a card burns away.`);
    }
  }
}

export function startTurn(state, who) {
  const p = side(state, who);
  state.turn = who;
  p.maxMana = Math.min(10, p.maxMana + 1);
  p.mana = p.maxMana;
  for (const ally of p.board) ally.ready = true;
  draw(state, who, 1);
  log(state, who === 'you' ? `Round ${state.round} — your move.` : 'The rival broods, then strikes.');
}

export function endTurn(state) {
  if (state.phase !== 'play') return;
  if (state.turn === 'foe') state.round += 1;
  startTurn(state, other(state.turn));
}

export function canPlay(state, who, handIndex) {
  const p = side(state, who);
  const card = cardById(p.hand[handIndex]);
  if (!card || state.phase !== 'play' || state.turn !== who) return false;
  if (card.cost > p.mana) return false;
  if (card.kind === 'ally' && p.board.length >= 5) return false;
  if (card.kind === 'spell' && card.spell.startsWith('buffAll') && p.board.length === 0) return false;
  return true;
}

export function playCard(state, who, handIndex, target = null) {
  const p = side(state, who);
  const foe = side(state, other(who));
  const card = cardById(p.hand[handIndex]);
  if (!card || !canPlay(state, who, handIndex)) return null;
  p.hand.splice(handIndex, 1);
  p.mana -= card.cost;
  const events = [{ type: 'play', who, card: card.id }];
  if (card.kind === 'ally') {
    const ally = {
      uid: uid++, cardId: card.id, name: card.name, faction: card.faction,
      atk: card.atk, hp: card.hp, maxHp: card.hp,
      keywords: [...(card.keywords || [])],
      ready: (card.keywords || []).includes('swift'),
      justPlayed: true,
    };
    p.board.push(ally);
    log(state, `${p.name} plays ${card.name} (${card.atk}/${card.hp}).`);
    events.push({ type: 'summon', who, uid: ally.uid });
    const spark = ally.keywords.find((k) => k.startsWith('spark:'));
    if (spark) {
      const n = Number(spark.split(':')[1]);
      if (foe.board.length) {
        const victim = foe.board[Math.floor(state.rng() * foe.board.length)];
        damageAlly(state, other(who), victim, n, events);
        log(state, `Spark zaps ${victim.name} for ${n}.`);
      } else {
        damageHero(state, other(who), n, 'spark', events);
        log(state, `Spark zaps ${foe.name} for ${n}.`);
      }
    }
  } else {
    log(state, `${p.name} casts ${card.name}.`);
    castSpell(state, who, card, target, events);
  }
  sweep(state, events);
  checkWinner(state);
  return events;
}

function castSpell(state, who, card, target, events) {
  const p = side(state, who);
  const foeWho = other(who);
  const foe = side(state, foeWho);
  const [kind, raw] = card.spell.split(':');
  const n = Number(raw);
  if (kind === 'damage' && target) {
    if (target.hero) damageHero(state, target.hero, n, card.name, events);
    else {
      const ally = side(state, target.who).board.find((a) => a.uid === target.uid);
      if (ally) damageAlly(state, target.who, ally, n, events);
    }
  } else if (kind === 'healDraw') {
    p.hp = Math.min(p.maxHp, p.hp + n);
    events.push({ type: 'heal', who, amount: n });
    draw(state, who, 1);
  } else if (kind === 'buffAll') {
    for (const ally of p.board) { ally.atk += n; ally.hp += n; ally.maxHp += n; }
    events.push({ type: 'buff', who, amount: n });
  } else if (kind === 'nova') {
    for (const ally of [...foe.board]) damageAlly(state, foeWho, ally, n, events);
    events.push({ type: 'nova', who, amount: n });
  }
}

export function guardWall(state, who) {
  return side(state, who).board.filter((a) => a.keywords.includes('guard'));
}

export function legalTargets(state, attackerWho) {
  const foeWho = other(attackerWho);
  const guards = guardWall(state, foeWho);
  if (guards.length) return guards.map((a) => ({ who: foeWho, uid: a.uid }));
  return [
    ...side(state, foeWho).board.map((a) => ({ who: foeWho, uid: a.uid })),
    { hero: foeWho },
  ];
}

export function attack(state, who, attackerUid, target) {
  const p = side(state, who);
  const foeWho = other(who);
  const foe = side(state, foeWho);
  const attacker = p.board.find((a) => a.uid === attackerUid);
  if (!attacker || !attacker.ready || state.phase !== 'play' || state.turn !== who) return null;
  const legal = legalTargets(state, who);
  const ok = legal.some((t) => (target.hero ? t.hero === target.hero : t.uid === target.uid));
  if (!ok) return null;
  attacker.ready = false;
  const events = [{ type: 'attack', who, uid: attackerUid, target }];
  if (target.hero) {
    damageHero(state, foeWho, attacker.atk, attacker.name, events);
    log(state, `${attacker.name} strikes ${foe.name} for ${attacker.atk}!`);
  } else {
    const defender = foe.board.find((a) => a.uid === target.uid);
    if (!defender) return null;
    log(state, `${attacker.name} clashes with ${defender.name}.`);
    damageAlly(state, foeWho, defender, attacker.atk, events);
    damageAlly(state, who, attacker, defender.atk, events);
  }
  if (attacker.keywords.includes('drain') && attacker.atk > 0) {
    p.hp = Math.min(p.maxHp, p.hp + attacker.atk);
    events.push({ type: 'heal', who, amount: attacker.atk });
  }
  sweep(state, events);
  checkWinner(state);
  return events;
}

export function damageHero(state, who, amount, source, events = []) {
  const p = side(state, who);
  p.hp -= amount;
  events.push({ type: 'heroDamage', who, amount, source });
  checkWinner(state);
}

export function damageAlly(state, who, ally, amount, events = []) {
  ally.hp -= amount;
  events.push({ type: 'allyDamage', who, uid: ally.uid, amount });
}

export function sweep(state, events = []) {
  for (const who of ['you', 'foe']) {
    const p = side(state, who);
    for (const ally of [...p.board]) {
      if (ally.hp <= 0) {
        p.board = p.board.filter((a) => a.uid !== ally.uid);
        events.push({ type: 'death', who, uid: ally.uid, name: ally.name });
        log(state, `${ally.name} falls.`);
      }
    }
  }
}

export function checkWinner(state) {
  if (state.phase === 'over') return;
  if (state.foe.hp <= 0 && state.you.hp > 0) { state.winner = 'you'; state.phase = 'over'; }
  else if (state.you.hp <= 0) { state.winner = 'foe'; state.phase = 'over'; }
}

// Stage a rich mid-duel board for screenshots: real cards through real rules,
// with a few allies already fighting and both heroes bloodied.
export function stageShowcase(state) {
  state.phase = 'play';
  const put = (who, id, ready, hurt = 0) => {
    const card = cardById(id);
    const ally = {
      uid: uid++, cardId: id, name: card.name, faction: card.faction,
      atk: card.atk, hp: card.hp - hurt, maxHp: card.hp,
      keywords: [...(card.keywords || [])], ready, justPlayed: false,
    };
    side(state, who).board.push(ally);
    return ally;
  };
  put('foe', 'reef-guardian', false, 2);
  put('foe', 'gloom-acolyte', false, 0);
  put('foe', 'ash-runner', false, 1);
  put('you', 'ember-squire', true, 1);
  put('you', 'storm-eel', true, 0);
  put('you', 'elder-treant', true, 3);
  state.you.hp = 22; state.foe.hp = 17;
  state.you.maxMana = 6; state.you.mana = 4;
  state.foe.maxMana = 6; state.foe.mana = 1;
  state.round = 6; state.turn = 'you';
  state.you.hand = ['phoenix-warden', 'ember-bolt', 'night-pickpocket', 'tide-surge', 'magma-brute'];
  state.foe.hand = ['void-reaper', 'umbral-nova', 'cinder-imp', 'wild-growth'];
  state.you.deck = state.you.deck.slice(0, 13);
  state.foe.deck = state.foe.deck.slice(0, 12);
  state.log = [
    'Storm Eel zaps Reef Guardian for 2.',
    'The rival plays Gloom Acolyte (3/3).',
    'Elder Treant strikes the rival for 5!',
    'Round 6 — your move.',
  ];
  return state;
}
