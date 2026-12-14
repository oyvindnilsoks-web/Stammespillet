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
    `<div class="touch-zone" id="touch-zone" aria-hidden="true"><div class="touch-stick" id="touch-stick"><div class="touch-knob"></div></div></div>
     <button type="button" class="touch-action" id="touch-action" aria-label="Do it (E)">E</button>`
  );
  const zone = wrap.querySelector('#touch-zone');
  const base = zone.querySelector('#touch-stick');
  const knob = base.querySelector('.touch-knob');
  const action = wrap.querySelector('#touch-action');

  // Safari on iPad and iPhone scrolls the page when a finger drags up or down,
  // and then takes the finger away from the joystick. Stop that on the controls.
  const noScroll = (e) => {
    if (e.cancelable) e.preventDefault();
  };
  for (const el of [zone, action]) {
    el.addEventListener('touchstart', noScroll, { passive: false });
    el.addEventListener('touchmove', noScroll, { passive: false });
  }

  // The joystick: put a finger anywhere in the bottom left corner, and the stick
  // comes to the finger. Pull in any direction to walk there. A tiny pull in the
  // middle does nothing, so the player does not drift.
  let finger = null;
  let centre = null;
  const reset = () => {
    finger = null;
    centre = null;
    ctx.stick.x = 0;
    ctx.stick.y = 0;
    knob.style.transform = '';
    base.style.left = '';
    base.style.top = '';
    base.classList.remove('active');
  };
  const radius = () => base.offsetWidth / 2;
  const move = (e) => {
    const r = radius();
    let dx = e.clientX - centre.x;
    let dy = e.clientY - centre.y;
    const length = Math.hypot(dx, dy);
    if (length > r) {
      dx = (dx / length) * r;
      dy = (dy / length) * r;
    }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    if (length < r * 0.18) {
      ctx.stick.x = 0;
      ctx.stick.y = 0;
    } else {
      // Only the direction counts: the player walks at full speed.
      ctx.stick.x = dx / Math.hypot(dx, dy);
      ctx.stick.y = dy / Math.hypot(dx, dy);
    }
  };
  zone.addEventListener('pointerdown', (e) => {
    if (finger !== null) return;
    e.preventDefault();
    finger = e.pointerId;
    zone.setPointerCapture?.(e.pointerId);
    // The stick moves to where the finger is, but stays inside the corner.
    const z = zone.getBoundingClientRect();
    const r = radius();
    const x = Math.min(Math.max(e.clientX - z.left, r), z.width - r);
    const y = Math.min(Math.max(e.clientY - z.top, r), z.height - r);
    base.style.left = `${x - r}px`;
    base.style.top = `${y - r}px`;
    centre = { x: z.left + x, y: z.top + y };
    base.classList.add('active');
    move(e);
  });
  zone.addEventListener('pointermove', (e) => {
    if (e.pointerId === finger) move(e);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    zone.addEventListener(type, (e) => {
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
    zone.remove();
    action.remove();
    wrap.classList.remove('touch', 'touch-hidden');
  };
}
