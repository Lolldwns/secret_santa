// Placeholder: set your age. Owned by the profile agent; this is where the infuriating picker goes.
export async function render(root, ctx) {
  root.innerHTML = `
    <main class="card">
      <header>
        <h1>How old are you?</h1>
        <p class="muted">For Santa's records. He's very thorough.</p>
      </header>
      <form>
        <div class="field">
          <label for="age">Age</label>
          <input id="age" name="age" type="number" min="0" max="150" required />
        </div>
        <p class="error" role="alert"></p>
        <button>Save</button>
      </form>
    </main>`;
  const form = root.querySelector('form');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await ctx.api.setAge(Number(new FormData(form).get('age')));
      await ctx.refresh();
    } catch (err) {
      root.querySelector('.error').textContent = err.message;
    }
  });
}
