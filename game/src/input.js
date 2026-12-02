// Keyboard and mouse, reduced to one small state the world reads each step.
// Arrow keys / A D steer, Space or a click launches and restarts, M mutes,
// P pauses. The mouse steers the paddle when it moved most recently.

export function makeInput(canvas) {
  const keys = new Set();
  const state = {
    dir: 0,
    mouseX: null,
    mouseUsed: false,
    launchPressed: false,
    restartPressed: false,
    mutePressed: false,
    pausePressed: false,
  };
  const isSteer = (code) => code === 'ArrowLeft' || code === 'KeyA' || code === 'ArrowRight' || code === 'KeyD';
  window.addEventListener('keydown', (event) => {
    if (isSteer(event.code) || event.code === 'Space') event.preventDefault();
    if (!event.repeat) {
      if (event.code === 'Space') state.launchPressed = true;
      if (event.code === 'KeyR') state.restartPressed = true;
      if (event.code === 'KeyM') state.mutePressed = true;
      if (event.code === 'KeyP') state.pausePressed = true;
    }
    keys.add(event.code);
    if (isSteer(event.code)) state.mouseUsed = false;
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
  });
  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    state.mouseX = ((event.clientX - rect.left) / rect.width) * canvas.width;
    state.mouseUsed = true;
  });
  canvas.addEventListener('mousedown', () => {
    state.launchPressed = true;
  });
  const read = () => {
    const left = keys.has('ArrowLeft') || keys.has('KeyA');
    const right = keys.has('ArrowRight') || keys.has('KeyD');
    state.dir = left && !right ? -1 : right && !left ? 1 : 0;
    return state;
  };
  // One-shot presses are consumed by the caller after each read.
  const consume = () => {
    state.launchPressed = false;
    state.restartPressed = false;
    state.mutePressed = false;
    state.pausePressed = false;
  };
  return { read, consume, state };
}
