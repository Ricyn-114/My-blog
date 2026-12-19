(() => {
  const root = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const animate = 'IntersectionObserver' in window && !reduced.matches;

  // 在解析正文之前启用入场样式，脚本缺失时则保留可见的静态页面。
  if (animate) root.classList.add('reveal');

  function openEntry() {
    const entry = document.getElementById(location.hash.slice(1));
    if (!entry?.matches('#posts details')) return;
    entry.open = true;
    entry.scrollIntoView({ behavior: 'instant', block: 'start' });
  }

  window.addEventListener('hashchange', openEntry);
  document.addEventListener('DOMContentLoaded', () => {
    openEntry();
    if (!animate || reduced.matches) {
      root.classList.remove('reveal');
      return;
    }

    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) show(entry.target);
      }
    }, { rootMargin: '0px 0px -32px' });

    function show(block) {
      observer.unobserve(block);
      block.classList.add('shown');
    }

    document.querySelectorAll('[data-reveal]').forEach(block => observer.observe(block));
    document.addEventListener('focusin', event => {
      const block = event.target.closest('[data-reveal]');
      if (block) show(block);
    });
    reduced.addEventListener('change', () => {
      observer.disconnect();
      root.classList.remove('reveal');
    }, { once: true });
  });
})();
