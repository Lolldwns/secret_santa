// On-screen PIN pad whose digits reshuffle after every press, writing into a read-only input.

function shuffled() {
  const d = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
  for (let i = d.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [d[i], d[j]] = [d[j], d[i]];
  }
  return d;
}

export function mountPinPad(pad, input) {
  // Relabel the same buttons rather than rebuild them, so keyboard focus survives a shuffle.
  const digits = Array.from({ length: 10 }, () => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn-outline';
    return b;
  });
  const clear = Object.assign(document.createElement('button'), { type: 'button', className: 'btn-ghost', textContent: 'Clear' });
  const del = Object.assign(document.createElement('button'), { type: 'button', className: 'btn-ghost', textContent: 'Delete' });
  pad.append(...digits.slice(0, 9), clear, digits[9], del);

  function shuffle() {
    shuffled().forEach((d, i) => (digits[i].textContent = d));
    pad.classList.remove('shuffled');
    void pad.offsetWidth; // restart the fade on every press
    pad.classList.add('shuffled');
  }

  function onClick(e) {
    const b = e.target.closest('button');
    if (!b) return;
    if (b === clear) input.value = '';
    else if (b === del) input.value = input.value.slice(0, -1);
    else if (input.value.length < 4) {
      input.value += b.textContent;
      shuffle();
    }
  }

  pad.addEventListener('click', onClick);
  shuffle();
  return () => pad.removeEventListener('click', onClick);
}
