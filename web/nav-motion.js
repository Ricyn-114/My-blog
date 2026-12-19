/*
 * 顶部导航动效辅助（零依赖，静态 file:// 可用）
 * 1. 在 [data-nav] 内放一个非交互的 i.nav-marker[aria-hidden]，跟随 aria-current 指向的链接
 *    （没有当前项时回退 #home，再回退首项），把当前项中心相对 nav 左边缘的 px 写入 --mark-x，
 *    当前项宽度 px 写入 --mark-width；首次定位成功后才加 nav[data-ready="true"]。
 * 2. 链接被按下期间加 data-pressed="true"（鼠标/触摸/笔与 Enter、空格），松开、取消、失焦即移除。
 * 3. 只维护上述 DOM 状态和两个 CSS 变量；不拦截点击，不改 aria-current，不设置任何视觉样式。
 *    marker 长什么样、怎么过渡、悬停/Tooltip/按压/选中样式，全部交给 nav-design.css。
 */
(function () {
  'use strict';

  var seen = typeof WeakSet === 'function' ? new WeakSet() : null;

  function init() {
    var navs = document.querySelectorAll('[data-nav]');
    Array.prototype.forEach.call(navs, initNav);
  }

  function initNav(nav) {
    if (seen) {
      if (seen.has(nav)) return;
      seen.add(nav);
    }

    /* ---------------- marker ---------------- */

    var marker = null;
    Array.prototype.forEach.call(nav.children, function (child) {
      if (child.tagName === 'I' && child.classList.contains('nav-marker')) marker = child;
    });
    if (!marker) {
      marker = document.createElement('i');
      marker.className = 'nav-marker';
      nav.insertBefore(marker, nav.firstChild);
    }
    marker.setAttribute('aria-hidden', 'true');

    function links() {
      var list = [];
      for (var node = nav.firstElementChild; node; node = node.nextElementSibling) {
        if (node.tagName === 'A' && node.hasAttribute('href')) list.push(node);
      }
      return list;
    }

    function current(anchors) {
      var i;
      for (i = 0; i < anchors.length; i++) {
        if (anchors[i].hasAttribute('aria-current') && anchors[i].getAttribute('aria-current') !== 'false') {
          return anchors[i];
        }
      }
      for (i = 0; i < anchors.length; i++) {
        if (anchors[i].getAttribute('href') === '#home') return anchors[i];
      }
      return anchors[0] || null;
    }

    var rafId = 0;
    var raf = window.requestAnimationFrame
      ? function (fn) { return window.requestAnimationFrame(fn); }
      : function (fn) { return window.setTimeout(fn, 16); };

    function round(n) {
      return Math.round(n * 100) / 100;
    }

    // 返回是否完成了一次有效定位
    function measure() {
      rafId = 0;
      var anchors = links();
      var active = current(anchors);
      if (!active) return false;

      var navRect = nav.getBoundingClientRect();
      var itemRect = active.getBoundingClientRect();
      if (!navRect.width || !itemRect.width) return false; // 尚未布局或被隐藏，等观察器/窗口事件再量

      nav.style.setProperty('--mark-x', round(itemRect.left - navRect.left + itemRect.width / 2) + 'px');
      nav.style.setProperty('--mark-width', round(itemRect.width) + 'px');
      if (nav.getAttribute('data-ready') !== 'true') nav.setAttribute('data-ready', 'true');
      return true;
    }

    function schedule() {
      if (rafId) return;
      rafId = raf(measure);
    }

    /* ---------------- 按压状态 ---------------- */

    var pointerHolds = Object.create ? Object.create(null) : {};
    var keyHold = null;

    function directAnchor(target) {
      if (!target || !target.closest) return null;
      var link = target.closest('a[href]');
      return link && link.parentNode === nav ? link : null;
    }

    function refreshPressed() {
      if (keyHold && keyHold.parentNode !== nav) keyHold = null;
      var anchors = links();
      for (var i = 0; i < anchors.length; i++) {
        var link = anchors[i];
        var held = link === keyHold;
        if (!held) {
          for (var id in pointerHolds) {
            if (pointerHolds[id] === link) { held = true; break; }
          }
        }
        if (held) {
          if (link.getAttribute('data-pressed') !== 'true') link.setAttribute('data-pressed', 'true');
        } else if (link.hasAttribute('data-pressed')) {
          link.removeAttribute('data-pressed');
        }
      }
    }

    function releasePointer(event) {
      if (!(event.pointerId in pointerHolds)) return;
      // 鼠标还按着别的键（比如左键按住时点了右键）不算松开
      if (event.type === 'pointerup' && event.pointerType === 'mouse' && event.buttons !== 0) return;
      delete pointerHolds[event.pointerId];
      refreshPressed();
    }

    function checkStuckPointer(event) {
      if (event.pointerType !== 'mouse' || event.buttons !== 0) return;
      if (!(event.pointerId in pointerHolds)) return;
      // 在窗口外松开鼠标时收不到 pointerup，靠下一次移动兜底清理
      delete pointerHolds[event.pointerId];
      refreshPressed();
    }

    function releaseAll() {
      pointerHolds = Object.create ? Object.create(null) : {};
      keyHold = null;
      refreshPressed();
    }

    function isPressKey(key) {
      return key === 'Enter' || key === ' ' || key === 'Spacebar';
    }

    window.addEventListener('pointerdown', function (event) {
      if (event.button !== 0) return;
      var link = directAnchor(event.target);
      if (link) pointerHolds[event.pointerId] = link;
      else delete pointerHolds[event.pointerId];
      refreshPressed();
    }, true);

    window.addEventListener('pointerup', releasePointer, true);
    window.addEventListener('pointercancel', releasePointer, true);
    window.addEventListener('pointermove', checkStuckPointer, { capture: true, passive: true });

    window.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') {
        if (keyHold) { keyHold = null; refreshPressed(); }
        return;
      }
      if (!isPressKey(event.key) || event.ctrlKey || event.metaKey || event.altKey) return;
      var link = directAnchor(event.target);
      if (!link) {
        if (keyHold) { keyHold = null; refreshPressed(); }
        return;
      }
      if (event.repeat && keyHold === link) return;
      keyHold = link;
      refreshPressed();
    }, true);

    window.addEventListener('keyup', function (event) {
      if (!keyHold || !isPressKey(event.key)) return;
      keyHold = null;
      refreshPressed();
    }, true);

    document.addEventListener('focusout', function (event) {
      if (!keyHold) return;
      if (event.target === keyHold || keyHold.contains(event.target)) {
        keyHold = null;
        refreshPressed();
      }
    }, true);

    window.addEventListener('blur', releaseAll);
    window.addEventListener('pagehide', releaseAll);
    document.addEventListener('contextmenu', releaseAll, true);
    document.addEventListener('dragstart', releaseAll, true);

    /* ---------------- 跟随当前项与布局变化 ---------------- */

    var observer = new MutationObserver(function (records) {
      for (var i = 0; i < records.length; i++) {
        var record = records[i];
        if (record.type === 'attributes' && record.attributeName === 'aria-current') {
          schedule();
          return;
        }
        if (record.type === 'childList' && (record.addedNodes.length || record.removedNodes.length)) {
          observeLinks();
          refreshPressed();
          schedule();
          return;
        }
      }
    });
    observer.observe(nav, {
      attributes: true,
      attributeFilter: ['aria-current'],
      childList: true,
      subtree: true
    });

    var resizeObserver = null;
    var observed = [];

    function observeLinks() {
      if (!resizeObserver) return;
      var anchors = links();
      observed.forEach(function (el) {
        if (anchors.indexOf(el) === -1) resizeObserver.unobserve(el);
      });
      anchors.forEach(function (el) {
        if (observed.indexOf(el) === -1) resizeObserver.observe(el);
      });
      observed = anchors;
    }

    if (window.ResizeObserver) {
      resizeObserver = new ResizeObserver(schedule);
      resizeObserver.observe(nav);
      observeLinks();
    }

    window.addEventListener('resize', schedule);
    window.addEventListener('orientationchange', schedule);
    window.addEventListener('load', schedule);
    window.addEventListener('pageshow', schedule);

    document.addEventListener('visibilitychange', function () {
      if (document.hidden) releaseAll();
      else schedule();
    });

    if (document.fonts) {
      if (document.fonts.ready && document.fonts.ready.then) {
        document.fonts.ready.then(function () { schedule(); }, function () {});
      }
      if (document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', schedule);
    }

    if (!measure()) schedule();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
