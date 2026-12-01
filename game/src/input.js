// Mouse + keyboard input. Pointer positions are mapped to the fixed
// 1280x720 logical field; clicks and key actions are queued for main.js.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;
export const ACTION_SLEEP = 8;

export function createInput(canvas) {
  const clicks = [];
  let actions = 0;
  let toolKey = -1;
  let pointer = null;

  function toLogical(e) {
    const r = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / r.width) * 1280,
      y: ((e.clientY - r.top) / r.height) * 720,
    };
  }

  canvas.addEventListener('pointermove', (e) => { pointer = toLogical(e); });
  canvas.addEventListener('pointerdown', (e) => {
    pointer = toLogical(e);
    clicks.push(pointer);
    actions |= ACTION_CONFIRM;
  });
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (e.code === 'Enter') actions |= ACTION_CONFIRM;
    else if (e.code === 'Space') { actions |= ACTION_SLEEP; e.preventDefault(); }
    else if (e.code === 'Escape' || e.code === 'KeyP') actions |= ACTION_PAUSE;
    else if (e.code === 'KeyM') actions |= ACTION_MUTE;
    else if (e.code === 'Digit1') toolKey = 0;
    else if (e.code === 'Digit2') toolKey = 1;
    else if (e.code === 'Digit3') toolKey = 2;
    else if (e.code === 'Digit4') toolKey = 3;
  });

  return {
    pointer: () => pointer,
    takeClicks: () => clicks.splice(0, clicks.length),
    takeActions: () => { const a = actions; actions = 0; return a; },
    takeToolKey: () => { const t = toolKey; toolKey = -1; return t; },
  };
}
