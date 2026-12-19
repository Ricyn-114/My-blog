import { escape as e, markdown } from '../markdown.js';

const $ = selector => document.querySelector(selector);
const view = $('#view');
const paths = {
  home:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  posts:'M5 2.5h9l5 5v14H5zM14 3v5h5M9 12h6m-6 4h4',
  works:'M3 7h18v13H3zM8 7V4h8v3M3 12q9 4 18 0m-9 1v3',
  profile:'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 0 1 16 0',
  external:'M11 5H4v15h15v-7M14 3h7v7m0-7L10 14',
  logout:'M10 4H4v16h6m-1-8h12m-5-5 5 5-5 5',
  menu:'M3 5h18M3 12h18M3 19h18', x:'M6 6l12 12M6 18 18 6',
  plus:'M4 12h16M12 4v16', back:'M20 12H4m7-7-7 7 7 7', next:'M4 12h16m-7-7 7 7-7 7',
  sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
  moon:'M20.5 14A9 9 0 0 1 10 3.5 9 9 0 1 0 20.5 14Z',
  eye:'M2 12Q12-4 22 12Q12 28 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  hide:'M3 3l18 18M9 5q7-2 13 7l-3 4M5 8l-3 4q6 9 14 6',
  edit:'M4 16 17 3l4 4L8 20l-5 1zM14 6l4 4',
  delete:'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6',
  publish:'M3 12l6 6L21 5', draft:'M9 5l-6 6 6 6M3 11h11q7 0 7 8',
  list:'M4 6h1m-1 6h1m-1 6h1M9 6h12M9 12h12M9 18h12',
  block:'M7 6l-5 6 5 6M17 6l5 6-5 6M14 4l-4 16',
  code:'M9 6l-6 6 6 6M15 6l6 6-6 6',
  quote:'M4 6h6v7l-4 5m4-5H4zM15 6h6v7l-4 5m4-5h-6z',
  bold:'M6 4h7a4 4 0 0 1 0 8H6zm0 8h9a4 4 0 0 1 0 8H6z',
  heading:'M3 5v14M12 5v14M3 12h9m4 1q1-4 5-1 1 2-5 7h6'
};
function icon(key) {
  return `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[key]}"/></svg>`;
}
document.querySelectorAll('[data-icon]').forEach(el => el.outerHTML = icon(el.dataset.icon));
$('.cat').innerHTML = `<svg class="cat" viewBox="0 0 56 48" aria-hidden="true" fill="currentColor" stroke-linecap="round">
          <g class="cat-ear">
            <path d="M9 22Q7 2 11 3Q15 3 22 12L23 20Z"/>
            <path d="M11 15Q10 6 12 7Q14 8 17 13Z" fill="var(--paper)" opacity=".18"/>
          </g>
          <g class="cat-ear">
            <path d="M34 12Q43 2 46 3Q49 4 47 22L33 20Z"/>
            <path d="M39 13Q43 8 45 7Q46 7 45 15Z" fill="var(--paper)" opacity=".18"/>
          </g>
          <path d="M9 22Q12 14 22 12Q27 11 34 12Q44 14 47 22C55 40 39 42 28 42S2 39 9 22Z"/>
          <path d="M11 28 2 26M11 32l-9 2m43-6 9-2m-10 6 10 3" stroke="currentColor" stroke-width="2"/>
          <g class="cat-gaze">
            <g class="cat-eyes" fill="var(--paper)">
              <ellipse cx="19" cy="25" rx="2" ry="3.3"/>
              <ellipse cx="36" cy="25" rx="2" ry="3.3"/>
            </g>
          </g>
          <path d="M25 31q1 2 3 0 1 2 3 0" fill="none" stroke="var(--paper)" stroke-width="1.4"/>
          <path d="M16 40Q28 44 40 40" stroke="var(--accent)" stroke-width="3" fill="none"/>
          <circle cx="30" cy="43" r="3.3" fill="#efb349"/>
          <path d="M28.2 42.4q.3-1 1.5-1.2" fill="none" stroke="#fff2bc" stroke-width="1.1"/>
          <path d="M30 44v2" stroke="#99561c" stroke-width="1.2"/>
        </svg>`;

function themeLabel() {
  const dark = document.documentElement.dataset.theme === 'dark';
  $('#theme').innerHTML = icon(dark ? 'sun' : 'moon') + (view ? '明暗切换' : '');
  $('#theme').title = dark ? '切换到暖纸色' : '切换到暖炭黑';
}
themeLabel();
$('#theme').onclick = () => {
  const root = document.documentElement;
  root.dataset.theme = root.dataset.theme === 'dark' ? 'warm' : 'dark';
  try { localStorage.setItem('my-blog-theme',root.dataset.theme); } catch {}
  themeLabel();
};

let timer;
function notify(text, error = false) {
  const out = $('output');
  out.textContent = text;
  out.classList.toggle('error',error);
  clearTimeout(timer);
  if (view) timer = setTimeout(() => out.textContent = '', error ? 5200 : 2400);
}
function run(fn) {
  return async event => {
    event.preventDefault();
    const button = event.currentTarget;
    if (button.hasAttribute('aria-busy')) return;
    button.setAttribute('aria-busy','true');
    try { await fn(event); }
    catch (error) { notify(error.message,true); }
    finally { button.removeAttribute('aria-busy'); }
  };
}
async function api(path,method='GET',body) {
  const response = await fetch('/api/admin/'+path,{
    method, headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)
  });
  if (response.status === 401 && view) location.replace('/admin/login.html');
  if (!response.ok) throw Error(({401:'用户名或密码有误，请重试',409:'网址标识重复或内容过长'})[response.status] || '操作失败，请检查输入后重试');
  const text = await response.text();
  return text ? JSON.parse(text) : null;
}
function confirmAction(title, description, action) {
  const dialog = $('dialog');
  $('#question').textContent = title;
  $('dialog p').textContent = description;
  $('dialog .danger').textContent = action;
  dialog.returnValue = '';
  dialog.showModal();
  return new Promise(resolve => dialog.onclose = () => resolve(dialog.returnValue === 'ok'));
}

let dirty = false;
let saving = false;
let filter = 'all', query = '';
const published = post => post.status === 'PUBLISHED';
const nameOf = item => e(item.title || item.name);
const filters = { all:'全部', PUBLISHED:'已发布', DRAFT:'草稿' };
const titles = { home:'概览', posts:'文章管理', works:'作品管理', profile:'个人资料' };
function drawer(open) {
  $('#sidebar').classList.toggle('open',open);
  $('#open').setAttribute('aria-expanded',String(open));
  $('#shade').hidden = !open;
  view.inert = $('header').inert = open;
  if (open) $('#close').focus();
  else if ($('#open').offsetWidth) $('#open').focus();
}
async function mayLeave() {
  if (saving) { notify('正在保存，请稍候'); return false; }
  return !dirty || confirmAction('放弃未保存的修改？','离开后，这些修改会丢失。','放弃修改');
}
let revision = 0;
async function navigate(tab, item) {
  drawer(false);
  if (!await mayLeave()) return;
  const ticket = ++revision;
  let data;
  if (tab === 'home') data = await Promise.all([api('posts'),api('works')]);
  else data = item || await api(tab);
  if (ticket !== revision) return;
  dirty = false;
  document.querySelectorAll('[data-tab]').forEach(b => {
    if (b.dataset.tab === tab) b.setAttribute('aria-current','page');
    else b.removeAttribute('aria-current');
  });
  document.title = titles[tab]+' · Ricyn';
  view.focus();
  window.scrollTo(0,0);
  if (item || tab === 'profile') return edit(tab,data);
  if (tab === 'home') return overview(...data);
  if (tab === 'posts') return posts(data);
  works(data);
}

// 书桌小景随主题使用同一套墨色。
function heading(tab, action='') {
  return `<div class="page-title"><h1>${titles[tab]}</h1>${action || `
    <svg class="desk" viewBox="0 0 192 72" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M5 65h180M29 65V23h10v42m0-35h12v35m-22-37h10m-10 31h10m0-21h12m-12 17h12M52 24l10-3 12 41-10 3zM55 31l9-3m-1 31 9-3"/>
      <path fill="var(--tint)" d="M85 41h32v10q0 14-16 14T85 51z"/>
      <path d="M117 45q16-3 10 7-3 5-11 4M78 65h50M96 34c8-8-9-8 0-17m8 17c8-8-9-8 0-17"/>
      <path d="M141 65q-7-13 3-19l-1-7h14l-1 7q10 6 3 19zM149 39Q147 14 168 6M151 39Q155 27 170 24M149 31Q140 16 131 16"/>
      <path fill="currentColor" d="M145 25q-16 2-17-11 14 0 17 11m9-6q0-14 17-15-4 11-17 15m3 11q11-12 19-6-6 7-19 6"/>
      <path stroke="var(--accent)" stroke-width="2" d="M80 8v10m-5-5h10M14 40v6m-3-3h6"/>
    </svg>`}</div>`;
}
function badge(item) {
  return `<span class="badge ${published(item)?'live':''}">${filters[item.status]}</span>`;
}
function titleCell(item) {
  return `<button class="title-cell" data-edit="${item.id}">
    <span class="doc">${icon('posts')}</span>
    <span><strong>${nameOf(item)}</strong><small>/${e(item.slug)}</small></span></button>`;
}
function bindItems(tab,items) {
  const find = id => items.find(item => String(item.id) === id);
  view.querySelectorAll('[data-edit]').forEach(b => b.onclick = run(() => navigate(tab,find(b.dataset.edit))));
  view.querySelectorAll('[data-delete]').forEach(b => b.onclick = run(async () => {
    const item = find(b.dataset.delete);
    if (!await confirmAction(tab === 'works' ? '删除这个作品？' : '删除这篇文章？',
      `「${item.title || item.name}」删除后无法恢复。`,'确认删除')) return;
    await api(tab+'/'+item.id,'DELETE');
    if (view.contains(b)) await navigate(tab);
    notify('已删除');
  }));
  view.querySelectorAll('[data-toggle]').forEach(b => b.onclick = run(async () => {
    const item = find(b.dataset.toggle);
    const status = published(item) ? 'DRAFT' : 'PUBLISHED';
    await api('posts/'+item.id,'PUT',{...item,status});
    if (view.contains(b)) await navigate('posts');
    notify(status === 'DRAFT' ? '已转为草稿' : '已发布');
  }));
}
function overview(items,projects) {
  const count = items.filter(published).length;
  const stats = [['publish','已发布',count,'PUBLISHED'],['edit','草稿',items.length-count,'DRAFT'],['works','作品',projects.length]];
  view.innerHTML = heading('home')+`
    <div class="cards">${stats.map(([key,label,n,status]) => `
      <button class="panel stat" data-filter="${status || ''}"><span>${icon(key)}${label}</span><strong>${n}</strong>${icon('next')}</button>`).join('')}</div>
    <div class="split recent"><h2>最近文章</h2><button id="all">全部文章${icon('next')}</button></div>
    <div class="panel">${items.slice(0,5).map(item=>`<div class="row short">${titleCell(item)}${badge(item)}
      <button data-edit="${item.id}">${icon('edit')}编辑</button></div>`).join('') || empty('还没有文章，点击「写新文章」开始创作')}</div>`;
  view.querySelectorAll('.stat').forEach(b => b.onclick = run(() => {
    filter = b.dataset.filter || 'all';
    query = '';
    return navigate(b.dataset.filter ? 'posts' : 'works');
  }));
  $('#all').onclick = run(() => { filter='all'; query=''; return navigate('posts'); });
  bindItems('posts',items);
}
const empty = text => `<p class="empty">${text}</p>`;
function actions(item, post=false) {
  const live = published(item);
  return `<div class="actions">
    <button data-edit="${item.id}">${icon('edit')}编辑</button>
    ${post ? `<button data-toggle="${item.id}">${icon(live?'draft':'publish')}${live?'转草稿':'发布'}</button>`:''}
    <button data-delete="${item.id}">${icon('delete')}删除</button></div>`;
}
function posts(items) {
  view.innerHTML = heading('posts')+`<div class="split tools"><div class="filters">${
    Object.entries(filters).map(([key,label])=>`<button data-filter="${key}">${label}<span>${
      items.filter(i=>key==='all'||i.status===key).length}</span></button>`).join('')}</div>
    <div class="search">${icon('search')}<input type="search" aria-label="搜索标题" placeholder="搜索文章标题" value="${e(query)}"></div></div>
    <div class="panel"><div class="row columns"><span>文章标题</span><span>状态</span><span>分类</span><span>发布日期</span><span>操作</span></div><div id="rows"></div></div>`;
  function update() {
    view.querySelectorAll('[data-filter]').forEach(b => b.setAttribute('aria-pressed',String(filter===b.dataset.filter)));
    const visible = items.filter(i => (filter==='all' || i.status===filter) && i.title.toLowerCase().includes(query.trim().toLowerCase()));
    $('#rows').innerHTML = visible.map(i => `<div class="row">
      ${titleCell(i)}${badge(i)}<span>${e(i.category || '未分类')}</span>
      <time>${i.publishedAt?.slice(0,10) || '—'}</time>${actions(i,true)}</div>`).join('') ||
      empty(query?'没有匹配的文章，试试其他标题':'这里还没有文章');
    bindItems('posts',items);
  }
  $('.search input').oninput = event => { query = event.target.value; update(); };
  view.querySelectorAll('[data-filter]').forEach(b => b.onclick = () => { filter=b.dataset.filter; update(); });
  update();
}
function works(items) {
  view.innerHTML = heading('works',`<button id="create" class="primary">${icon('plus')}新建作品</button>`)+
    `<div class="projects">${items.map(i=>`<section class="panel project">
      <div class="split"><h2>${nameOf(i)}</h2>${i.statusLabel?`<span class="badge">${e(i.statusLabel)}</span>`:''}</div>
      <p>${e(i.summary)}</p>${actions(i)}</section>`).join('') || empty('还没有作品')}</div>`;
  $('#create').onclick = run(()=>navigate('works',{sortOrder:0,highlights:[]}));
  bindItems('works',items);
}

const tools = [
  ['heading','H2 小节','## ','','小节标题'],
  ['bold','加粗','**','**','重点文字'],
  ['quote','引用','> ','','引用文字'],
  ['code','行内代码','`','`','代码'],
  ['block','代码块','```\n','\n```','代码'],
  ['list','列表','- ','','列表项']
];
function insert(textarea,[key,,prefix,suffix,hint]) {
  const {value,selectionStart:start,selectionEnd:end} = textarea;
  const block = ['heading','quote','block','list'].includes(key);
  let text = value.slice(start,end) || hint;
  if (key === 'list' || key === 'quote') text = text.replace(/\n/g,'\n'+prefix);
  if (block && start && value[start-1] !== '\n') prefix = '\n'+prefix;
  if (block && end < value.length && value[end] !== '\n') suffix += '\n';
  textarea.focus();
  textarea.setRangeText(prefix+text+suffix,start,end);
  textarea.setSelectionRange(start+prefix.length,start+prefix.length+text.length);
  textarea.dispatchEvent(new Event('input',{bubbles:true}));
}
function writing(name,title) {
  return `<div class="panel writing"><div class="source">
    <div class="split cap"><label for="source">${title} · Markdown</label><small id="count"></small></div>
    <div class="toolbar">${tools.map(([key,label],index)=>`<button type="button" data-tool="${index}" title="${label}" aria-label="${label}">${icon(key)}<span>${label}</span></button>`).join('')}</div>
    <textarea id="source" name="${name}" placeholder="从这里开始写…" spellcheck="false"></textarea></div>
    <div class="preview"><div class="cap">${icon('eye')}实时预览</div><article></article></div></div>
    <small id="bold-note" hidden>前台暂未支持加粗，公开页面会显示 ** 标记。</small>`;
}
function preview() {
  const text = $('#source').value;
  $('#count').textContent = text.replace(/\s/g,'').length+' 字';
  const article = $('article');
  article.innerHTML = markdown(text);
  // 只在普通文本节点中处理强调，保留代码及链接属性。
  const walker = document.createTreeWalker(article,NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) {
    if (!walker.currentNode.parentElement.closest('code')) nodes.push(walker.currentNode);
  }
  for (const node of nodes) {
    const parts = node.data.split(/\*\*(.+?)\*\*/g);
    if (parts.length > 1) node.replaceWith(...parts.map((part,i) => {
      if (!(i%2)) return part;
      const strong = document.createElement('strong');
      strong.textContent = part;
      return strong;
    }));
  }
  $('#bold-note').hidden = !article.querySelector('strong');
  article.querySelectorAll('a').forEach(a => { a.target='_blank'; a.rel='noopener'; });
}
function highlight(item={}) {
  const row = document.createElement('div');
  row.className = 'highlight';
  row.innerHTML = `<input aria-label="亮点标题" placeholder="亮点标题"><input aria-label="亮点说明" placeholder="亮点说明">
    <button type="button" aria-label="移除亮点">${icon('x')}</button>`;
  const [title,description] = row.querySelectorAll('input');
  title.value = item.title || '';
  description.value = item.description || '';
  row.querySelector('button').onclick = () => { row.remove(); changed(); };
  $('#highlights').append(row);
  return title;
}
function changed() {
  dirty = true;
  $('#state').textContent = '未保存';
}
function edit(tab,item) {
  const post = tab === 'posts', profile = tab === 'profile';
  const input = (name,label,max,attr='') => `<label>${label}<input name="${name}" maxlength="${max}" value="${e(item[name]??'')}" ${attr}></label>`;
  const slug = input('slug','网址标识 · Slug',160,'pattern="[a-zA-Z0-9_\\-]+" title="仅限英文、数字、短横线和下划线" placeholder="留空自动生成"');
  const title = post?'文章':'作品';
  const meta = profile ? `<div class="fields profile">
    ${input('authorName','作者',80,'required')}${input('greeting','问候语',255)}
    ${input('nowStatus','近况',255)}${input('contactNote','落款',255)}</div>` :
    `<input class="big" aria-label="${title}标题" name="${post?'title':'name'}" value="${e(item.title||item.name||'')}" maxlength="${post?255:160}" placeholder="${post?'输入文章标题':'输入作品名称'}" required>
    <div class="fields">${slug}${post ? `${input('category','分类',80)}
      <label>状态<select name="status"><option value="DRAFT">草稿</option>
      <option value="PUBLISHED" ${published(item)?'selected':''}>已发布</option></select></label>` :
      input('statusLabel','作品状态',60)+input('sortOrder','排序',10,'type="number" min="-2147483648" max="2147483647"')}
      <label class="wide">${post?'摘要':'简介'}<textarea rows="2" name="${post?'excerpt':'summary'}" placeholder="用一两句话介绍这${post?'篇文章':'个作品'}">${e(item.excerpt||item.summary||'')}</textarea></label>
    </div>${post?'':`<div id="highlights"><button id="add" type="button">${icon('plus')}添加作品亮点</button></div>`}`;
  view.innerHTML = `<form id="editor"><div class="split editor-head">
    ${profile ? '<h1>个人资料</h1>' : `<button id="back" type="button">${icon('back')}${title}列表</button>`}
    <div class="actions"><small id="state"></small><button class="primary" id="save">保存<kbd>Ctrl S</kbd></button></div></div>
    ${meta}${profile?writing('aboutMd','关于我'):post?writing('contentMd','正文'):writing('detailMd','作品详情')}</form>`;
  const form = $('#editor');
  const source = $('#source');
  source.value = item[source.name] || '';
  source.oninput = preview;
  preview();
  view.querySelectorAll('[data-tool]').forEach(b => b.onclick = () => insert(source,tools[b.dataset.tool]));
  if (tab==='works') {
    item.highlights.forEach(highlight);
    $('#add').onclick = () => { highlight().focus(); changed(); };
  }
  if (!profile) {
    $('#back').onclick = run(()=>navigate(tab));
    if (!item.id) $('.big').focus();
  }
  form.oninput = changed;
  form.onsubmit = run(async()=>{
    const data = Object.fromEntries(new FormData(form));
    if (!profile && !data.slug) {
      data.slug = (data.title || data.name).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,140) || (post?'post-':'work-')+Date.now().toString(36);
      form.elements.slug.value = data.slug;
    }
    if (tab==='works') {
      data.highlights = Array.from(view.querySelectorAll('.highlight'),row=>{
        const [title,description] = row.querySelectorAll('input');
        return { title:title.value, description:description.value };
      });
      data.sortOrder = Number(data.sortOrder);
    }
    saving = true;
    const previous = document.activeElement;
    form.inert = true;
    try {
      const result = await api(tab+(item.id?'/'+item.id:''),profile||item.id?'PUT':'POST',data);
      if (result?.id) item.id = result.id;
      const message = post && !published(item) && published(data) ? '已发布' : '已保存';
      Object.assign(item,data);
      dirty = false;
      $('#state').textContent = message;
      notify(message);
    } finally {
      form.inert = false;
      saving = false;
      previous?.focus({preventScroll:true});
    }
  });
}

if ($('#login')) {
  $('#reveal').onclick = () => {
    const input = $('#password');
    const show = input.type==='password';
    input.type = show?'text':'password';
    $('#reveal').setAttribute('aria-label',show?'隐藏密码':'显示密码');
    $('#reveal').innerHTML = icon(show?'hide':'eye');
    input.focus();
  };
  $('#login').onsubmit = run(async()=>{
    notify('');
    await api('login','POST',Object.fromEntries(new FormData($('#login'))));
    location.replace('/admin/');
  });
} else {
  $('#open').onclick = () => drawer(true);
  $('#close').onclick = $('#shade').onclick = () => drawer(false);
  matchMedia('(max-width: 800px)').onchange = () => drawer(false);
  $('#logout').onclick = run(async()=>{
    drawer(false);
    if (!await mayLeave()) return;
    await api('logout','POST');
    dirty = false;
    location.replace('/admin/login.html');
  });
  document.querySelectorAll('[data-tab]').forEach(b=>b.onclick = run(()=>{
    filter='all'; query='';
    return navigate(b.dataset.tab);
  }));
  document.querySelectorAll('[data-new]').forEach(b=>b.onclick = run(()=>navigate('posts',{category:'随笔',status:'DRAFT'})));
  window.addEventListener('keydown',event=>{
    if (event.key==='Escape' && !$('#shade').hidden) drawer(false);
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase()==='s' && $('#editor')) {
      event.preventDefault();
      if (!saving && !$('dialog').open && !view.inert) $('#editor').requestSubmit();
    }
  });
  window.addEventListener('beforeunload',event=>{
    if (dirty) { event.preventDefault(); event.returnValue = true; }
  });
  window.addEventListener('pageshow',event=>{ if(event.persisted) location.reload(); });
  navigate('home').catch(error=>notify(error.message,true));
}

