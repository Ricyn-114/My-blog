// 文案始终来自页面上的定义列表；无脚本时，三项并排可读。
(() => {
  const list = document.querySelector('.desk-tour dl');
  const sketch = document.querySelector('.desk-sketch');
  const tabs = document.createElement('div');
  tabs.className = 'tour-tabs';
  tabs.setAttribute('role', 'tablist');
  tabs.setAttribute('aria-label', '窗口里的功能');
  const descriptions = document.createElement('div');
  const buttons = [];
  const panels = [];
  const marks = sketch.querySelectorAll('.desk-ink [data-spot]');

  function select(selected) {
    buttons.forEach((button, i) => {
      button.setAttribute('aria-selected', i === selected);
      button.tabIndex = i === selected ? 0 : -1;
      panels[i].hidden = i !== selected;
    });
    marks.forEach(path => {
      path.classList.toggle('marked', path.dataset.spot === buttons[selected].dataset.spot);
    });
  }

  list.querySelectorAll('dt').forEach((term, i) => {
    const key = term.dataset.spot;
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.spot = key;
    button.id = 'feature-' + key;
    button.setAttribute('role', 'tab');
    button.setAttribute('aria-controls', 'note-' + key);
    button.textContent = term.textContent;
    button.addEventListener('click', () => select(i));
    tabs.append(button);
    buttons.push(button);

    const panel = document.createElement('p');
    panel.id = 'note-' + key;
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', button.id);
    panel.tabIndex = 0;
    panel.textContent = term.nextElementSibling.textContent;
    descriptions.append(panel);
    panels.push(panel);
  });

  // 触摸和鼠标可直接点选线稿，键盘和读屏共用下方的原生按钮。
  marks.forEach(mark => {
    const index = buttons.findIndex(button => button.dataset.spot === mark.dataset.spot);
    if (index < 0) return;
    mark.addEventListener('click', () => select(index));
    mark.classList.add('selectable');
  });

  tabs.addEventListener('keydown', event => {
    const index = buttons.indexOf(event.target);
    const choices = {
      ArrowLeft: (index + buttons.length - 1) % buttons.length,
      ArrowRight: (index + 1) % buttons.length,
      Home: 0, End: buttons.length - 1
    };
    if (!Object.hasOwn(choices, event.key)) return;
    event.preventDefault();
    select(choices[event.key]);
    buttons[choices[event.key]].focus();
  });

  select(0);
  list.replaceWith(tabs, descriptions);
})();
