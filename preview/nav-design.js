// B 的悬浮车票。只借用链接文字，阅读位置和键盘激活仍由原页面处理。
(() => {
  const nav = document.querySelector('[data-variant="b"] [data-nav]');
  if (!nav) return;

  const desktop = matchMedia('(min-width: 941px) and (hover: hover) and (pointer: fine)');
  const links = [...nav.querySelectorAll(':scope > a')];
  const ticket = document.createElement('div');
  ticket.className = 'nav-ticket';
  ticket.setAttribute('aria-hidden', 'true');
  const labels = links.map(link => ticket.appendChild(link.querySelector('span').cloneNode(true)));
  nav.appendChild(ticket);
  nav.setAttribute('data-ticket', '');

  function show(link) {
    const index = links.indexOf(link);
    if (index < 0 || !desktop.matches) {
      ticket.removeAttribute('data-show');
      return;
    }
    ticket.toggleAttribute('data-moving', ticket.hasAttribute('data-show'));
    ticket.style.setProperty('--stop', index + .5);
    ticket.toggleAttribute('data-long', labels[index].textContent.length > 2);
    labels.forEach((label, i) => label.toggleAttribute('data-label', i === index));
    ticket.setAttribute('data-show', '');
  }

  for (const link of links) {
    link.addEventListener('pointerenter', () => show(link));
    link.addEventListener('focus', () => show(link));
  }
  nav.addEventListener('pointerleave', () => show(nav.querySelector('a:focus-visible')));
  nav.addEventListener('focusout', event => {
    if (!nav.contains(event.relatedTarget)) show(nav.querySelector('a:hover'));
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') show(null);
  });
  desktop.addEventListener('change', () => show(null));
})();
