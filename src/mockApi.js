// In-memory stand-in for api.js, so screens can be built without touching the shared database.
// Open the app with ?mock=<scenario>: new | joined | lobby | admin | locked.

const FRIENDS = ['Rudolph', 'Mrs Claus', 'Elf on the Shelf', 'The Grinch'];

export function createMockApi(scenario) {
  const players = FRIENDS.map((name, i) => ({ user_id: `u${i}`, name, age: 30 + i, is_admin: i === 0 && scenario !== 'admin' }));
  const me = { user_id: 'me', name: 'You', age: 25, is_admin: scenario === 'admin' };
  let signedIn = scenario !== 'new';
  let joined = ['lobby', 'admin', 'locked'].includes(scenario);
  let locked = scenario === 'locked';
  if (scenario === 'joined') me.age = null;
  if (joined) players.push(me);

  const wait = () => new Promise((r) => setTimeout(r, 300));

  return {
    async session() { return signedIn ? { userId: 'me' } : null; },
    async signUp(name) { await wait(); signedIn = true; me.name = name; },
    async logIn(name, pin) { await wait(); if (pin !== '1234') throw new Error('Wrong name or PIN.'); signedIn = true; me.name = name; },
    async logOut() { signedIn = false; },
    async join(name) { await wait(); me.name = name; me.age = null; joined = true; players.push(me); return me; },
    async me() { return joined ? me : null; },
    async setAge(age) { await wait(); me.age = age; },
    async players() { return players.map((p) => ({ ...p })); },
    async gameState() { return { locked }; },
    async lockAndDraw() {
      await wait();
      if (!me.is_admin) throw new Error('only the admin can lock the group');
      if (locked) throw new Error('group is already locked');
      locked = true;
    },
    async myMatch() { return locked ? { name: 'The Grinch', age: 53 } : null; },
  };
}
