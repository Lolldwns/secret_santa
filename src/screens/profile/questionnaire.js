// Age questionnaire logic: a bisection over 0–150 dressed up as yes/no questions. DOM-free so it can be checked exhaustively.
export const MIN_AGE = 0;
export const MAX_AGE = 150;

function ordinal(n) {
  const tens = n % 100;
  if (tens >= 11 && tens <= 13) return `${n}th`;
  return `${n}${{ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] ?? 'th'}`;
}

// Half the phrasings mean "yes = younger", so the player has to actually read each one.
const PHRASINGS = [
  { yesMeansAtLeast: true, text: (n) => `Are you ${n} or older?` },
  { yesMeansAtLeast: false, text: (n) => `Are you younger than ${n}?` },
  { yesMeansAtLeast: true, text: (n) => `Have you, at any point, celebrated your ${ordinal(n)} birthday?` },
  { yesMeansAtLeast: false, text: (n) => `Is ${n} a number you have yet to reach?` },
  { yesMeansAtLeast: true, text: (n) => `Would it be inaccurate to say you are under ${n}?` },
  { yesMeansAtLeast: false, text: (n) => `Have you completed fewer than ${n} trips around the sun?` },
];

export function start() {
  return { lo: MIN_AGE, hi: MAX_AGE, asked: 0, past: [] };
}

export function isDone(state) {
  return state.lo === state.hi;
}

// Upper midpoint guarantees progress: "yes" raises lo to mid (> lo), "no" lowers hi to mid - 1.
export function nextQuestion(state, random = Math.random) {
  const mid = Math.ceil((state.lo + state.hi) / 2);
  const phrasing = PHRASINGS[Math.floor(random() * PHRASINGS.length)];
  return { mid, yesMeansAtLeast: phrasing.yesMeansAtLeast, text: phrasing.text(mid) };
}

export function answer(state, question, yes) {
  const atLeast = yes === question.yesMeansAtLeast;
  const { lo, hi } = state;
  return {
    lo: atLeast ? question.mid : lo,
    hi: atLeast ? hi : question.mid - 1,
    asked: state.asked + 1,
    past: [...state.past, state],
  };
}

export function undo(state) {
  return state.past.at(-1) ?? state;
}

export function questionsLeft(state) {
  return Math.ceil(Math.log2(state.hi - state.lo + 1));
}
