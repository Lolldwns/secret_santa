// Placeholder: set your age. Owned by the profile agent; this is where the infuriating picker goes.
export async function render(root, ctx) {
  root.innerHTML = `
    <main class="card">
      <h1>How old are you?</h1>
      <form>
        <input name="age" type="number" min="0" max="150" required />
        <button>Save</button>
        <p class="error" role="alert"></p>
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
