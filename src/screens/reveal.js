// Placeholder: show who you're buying for. Owned by the reveal agent.
export async function render(root, ctx) {
  const match = await ctx.api.myMatch();
  root.innerHTML = `
    <main class="card">
      <header>
        <p class="muted">You are Secret Santa for</p>
        <h1 class="match"></h1>
      </header>
    </main>`;
  root.querySelector('.match').textContent = match ? match.name : 'Nobody?! Ask the admin.';
}
