// Router: works out which screen the player should see from their state, then renders it.
import './theme.css';
import { api as realApi } from './api.js';
import { createMockApi } from './mockApi.js';
import { install as installEggs } from './eggs.js';
import { startSnow } from './snow.js';
import * as welcome from './screens/welcome.js';
import * as profile from './screens/profile.js';
import * as lobby from './screens/lobby.js';
import * as reveal from './screens/reveal.js';

const params = new URLSearchParams(location.search);
const mock = params.get('mock');
const api = mock ? createMockApi(mock) : realApi;

// The invite code arrives as #invite=… (never sent to a server); keep it, then tidy the URL.
const hashInvite = new URLSearchParams(location.hash.slice(1)).get('invite');
if (hashInvite) {
  localStorage.setItem('invite', hashInvite);
  history.replaceState(null, '', location.pathname + location.search);
}

const root = document.getElementById('app');
let cleanup = null;

async function pickScreen() {
  if (!(await api.session())) return welcome;
  const me = await api.me();
  if (!me) return welcome;
  if ((await api.gameState()).locked) return reveal;
  if (me.age == null) return profile;
  return lobby;
}

async function refresh() {
  if (typeof cleanup === 'function') cleanup();
  const screen = await pickScreen();
  root.replaceChildren();
  cleanup = await screen.render(root, ctx);
}

const ctx = {
  api,
  refresh,
  invite: () => localStorage.getItem('invite'),
  mock: Boolean(mock),
};

// Snow lives outside #app so it keeps falling, uninterrupted, as screens change.
startSnow(document.body);
installEggs(ctx);
refresh().catch((err) => {
  root.textContent = `Santa's sleigh crashed: ${err.message}`;
});
