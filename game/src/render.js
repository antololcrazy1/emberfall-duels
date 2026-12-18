// render.js — draws the duel table: heroes, boards, hand, mana, log, overlays.
// Cards are DOM so values stay crisp at any size; art is inline SVG per glyph,
// faction colour + shape tell suits apart even at thumbnail size.

import { FACTIONS, cardById } from './cards.js';
import { canPlay, legalTargets } from './engine.js';

const GLYPHS = {
  flame: 'M32 4c4 10 14 14 14 26a14 14 0 1 1-28 0c0-6 3-10 6-14 1 4 3 6 6 7-1-7 0-13 2-19z',
  wave: 'M4 24c8-8 16-8 24 0s16 8 24 0v10c-8 8-16 8-24 0s-16-8-24 0zM4 42c8-8 16-8 24 0s16 8 24 0v8c-8 8-16 8-24 0S12 42 4 50z',
  leaf: 'M50 6C28 8 12 22 10 46c-1 6 2 10 8 9C40 52 52 34 50 6zM14 52C24 38 36 26 48 16c-8 14-20 26-34 36z',
  moon: 'M42 6a24 24 0 1 0 14 40A27 27 0 0 1 42 6z',
  imp: 'M14 10l8 10a20 20 0 1 1 20 0l8-10-4 16a22 22 0 1 1-28 0zM24 34a3 3 0 1 0 .1 0M40 34a3 3 0 1 0 .1 0',
  shield: 'M32 4l20 7v16c0 15-9 26-20 33C21 53 12 42 12 27V11zM32 14v34M20 22h24',
  bolt: 'M36 4L14 36h14l-6 24 24-34H31z',
  brute: 'M18 52V30a14 14 0 0 1 28 0v22h-9V38h-10v14zM14 30a6 6 0 1 1 6 8M50 30a6 6 0 1 0-6 8',
  phoenix: 'M32 58c-12-8-20-20-18-34 6 4 10 4 13 1C25 16 28 8 35 4c0 8 3 12 8 15 5-2 8-6 9-11 6 14 0 32-12 42-3 3-5 6-8 8z',
  drop: 'M32 4c8 14 16 24 16 34a16 16 0 1 1-32 0c0-10 8-20 16-34z',
  shell: 'M32 56C16 48 8 36 10 22 12 10 21 4 32 4s20 6 22 18c2 14-6 26-22 34zM32 12v36M20 18c4 8 4 18 0 28M44 18c-4 8-4 18 0 28',
  eel: 'M8 44c14-20 30-24 44-14-8 2-12 6-13 12 6-3 11-3 15 0-12 12-32 14-46 2zM46 24a3 3 0 1 0 .1 0',
  whale: 'M6 36c10-16 30-22 46-12 4 2 7 6 8 10-4 1-7 3-9 6-14 10-34 8-45-4zM18 40a3 3 0 1 0 .1 0M40 18c2-6 8-10 14-10-2 6-6 10-12 12',
  sprout: 'M32 58V34M32 34C32 22 24 14 12 13c0 13 8 21 20 21zm0-6c0-12 8-20 20-21 0 13-8 21-20 21z',
  bow: 'M44 6c10 14 10 38 0 52M44 6L18 32l26 26M18 32h26M38 24l8 8-8 8',
  tree: 'M32 4l14 20h-8l12 16H38v16h-12V40H14l12-16h-8z',
  mask: 'M12 16c13-6 27-6 40 0-1 18-9 30-20 38C21 46 13 34 12 16zM22 28a4 3 0 1 0 .1 0M42 28a4 3 0 1 0 .1 0M24 42c5 3 11 3 16 0',
  candle: 'M32 6c5 6 7 10 7 14a7 7 0 1 1-14 0c0-4 2-8 7-14zM22 30h20v26H22zM22 38c6 4 14 4 20 0',
  reaper: 'M40 4c10 4 16 12 18 22-10-2-20-8-24-18M34 12L14 54M20 40l-8 2 6 6M44 30a12 12 0 1 1-18 10',
  nova: 'M32 4l5 20 21-8-14 17 14 17-21-8-5 20-5-20-21 8 14-17L6 16l21 8z',
  star: 'M32 4l7 19 20 1-16 13 5 20-16-12-16 12 5-20L5 24l20-1z',
};

export const glyphSvg = (glyph, color) =>
  `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="${GLYPHS[glyph] || GLYPHS.star}" fill="${color}" fill-opacity=".92" stroke="rgba(255,255,255,.65)" stroke-width="1.6" stroke-linejoin="round"/></svg>`;

const RARITY_GEM = { common: '#c8d2e0', rare: '#4db2ff', legendary: '#ffb02e' };
const KEYWORD_LABEL = { guard: '🛡 GUARD', swift: '⚡ SWIFT', drain: '♥ DRAIN' };

export function keywordChips(keywords = []) {
  return keywords.map((k) => {
    const label = k.startsWith('spark:') ? `✦ SPARK ${k.split(':')[1]}` : KEYWORD_LABEL[k];
    return label ? `<span class="chip">${label}</span>` : '';
  }).join('');
}

export function cardFace(card, { playable = false, index = -1 } = {}) {
  const f = FACTIONS[card.faction];
  const stats = card.kind === 'ally'
    ? `<span class="stat atk">${card.atk}</span><span class="stat hp">${card.hp}</span>`
    : `<span class="spell-tag">SPELL</span>`;
  return `
  <article class="card ${card.faction} ${playable ? 'playable' : ''}" data-hand="${index}"
    style="--fc:${f.color};--fd:${f.deep};--fg:${f.glow}" tabindex="0"
    aria-label="${card.name}, cost ${card.cost}${card.kind === 'ally' ? `, ${card.atk} attack, ${card.hp} health` : ''}">
    <div class="card-top"><span class="cost"><span>${card.cost}</span></span><h3>${card.name}</h3>
      <span class="gem" style="background:${RARITY_GEM[card.rarity]}"></span></div>
    <div class="card-art">${glyphSvg(card.glyph, f.color)}<span class="faction">${f.name.toUpperCase()}</span></div>
    <div class="card-chips">${keywordChips(card.keywords)}</div>
    <p class="card-text">${card.text}</p>
    <div class="card-stats">${stats}</div>
  </article>`;
}

function allyFace(ally, { ready = false, selected = false, targetable = false, foe = false } = {}) {
  const card = cardById(ally.cardId);
  const f = FACTIONS[ally.faction];
  const hurt = ally.hp < ally.maxHp;
  return `
  <article class="ally ${ally.faction} ${ready ? 'ready' : ''} ${selected ? 'selected' : ''} ${targetable ? 'targetable' : ''} ${foe ? 'foe-ally' : ''}"
    data-ally="${ally.uid}" data-who="${foe ? 'foe' : 'you'}"
    style="--fc:${f.color};--fd:${f.deep};--fg:${f.glow}" tabindex="0"
    aria-label="${ally.name}, ${ally.atk} attack, ${ally.hp} health${ready ? ', ready to attack' : ''}">
    <div class="ally-art">${glyphSvg(card.glyph, f.color)}</div>
    <h4>${ally.name}</h4>
    <div class="card-chips">${keywordChips(ally.keywords)}</div>
    <span class="stat atk">${ally.atk}</span>
    <span class="stat hp ${hurt ? 'hurt' : ''}">${ally.hp}</span>
    ${ready ? '<span class="ready-pip">READY</span>' : ''}
  </article>`;
}

function heroFace(p, who, targetable) {
  const foe = who === 'foe';
  const pct = Math.max(0, Math.min(100, (p.hp / p.maxHp) * 100));
  return `
    <div class="portrait ${foe ? 'foe-portrait' : ''} ${targetable ? 'targetable' : ''}" data-hero="${who}">
      ${glyphSvg(foe ? 'moon' : 'flame', foe ? '#b98cff' : '#ff7a3c')}
      <span class="hero-hp ${p.hp <= 8 ? 'low' : ''}">♥ ${p.hp}</span>
    </div>
    <div class="hero-meta">
      <b>${p.hero}</b>
      <span>${foe ? 'Rival duelist' : 'Your flame, your rules'}</span>
      <div class="hpbar"><i style="width:${pct}%"></i></div>
    </div>`;
}

function manaPips(p) {
  let out = '<span class="mana-label">MANA</span>';
  for (let i = 0; i < 10; i++) {
    out += `<i class="pip ${i < p.mana ? 'full' : i < p.maxMana ? 'spent' : 'locked'}"></i>`;
  }
  return out + `<b>${p.mana}/${p.maxMana}</b>`;
}

export function render(state, ui) {
  const $ = (id) => document.getElementById(id);
  const targeting = ui.selectedAlly != null || ui.pendingSpell != null;
  const legal = targeting && state.turn === 'you' ? legalTargets(state, 'you') : [];
  const foeTargetable = new Set(legal.filter((t) => t.uid).map((t) => t.uid));
  const heroTargetable = legal.some((t) => t.hero === 'foe') || ui.pendingSpell != null;

  $('foe-hero').innerHTML = heroFace(state.foe, 'foe', heroTargetable && state.phase === 'play');
  $('my-hero').innerHTML = heroFace(state.you, 'you', ui.pendingSpell != null);
  $('foe-mana').innerHTML = manaPips(state.foe);
  $('my-mana').innerHTML = manaPips(state.you);
  $('foe-hand').innerHTML = state.foe.hand.map(() => '<span class="card-back">◆</span>').join('');
  $('foe-board').innerHTML = state.foe.board.length
    ? state.foe.board.map((a) => allyFace(a, { foe: true, targetable: foeTargetable.has(a.uid) || ui.pendingSpell != null })).join('')
    : '<div class="empty-board">Rival board — empty</div>';
  $('my-board').innerHTML = state.you.board.length
    ? state.you.board.map((a) => allyFace(a, {
        ready: a.ready && state.turn === 'you' && state.phase === 'play',
        selected: ui.selectedAlly === a.uid,
        targetable: ui.pendingSpell != null,
      })).join('')
    : '<div class="empty-board">Your board — play an ally card</div>';
  $('hand').innerHTML = state.you.hand.map((id, i) =>
    cardFace(cardById(id), { playable: canPlay(state, 'you', i) && !ui.busy, index: i })).join('');
  $('log').innerHTML = '<h5>DUEL LOG</h5>' + state.log.map((l) => `<p>${l}</p>`).join('');
  $('round-label').textContent = `Round ${state.round}`;
  $('deck-label').textContent = `Deck ${state.you.deck.length} · Foe ${state.foe.deck.length}`;
  $('turn-banner').textContent = state.phase === 'over'
    ? (state.winner === 'you' ? 'VICTORY' : 'DEFEAT')
    : state.turn === 'you' ? '⚔ YOUR TURN' : '☾ RIVAL TURN';
  $('turn-banner').className = state.turn === 'you' ? 'mine' : 'theirs';
  $('phase-label').textContent = ui.pendingSpell != null
    ? 'Choose a target for your spell'
    : ui.selectedAlly != null ? 'Choose who to strike — Guard walls first'
    : state.turn === 'you' ? 'Play cards, then strike' : 'The rival is thinking…';
  const endBtn = $('end-turn');
  endBtn.disabled = state.phase !== 'play' || state.turn !== 'you' || ui.busy;
  endBtn.classList.toggle('pulse', !endBtn.disabled && !state.you.board.some((a) => a.ready)
    && !state.you.hand.some((_, i) => canPlay(state, 'you', i)));
}

export function floater(text, anchorEl, kind = 'damage') {
  const layer = document.getElementById('floaters');
  const el = document.createElement('span');
  el.className = `floater ${kind}`;
  el.textContent = text;
  const r = anchorEl ? anchorEl.getBoundingClientRect() : { left: innerWidth / 2, top: innerHeight / 2, width: 0 };
  el.style.left = `${r.left + r.width / 2}px`;
  el.style.top = `${r.top + 6}px`;
  layer.appendChild(el);
  setTimeout(() => el.remove(), 1250);
}

export function toast(text) {
  const el = document.getElementById('toast');
  el.textContent = text;
  el.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.remove('show'), 1900);
}

export function showOverlay({ title, sub, button, art, victory }) {
  const overlay = document.getElementById('overlay');
  document.getElementById('overlay-title').textContent = title;
  document.getElementById('overlay-sub').textContent = sub;
  document.getElementById('overlay-btn').textContent = button;
  document.getElementById('overlay-art').innerHTML = art;
  overlay.className = `show ${victory === true ? 'victory' : victory === false ? 'defeat' : 'title'}`;
}

export function hideOverlay() {
  document.getElementById('overlay').className = '';
}
