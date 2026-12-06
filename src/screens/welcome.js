// Placeholder: sign up (name + PIN + join) or log back in. Owned by the welcome agent.
export async function render(root, ctx) {
  root.innerHTML = `
    <main class="card">
      <header>
        <h1>Secret Santa</h1>
        <p class="muted">Pick a name and a 4-digit PIN. You'll need both to come back.</p>
      </header>
      <form>
        <div class="field">
          <label for="name">Name</label>
          <input id="name" name="name" required maxlength="30" autocomplete="nickname" />
        </div>
        <div class="field">
          <label for="pin">PIN</label>
          <input id="pin" name="pin" required inputmode="numeric" pattern="\\d{4}" maxlength="4" />
        </div>
        <p class="error" role="alert"></p>
        <div class="actions">
          <button name="action" value="signup">Sign up</button>
          <button name="action" value="login" class="btn-outline">Log in</button>
        </div>
      </form>
    </main>`;
  const form = root.querySelector('form');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const { name, pin } = Object.fromEntries(new FormData(form));
    const action = e.submitter.value;
    try {
      if (action === 'signup') {
        const invite = ctx.invite();
        if (!invite) throw new Error('You need the invite link to sign up.');
        await ctx.api.signUp(name, pin);
        await ctx.api.join(name, invite);
      } else {
        await ctx.api.logIn(name, pin);
        // Covers someone whose sign-up worked but whose join failed (e.g. a mistyped invite link).
        if (!(await ctx.api.me()) && ctx.invite()) await ctx.api.join(name, ctx.invite());
      }
      await ctx.refresh();
    } catch (err) {
      root.querySelector('.error').textContent = err.message;
    }
  });
}
