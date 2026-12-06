// Reveal: scratch the wrapping off (or delegate it) to see who you're buying for.
import './reveal/reveal.css';
import { createElfWriter } from '../elf.js';

const CLEAR_TARGET = 0.55;
const BRUSH_PX = 44;
const CONFETTI_COUNT = 48;
const CONFETTI_MS = 2200;
// Same evasive behaviour as the lobby's lock button: two dodges, then it gives in.
const DODGES = 2;
const GATE_LINES = ["Show me who I've got", 'Are you sure?', 'Really sure?'];
const THANKS = "Thank you for participating! Can't wait to see you lovely people!";

// Deadpan appraisal of the player's scratching, keyed by fraction cleared.
const REMARKS = [
  [CLEAR_TARGET, 'Unwrapped. Appraisal filed.'],
  [0.4, 'Nearly there. HR has been told.'],
  [0.2, 'Good technique. Noted for your appraisal.'],
  [0.02, 'Scratching detected.'],
  [0, 'Unwrapping progress'],
];

const MARKUP = `
  <main class="card reveal">
    <header>
      <h1>Your assignment is ready</h1>
      <p class="muted">Unwrap it at your own pace. Your pace is being measured.</p>
    </header>
    <section class="reveal-gate">
      <ul class="list reveal-players"></ul>
      <div class="reveal-gate-zone">
        <button type="button" class="reveal-gate-btn">Show me who I've got</button>
      </div>
      <p class="reveal-gate-hint muted small"></p>
    </section>
    <div class="reveal-stage stack" hidden>
    <p class="note reveal-thanks"></p>
    <div class="gift">
      <div class="gift-prize" aria-hidden="true">
        <p class="muted small">You are Secret Santa for</p>
        <p class="gift-name"></p>
        <p class="gift-age muted"></p>
      </div>
      <canvas class="gift-wrap" aria-hidden="true"></canvas>
    </div>
    <div>
      <div class="reveal-progress small muted"><span class="reveal-remark">Unwrapping progress</span><span class="reveal-pct">0%</span></div>
      <div class="reveal-meter"><span></span></div>
    </div>
    <p class="reveal-status small muted" role="status"></p>
    <div class="actions">
      <button type="button" class="btn-outline reveal-delegate">Unwrap it for me</button>
    </div>
    </div>
    <p class="error" role="alert"></p>
  </main>`;

export async function render(root, ctx) {
  root.innerHTML = MARKUP;
  const $ = (sel) => root.querySelector(sel);
  const listeners = new AbortController();
  const on = (el, type, fn) => el.addEventListener(type, fn, { signal: listeners.signal });
  let frame = 0;
  const elf = createElfWriter();
  const cleanup = () => {
    listeners.abort();
    cancelAnimationFrame(frame);
    elf.stop();
  };

  let match;
  let players;
  let me;
  try {
    [match, players, me] = await Promise.all([ctx.api.myMatch(), ctx.api.players(), ctx.api.me()]);
  } catch (err) {
    $('.reveal-gate').remove();
    $('.reveal-stage').hidden = false;
    $('.gift').remove();
    $('.error').textContent = `The present is stuck in customs: ${err.message}`;
    const retry = $('.reveal-delegate');
    retry.textContent = 'Try again';
    on(retry, 'click', () => ctx.refresh());
    return cleanup;
  }

  // The lobby's list stays on screen above the gate, so everyone can see who's in the draw.
  $('.reveal-players').replaceChildren(...players.map((p) => playerRow(p, me)));

  // Names and ages come from other players: textContent only.
  if (match) {
    $('.gift-name').textContent = match.name;
    $('.gift-age').textContent = match.age == null ? 'Age undisclosed' : `Age ${match.age}`;
  } else {
    $('.gift-name').textContent = 'Nobody';
    $('.gift-age').textContent = 'This is either a bug or a statement. Please ask the admin.';
  }

  const tokens = getComputedStyle(document.documentElement);
  const token = (name) => tokens.getPropertyValue(name).trim();
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const canvas = $('.gift-wrap');
  const g = canvas.getContext('2d', { willReadFrequently: true });
  const dpr = window.devicePixelRatio || 1;
  let W = 0;
  let H = 0;
  // Sized only once the present is on screen: a hidden canvas measures 0 × 0.
  function paintPresent() {
    ({ width: W, height: H } = canvas.getBoundingClientRect());
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    g.scale(dpr, dpr);
    paintWrapping(g, W, H, token);
  }

  // The gate: a button that dodges twice before letting them see the present.
  const gateBtn = $('.reveal-gate-btn');
  const gateZone = $('.reveal-gate-zone');
  const gateHint = $('.reveal-gate-hint');
  let dodges = 0;
  // Driven by click attempts too, so touch and keyboard users get the joke and the third attempt lands.
  function dodge() {
    dodges += 1;
    const room = Math.max(0, gateZone.clientWidth - gateBtn.offsetWidth);
    const x = dodges === 1 ? room : Math.round(room * 0.4);
    gateBtn.style.transform = `translateX(${x}px)`;
    gateBtn.textContent = GATE_LINES[dodges];
    gateHint.textContent = dodges === 1 ? 'The button is shy. Try again.' : 'One more time, with conviction.';
  }
  on(gateBtn, 'pointerenter', (e) => {
    if (e.pointerType === 'mouse' && dodges < DODGES) dodge();
  });
  on(gateBtn, 'click', () => {
    if (dodges < DODGES) return dodge();
    $('.reveal-gate').remove();
    $('.reveal-stage').hidden = false;
    paintPresent();
  });

  let open = false;
  let scratching = false;
  let last = null;
  let moves = 0;

  function showProgress(fraction, note) {
    const pct = Math.min(100, Math.round((fraction / CLEAR_TARGET) * 100));
    $('.reveal-pct').textContent = note ? `${pct}% (${note})` : `${pct}%`;
    $('.reveal-meter > span').style.width = `${pct}%`;
    $('.reveal-remark').textContent = REMARKS.find(([min]) => fraction >= min)[1];
  }

  function measure() {
    const { data } = g.getImageData(0, 0, canvas.width, canvas.height);
    const step = 4 * 16;
    let clear = 0;
    let total = 0;
    for (let i = 3; i < data.length; i += step) {
      total += 1;
      if (data[i] === 0) clear += 1;
    }
    const fraction = clear / total;
    if (fraction >= CLEAR_TARGET) unwrap();
    else showProgress(fraction);
  }

  function point(e) {
    const rect = canvas.getBoundingClientRect();
    return { x: ((e.clientX - rect.left) * W) / rect.width, y: ((e.clientY - rect.top) * H) / rect.height };
  }

  function scratch(from, to) {
    g.globalCompositeOperation = 'destination-out';
    g.lineCap = 'round';
    g.lineWidth = BRUSH_PX;
    g.beginPath();
    g.moveTo(from.x, from.y);
    g.lineTo(to.x + 0.01, to.y);
    g.stroke();
  }

  on(canvas, 'pointerdown', (e) => {
    if (open) return;
    e.preventDefault();
    canvas.setPointerCapture(e.pointerId);
    scratching = true;
    last = point(e);
    scratch(last, last);
  });
  on(canvas, 'pointermove', (e) => {
    if (!scratching || open) return;
    const next = point(e);
    scratch(last, next);
    last = next;
    moves += 1;
    if (moves % 6 === 0) measure();
  });
  const stop = () => {
    if (!scratching) return;
    scratching = false;
    if (!open) measure();
  };
  on(canvas, 'pointerup', stop);
  on(canvas, 'pointercancel', stop);

  on($('.reveal-delegate'), 'click', () => unwrap('delegated'));

  function unwrap(note) {
    if (open) return;
    open = true;
    showProgress(CLEAR_TARGET, note);
    $('.gift').classList.add('is-open');
    $('.gift-prize').removeAttribute('aria-hidden');
    $('.reveal-delegate').disabled = true;
    $('.reveal-delegate').textContent = 'Already unwrapped';
    $('.reveal h1').textContent = 'Assignment confirmed';
    $('header .muted').textContent = match
      ? 'Budget, taste and discretion remain your responsibility.'
      : 'No celebration has been budgeted for this outcome.';
    $('.reveal-status').textContent = match
      ? `Unwrapping complete: you are buying for ${match.name}. If you have Loll, the budget is £500.`
      : 'Unwrapping complete. The box was empty.';
    elf.write($('.reveal-thanks'), THANKS);
    if (match && !reducedMotion) celebrate();
  }

  function celebrate() {
    const card = $('.reveal');
    const gift = $('.gift');
    const layer = document.createElement('canvas');
    layer.className = 'confetti';
    layer.setAttribute('aria-hidden', 'true');
    const box = card.getBoundingClientRect();
    const from = gift.getBoundingClientRect();
    layer.width = Math.round(box.width * dpr);
    layer.height = Math.round(box.height * dpr);
    card.append(layer);
    const c = layer.getContext('2d');
    c.scale(dpr, dpr);

    const colours = ['--stone-300', '--stone-400', '--stone-600', '--stone-800'].map(token);
    const originX = from.left - box.left + from.width / 2;
    // Burst from the top edge so the paper doesn't land on the name.
    const originY = from.top - box.top + 12;
    const bits = Array.from({ length: CONFETTI_COUNT }, (_, i) => ({
      x: originX,
      y: originY,
      vx: (Math.random() - 0.5) * 7,
      vy: -3 - Math.random() * 5,
      spin: (Math.random() - 0.5) * 0.3,
      angle: Math.random() * Math.PI,
      size: 4 + Math.random() * 4,
      colour: colours[i % colours.length],
    }));

    const start = performance.now();
    const tick = (now) => {
      const t = now - start;
      c.clearRect(0, 0, box.width, box.height);
      c.globalAlpha = Math.max(0, 1 - t / CONFETTI_MS);
      for (const b of bits) {
        b.vy += 0.18;
        b.x += b.vx;
        b.y += b.vy;
        b.angle += b.spin;
        c.save();
        c.translate(b.x, b.y);
        c.rotate(b.angle);
        c.fillStyle = b.colour;
        c.fillRect(-b.size / 2, -b.size / 4, b.size, b.size / 2);
        c.restore();
      }
      if (t < CONFETTI_MS) frame = requestAnimationFrame(tick);
      else layer.remove();
    };
    frame = requestAnimationFrame(tick);
  }

  return cleanup;
}

function playerRow(p, me) {
  const li = document.createElement('li');
  li.append(Object.assign(document.createElement('span'), { className: 'reveal-player-name', textContent: p.name }));
  if (p.user_id === me?.user_id) li.append(Object.assign(document.createElement('span'), { className: 'badge', textContent: 'You' }));
  if (p.is_admin) li.append(Object.assign(document.createElement('span'), { className: 'badge', textContent: 'Admin' }));
  return li;
}

// Corporate gift wrap: striped paper, a ribbon, and a label nobody reads.
function paintWrapping(g, w, h, token) {
  g.fillStyle = token('--stone-800');
  g.fillRect(0, 0, w, h);

  g.strokeStyle = token('--stone-700');
  g.lineWidth = 8;
  for (let x = -h; x < w; x += 22) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x + h, h);
    g.stroke();
  }

  g.fillStyle = token('--stone-300');
  g.fillRect(w / 2 - 9, 0, 18, h);
  g.fillRect(0, h / 2 - 9, w, 18);

  const labelW = 140;
  const labelH = 36;
  g.fillStyle = token('--card');
  g.beginPath();
  g.roundRect(w / 2 - labelW / 2, h / 2 - labelH / 2, labelW, labelH, 6);
  g.fill();

  const font = token('--font');
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = token('--stone-800');
  g.font = `500 12px ${font}`;
  g.fillText('Scratch to unwrap', w / 2, h / 2);
}
