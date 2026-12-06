// Placeholder: who has joined, plus the admin's lock button. Owned by the lobby agent.
const POLL_MS = 4000;

export async function render(root, ctx) {
  const me = await ctx.api.me();
  root.innerHTML = `
    <main class="card">
      <header>
        <h1>Waiting for the elves…</h1>
        <p class="muted">The draw happens once everyone's in.</p>
      </header>
      <ul class="players list"></ul>
      <p class="error" role="alert"></p>
      ${me.is_admin ? '<button class="lock">Lock group &amp; draw</button>' : ''}
    </main>`;

  async function update() {
    if ((await ctx.api.gameState()).locked) return ctx.refresh();
    const players = await ctx.api.players();
    root.querySelector('.players').replaceChildren(
      ...players.map((p) => Object.assign(document.createElement('li'), { textContent: p.name })),
    );
  }

  root.querySelector('.lock')?.addEventListener('click', async () => {
    try {
      await ctx.api.lockAndDraw();
      await ctx.refresh();
    } catch (err) {
      root.querySelector('.error').textContent = err.message;
    }
  });

  await update();
  const showError = (err) => { root.querySelector('.error').textContent = `Lost signal to the North Pole: ${err.message}`; };
  const timer = setInterval(() => update().catch(showError), POLL_MS);
  return () => clearInterval(timer);
}
