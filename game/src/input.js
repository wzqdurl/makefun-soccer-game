// Keyboard and mouse input. Movement is WASD or the arrow keys; X passes (or
// tackles when defending), Z or Space shoots (hold to charge), Shift sprints,
// P pauses, M mutes, Enter starts and rematches. A mouse click on the pitch
// passes toward that spot when attacking, or tackles toward it when defending.

export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  const released = new Set();
  let click = null; // {x, y} in canvas pixels, consumed once
  let clickConsumed = true;

  function keyName(event) {
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    return key;
  }

  function onKeyDown(event) {
    const key = keyName(event);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) {
      event.preventDefault();
    }
    if (!event.repeat) pressed.add(key);
    keys.add(key);
  }

  function onKeyUp(event) {
    const key = keyName(event);
    if (keys.has(key)) released.add(key);
    keys.delete(key);
  }

  function onPointerDown(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    click = {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
    clickConsumed = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', onPointerDown);

  return {
    /** Movement vector from WASD / arrows, normalised. */
    moveVector() {
      let x = 0;
      let y = 0;
      if (keys.has('a') || keys.has('ArrowLeft')) x -= 1;
      if (keys.has('d') || keys.has('ArrowRight')) x += 1;
      if (keys.has('w') || keys.has('ArrowUp')) y -= 1;
      if (keys.has('s') || keys.has('ArrowDown')) y += 1;
      const length = Math.hypot(x, y);
      if (length === 0) return { x: 0, y: 0 };
      return { x: x / length, y: y / length };
    },
    sprinting() {
      return keys.has('Shift');
    },
    /** True only on the frame the key went down. */
    wasPressed(name) {
      return pressed.has(name);
    },
    shootHeld() {
      return keys.has('z') || keys.has(' ');
    },
    /** True only on the frame the key came back up. */
    wasReleased(name) {
      return released.has(name);
    },
    /** A fresh pitch click, or null. Consumed on read. */
    takeClick() {
      if (!click || clickConsumed) return null;
      clickConsumed = true;
      return click;
    },
    /** Call once per frame after the game has read the input. */
    endFrame() {
      pressed.clear();
      released.clear();
    },
  };
}
