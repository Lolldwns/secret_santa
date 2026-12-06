// Profile: Santa's Age Verification Questionnaire, a yes/no interview that bisects to the player's age.
import './profile/profile.css';
import * as q from './profile/questionnaire.js';
import { createElfWriter } from '../elf.js';

export async function render(root, ctx) {
  root.innerHTML = `
    <main class="card profile">
      <header>
        <h1>Age verification</h1>
        <p class="note" data-intro></p>
      </header>
      <section class="stack" data-stage="ask">
        <p class="small muted" data-progress></p>
        <h2 class="profile-question" tabindex="-1" aria-live="polite"></h2>
        <div class="actions" data-answers></div>
        <button type="button" class="btn-ghost" data-back>Previous question</button>
      </section>
      <section class="stack" data-stage="confirm" hidden>
        <p class="muted">Based on your answers, our records indicate you are</p>
        <p class="profile-age" tabindex="-1"><span data-age></span> <span class="muted">years old</span></p>
        <p class="note" data-ownership></p>
        <div class="actions">
          <button type="button" data-save>Save age</button>
          <button type="button" class="btn-outline" data-restart>Start over</button>
        </div>
      </section>
      <p class="error" role="alert"></p>
    </main>`;

  const $ = (sel) => root.querySelector(sel);
  const ask = $('[data-stage="ask"]');
  const confirm = $('[data-stage="confirm"]');
  const heading = $('.profile-question');
  const answers = $('[data-answers]');
  const back = $('[data-back]');
  const save = $('[data-save]');
  const error = $('.error');

  const elf = createElfWriter();
  elf.write($('[data-intro]'), "Before we start, the almighty Loll needs to just make sure you're old enough to participate. This will only take a few seconds.");

  let state = q.start();
  let question = null;

  function show() {
    error.textContent = '';
    const done = q.isDone(state);
    ask.hidden = done;
    confirm.hidden = !done;
    if (done) {
      $('[data-age]').textContent = String(state.lo);
      $('.profile-age').focus();
      elf.write($('[data-ownership]'), 'This information now belongs to the almighty Loll, and unfortunately no longer belongs to you.');
      return;
    }
    question = q.nextQuestion(state);
    $('[data-progress]').textContent =
      `Question ${state.asked + 1} · approximately ${q.questionsLeft(state)} remaining`;
    heading.textContent = question.text;
    // Restart the fade so a repeated-looking question still reads as new.
    heading.classList.remove('profile-enter');
    void heading.offsetWidth;
    heading.classList.add('profile-enter');

    // Yes and No swap sides at random: both look equally reasonable, which is the problem.
    const yes = button('Yes', true);
    const no = button('No', false);
    answers.replaceChildren(...(Math.random() < 0.5 ? [yes, no] : [no, yes]));
    back.disabled = state.asked === 0;
    if (state.asked > 0) heading.focus();
  }

  function button(label, value) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn-outline';
    b.textContent = label;
    b.addEventListener('click', () => {
      // The intro has done its job once they've answered; it doesn't come back with Previous.
      $('[data-intro]').hidden = true;
      state = q.answer(state, question, value);
      show();
    });
    return b;
  }

  back.addEventListener('click', () => {
    state = q.undo(state);
    show();
  });

  $('[data-restart]').addEventListener('click', () => {
    state = q.start();
    show();
    heading.focus();
  });

  save.addEventListener('click', async () => {
    save.disabled = true;
    try {
      await ctx.api.setAge(state.lo);
      await ctx.refresh();
    } catch (err) {
      error.textContent = `Santa's records could not be updated: ${err.message}`;
      save.disabled = false;
    }
  });

  show();
  return elf.stop;
}
