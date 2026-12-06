// Lobby: who has joined, a readiness bar that loses its nerve, and the admin's lock button.
import './lobby/lobby.css';

const POLL_MS = 4000;
// Slow enough to read each line and see which way the bar moved.
const PROGRESS_MS = 3500;
const DODGES = 2;

const STATUSES = [
  'Pies eaten by Neesh',
  'Undellable factor increase for Hywel',
  'Toilets blocked by James and Theo',
  'Biscuits James has eaten and blamed on someone else',
  "Inches of hair on Jack's head",
  "Percent of Myles's life spent under 2500m altitude",
  'Hours slept by Hywel',
  'Food eaten by Hywel',
  'Times where literally what would we have done without Charlie',
];const SETBACKS = [
  'Pouches of baccy lost by Theo',
  "Sainsbury's Adi can go to",
  'Airport lounges Charlie has been to and not told us about',
  'Moo-off wins against Hywel',
  'Conversations where Theo is listening to me and not the phone jammed against his ear',
  'Beds slept in by the boys',
  'Times Sylve has failed to utterly amaze me',
  "Times Neesh's Xmas meals have failed to utterly amaze me",
];const DODGE_LINES = ['Lock group & draw', 'Are you sure?', 'Really sure?'];

function friendlyLockError(message) {
  if (/at least 3 players/i.test(message)) {
    return 'Santa’s legal team requires at least three participants. Invite more friends, then try again.';
  }
  if (/already locked/i.test(message)) return 'Too late: someone already drew names.';
  return `The draw failed: ${message}`;
}

const pick = (list) => list[Math.floor(Math.random() * list.length)];

export async function render(root, ctx) {
  const me = await ctx.api.me();
  root.innerHTML = `
    <main class="card lobby">
      <header>
        <h1>Waiting for the elves…</h1>
        <p class="muted">The draw happens once everyone's in.</p>
      </header>
      <section class="lobby-progress">
        <div class="lobby-progress-head small">
          <span class="lobby-status muted"></span>
          <span class="lobby-progress-value"></span>
        </div>
        <div class="lobby-track" role="progressbar" aria-label="Festive readiness" aria-valuemin="0" aria-valuemax="100">
          <div class="lobby-fill"></div>
        </div>
      </section>
      <ul class="players list lobby-players"></ul>
      <p class="error" role="alert"></p>
      ${me.is_admin ? `
        <div class="lobby-lock-zone">
          <button class="lock lobby-lock" type="button">Lock group &amp; draw</button>
          <p class="lobby-lock-hint muted small"></p>
        </div>` : ''}
    </main>`;

  const errorEl = root.querySelector('.error');
  const timers = [];
  const listeners = new AbortController();
  let stopped = false;

  // Readiness creeps towards 99%, never 100%, and occasionally loses its nerve.
  const fill = root.querySelector('.lobby-fill');
  const track = root.querySelector('.lobby-track');
  const status = root.querySelector('.lobby-status');
  const value = root.querySelector('.lobby-progress-value');
  const section = root.querySelector('.lobby-progress');
  let progress = 12;
  function stepProgress() {
    let label;
    const before = progress;
    if (progress > 40 && Math.random() < 0.3) {
      progress = Math.max(5, progress - (10 + Math.floor(Math.random() * 25)));
      label = pick(SETBACKS);
    } else {
      progress = Math.min(99, progress + 3 + Math.floor(Math.random() * 12));
      label = progress === 99 ? 'Almost there' : pick(STATUSES);
    }
    fill.style.width = `${progress}%`;
    track.setAttribute('aria-valuenow', String(progress));
    // Show the change, not the total, so each line reads as the reason for the jump.
    const delta = progress - before;
    section.classList.toggle('is-falling', delta < 0);
    value.textContent = delta < 0 ? `▼ −${-delta}%` : `▲ +${delta}%`;
    status.textContent = label;
  }
  stepProgress();
  timers.push(setInterval(stepProgress, PROGRESS_MS));

  function playerRow(p) {
    const li = document.createElement('li');
    const name = document.createElement('span');
    name.className = 'lobby-name';
    name.textContent = p.name;
    li.append(name);
    if (p.user_id === me.user_id) li.append(Object.assign(document.createElement('span'), { className: 'badge', textContent: 'You' }));
    if (p.is_admin) li.append(Object.assign(document.createElement('span'), { className: 'badge', textContent: 'Admin' }));
    return li;
  }

  async function update() {
    if ((await ctx.api.gameState()).locked) {
      if (!stopped) await ctx.refresh();
      return;
    }
    const players = await ctx.api.players();
    if (!stopped) root.querySelector('.players').replaceChildren(...players.map(playerRow));
  }

  const lock = root.querySelector('.lock');
  if (lock) {
    const zone = root.querySelector('.lobby-lock-zone');
    const hint = root.querySelector('.lobby-lock-hint');
    let dodges = 0;

    // Dodging is driven by click attempts too, so touch and keyboard users get the same joke and
    // the third attempt always lands.
    function dodge() {
      dodges += 1;
      const room = Math.max(0, zone.clientWidth - lock.offsetWidth);
      const x = dodges === 1 ? room : Math.round(room * 0.4);
      lock.style.transform = `translateX(${x}px)`;
      lock.textContent = DODGE_LINES[dodges];
      hint.textContent = dodges === 1 ? 'The button is shy. Try again.' : 'One more time, with conviction.';
    }

    lock.addEventListener('pointerenter', (e) => {
      if (e.pointerType === 'mouse' && dodges < DODGES) dodge();
    }, { signal: listeners.signal });

    lock.addEventListener('click', async () => {
      if (dodges < DODGES) return dodge();
      errorEl.textContent = '';
      lock.disabled = true;
      lock.textContent = 'Drawing names…';
      hint.textContent = '';
      try {
        await ctx.api.lockAndDraw();
        if (!stopped) await ctx.refresh();
      } catch (err) {
        errorEl.textContent = friendlyLockError(err.message);
        lock.disabled = false;
        lock.textContent = DODGE_LINES[0];
      }
    }, { signal: listeners.signal });
  }

  await update();
  const showError = (err) => { errorEl.textContent = `Lost signal to the North Pole: ${err.message}`; };
  timers.push(setInterval(() => update().catch(showError), POLL_MS));

  return () => {
    stopped = true;
    timers.forEach((t) => clearInterval(t));
    listeners.abort();
  };
}
