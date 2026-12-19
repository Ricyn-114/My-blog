(() => {
  const contents = document.querySelector('.contents details');
  const percent = contents.querySelector('.percent');
  const links = [...contents.querySelectorAll('a')];
  const headings = links.map(link => document.getElementById(link.hash.slice(1)));
  const meter = document.querySelector('.reading-progress');
  const header = document.querySelector('header');
  const compact = matchMedia('(max-width: 960px), (max-height: 510px)');
  let frame, active;
  let lastPercent = -1;

  function sync() {
    frame = null;
    const remaining = document.documentElement.scrollHeight - innerHeight;
    const atEnd = remaining <= 0 || scrollY >= remaining - 1;
    const progress = atEnd ? 1 : Math.max(0, scrollY / remaining);
    const top = header.getBoundingClientRect().bottom;
    const line = top + Math.min(100, innerHeight * .15);
    let index = 0;
    let target = -1;
    headings.forEach((heading, i) => {
      const y = heading.getBoundingClientRect().top;
      if (y <= line) index = i;
      if (links[i].hash === location.hash && y >= top - 1) target = i;
    });
    // 高屏下，最后两节可能共享同一滚动终点。优先保留仍可见的目标。
    if (atEnd) index = target >= 0 ? target : headings.length - 1;
    (compact.matches ? header : contents).style.setProperty('--progress', progress);
    const value = Math.floor(progress * 100);
    if (lastPercent !== value) {
      meter.value = value;
      percent.textContent = value + '%';
      lastPercent = value;
    }
    if (index === active) return;
    links[active]?.removeAttribute('aria-current');
    links[index]?.setAttribute('aria-current', 'location');
    active = index;
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(sync);
  }

  function adapt() {
    contents.open = !compact.matches;
    schedule();
  }

  contents.addEventListener('click', event => {
    if (!compact.matches || !event.target.closest('a')) return;
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    contents.open = false;
  });
  contents.addEventListener('keydown', event => {
    if (event.key === 'Escape' && contents.open) {
      contents.open = false;
      contents.querySelector('summary').focus();
    }
  });
  compact.addEventListener('change', adapt);
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule);
  window.addEventListener('hashchange', schedule);
  window.addEventListener('pageshow', schedule);
  if (window.ResizeObserver) new ResizeObserver(schedule).observe(document.body);
  adapt();
})();
