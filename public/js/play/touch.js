// Touch controls for iPad and phone: a joystick in the bottom left corner and
// a big action button (the same as E) in the bottom right corner. Shown only on
// screens you touch. The scenes read ctx.stick ({x, y}, each -1..1) in update().

export function isTouchDevice() {
  return Boolean(
    (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) ||
      'ontouchstart' in window ||
      navigator.maxTouchPoints > 0
  );
}

// Builds the controls inside wrap. Returns a way to remove them.
export function createTouchControls(wrap, ctx) {
  ctx.stick = { x: 0, y: 0 };
  if (!isTouchDevice()) return () => {};

  wrap.classList.add('touch');
  wrap.insertAdjacentHTML(
    'beforeend',
    `<div class="touch-stick" id="touch-stick" aria-hidden="true"><div class="touch-knob"></div></div>
     <button type="button" class="touch-action" id="touch-action" aria-label="Do it (E)">E</button>`
  );
  const base = wrap.querySelector('#touch-stick');
  const knob = base.querySelector('.touch-knob');
  const action = wrap.querySelector('#touch-action');

  // The joystick: put the finger on it and pull. The further out, the more it counts,
  // but a small pull in the middle does nothing, so the player does not drift.
  let finger = null;
  const reset = () => {
    finger = null;
    ctx.stick.x = 0;
    ctx.stick.y = 0;
    knob.style.transform = '';
    base.classList.remove('active');
  };
  const move = (e) => {
    const r = base.getBoundingClientRect();
    const radius = r.width / 2;
    let dx = e.clientX - (r.left + radius);
    let dy = e.clientY - (r.top + radius);
    const length = Math.hypot(dx, dy);
    if (length > radius) {
      dx = (dx / length) * radius;
      dy = (dy / length) * radius;
    }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    const dead = radius * 0.2;
    if (length < dead) {
      ctx.stick.x = 0;
      ctx.stick.y = 0;
    } else {
      ctx.stick.x = dx / radius;
      ctx.stick.y = dy / radius;
    }
  };
  base.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    finger = e.pointerId;
    base.setPointerCapture?.(e.pointerId);
    base.classList.add('active');
    move(e);
  });
  base.addEventListener('pointermove', (e) => {
    if (e.pointerId === finger) move(e);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    base.addEventListener(type, (e) => {
      if (e.pointerId === finger) reset();
    });
  }

  // The action button does what the button at the bottom says (talk, read, use, travel).
  action.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    action.classList.add('pressed');
    if (!ctx.ui.isOpen()) ctx.ui.doPrompt();
  });
  for (const type of ['pointerup', 'pointercancel', 'pointerleave']) {
    action.addEventListener(type, () => action.classList.remove('pressed'));
  }

  // Hidden while a window is open, and the player stops.
  const toggle = (open) => {
    if (open) reset();
    wrap.classList.toggle('touch-hidden', open);
  };
  toggle(ctx.ui.isOpen());
  const stop = ctx.ui.onToggle(toggle);
  const onBlur = () => reset();
  window.addEventListener('blur', onBlur);

  return () => {
    stop();
    window.removeEventListener('blur', onBlur);
    reset();
    base.remove();
    action.remove();
    wrap.classList.remove('touch', 'touch-hidden');
  };
}
