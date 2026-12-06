// A button that sidesteps the mouse a few times before giving in. Touch and keyboard are never blocked.

const LABELS = ['Not yet', 'One moment', 'Fine. Log in'];

export function makeShy(button) {
  let dodges = 0;

  function onEnter(e) {
    // Mouse only: on touch, pointerenter fires just before the tap, so dodging would eat the tap.
    if (e.pointerType !== 'mouse' || dodges >= LABELS.length) return;
    button.classList.toggle('dodged');
    button.textContent = LABELS[dodges++];
  }

  button.addEventListener('pointerenter', onEnter);
  return () => button.removeEventListener('pointerenter', onEnter);
}
