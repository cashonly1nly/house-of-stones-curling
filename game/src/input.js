// Keyboard + mouse input, translated into game intents for main.js.
// Mouse position is reported in canvas coordinates regardless of the
// canvas's displayed size.
import { W, H } from './config.js';

export function attachInput(canvas, handlers) {
  const toCanvas = (ev) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (ev.clientX - rect.left) * (W / rect.width),
      y: (ev.clientY - rect.top) * (H / rect.height),
    };
  };

  canvas.addEventListener('mousemove', (ev) => handlers.onAim(toCanvas(ev)));
  canvas.addEventListener('mousedown', (ev) => {
    ev.preventDefault();
    handlers.onPress(toCanvas(ev));
  });
  window.addEventListener('mouseup', () => handlers.onRelease());
  canvas.addEventListener('touchstart', (ev) => {
    ev.preventDefault();
    const t = ev.touches[0];
    handlers.onAim(toCanvas(t));
    handlers.onPress(toCanvas(t));
  }, { passive: false });
  canvas.addEventListener('touchmove', (ev) => {
    ev.preventDefault();
    handlers.onAim(toCanvas(ev.touches[0]));
  }, { passive: false });
  canvas.addEventListener('touchend', (ev) => {
    ev.preventDefault();
    handlers.onRelease();
  }, { passive: false });

  const held = new Set();
  window.addEventListener('keydown', (ev) => {
    const key = ev.key.toLowerCase();
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) ev.preventDefault();
    if (ev.repeat) { held.add(key); return; }
    held.add(key);
    handlers.onKeyDown(key, held);
  });
  window.addEventListener('keyup', (ev) => {
    const key = ev.key.toLowerCase();
    held.delete(key);
    handlers.onKeyUp(key, held);
  });
  window.addEventListener('blur', () => { held.clear(); handlers.onBlur(); });
  return { held };
}
