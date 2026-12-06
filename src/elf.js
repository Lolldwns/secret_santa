// Writes a note from "Elf" into a box one character at a time, like a live chat. Shared by all screens.
import './elf.css';
const CHAR_MS = 28;

export function createElfWriter() {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const timers = new Map();

  function write(el, text) {
    clearInterval(timers.get(el));
    const quoted = `“${text}”`;
    const label = Object.assign(document.createElement('strong'), { textContent: 'Elf: ' });
    const typed = Object.assign(document.createElement('span'), { className: 'elf-typed' });
    // Screen readers get the whole note once instead of a stream of fragments.
    typed.setAttribute('aria-hidden', 'true');
    const spoken = Object.assign(document.createElement('span'), { className: 'visually-hidden', textContent: quoted });
    el.replaceChildren(label, typed, spoken);
    if (reduced) {
      typed.textContent = quoted;
      return;
    }
    let i = 0;
    typed.classList.add('typing');
    timers.set(el, setInterval(() => {
      typed.textContent = quoted.slice(0, ++i);
      if (i >= quoted.length) {
        clearInterval(timers.get(el));
        typed.classList.remove('typing');
      }
    }, CHAR_MS));
  }

  return { write, stop: () => timers.forEach((t) => clearInterval(t)) };
}
