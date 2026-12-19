/*
 * 交互脚本（零依赖，静态 file:// 可用）
 * 1. 主题切换：warm / dark，默认 warm，localStorage 记忆；只改 html[data-theme] 与按钮属性，图标由 CSS 按属性切换。
 * 2. 顶部导航：原生锚点负责滚动；本脚本不拦截点击、不调用 scrollTo，只维护 aria-current="location"。
 */
(function () {
  'use strict';

  var THEME_KEY = 'my-blog-theme';
  var root = document.documentElement;

  /* ---------------- 主题 ---------------- */

  function normalizeTheme(value) {
    return value === 'dark' ? 'dark' : 'warm';
  }

  function readTheme() {
    try {
      return normalizeTheme(window.localStorage.getItem(THEME_KEY));
    } catch (err) {
      return 'warm';
    }
  }

  function rememberTheme(value) {
    try {
      window.localStorage.setItem(THEME_KEY, value);
    } catch (err) {
      /* 隐私模式或个别浏览器 file:// 下可能不可写：本次会话内仍可切换，不报错 */
    }
  }

  // A 在 head 同步载入，首帧就使用记住的纸色。
  if (!document.body && root.getAttribute('data-variant') === 'a') {
    root.setAttribute('data-theme', readTheme());
  }

  function initTheme() {
    var theme = readTheme();
    var button = document.getElementById('theme-toggle');

    function apply(next, persist) {
      theme = normalizeTheme(next);
      var isDark = theme === 'dark';
      var label = isDark ? '切换到暖色主题' : '切换到深色主题';

      root.setAttribute('data-theme', theme);
      if (button) {
        button.setAttribute('aria-pressed', isDark ? 'true' : 'false');
        button.setAttribute('aria-label', label);
        button.setAttribute('title', label);
      }
      if (persist) rememberTheme(theme);
    }

    apply(theme, false);

    if (button) {
      function toggle() {
        apply(theme === 'dark' ? 'warm' : 'dark', true);
      }
      button.addEventListener('click', function (event) {
        if (button.revealTheme) button.revealTheme(event, toggle);
        else toggle();
      });
    }
  }

  /* ---------------- 减少动态：禁用平滑滚动 ---------------- */

  function initMotionPreference() {
    if (!window.matchMedia) return;
    var query = window.matchMedia('(prefers-reduced-motion: reduce)');

    function sync() {
      if (query.matches) {
        root.style.setProperty('scroll-behavior', 'auto', 'important');
      } else {
        root.style.removeProperty('scroll-behavior');
      }
    }

    sync();
    if (query.addEventListener) query.addEventListener('change', sync);
    else if (query.addListener) query.addListener(sync);
  }

  /* ---------------- 导航当前区 ---------------- */

  function initNav() {
    var nav = document.querySelector('[data-nav]');
    if (!nav) return;

    var items = [];
    Array.prototype.forEach.call(nav.querySelectorAll('a[href^="#"]'), function (link) {
      var id = (link.getAttribute('href') || '').slice(1);
      if (!id) return;
      var section = document.getElementById(id);
      if (!section) return;
      for (var i = 0; i < items.length; i++) {
        if (items[i].id === id) return;
      }
      items.push({ id: id, link: link, section: section });
    });
    if (!items.length) return;

    // 按区块在页面中的先后排序，滚动判定不依赖导航链接顺序
    items.sort(function (a, b) {
      return a.section.compareDocumentPosition(b.section) & 4 ? -1 : 1; // 4 = DOCUMENT_POSITION_FOLLOWING
    });

    // pinned：点击导航或 hash 变化后指向的目标；用于页面触底时仍能高亮“被底部吸住”的目标区
    var pinned = null;
    var settledAtBottom = false;
    var selfHash = null; // 导航点击自己触发的 hashchange，不覆盖用户随后的手动接管
    var ticking = false;
    var raf = window.requestAnimationFrame || function (fn) { return window.setTimeout(fn, 16); };

    function findItem(id) {
      for (var i = 0; i < items.length; i++) {
        if (items[i].id === id) return items[i];
      }
      return null;
    }

    function hashItemId() {
      var raw = window.location.hash || '';
      if (raw.charAt(0) !== '#') return null;
      raw = raw.slice(1);
      try {
        raw = decodeURIComponent(raw);
      } catch (err) { /* 保留原始值 */ }
      return findItem(raw) ? raw : null;
    }

    function isVisible(section) {
      var rect = section.getBoundingClientRect();
      var vh = window.innerHeight || root.clientHeight;
      return rect.top < vh - 1 && rect.bottom > 1;
    }

    // 目标区自然定位时是否会被页面底部截断（含 CSS scroll-margin / scroll-padding）
    function isBottomClamped(section, maxScroll) {
      var scrollY = window.pageYOffset || root.scrollTop || 0;
      var docTop = section.getBoundingClientRect().top + scrollY;
      var margin = parseFloat(window.getComputedStyle(section).scrollMarginTop) || 0;
      var padding = parseFloat(window.getComputedStyle(root).scrollPaddingTop) || 0;
      return docTop - margin - padding >= maxScroll - 2;
    }

    function setActive(item) {
      for (var i = 0; i < items.length; i++) {
        if (items[i] === item) items[i].link.setAttribute('aria-current', 'location');
        else items[i].link.removeAttribute('aria-current');
      }
    }

    function update() {
      var vh = window.innerHeight || root.clientHeight;
      var scrollY = window.pageYOffset || root.scrollTop || 0;
      var maxScroll = Math.max(0, root.scrollHeight - vh);
      var active;

      if (maxScroll <= 1) {
        // 页面不足一屏：按地址 hash 高亮，否则高亮首项
        active = (pinned && findItem(pinned)) || items[0];
      } else if (scrollY >= maxScroll - 2) {
        // 已触底：刚跳转的目标区若仍在视口内就高亮它；否则高亮最后一区（短尾区也能亮）
        var target = pinned && findItem(pinned);
        if (target && isVisible(target.section)) {
          active = target;
          settledAtBottom = true;
        } else {
          pinned = null;
          settledAtBottom = false;
          active = items[items.length - 1];
        }
      } else {
        // 滚动途中：取最后一个越过视口中线（上限 320px）的区块
        if (settledAtBottom) {
          pinned = null;
          settledAtBottom = false;
        }
        var line = Math.min(vh * 0.5, 320);
        active = items[0];
        for (var i = 0; i < items.length; i++) {
          if (items[i].section.getBoundingClientRect().top <= line + 1) active = items[i];
        }
        // 已随滚动到达目标区，之后交给滚动位置决定；但若目标被底部截断，保留到触底再判定
        if (pinned && active.id === pinned) {
          var pinItem = findItem(pinned);
          if (pinItem && !isBottomClamped(pinItem.section, maxScroll)) pinned = null;
        }
      }

      setActive(active);
    }

    function schedule() {
      if (ticking) return;
      ticking = true;
      raf(function () {
        ticking = false;
        update();
      });
    }

    function pin(id) {
      pinned = id;
      settledAtBottom = false;
    }

    // 跳转尚未落定就被用户手动滚动接管时，放弃旧目标
    function cancelPending() {
      if (pinned && !settledAtBottom) pinned = null;
    }

    items.forEach(function (item) {
      item.link.addEventListener('click', function () {
        pin(item.id);
        var target = '#' + item.id;
        selfHash = window.location.hash === target ? null : target;
        schedule(); // 不阻止默认跳转；浏览器滚动后再按位置判定
      });
    });

    document.addEventListener('wheel', cancelPending, { passive: true });
    document.addEventListener('touchmove', cancelPending, { passive: true });
    document.addEventListener('keydown', function (event) {
      var key = event.key;
      if (key === 'ArrowUp' || key === 'ArrowDown' || key === 'PageUp' || key === 'PageDown' || key === 'Home' || key === 'End' || key === ' ') {
        cancelPending();
      }
    });

    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    window.addEventListener('load', schedule);
    window.addEventListener('pageshow', schedule);
    window.addEventListener('hashchange', function (event) {
      var newHash = '';
      if (event.newURL) {
        try { newHash = new URL(event.newURL).hash; } catch (err) { /* 忽略无法解析的 URL */ }
      }
      if (selfHash && newHash === selfHash) {
        selfHash = null; // 点击时已记录目标；若用户已滚动接管，不再把目标钉回去
      } else {
        selfHash = null;
        pin(hashItemId());
      }
      update();
    });

    if (window.ResizeObserver && document.body) {
      new ResizeObserver(schedule).observe(document.body);
    }

    pin(hashItemId());
    update();
    schedule();
  }

  function initHeader() {
    var header = document.querySelector('header');
    if (!header || root.dataset.variant !== 'a') return;
    function syncHeader() {
      header.classList.toggle('is-scrolled', window.scrollY > 12);
    }
    window.addEventListener('scroll', syncHeader, { passive: true });
    window.addEventListener('pageshow', syncHeader);
    syncHeader();
  }

  function start() {
    initHeader();
    initTheme();
    initMotionPreference();
    initNav();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
