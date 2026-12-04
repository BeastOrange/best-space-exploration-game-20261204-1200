// Keyboard and mouse input controller for Starlight Cartographer.

/** Create an input state tracker attached to `canvas` and `window`. */
export function createInput(canvas, handlers = {}) {
  const held = new Set();
  const clicks = [];

  function onKeyDown(e) {
    if (handlers.onInteract) handlers.onInteract();
    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
      e.preventDefault();
    }
    if (!e.repeat) {
      if (code === 'KeyE' && handlers.onScan) handlers.onScan();
      if (code === 'KeyF' && handlers.onDock) handlers.onDock();
      if (code === 'KeyP' && handlers.onPause) handlers.onPause();
      if (code === 'KeyR' && handlers.onRestart) handlers.onRestart();
      if (code === 'KeyM' && handlers.onMute) handlers.onMute();
    }
    held.add(code);
  }

  function onKeyUp(e) {
    held.delete(e.code);
  }

  function onBlur() {
    held.clear();
  }

  function onCanvasClick(e) {
    if (handlers.onInteract) handlers.onInteract();
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / Math.max(1, rect.width);
    const scaleY = canvas.height / Math.max(1, rect.height);
    clicks.push({
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    });
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousedown', onCanvasClick);

  return {
    getThrustVector() {
      let x = 0;
      let y = 0;
      if (held.has('KeyA') || held.has('ArrowLeft')) x -= 1;
      if (held.has('KeyD') || held.has('ArrowRight')) x += 1;
      if (held.has('KeyW') || held.has('ArrowUp')) y -= 1;
      if (held.has('KeyS') || held.has('ArrowDown')) y += 1;
      const len = Math.hypot(x, y);
      return len > 0 ? { x: x / len, y: y / len } : { x: 0, y: 0 };
    },
    consumeClicks() {
      return clicks.splice(0, clicks.length);
    },
    destroy() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      canvas.removeEventListener('mousedown', onCanvasClick);
    },
  };
}
