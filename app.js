'use strict';
/* Change these to set your own starting values. chance is in hundredths of a percent: 10000 = 100% */
const DEFAULT_CARDS = [
  {amount: 20, chance: 9989},
  {amount: 50, chance: 10},
  {amount: 100, chance: 1},
  {amount: 500, chance: 0}
];
const KEY = 'nongnong-g-flipcard';
/* Card types: money (the default), next, meme */
const LABELS = {next: 'TRY NEXT YEAR', meme: 'BLEH! WALA!'};
const $ = id => document.getElementById(id);
const root = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

function load() { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } }
function persist() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {} }
const isValid = cards => Array.isArray(cards) && [2,4,6,8,10].includes(cards.length) &&
  cards.every(c => Number.isFinite(c.amount) && c.amount >= 0 && Number.isInteger(c.chance) && c.chance >= 0) &&
  cards.reduce((s, c) => s + c.chance, 0) === 10000;

const saved = load();
const configured = !!saved && isValid(saved.cards);
const state = Object.assign({
  theme: matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light',
  sound: true, pin: '', full: false
}, saved || {});
if (!configured) { state.cards = DEFAULT_CARDS.map(c => ({...c})); state.full = false; }

/* ---------- appearance ---------- */
function applyLook() {
  root.dataset.theme = state.theme;
  document.body.classList.toggle('full', state.full);
  $('soundBtn').textContent = state.sound ? '🔊' : '🔇';
}
$('themeBtn').onclick = () => { state.theme = state.theme === 'dark' ? 'light' : 'dark'; applyLook(); persist(); };
$('soundBtn').onclick = () => { state.sound = !state.sound; applyLook(); persist(); };
$('fullBtn').onclick = () => {
  state.full = true; applyLook(); persist();
  try { (root.requestFullscreen || root.webkitRequestFullscreen)?.call(root)?.catch(() => {}); } catch {}
};
$('exitFull').onclick = () => {
  state.full = false; applyLook(); persist();
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  $('exitFull').hidden = true;
};

/* ---------- sound ---------- */
let audio;
function tone(freq, delay = 0, length = .12) {
  if (!state.sound) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    audio.resume();
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + delay;
    o.type = 'triangle'; o.frequency.value = freq;
    g.gain.setValueAtTime(.12, t); g.gain.exponentialRampToValueAtTime(.001, t + length);
    o.connect(g).connect(audio.destination); o.start(t); o.stop(t + length);
  } catch {}
}

/* ---------- game ---------- */
const board = $('board'), action = $('action'), statusEl = $('status');
let cards = [], slots = [], phase = 'reveal', round = 0;
const wait = ms => new Promise(r => setTimeout(r, ms));
function randomInt(n) {
  const limit = Math.floor(2 ** 32 / n) * n, a = new Uint32Array(1);
  do crypto.getRandomValues(a); while (a[0] >= limit);
  return a[0] % n;
}
function shuffled(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
/* The prize comes only from the chances, never from which card was tapped. */
function drawPrize(list) {
  let r = randomInt(10000);
  return list.findIndex(c => (r -= c.chance) < 0);
}
const peso = n => '₱' + n.toLocaleString('en-PH', {maximumFractionDigits: 2});
const typeOf = c => LABELS[c.type] ? c.type : 'money';
const nameOf = c => typeOf(c) === 'money' ? peso(c.amount) : typeOf(c) === 'next' ? 'Try next year' : 'Meme face, no prize';

function say(text, win = false) { statusEl.textContent = text; statusEl.classList.toggle('win', win); }
function setFace(el, card) {
  const type = typeOf(card), b = el.querySelector('.front b'), img = el.querySelector('.front img');
  const text = type === 'money' ? peso(card.amount) : LABELS[type];
  el.classList.remove('money', 'next', 'meme'); el.classList.add(type);
  img.hidden = type !== 'meme';
  el.querySelector('.front small').hidden = type === 'meme';
  el.querySelector('.front small').textContent = type === 'money' ? 'aguinaldo' : '🎄';
  b.textContent = text; b.dataset.len = text.length;
  fitText(el);
}
function fitText(el) {
  const w = parseFloat(el.style.width) || 80, b = el.querySelector('.front b');
  b.style.fontSize = (el.classList.contains('next') ? w * .2 : el.classList.contains('meme') ? w * .12 :
    Math.min(w * .32, w * 1.35 / Math.max(3, +b.dataset.len))) + 'px';
  el.querySelector('.front small').style.fontSize = Math.max(9, w * .11) + 'px';
  el.querySelector('.back span').style.fontSize = w * .42 + 'px';
}
function newRound() {
  round++; phase = 'reveal'; stopConfetti();
  board.textContent = '';
  cards = state.cards.map((c, i) => {
    const el = document.createElement('button');
    el.className = 'card'; el.type = 'button'; el.disabled = true;
    el.innerHTML = '<span class="inner"><span class="side front"><img src="meme.jpg" alt="" hidden><b></b><small>aguinaldo</small></span><span class="side back"><span>🎁</span></span></span>';
    el.onclick = () => pick(el);
    el.setAttribute('aria-label', nameOf(c));
    board.append(el);
    return el;
  });
  slots = cards.map((_, i) => i);
  layout();
  cards.forEach((el, i) => setFace(el, state.cards[i]));
  say('Tingnan ang mga premyo, then shuffle!');
  action.textContent = 'Shuffle'; action.hidden = false; action.disabled = false;
}
/* Picks the column count that gives the biggest cards without scrolling. */
function layout() {
  const n = cards.length, W = board.clientWidth, H = board.clientHeight, ratio = .7;
  if (!n || !W || !H) return;
  const gap = Math.max(6, Math.min(16, W * .025));
  let best = {w: 0};
  for (let cols = 1; cols <= n; cols++) {
    const rows = Math.ceil(n / cols);
    const w = Math.min((W - gap * (cols + 1)) / cols, (H - gap * (rows + 1)) / rows * ratio, 220);
    if (w > best.w) best = {w, cols, rows};
  }
  const w = Math.max(best.w, 20), h = w / ratio, {cols = n, rows = 1} = best;
  const x0 = (W - cols * w - (cols - 1) * gap) / 2, y0 = (H - rows * h - (rows - 1) * gap) / 2;
  cards.forEach((el, i) => {
    const s = slots[i];
    el.style.width = w + 'px'; el.style.height = h + 'px';
    const row = Math.floor(s / cols), missing = row === rows - 1 ? cols * rows - n : 0;
    el.style.transform = `translate(${x0 + (s % cols + missing / 2) * (w + gap)}px,${y0 + row * (h + gap)}px)`;
    fitText(el);
  });
}
new ResizeObserver(layout).observe(board);

async function shuffle() {
  if (phase !== 'reveal') return;
  phase = 'shuffling'; const mine = round;
  action.disabled = true; say('Shuffling…');
  cards.forEach(el => { el.classList.add('down'); el.setAttribute('aria-label', 'Face-down card'); });
  await wait(reduced.matches ? 200 : 650);
  const times = reduced.matches ? 1 : 7;
  for (let t = 0; t < times; t++) {
    if (mine !== round) return;
    slots = shuffled(slots); layout(); tone(300 + t * 40, 0, .08);
    await wait(reduced.matches ? 100 : 370);
  }
  if (mine !== round) return;
  phase = 'pick'; action.hidden = true; say('Pumili ng isang card!');
  cards.forEach(el => { el.disabled = false; el.classList.add('pickable'); });
}
async function pick(chosen) {
  if (phase !== 'pick') return;
  phase = 'opening'; const mine = round;
  const prize = drawPrize(state.cards);
  const others = shuffled(state.cards.filter((_, i) => i !== prize));
  cards.forEach(el => { el.disabled = true; el.classList.remove('pickable'); });
  const card = state.cards[prize], won = typeOf(card) === 'money';
  setFace(chosen, card); chosen.classList.add('chosen'); chosen.classList.remove('down');
  chosen.setAttribute('aria-label', 'Your card: ' + nameOf(card));
  if (won) {
    say(`Maligayang Pasko! 🎄 Nakuha mo ang ${peso(card.amount)}!`, true);
    [523, 659, 784, 1047].forEach((f, i) => tone(f, i * .13, .3));
    confetti();
  } else {
    say(typeOf(card) === 'next' ? 'Try next year! 🎄 Maligayang Pasko!' : 'Bleh! 😝 Wala! Maligayang Pasko!', true);
    [392, 330, 262].forEach((f, i) => tone(f, i * .22, .3));
  }
  await wait(1400);
  if (mine !== round) return;
  cards.filter(el => el !== chosen).forEach((el, i) => {
    setFace(el, others[i]); el.setAttribute('aria-label', nameOf(others[i]));
    el.classList.add('dim'); el.classList.remove('down');
  });
  await wait(600);
  if (mine !== round) return;
  phase = 'done'; action.textContent = 'Play again'; action.hidden = false; action.disabled = false;
}
action.onclick = () => phase === 'done' ? newRound() : shuffle();

/* ---------- confetti ---------- */
const canvas = $('confetti'), ctx = canvas.getContext('2d');
let frame;
function stopConfetti() { cancelAnimationFrame(frame); ctx.clearRect(0, 0, canvas.width, canvas.height); }
function confetti() {
  if (reduced.matches) return;
  stopConfetti();
  canvas.width = innerWidth; canvas.height = innerHeight;
  const bits = Array.from({length: 130}, (_, i) => ({
    x: Math.random() * canvas.width, y: -Math.random() * canvas.height * .6,
    v: 2 + Math.random() * 4, d: Math.random() * 2 - 1, s: 5 + Math.random() * 6,
    c: ['#c99a2e', '#a81d2d', '#2b9d68', '#ffffff'][i % 4]
  }));
  const start = performance.now();
  (function draw(now) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (now - start > 3000) return;
    for (const b of bits) { b.y += b.v; b.x += b.d; ctx.fillStyle = b.c; ctx.fillRect(b.x, b.y, b.s, b.s * .6); }
    frame = requestAnimationFrame(draw);
  })(start);
}

/* ---------- settings ---------- */
const dialog = $('setup'), rows = $('rows');
let draft = [], firstTime = !configured;
const parseChance = s => /^(\d{1,3}(\.\d{0,2})?|\.\d{1,2})$/.test(s) ? Math.round(parseFloat(s) * 100) : NaN;
const parseAmount = s => /^\d{1,7}(\.\d{1,2})?$/.test(s) ? parseFloat(s) : NaN;
const pct = bp => (bp / 100).toFixed(2).replace(/\.?0+$/, '') + '%';

function openSettings() {
  draft = state.cards.map(c => ({type: typeOf(c), amount: String(c.amount), chance: String(c.chance / 100)}));
  $('pin').value = state.pin;
  $('setupTitle').textContent = firstTime ? 'Set up your cards' : 'Settings';
  $('save').textContent = firstTime ? 'Start' : 'Save';
  $('cancel').hidden = firstTime;
  $('exitFull').hidden = !state.full;
  renderRows();
  dialog.showModal();
}
function renderRows() {
  [...$('counts').children].forEach(b => b.setAttribute('aria-pressed', +b.textContent === draft.length));
  rows.textContent = '';
  draft.forEach((c, i) => {
    const row = document.createElement('div');
    row.className = 'row';
    row.innerHTML = `<span>${i + 1}</span>
      <div class="prize"><select aria-label="Card ${i + 1} type">
        <option value="money">Money</option><option value="next">Try next year</option><option value="meme">Meme face</option>
      </select><input inputmode="decimal" aria-label="Card ${i + 1} amount in pesos"></div>
      <input inputmode="decimal" aria-label="Card ${i + 1} chance in percent">
      <button type="button" class="rest">Give remainder</button>`;
    const [amount, chance] = row.querySelectorAll('input');
    amount.value = c.amount; chance.value = c.chance;
    const type = row.querySelector('select');
    type.value = c.type; amount.hidden = c.type !== 'money';
    type.onchange = () => { c.type = type.value; amount.hidden = c.type !== 'money'; total(); };
    amount.oninput = () => { c.amount = amount.value.trim().replace(/,/g, ''); total(); };
    chance.oninput = () => { c.chance = chance.value.trim().replace(',', '.'); total(); };
    row.querySelector('button').onclick = () => {
      const others = draft.reduce((s, d, j) => j === i ? s : s + (parseChance(d.chance) || 0), 0);
      c.chance = String(Math.max(0, 10000 - others) / 100);
      chance.value = c.chance; total();
    };
    rows.append(row);
  });
  total();
}
function total() {
  let sum = 0, bad = false;
  [...rows.children].forEach((row, i) => {
    const [a, p] = row.querySelectorAll('input');
    const badA = draft[i].type === 'money' && Number.isNaN(parseAmount(draft[i].amount)), ch = parseChance(draft[i].chance);
    a.classList.toggle('invalid', badA);
    p.classList.toggle('invalid', Number.isNaN(ch));
    bad = bad || badA || Number.isNaN(ch);
    sum += ch || 0;
  });
  const diff = 10000 - sum, pinOk = /^(\d{4,6})?$/.test($('pin').value);
  const kind = diff === 0 && !bad ? 'ok' : diff < 0 || bad ? 'bad' : '';
  $('total').textContent = `Total: ${pct(sum)} · ` + (bad ? 'Check the boxes in red' :
    diff > 0 ? `Remaining: ${pct(diff)}` : diff < 0 ? `Over by ${pct(-diff)}` : 'Ready ✓') +
    (pinOk ? '' : ' · PIN needs 4 to 6 digits');
  $('total').className = kind;
  $('bar').className = kind;
  $('bar').style.width = Math.min(100, sum / 100) + '%';
  $('save').disabled = !(diff === 0 && !bad && pinOk);
}
[2,4,6,8,10].forEach(n => {
  const b = document.createElement('button');
  b.type = 'button'; b.textContent = n;
  b.onclick = () => {
    while (draft.length < n) draft.push({type: 'money', amount: '20', chance: '0'});
    draft.length = n; renderRows();
  };
  $('counts').append(b);
});
$('pin').oninput = total;
$('split').onclick = () => {
  const base = Math.floor(10000 / draft.length), extra = 10000 % draft.length;
  draft.forEach((c, i) => c.chance = String((base + (i < extra ? 1 : 0)) / 100));
  renderRows();
};
$('reset').onclick = () => {
  if (!confirm('Reset the cards and PIN to the defaults? You still need to save.')) return;
  draft = DEFAULT_CARDS.map(c => ({type: typeOf(c), amount: String(c.amount), chance: String(c.chance / 100)}));
  $('pin').value = ''; renderRows();
};
$('cancel').onclick = () => dialog.close();
dialog.oncancel = e => { if (firstTime) e.preventDefault(); };
dialog.addEventListener('close', () => { if (firstTime) openSettings(); });
$('form').onsubmit = e => {
  e.preventDefault(); total();
  if ($('save').disabled) return;
  state.cards = draft.map(c => ({type: c.type, amount: c.type === 'money' ? parseAmount(c.amount) : 0, chance: parseChance(c.chance)}));
  state.pin = $('pin').value;
  persist(); firstTime = false; dialog.close(); newRound();
};

/* ---------- opening settings, PIN, long press ---------- */
function requestSettings() {
  if (dialog.open || $('pinBox').open) return;
  if (!state.pin) return openSettings();
  $('pinTry').value = ''; $('pinError').textContent = '';
  $('pinBox').showModal();
}
$('settingsBtn').onclick = requestSettings;
$('pinCancel').onclick = () => $('pinBox').close();
$('pinForm').onsubmit = e => {
  e.preventDefault();
  if ($('pinTry').value !== state.pin) { $('pinError').textContent = 'Wrong PIN'; $('pinTry').value = ''; return; }
  $('pinBox').close(); openSettings();
};
const title = $('title');
let press;
title.addEventListener('pointerdown', () => { clearTimeout(press); press = setTimeout(requestSettings, 3000); });
['pointerup', 'pointerleave', 'pointercancel'].forEach(t => title.addEventListener(t, () => clearTimeout(press)));
title.addEventListener('contextmenu', e => e.preventDefault());

applyLook();
newRound();
if (firstTime) openSettings();
