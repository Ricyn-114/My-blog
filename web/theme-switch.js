/* app.js 管理主题、存储和按钮语义。这里仅决定何时调用它的 toggle。 */
(function () {
  'use strict';

  const root = document.documentElement;
  const button = document.getElementById('theme-toggle');
  const sky = button.querySelector('.theme-sky');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let active = null;
  let pending = null;

  // 连点成对抵消，只记最后一次有效点击的位置，不截断正在展开的画面。
  function enqueue(point) {
    pending = pending ? null : point;
  }

  // 部分浏览器在快照期间把命中目标改成了 html，按原按钮的圆形热区补收连点。
  function hitDuringReveal(event) {
    if (!active || event.target !== root || event.button !== 0) return;
    const box = button.getBoundingClientRect();
    const x = event.clientX, y = event.clientY;
    if (Math.hypot(x - box.left - box.width / 2, y - box.top - box.height / 2) > box.width / 2) return;
    if (event.type === 'mousedown') event.preventDefault(); // 保留按钮焦点
    else enqueue({ x, y });
  }

  document.addEventListener('mousedown', hitDuringReveal);
  document.addEventListener('click', hitDuringReveal);

  function reveal(point, toggle) {
    if (!sky.getClientRects().length || reduced.matches || !document.startViewTransition) {
      toggle();
      return;
    }

    const { x, y } = point;
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    root.style.setProperty('--reveal-center', x + 'px ' + y + 'px');
    root.style.setProperty('--reveal-radius', Math.ceil(radius) + 'px');
    root.setAttribute('data-theme-reveal', '');

    function finish() {
      active = null;
      root.removeAttribute('data-theme-reveal');
      root.style.removeProperty('--reveal-center');
      root.style.removeProperty('--reveal-radius');
      if (pending) {
        const next = pending;
        pending = null;
        reveal(next, toggle);
      }
    }

    try {
      active = document.startViewTransition(toggle);
    } catch {
      toggle();
      finish();
      return;
    }
    // 浏览器可在缩放、切换标签时跳过快照，仍会提交 toggle。
    active.ready.catch(() => {});
    active.finished.then(finish, finish);
  }

  button.revealTheme = function (event, toggle) {
    const box = button.getBoundingClientRect();
    const point = event.detail
      ? { x: event.clientX, y: event.clientY }
      : { x: box.left + box.width / 2, y: box.top + box.height / 2 };

    if (active) enqueue(point);
    else reveal(point, toggle);
  };
})();
