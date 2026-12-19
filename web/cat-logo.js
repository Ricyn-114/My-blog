(() => {
  const logo = document.querySelector('.cat-logo');
  if (!logo) return;

  const ears = logo.querySelectorAll('.cat-ear');
  const gaze = logo.querySelector('.cat-gaze');
  const eyes = logo.querySelector('.cat-eyes');
  const head = gaze.ownerSVGElement;
  const [left, right] = eyes.querySelectorAll('ellipse');
  const center = new DOMPoint(
    (left.cx.baseVal.value + right.cx.baseVal.value) / 2,
    (left.cy.baseVal.value + right.cy.baseVal.value) / 2
  );
  const motion = matchMedia('(prefers-reduced-motion: no-preference)');
  let timer;
  let blink;
  let hovering = false;
  let origin;
  let targetX = 0;
  let targetY = 0;
  let frame;

  function scheduleBlink() {
    clearTimeout(timer);
    if (!motion.matches || !document.hasFocus() || document.hidden || hovering) return;
    timer = setTimeout(() => {
      closeEyes(false);
      scheduleBlink();
    }, 4500 + Math.random() * 6500);
  }

  function closeEyes(reply) {
    blink?.cancel();
    blink = eyes.animate([
      { transform: 'scale(1)' },
      { transform: 'scale(1.22, .21)', offset: reply ? .2 : .4 },
      { transform: 'scale(1.22, .21)', offset: reply ? .64 : .5 },
      { transform: 'scale(1)' }
    ], { duration: reply ? 340 : 165, easing: 'ease-in-out' });
  }

  function twitch() {
    if (!motion.matches) return;
    ears.forEach((ear, i) => {
      if (ear.getAnimations().length) return;
      const angle = i ? 6 : -6;
      ear.animate([
        { transform: 'rotate(0deg)' },
        { transform: `rotate(${angle}deg)` },
        { transform: `rotate(${-angle / 3}deg)` },
        { transform: 'rotate(0deg)' }
      ], { duration: 240, delay: i * 35, easing: 'ease-out' });
    });
  }

  function endHover() {
    hovering = false;
    scheduleBlink();
  }

  function lookAway() {
    cancelAnimationFrame(frame);
    frame = undefined;
    targetX = targetY = 0;
    gaze.classList.remove('is-looking');
    gaze.style.removeProperty('transform');
  }

  function look() {
    frame = undefined;
    gaze.classList.add('is-looking');
    gaze.style.transform = `translate(${targetX}px, ${targetY}px)`;
  }

  function notice(event) {
    if (event.pointerType === 'touch' || !motion.matches || !document.hasFocus()) return;

    // The sticky header stays put. Measure the head, never the moving eyes.
    if (!origin) {
      const matrix = head.getScreenCTM();
      if (!matrix) return;
      const point = center.matrixTransform(matrix);
      const angle = Math.atan2(matrix.b, matrix.a);
      origin = { x: point.x, y: point.y, cos: Math.cos(angle), sin: Math.sin(angle) };
    }
    const dx = event.clientX - origin.x;
    const dy = event.clientY - origin.y;
    // Ease out near the face, then cap the offset without losing direction.
    const scale = 1 / Math.hypot(dx, dy, 26);
    const x = (dx * origin.cos + dy * origin.sin) * scale * 2.1;
    const y = (dy * origin.cos - dx * origin.sin) * scale * 1.65;
    if (x === targetX && y === targetY) return;
    targetX = x;
    targetY = y;
    if (frame === undefined) frame = requestAnimationFrame(look);
  }

  logo.addEventListener('pointerenter', event => {
    if (event.pointerType === 'touch' || !motion.matches) return;
    hovering = true;
    clearTimeout(timer);
    twitch();
  });
  window.addEventListener('pointermove', notice, { passive: true });
  logo.addEventListener('pointerleave', endHover);
  logo.addEventListener('focus', () => {
    if (logo.matches(':focus-visible')) twitch();
  });
  logo.addEventListener('click', () => {
    if (motion.matches) closeEyes(true);
    scheduleBlink();
  });

  function sync() {
    origin = undefined;
    lookAway();
    blink?.cancel();
    ears.forEach(ear => ear.getAnimations().forEach(animation => animation.cancel()));
    endHover();
  }
  window.addEventListener('resize', sync);
  window.addEventListener('blur', sync);
  window.addEventListener('focus', scheduleBlink);
  document.addEventListener('pointerleave', sync);
  document.addEventListener('pointercancel', sync);
  motion.addEventListener('change', sync);
  document.addEventListener('visibilitychange', sync);
  scheduleBlink();
})();
