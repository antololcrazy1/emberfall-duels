// main.js — input and duel flow: click/tap cards, pick targets, end turns,
// keyboard shortcuts, event animation, title / victory / defeat screens.

import { runFoeTurn } from './ai.js';
import { sfx } from './audio.js';
import { cardById } from './cards.js';
import {
  attack, canPlay, endTurn, guardWall, log, newDuel, playCard, stageShowcase, startTurn,
} from './engine.js';
import { floater, glyphSvg, hideOverlay, render, showOverlay, toast } from './render.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || (Date.now() % 2147483647);
let state = newDuel(seed);
const ui = { selectedAlly: null, pendingSpell: null, busy: false };

function embers() {
  const layer = document.getElementById('embers');
  for (let i = 0; i < 26; i++) {
    const dot = document.createElement('i');
    const size = 3 + Math.random() * 7;
    dot.style.width = dot.style.height = `${size}px`;
    dot.style.left = `${Math.random() * 100}%`;
    dot.style.animationDuration = `${7 + Math.random() * 9}s`;
    dot.style.animationDelay = `${-Math.random() * 12}s`;
    layer.appendChild(dot);
  }
}

function anchorFor(event) {
  if (event.type === 'heroDamage' || event.type === 'heal') {
    return document.querySelector(`[data-hero="${event.who}"]`);
  }
  if (event.uid) return document.querySelector(`[data-ally="${event.uid}"]`);
  return document.getElementById('midline');
}

function playEvents(events) {
  render(state, ui);
  for (const event of events || []) {
    if (event.type === 'summon') sfx.summon();
    if (event.type === 'play') sfx.play();
    if (event.type === 'attack') {
      sfx.attack();
      const el = anchorFor(event);
      if (el) { el.classList.remove('lunge'); void el.offsetWidth; el.classList.add('lunge'); }
    }
    if (event.type === 'allyDamage' || event.type === 'heroDamage') {
      floater(`-${event.amount}`, anchorFor(event), 'damage');
      const el = anchorFor(event);
      if (el) { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }
      if (event.source === 'spark') sfx.spark(); else sfx.hurt();
    }
    if (event.type === 'heal') { floater(`+${event.amount} ♥`, anchorFor(event), 'heal'); sfx.heal(); }
    if (event.type === 'buff') { floater('+1/+1 ALL', document.getElementById('my-board'), 'info'); sfx.heal(); }
    if (event.type === 'nova') { floater('UMBRAL NOVA', document.getElementById('foe-board'), 'info'); sfx.spark(); }
    if (event.type === 'death') sfx.death();
  }
  if (state.phase === 'over') setTimeout(showEnd, 850);
}

function showTitle() {
  showOverlay({
    title: 'EMBERFALL DUELS',
    sub: 'Command ember, tide, root and shadow. Break the rival duelist before your own flame goes out.',
    button: 'START DUEL',
    art: glyphSvg('flame', '#ff7a3c') + glyphSvg('wave', '#38c8e8')
      + glyphSvg('leaf', '#7ed957') + glyphSvg('moon', '#b98cff'),
    victory: null,
  });
}

function showEnd() {
  const won = state.winner === 'you';
  if (won) sfx.win(); else sfx.lose();
  showOverlay({
    title: won ? '🏆 VICTORY!' : '☾ DEFEAT',
    sub: won
      ? `The rival's flame gutters out in round ${state.round}. You stand at ${state.you.hp} health — the table is yours.`
      : `Your flame fades in round ${state.round} with the rival at ${state.foe.hp} health. Shuffle up and duel again.`,
    button: 'DUEL AGAIN',
    art: glyphSvg(won ? 'star' : 'moon', won ? '#ffb02e' : '#b98cff')
      + glyphSvg(won ? 'phoenix' : 'reaper', won ? '#ff7a3c' : '#8a6ad8')
      + glyphSvg(won ? 'flame' : 'candle', won ? '#ffd9a0' : '#6a5a9e'),
    victory: won,
  });
}

function beginDuel() {
  state = newDuel((Date.now() + Math.floor(Math.random() * 99991)) % 2147483647);
  state.phase = 'play';
  ui.selectedAlly = null; ui.pendingSpell = null; ui.busy = false;
  hideOverlay();
  log(state, 'The duel begins. Kael draws first blood — or tries to.');
  startTurn(state, 'you');
  sfx.turn();
  render(state, ui);
  toast('Your turn — play a glowing card');
}

async function finishMyTurn() {
  if (state.phase !== 'play' || state.turn !== 'you' || ui.busy) return;
  ui.selectedAlly = null; ui.pendingSpell = null; ui.busy = true;
  endTurn(state);
  sfx.turn();
  render(state, ui);
  await new Promise((r) => setTimeout(r, 550));
  await runFoeTurn(state, playEvents);
  ui.busy = false;
  if (state.phase === 'play') {
    endTurn(state);
    sfx.draw();
    render(state, ui);
    toast(`Round ${state.round} — your turn`);
  } else {
    render(state, ui);
  }
}

function tryPlayHand(index) {
  if (ui.busy || state.phase !== 'play' || state.turn !== 'you') return;
  const card = cardById(state.you.hand[index]);
  if (!card) return;
  if (!canPlay(state, 'you', index)) {
    sfx.error();
    toast(card.cost > state.you.mana
      ? `Need ${card.cost} mana — you have ${state.you.mana}`
      : 'Your board is full (5 allies)');
    return;
  }
  if (card.kind === 'spell' && card.targeted) {
    ui.pendingSpell = index;
    ui.selectedAlly = null;
    sfx.draw();
    render(state, ui);
    toast(`${card.name}: choose a target`);
    return;
  }
  ui.selectedAlly = null;
  playEvents(playCard(state, 'you', index));
}

function tryTarget(target) {
  if (ui.pendingSpell != null) {
    const index = ui.pendingSpell;
    ui.pendingSpell = null;
    playEvents(playCard(state, 'you', index, target));
    return true;
  }
  if (ui.selectedAlly != null) {
    const guards = guardWall(state, 'foe');
    if (guards.length && target.hero) {
      sfx.error();
      toast('A Guard ally blocks the way — strike it first');
      return true;
    }
    const events = attack(state, 'you', ui.selectedAlly, target);
    if (events) {
      ui.selectedAlly = null;
      playEvents(events);
    } else {
      sfx.error();
      toast('That target is out of reach');
    }
    return true;
  }
  return false;
}

document.getElementById('table').addEventListener('click', (event) => {
  const cardEl = event.target.closest('[data-hand]');
  if (cardEl) { tryPlayHand(Number(cardEl.dataset.hand)); return; }
  const allyEl = event.target.closest('[data-ally]');
  if (allyEl) {
    const who = allyEl.dataset.who;
    const uid = Number(allyEl.dataset.ally);
    if (who === 'foe' || ui.pendingSpell != null) {
      if (tryTarget({ who, uid })) return;
    }
    if (who === 'you' && state.turn === 'you' && !ui.busy) {
      const ally = state.you.board.find((a) => a.uid === uid);
      if (ally && ally.ready) {
        ui.selectedAlly = ui.selectedAlly === uid ? null : uid;
        sfx.draw();
        render(state, ui);
      } else if (ally) {
        sfx.error();
        toast(`${ally.name} cannot attack yet`);
      }
    }
    return;
  }
  const heroEl = event.target.closest('[data-hero]');
  if (heroEl) tryTarget({ hero: heroEl.dataset.hero });
});

document.getElementById('end-turn').addEventListener('click', finishMyTurn);
document.getElementById('overlay-btn').addEventListener('click', beginDuel);
document.addEventListener('keydown', (event) => {
  if (state.phase !== 'play') {
    if (event.key === 'Enter' || event.key === ' ') beginDuel();
    return;
  }
  if (event.key === 'e' || event.key === 'E' || event.key === ' ') { event.preventDefault(); finishMyTurn(); }
  if (event.key === 'Escape') { ui.selectedAlly = null; ui.pendingSpell = null; render(state, ui); }
  const n = Number(event.key);
  if (n >= 1 && n <= state.you.hand.length) tryPlayHand(n - 1);
});

// Screenshot staging: ?shot=table|title|victory|defeat renders a real scene
// through the same engine and renderer a player sees.
function stageShot(kind) {
  stageShowcase(state);
  ui.busy = false;
  render(state, ui);
  if (kind === 'title') showTitle();
  if (kind === 'victory') { state.winner = 'you'; state.phase = 'over'; state.foe.hp = 0; render(state, ui); showEnd(); }
  if (kind === 'defeat') { state.winner = 'foe'; state.phase = 'over'; state.you.hp = 0; render(state, ui); showEnd(); }
  if (kind === 'table') {
    const eel = state.you.board.find((a) => a.cardId === 'storm-eel');
    ui.selectedAlly = eel ? eel.uid : null;
    render(state, ui);
  }
}

embers();
const shot = params.get('shot');
if (shot) stageShot(shot);
else { render(state, ui); showTitle(); }

// Exposed for automated playtests: the live state and the same actions a click takes.
window.__duel = {
  get state() { return state; },
  beginDuel, tryPlayHand, tryTarget, finishMyTurn,
  selectAlly(uid) { ui.selectedAlly = uid; render(state, ui); },
};
