// Spike: proves sign-up, admin, row-level security and the draw before any UI exists. Needs a reset DB.
import { createClient } from '@supabase/supabase-js';
import { SUPABASE_URL, SUPABASE_KEY } from '../src/config.js';
import { nameToEmail, pinToPassword } from '../src/auth.js';

const invite = process.env.SANTA_INVITE;
if (!invite) {
  console.error('Set SANTA_INVITE to the invite code you stored in public.game.');
  process.exit(2);
}

let failures = 0;
function check(label, ok, detail = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? `  (${detail})` : ''}`);
  if (!ok) failures++;
}

// A rejection only counts if it fails for the expected reason.
function rejects(label, r, pattern) {
  check(label, Boolean(r.error) && pattern.test(r.error.message), r.error?.message ?? 'no error');
}

function client() {
  return createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function signUp(name, pin = '1234') {
  const sb = client();
  const { data, error } = await sb.auth.signUp({
    email: await nameToEmail(name),
    password: pinToPassword(pin),
  });
  const ok = !error && Boolean(data.session);
  check(`sign up ${name}`, ok, error?.message ?? (data.session ? '' : 'no session: is "Confirm email" off?'));
  if (!ok) process.exit(1);
  return { name, sb, id: data.user.id };
}

const run = Date.now().toString(36);
const players = [];
for (const x of ['A', 'B', 'C', 'D']) players.push(await signUp(`Spike ${run} ${x}`));
const [admin, bob] = players;


let r = await admin.sb.rpc('join_game', { p_name: admin.name, p_invite: 'wrong-code' });
rejects('wrong invite code is rejected', r, /wrong invite code/);

for (const p of players) {
  r = await p.sb.rpc('join_game', { p_name: p.name, p_invite: invite });
  check(`${p.name} joins`, !r.error, r.error?.message);
  p.row = r.data;
  // Only the very first joiner of an empty game is made admin; anything else means leftover data.
  if (p === admin && r.data?.is_admin === false) {
    console.error('Players already exist: run supabase/reset.sql first.');
    process.exit(1);
  }
}
const outsider = await signUp(`Spike ${run} Outsider`);
r = await outsider.sb.from('players').select('user_id');
check('a login without joining cannot read players', !r.error && r.data?.length === 0, r.error?.message ?? `${r.data?.length} rows`);

check('first joiner is admin', players[0].row?.is_admin === true);
check('later joiners are not admin', players.slice(1).every((p) => p.row?.is_admin === false));

r = await bob.sb.from('players').update({ is_admin: true }).eq('user_id', bob.id).select();
rejects('player cannot make themselves admin', r, /permission denied/);

r = await bob.sb.from('players').update({ age: 42 }).eq('user_id', bob.id).select();
check('player can set own age', !r.error && r.data?.[0]?.age === 42, r.error?.message);

r = await bob.sb.from('players').update({ age: 1 }).eq('user_id', admin.id).select();
check("player cannot change someone else's age", !r.error && r.data?.length === 0, r.error?.message);

r = await bob.sb.from('game').select('*');
check('invite code is not readable', Boolean(r.error) || r.data?.length === 0, r.error?.message);

r = await bob.sb.rpc('lock_and_draw');
rejects('non-admin cannot lock', r, /only the admin/);

r = await bob.sb.from('assignments').select('*');
check('no matches before the draw', !r.error && r.data?.length === 0, r.error?.message);

r = await admin.sb.rpc('lock_and_draw');
check('admin locks and draws', !r.error, r.error?.message);

r = await admin.sb.rpc('lock_and_draw');
rejects('second draw is rejected', r, /already locked/);

r = await bob.sb.rpc('game_state');
check('game_state reports locked', r.data?.locked === true, r.error?.message);

const late = await signUp(`Spike ${run} E`);
r = await late.sb.rpc('join_game', { p_name: late.name, p_invite: invite });
rejects('joining after lock is rejected', r, /group is locked/);

const next = new Map();
for (const p of players) {
  r = await p.sb.from('assignments').select('*');
  const rows = r.data ?? [];
  check(
    `${p.name} sees exactly their own match`,
    !r.error && rows.length === 1 && rows[0].giver === p.id && rows[0].receiver !== p.id,
    r.error?.message ?? `${rows.length} rows`,
  );
  if (rows.length === 1) next.set(p.id, rows[0].receiver);
}
let cur = admin.id;
const seen = new Set();
for (let i = 0; i < players.length; i++) {
  seen.add(cur);
  cur = next.get(cur);
}
check('matches form one cycle through everyone', cur === admin.id && seen.size === players.length);

const relog = client();
r = await relog.auth.signInWithPassword({
  email: await nameToEmail(`  ${admin.name.toUpperCase()} `),
  password: pinToPassword('1234'),
});
check('log back in with name (any case) + PIN', !r.error, r.error?.message);

r = await client().auth.signInWithPassword({
  email: await nameToEmail(admin.name),
  password: pinToPassword('9999'),
});
rejects('wrong PIN is rejected', r, /Invalid login credentials/);

console.log(failures ? `\n${failures} check(s) failed` : '\nAll checks passed');
process.exit(failures ? 1 : 0);
