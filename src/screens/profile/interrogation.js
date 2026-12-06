// Age interrogation logic: a binary search over 0–150 asked as deliberately awkward yes/no questions.
export const MIN_AGE = 0;
export const MAX_AGE = 150;

export function ordinal(n) {
  const suffixes = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (suffixes[(v - 20) % 10] || suffixes[v] || suffixes[0]);
}

// Each question asks "is the age above t?"; half the phrasings invert what "yes" means, which is the joke.
export const PHRASINGS = [
  { text: (t) => `Are you older than ${t}?`, yesMeansOlder: true },
  { text: (t) => `Are you ${t} or younger?`, yesMeansOlder: false },
  { text: (t) => `Would it be inaccurate to describe you as ${t} or under?`, yesMeansOlder: true },
  { text: (t) => `Has your ${ordinal(t + 1)} birthday already taken place?`, yesMeansOlder: true },
  { text: (t) => `Is it fair to say you have not yet reached ${t + 1}?`, yesMeansOlder: false },
  { text: (t) => `If a colleague described you as "over ${t}", would you be obliged to agree?`, yesMeansOlder: true },
  { text: (t) => `Can you confirm you are not older than ${t}?`, yesMeansOlder: false },
];

export const ANSWER_PAIRS = [
  ['Yes', 'No'],
  ['Correct', 'Incorrect'],
  ['Affirmative', 'Negative'],
  ["I'm afraid so", 'Thankfully not'],
  ['That is accurate', 'That is not accurate'],
];

export const QUESTION_COUNT = Math.ceil(Math.log2(MAX_AGE - MIN_AGE + 1));

export const start = () => ({ lo: MIN_AGE, hi: MAX_AGE });

export const threshold = ({ lo, hi }) => Math.floor((lo + hi) / 2);

export const isDone = ({ lo, hi }) => lo === hi;

export function answer(range, phrasing, saidYes) {
  const t = threshold(range);
  const older = saidYes === phrasing.yesMeansOlder;
  return older ? { lo: t + 1, hi: range.hi } : { lo: range.lo, hi: t };
}
