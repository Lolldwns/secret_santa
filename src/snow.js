// ASCII snowfall on a canvas behind every screen; flakes scatter away from the pointer.
import './snow.css';

const GLYPHS = ['*', '+', '.', '*', 'x'];
const PUSH_RADIUS = 90;

export function startSnow(host) {
  const canvas = document.createElement('canvas');
  canvas.className = 'snow';
  canvas.setAttribute('aria-hidden', 'true');
  host.prepend(canvas);

  const g = canvas.getContext('2d');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Read the token so the snow follows the theme rather than a hard-coded colour.
  const tokens = getComputedStyle(document.documentElement);
  const colour = tokens.getPropertyValue('--stone-400').trim();
  const font = tokens.getPropertyValue('--font-mono').trim();
  const pointer = { x: -1e4, y: -1e4 };
  let flakes = [];
  let frame = 0;

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    canvas.width = innerWidth * dpr;
    canvas.height = innerHeight * dpr;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    // Density scales with area so phones aren't buried and big screens aren't bare (owner asked for +20%).
    const count = Math.round((innerWidth * innerHeight) / (reduced ? 25000 : 10000));
    flakes = Array.from({ length: count }, () => makeFlake(Math.random() * innerHeight));
  }

  function makeFlake(y) {
    const size = 10 + Math.random() * 10;
    return {
      x: Math.random() * innerWidth,
      y,
      vx: 0,
      vy: 0,
      fall: (0.3 + Math.random() * 0.7) * (reduced ? 0.4 : 1) * (size / 14),
      size,
      phase: Math.random() * Math.PI * 2,
      glyph: GLYPHS[Math.floor(Math.random() * GLYPHS.length)],
    };
  }

  function tick(t) {
    g.clearRect(0, 0, innerWidth, innerHeight);
    g.fillStyle = colour;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (const f of flakes) {
      const dx = f.x - pointer.x;
      const dy = f.y - pointer.y;
      const dist = Math.hypot(dx, dy);
      if (dist < PUSH_RADIUS && dist > 0.1) {
        const force = (1 - dist / PUSH_RADIUS) * 1.2;
        f.vx += (dx / dist) * force;
        f.vy += (dy / dist) * force;
      }
      f.vx *= 0.92;
      f.vy *= 0.92;
      f.x += f.vx + Math.sin(t / 1500 + f.phase) * 0.3;
      f.y += f.vy + f.fall;
      if (f.y > innerHeight + 20) Object.assign(f, makeFlake(-20));
      if (f.x < -20) f.x = innerWidth + 20;
      if (f.x > innerWidth + 20) f.x = -20;
      g.font = `${f.size}px ${font}`;
      g.fillText(f.glyph, f.x, f.y);
    }
    frame = requestAnimationFrame(tick);
  }

  function onMove(e) {
    pointer.x = e.clientX;
    pointer.y = e.clientY;
  }
  function onLeave() {
    pointer.x = pointer.y = -1e4;
  }
  // A lifted finger leaves its last position behind; clear it so flakes don't keep dodging nothing.
  function onUp(e) {
    if (e.pointerType !== 'mouse') onLeave();
  }

  resize();
  addEventListener('resize', resize);
  addEventListener('pointermove', onMove);
  addEventListener('pointerdown', onMove);
  addEventListener('pointerup', onUp);
  document.addEventListener('pointerleave', onLeave);
  frame = requestAnimationFrame(tick);

  return () => {
    cancelAnimationFrame(frame);
    removeEventListener('resize', resize);
    removeEventListener('pointermove', onMove);
    removeEventListener('pointerdown', onMove);
    removeEventListener('pointerup', onUp);
    document.removeEventListener('pointerleave', onLeave);
    canvas.remove();
  };
}
