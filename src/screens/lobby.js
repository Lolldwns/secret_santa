// Lobby: who has joined, a readiness bar that loses its nerve, elf grievances, and the admin's lock button.
import './lobby/lobby.css';

const POLL_MS = 4000;
const PROGRESS_MS = 1800;
const TICKER_MS = 4500;
const DODGES = 2;

const STATUSES = [
  'Counting reindeer',
  'Untangling fairy lights',
  'Re-counting reindeer',
  'Consulting the naughty list',
  'Reticulating sleigh bells',
  'Awaiting sign-off from Legal',
  'Re-wrapping a suspiciously shaped gift',
];

const SETBACKS = [
  'Rudolph has called in sick',
  'An elf found a typo in the list',
  'Tinsel shortage reported',
  'Chimney access denied',
];

const GRIEVANCES = [
  'Workshop floor: wrapping paper is 40% sellotape by weight.',
  'Logistics: sleigh still running on last year’s firmware.',
  'HR: elf morale steady at “fine”.',
  'Facilities: the North Pole is, once again, cold.',
  'Union rep: please stop calling it “elf-service”.',
  'Quality: every gift passed inspection. We did not inspect them.',
  'Comms: nobody read the memo about the memo.',
  'Reindeer ops: Comet requests a lane change. Denied.',
  'Finance: the coal budget is under review.',
  'IT: have you tried turning Christmas off and on again?',
];

const DODGE_LINES = ['Lock group & draw', 'Are you sure?', 'Really sure?'];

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
    <main class="card">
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
      <div class="lobby-ticker small">
        <span class="badge">Elf comms</span>
        <span class="lobby-ticker-text"></span>
      </div>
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
  let progress = 12;
  function stepProgress() {
    let label;
    if (progress > 40 && Math.random() < 0.3) {
      progress = Math.max(5, progress - (10 + Math.floor(Math.random() * 25)));
      label = pick(SETBACKS);
    } else {
      progress = Math.min(99, progress + 3 + Math.floor(Math.random() * 12));
      label = progress === 99 ? 'Almost there' : pick(STATUSES);
    }
    fill.style.width = `${progress}%`;
    track.setAttribute('aria-valuenow', String(progress));
    value.textContent = `${progress}%`;
    status.textContent = label;
  }
  stepProgress();
  timers.push(setInterval(stepProgress, PROGRESS_MS));

  const tickerText = root.querySelector('.lobby-ticker-text');
  let grievance = Math.floor(Math.random() * GRIEVANCES.length);
  let swapTimer;
  tickerText.textContent = GRIEVANCES[grievance];
  function nextGrievance() {
    grievance = (grievance + 1) % GRIEVANCES.length;
    tickerText.classList.add('is-swapping');
    swapTimer = setTimeout(() => {
      tickerText.textContent = GRIEVANCES[grievance];
      tickerText.classList.remove('is-swapping');
    }, 150);
  }
  timers.push(setInterval(nextGrievance, TICKER_MS));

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
    clearTimeout(swapTimer);
    listeners.abort();
  };
}
