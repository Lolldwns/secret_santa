// Welcome: one Log in button that also signs up newcomers who arrived with the invite link.
import { startSnow } from './welcome/snow.js';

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
          <button>Log in</button>
        </div>
      </form>
    </main>`;
  const form = root.querySelector('form');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const { name, pin } = Object.fromEntries(new FormData(form));
    const invite = ctx.invite();
    try {
      try {
        await ctx.api.logIn(name, pin);
      } catch (loginErr) {
        // No account yet: with an invite, create one; without, the login error is the right answer.
        if (!invite) throw loginErr;
        try {
          await ctx.api.signUp(name, pin);
        } catch (signUpErr) {
          // Name exists, so the PIN was wrong: say that, not "name taken". Other failures surface as-is.
          throw /taken/i.test(signUpErr.message) ? loginErr : signUpErr;
        }
      }
      // Covers new players and anyone whose earlier join failed (e.g. a mistyped invite link).
      if (!(await ctx.api.me()) && invite) await ctx.api.join(name, invite);
      await ctx.refresh();
    } catch (err) {
      root.querySelector('.error').textContent = err.message;
    }
  });
  return startSnow(root);
}
