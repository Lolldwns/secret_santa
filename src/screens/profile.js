// Profile: Santa won't take an age on trust, so he deduces it through a short, awkwardly worded interrogation.
import './profile/profile.css';
import * as q from './profile/interrogation.js';

const pick = (list) => list[Math.floor(Math.random() * list.length)];

export async function render(root, ctx) {
  root.innerHTML = `
    <main class="card pq">
      <header>
        <h1>How old are you?</h1>
        <p class="muted">Santa does not accept self-reported ages. Please answer a few routine questions.</p>
      </header>
      <section class="pq-body" aria-live="polite"></section>
      <p class="error" role="alert"></p>
    </main>`;
  const body = root.querySelector('.pq-body');
  const error = root.querySelector('.error');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let timer = null;
  let range = q.start();
  let history = [];

  function button(label, className, onClick) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    if (className) b.className = className;
    b.addEventListener('click', onClick);
    return b;
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    node.className = className;
    node.textContent = text;
    return node;
  }

  function showQuestion() {
    const phrasing = pick(q.PHRASINGS);
    const [yes, no] = pick(q.ANSWER_PAIRS);
    const reply = (saidYes) => {
      history.push(range);
      range = q.answer(range, phrasing, saidYes);
      if (q.isDone(range)) consultRecords();
      else showQuestion();
    };

    const question = el('p', 'pq-question', phrasing.text(q.threshold(range)));
    question.tabIndex = -1;
    // Neither answer is styled as the default and they swap sides at random, so muscle memory is no help.
    const answers = [button(yes, 'btn-outline', () => reply(true)), button(no, 'btn-outline', () => reply(false))];
    if (Math.random() < 0.5) answers.reverse();
    const actions = el('div', 'actions', '');
    actions.append(...answers);

    const back = button('Back', 'btn-ghost', () => {
      range = history.pop();
      showQuestion();
    });
    back.disabled = history.length === 0;
    const footer = el('div', 'pq-footer', '');
    footer.append(back, el('span', 'small muted', 'Answers are final, except when they are not.'));

    body.replaceChildren(
      el('p', 'small muted', `Question ${history.length + 1} of approximately ${q.QUESTION_COUNT}`),
      question,
      actions,
      footer,
    );
    question.focus();
  }

  function consultRecords() {
    body.replaceChildren(el('p', 'muted pq-consulting', 'Cross-referencing your answers…'));
    timer = setTimeout(showResult, reduceMotion ? 300 : 900);
  }

  function showResult() {
    const age = range.lo;
    const figure = el('p', 'pq-age', String(age));
    figure.tabIndex = -1;
    const restart = button('Start over', 'btn-outline', () => {
      range = q.start();
      history = [];
      error.textContent = '';
      showQuestion();
    });
    const save = button('Save age', '', async () => {
      // Guaranteed by the search, but the database is the real check and this is the last line before it.
      if (!Number.isInteger(age) || age < q.MIN_AGE || age > q.MAX_AGE) {
        error.textContent = `Santa has deduced an impossible age (${age}). Please start over.`;
        return;
      }
      save.disabled = restart.disabled = true;
      error.textContent = '';
      try {
        await ctx.api.setAge(age);
        await ctx.refresh();
      } catch (err) {
        error.textContent = err.message;
        save.disabled = restart.disabled = false;
      }
    });
    const actions = el('div', 'actions', '');
    actions.append(restart, save);

    body.replaceChildren(
      el('p', 'small muted', 'Based on your answers, our records show you are'),
      figure,
      el('p', 'small muted', 'Please check this carefully. Santa will not.'),
      actions,
    );
    figure.focus();
  }

  showQuestion();
  return () => clearTimeout(timer);
}
