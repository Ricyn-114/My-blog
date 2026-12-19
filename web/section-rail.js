(() => {
  const rail = document.querySelector('.section-rail');
  if (!rail) return;

  const links = [...rail.querySelectorAll('a')];
  const path = rail.querySelector('path');
  const dot = rail.querySelector('.rail-ink');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const step = path.getTotalLength() / (links.length - 1);
  let position = 0;
  let target = 0;
  let frame = 0;

  links.forEach((link, index) => {
    const point = path.getPointAtLength(index * step);
    link.style.setProperty('--x', point.x + 'px');
    link.style.setProperty('--y', point.y + 'px');
  });

  function paint(distance) {
    position = distance;
    const point = path.getPointAtLength(distance);
    dot.setAttribute('cx', point.x);
    dot.setAttribute('cy', point.y);
  }

  function moveTo(distance) {
    cancelAnimationFrame(frame);
    target = distance;
    if (reduced.matches || !rail.offsetWidth) {
      paint(target);
      return;
    }
    const start = performance.now();
    const from = position;
    function tick(now) {
      const t = Math.min(1, Math.max(0, now - start) / 320);
      paint(target + (from - target) * (1 - t) ** 3);
      if (t < 1) frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
  }

  const sections = links.map(link => document.querySelector(link.hash));
  let scheduled = false;

  function sync() {
    scheduled = false;
    const line = Math.min(innerHeight * .45, 320);
    let index = 0;
    sections.forEach((section, i) => {
      if (section.getBoundingClientRect().top <= line) index = i;
    });

    // 短尾页可能有两个锚点都只能滚到页底，优先保留刚点击的目标。
    if (scrollY + innerHeight >= document.documentElement.scrollHeight - 2) {
      const pinned = links.findIndex(link => link.hash === location.hash);
      index = pinned >= 0 && sections[pinned].getBoundingClientRect().top >= -2
        ? pinned : links.length - 1;
    }
    if (links[index].hasAttribute('aria-current')) return;
    rail.querySelector('[aria-current]')?.removeAttribute('aria-current');
    links[index].setAttribute('aria-current', 'location');
    moveTo(index * step);
    rail.dataset.ready = '';
  }

  function schedule() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(sync);
  }

  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('hashchange', schedule);
  window.addEventListener('resize', schedule);
  window.addEventListener('pageshow', schedule);
  reduced.addEventListener('change', () => {
    if (reduced.matches) moveTo(target);
  });
  if (window.ResizeObserver) new ResizeObserver(schedule).observe(document.body);
  sync();
})();
