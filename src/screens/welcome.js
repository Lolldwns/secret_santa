// Welcome: one Log in button that also signs up newcomers who arrived with the invite link.
import { mountPinPad } from './welcome/pinpad.js';
import { makeShy } from './welcome/shy.js';
import { createElfWriter } from './welcome/elf.js';
import './welcome/welcome.css';

const FESTIVE = /\b(santa|elf|jolly|holly|ivy|merry|noel|tinsel|snow\w*|reindeer|mistletoe|frost\w*|carol|star|bell|gift|present|sleigh|cracker)\b/i;

export async function render(root, ctx) {
  root.innerHTML = `
    <main class="card">
      <header>
        <h1>Secret Santa</h1>
        <p class="muted">Pick a name and a 4-digit PIN. You'll need both to come back.</p>
      </header>
      <form novalidate>
        <div class="field">
          <label for="name">Name</label>
          <input id="name" name="name" required maxlength="30" autocomplete="nickname" />
          <p class="muted small" id="name-policy" aria-live="polite"></p>
        </div>
        <div class="field">
          <label for="pin">PIN</label>
          <input id="pin" name="pin" type="password" readonly aria-describedby="pin-note" />
          <div class="pinpad" role="group" aria-label="PIN keypad"></div>
          <p class="muted small" id="pin-note">Please refrain from smashing your screen, no matter how frustrating this is!</p>
        </div>
        <p class="error" role="alert"></p>
        <div class="actions shy">
          <button>Log in</button>
        </div>
      </form>
    </main>`;
  const form = root.querySelector('form');
  const nameInput = form.querySelector('#name');
  const pinInput = form.querySelector('#pin');
  const policy = form.querySelector('#name-policy');
  const error = root.querySelector('.error');
  const submit = form.querySelector('.actions button');
  const elf = createElfWriter();
  // The name policy rejects exactly one attempt, then accepts anything.
  let policyEnforced = false;

  let reversed = false;
  function onNameInput() {
    // Any edit unlocks Log in, even one typed back to the original: returning players must keep their real name.
    submit.disabled = false;
    if (!policyEnforced || reversed) return;
    if (FESTIVE.test(nameInput.value)) {
      // Once the reversal lands it stays put under the name, in the alert style, replacing the original policy box.
      reversed = true;
      error.textContent = '';
      policy.className = 'error';
      elf.write(policy, "Hmm, he doesn't really like your name but he says you can come through because he pities you.");
    } else {
      policy.textContent = 'Any name is now acceptable, pending review.';
    }
  }
  nameInput.addEventListener('input', onNameInput);

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const { name, pin } = Object.fromEntries(new FormData(form));
    if (!name.trim()) return void (error.textContent = 'Name is required.');
    if (submit.disabled) return;
    if (!policyEnforced) {
      policyEnforced = true;
      submit.disabled = true;
      elf.write(error, FESTIVE.test(name)
        ? 'Names may not contain festive words. This is a professional environment.'
        : 'Uh oh… Just got off the phone with the almighty Loll, he says names must now contain at least one festive word (e.g. Jolly, Tinsel).');
      return;
    }
    // The input is read-only, so the browser won't validate it; check the length here.
    if (!/^\d{4}$/.test(pin)) return void (error.textContent = 'PIN must be exactly 4 digits.');
    error.textContent = '';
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
      error.textContent = err.message;
    }
  });

  const stops = [
    mountPinPad(form.querySelector('.pinpad'), pinInput),
    makeShy(submit),
    () => nameInput.removeEventListener('input', onNameInput),
    elf.stop,
  ];
  return () => stops.forEach((stop) => stop());
}
