import {escape as e, markdown} from './markdown.js';
const $ = selector => document.querySelector(selector);
const link = p => 'post.html?slug='+encodeURIComponent(p.slug);
const date = p => '<time datetime="'+e(p.publishedAt.slice(0,10))+'">'+e(p.publishedAt.slice(0,10).replaceAll('-','.'))+'</time>';
async function get(path) {
  const res = await fetch('/api/'+path);
  if (!res.ok) throw Error(res.status === 404 ? '没有找到这篇文章。' : '暂时无法读取内容。');
  return res.json();
}

function notes(md) {
  return markdown(md).replaceAll('<section>', '<section class="note" data-reveal>');
}

async function read(profile) {
  const slug = new URLSearchParams(location.search).get('slug');
  if (!/^[\w-]+$/.test(slug || '')) throw Error('没有找到这篇文章。');
  const p = await get('posts/'+slug);
  document.title = p.title+' · '+profile.authorName;
  $('#essay-name').textContent = p.title;
  $('.all-essays').href = 'posts.html#post-'+slug;
  $('.byline').innerHTML = date(p)+'<span>'+e(p.category)+'</span><span>'+e(profile.authorName)+'</span>';
  const chapters = [];
  $('.prose').innerHTML = markdown(p.contentMd,chapters);
  $('.chapters').innerHTML = chapters.join('');
  $('.afterword').innerHTML = (p.prev ? '<a href="'+link(p.prev)+'">← 上一篇 <strong>'+e(p.prev.title)+'</strong></a>' : '<a href="posts.html">← 全部文章</a>') +
    (p.next ? '<a href="'+link(p.next)+'">下一篇 <strong>'+e(p.next.title)+'</strong> →</a>' : '<a href="posts.html">全部文章 →</a>');
  await import('./reader.js');
}

function entries(posts, home) {
  const html = posts.slice(0,home ? 2 : posts.length).map(p =>
    '<a class="entry" id="post-'+e(p.slug)+'" data-reveal href="'+link(p)+'">'+date(p)+
    '<span class="entry-title">'+e(p.title)+'</span><span class="excerpt">'+e(p.excerpt)+'</span></a>').join('');
  const target = home ? $('#posts .turn') : $('#posts');
  target.insertAdjacentHTML(home ? 'beforebegin' : 'beforeend',html || '<p>还没有公开文章。</p>');
}

async function projects(works, home, posts) {
  const desk = works.find(w => w.slug === 'deskhub');
  const current = home ? works[0] : desk;
  if (current) {
    const title = home ? $('#works h3') : $('.project-name');
    title.innerHTML = e(current.name)+' <small>'+e(current.statusLabel)+'</small>';
    title.nextElementSibling.textContent = current.summary;
    if (home) {
      if (current !== desk) { $('.desk-link').remove(); $('.project').style.display = 'block'; }
      else $('.desk-link').ariaLabel = '查看 '+current.name+' 作品';
      return;
    }
    $('#works').ariaLabel = current.name;
    $('.desk-tour dl').innerHTML = current.highlights.map((h,i) =>
      '<dt data-spot="'+(['links','folders','weather'][i] || i)+'">'+e(h.title)+'</dt><dd>'+e(h.description)+'</dd>').join('');
    if (current.highlights.length) await import('./desk-tour.js');
    else $('.desk-tour').remove();
  } else {
    $('.project').remove();
    if (!works.length) $('#works').insertAdjacentHTML('beforeend','<p>作品整理中。</p>');
  }
  if (home) return;
  const related = posts.find(p => p.slug === 'desktop');
  for (const w of works) {
    let body = notes(w.detailMd);
    if (w === desk && related) body = body.replace('</section>','<a class="related" href="'+link(related)+'">读随笔《'+e(related.title)+'》 →</a></section>');
    if (w !== desk) body = '<section class="note" data-reveal><h2>'+e(w.name)+' <small>'+e(w.statusLabel)+'</small></h2><p>'+e(w.summary)+'</p>'+
      w.highlights.map(h=>'<p><strong>'+e(h.title)+'</strong> '+e(h.description)+'</p>').join('')+'</section>'+body;
    const beforeDesk = desk && works.indexOf(w) < works.indexOf(desk);
    (beforeDesk ? $('#works') : $('footer')).insertAdjacentHTML('beforebegin',body);
  }
}

async function render() {
  const home = !!$('#home');
  const [profile, posts, works] = await Promise.all([get('profile'), $('#posts') || $('#works') ? get('posts') : null, $('#works') ? get('works') : null]);
  document.title = document.title.replace('Ricyn',profile.authorName);
  $('footer span').textContent = '© '+profile.authorName;
  if (home) {
    $('.intro h1 span').textContent = profile.authorName;
    $('.hero-now').textContent = profile.nowStatus;
    if (profile.greeting !== '你好呀，我是 Ricyn。') $('.greeting').textContent = profile.greeting;
    if (profile.authorName !== 'Ricyn') $('.intro h1').textContent = profile.authorName;
  }
  if ($('.sign-off')) {
    $('.page-heading p').textContent = profile.greeting;
    $('.sign-off p').textContent = profile.contactNote;
    $('.sign-off').insertAdjacentHTML('beforebegin',notes(profile.aboutMd));
  }
  if ($('#posts')) entries(posts,home);
  if (works) await projects(works,home,posts);
  if ($('.essay')) await read(profile);
}
render().catch(error => {
  $('main').textContent = error.message;
}).finally(() => {
  document.documentElement.dataset.ready = 'true';
  document.dispatchEvent(new Event('rendered'));
  if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
});
window.addEventListener('pageshow', event => { if (event.persisted) location.reload(); });
