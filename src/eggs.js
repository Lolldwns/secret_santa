// Global easter eggs: listen-only handlers on document, so no screen's input is ever blocked.
import './eggs/eggs.css';

const KONAMI = ['arrowup', 'arrowup', 'arrowdown', 'arrowdown', 'arrowleft', 'arrowright', 'arrowleft', 'arrowright', 'b', 'a'];
const TITLE_CLICKS = 10;
const CLICK_GAP_MS = 2000;
const GRINCH_MS = 10000;
const SNOW_MS = 8000;
const TOAST_MS = 4000;

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function install(ctx) {
  // Only arrows and letters are kept, so a typed PIN never lands in this buffer.
  let keys = [];
  const busy = new Set();

  const toastEl = Object.assign(document.createElement('div'), { className: 'egg-toast' });
  toastEl.setAttribute('role', 'status');
  document.body.append(toastEl);
  let toastTimer;
  function toast(text) {
    toastEl.textContent = text;
    toastEl.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('is-visible'), TOAST_MS);
  }

  // Runs an egg at most once at a time, so mashing the trigger can't stack effects.
  function once(name, fn) {
    if (busy.has(name)) return;
    busy.add(name);
    Promise.resolve(fn())
      .catch((err) => toast(`Something festive went wrong: ${err.message}`))
      .finally(() => busy.delete(name));
  }

  document.addEventListener('keydown', (e) => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const key = e.key.toLowerCase();
    if (!/^(arrow(up|down|left|right)|[a-z])$/.test(key)) return;
    keys = [...keys, key].slice(-KONAMI.length);
    const typed = keys.filter((k) => k.length === 1).join('');
    if (endsWith(keys, KONAMI)) once('snow', sidewaysSnow);
    else if (typed.endsWith('grinch')) once('grinch', grinch);
    else if (typed.endsWith('naughty')) once('list', checkList);
  });

  let clicks = 0;
  let lastClick = 0;
  document.addEventListener('click', (e) => {
    if (!e.target.closest?.('main h1')) return;
    const now = Date.now();
    clicks = now - lastClick > CLICK_GAP_MS ? 1 : clicks + 1;
    lastClick = now;
    if (clicks >= TITLE_CLICKS) {
      clicks = 0;
      once('note', santaNote);
    }
  });

  function sidewaysSnow() {
    toast('Wind advisory: snow is now falling sideways. This is expected behaviour.');
    const layer = Object.assign(document.createElement('div'), { className: 'egg-snow' });
    layer.setAttribute('aria-hidden', 'true');
    const still = reducedMotion();
    for (let i = 0; i < 40; i++) {
      const flake = Object.assign(document.createElement('span'), { textContent: still ? '—*' : '*' });
      flake.style.top = `${Math.random() * 100}%`;
      if (still) flake.style.left = `${Math.random() * 100}%`;
      else {
        flake.style.animationDuration = `${1.5 + Math.random() * 2.5}s`;
        flake.style.animationDelay = `${Math.random() * 3}s`;
      }
      layer.append(flake);
    }
    document.body.append(layer);
    return wait(SNOW_MS).then(() => layer.remove());
  }

  function grinch() {
    toast('The Grinch has borrowed the colour scheme. It will be returned in 10 seconds.');
    document.documentElement.classList.add('egg-grinch');
    return wait(GRINCH_MS).then(() => document.documentElement.classList.remove('egg-grinch'));
  }

  async function checkList() {
    toast('Checking the list…');
    await wait(1200);
    const me = (await ctx.api.session()) ? await ctx.api.me() : null;
    toast(me ? `${me.name}: Nice. Provisionally.` : "You're not on either list yet. Santa finds that suspicious.");
  }

  function santaNote() {
    const note = document.createElement('aside');
    note.className = 'card egg-note';
    note.innerHTML = `
      <header>
        <h2>A note from Santa</h2>
        <p class="muted">Please stop clicking the heading. It doesn't do anything. It never has.
          I've been watching, which is sort of my thing.</p>
      </header>
      <div class="actions"><button class="btn-outline">Noted</button></div>`;
    document.body.append(note);
    return new Promise((resolve) => {
      note.querySelector('button').addEventListener('click', () => {
        note.remove();
        resolve();
      });
    });
  }
}

function endsWith(list, tail) {
  return list.length >= tail.length && tail.every((k, i) => list[list.length - tail.length + i] === k);
}

function wait(ms) {
  return new Promise((r) => setTimeout(r, ms));
}
