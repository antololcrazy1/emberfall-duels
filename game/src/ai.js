// ai.js — the rival duelist: readable, counterable choices, not random flailing.
// It plays its best affordable cards, clears Guard walls, trades up when it can,
// and goes for the hero when the board is clear or lethal is on the table.

import { cardById } from './cards.js';
import { attack, canPlay, legalTargets, playCard } from './engine.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function cardValue(card) {
  if (card.kind === 'spell') return card.cost * 1.6;
  let v = card.atk * 1.15 + card.hp;
  for (const k of card.keywords || []) {
    if (k === 'guard') v += 1.4;
    if (k === 'swift') v += 1.2;
    if (k === 'drain') v += 1.1;
    if (k.startsWith('spark')) v += Number(k.split(':')[1]) * 0.8;
  }
  return v;
}

function pickPlay(state) {
  const foe = state.foe;
  let best = -1;
  let bestScore = -Infinity;
  foe.hand.forEach((id, i) => {
    if (!canPlay(state, 'foe', i)) return;
    const card = cardById(id);
    let score = cardValue(card) - card.cost * 0.35;
    // Hold big removal until it kills something or ends the game.
    if (card.kind === 'spell' && card.spell.startsWith('damage')) {
      const n = Number(card.spell.split(':')[1]);
      const kills = state.you.board.some((a) => a.hp <= n && a.atk >= 3);
      if (!kills && state.you.hp > n) score -= 6;
    }
    if (card.kind === 'spell' && card.spell.startsWith('nova') && state.you.board.length < 2) score -= 6;
    if (card.kind === 'spell' && card.spell.startsWith('healDraw') && foe.hp > 24) score -= 4;
    if (score > bestScore) { bestScore = score; best = i; }
  });
  return bestScore > 0.4 ? best : -1;
}

function pickTarget(state, attacker) {
  const targets = legalTargets(state, 'foe');
  const heroTarget = targets.find((t) => t.hero);
  const allyTargets = targets.filter((t) => t.uid)
    .map((t) => state.you.board.find((a) => a.uid === t.uid))
    .filter(Boolean);
  const lethal = state.foe.board.filter((a) => a.ready)
    .reduce((sum, a) => sum + a.atk, 0) >= state.you.hp;
  if (heroTarget && (lethal || allyTargets.length === 0)) return heroTarget;
  // Trade up: kill the biggest threat we can finish and survive, else chip the wall.
  const killable = allyTargets.filter((a) => a.hp <= attacker.atk)
    .sort((a, b) => (b.atk + b.hp) - (a.atk + a.hp));
  if (killable.length && (killable[0].atk >= 3 || !heroTarget)) {
    return { who: 'you', uid: killable[0].uid };
  }
  if (heroTarget && attacker.atk >= 4) return heroTarget;
  if (allyTargets.length) {
    const wall = allyTargets.sort((a, b) => b.hp - a.hp)[0];
    return { who: 'you', uid: wall.uid };
  }
  return heroTarget || null;
}

export async function runFoeTurn(state, onEvents, pace = 620) {
  // Play cards first so Swift allies and Spark change the board before attacks.
  for (let guard = 0; guard < 10 && state.phase === 'play'; guard++) {
    const idx = pickPlay(state);
    if (idx < 0) break;
    const card = cardById(state.foe.hand[idx]);
    let target = null;
    if (card.kind === 'spell' && card.targeted) {
      const n = Number(card.spell.split(':')[1]);
      const big = state.you.board.filter((a) => a.hp <= n).sort((a, b) => b.atk - a.atk)[0];
      target = big ? { who: 'you', uid: big.uid } : { hero: 'you' };
    }
    const events = playCard(state, 'foe', idx, target);
    if (!events) break;
    onEvents(events);
    await sleep(pace);
  }
  for (const ally of [...state.foe.board]) {
    if (state.phase !== 'play') break;
    const live = state.foe.board.find((a) => a.uid === ally.uid);
    if (!live || !live.ready) continue;
    const target = pickTarget(state, live);
    if (!target) continue;
    const events = attack(state, 'foe', live.uid, target);
    if (events) onEvents(events);
    await sleep(pace);
  }
}
