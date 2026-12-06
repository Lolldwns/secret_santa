// Placeholder: show who you're buying for. Owned by the reveal agent.
export async function render(root, ctx) {
  const match = await ctx.api.myMatch();
  root.innerHTML = `
    <main class="card">
      <h1>You are Secret Santa for…</h1>
      <p class="match"></p>
    </main>`;
  root.querySelector('.match').textContent = match ? match.name : 'Nobody?! Ask the admin.';
}
