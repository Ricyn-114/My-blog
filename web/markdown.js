export const escape = value => String(value).replace(/[&<>"']/g, c =>
  ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);

function inline(text) {
  let result = '', cursor = 0;
  for (const m of text.matchAll(/`([^`]+)`|\[([^\]]+)\]\(([^)\s]+)\)|\*\*([^*]+)\*\*/g)) {
    result += escape(text.slice(cursor, m.index));
    cursor = m.index + m[0].length;
    if (m[1]) result += '<code>'+escape(m[1])+'</code>';
    else if (m[4]) result += '<strong>'+escape(m[4])+'</strong>';
    else {
      try {
        const url = new URL(m[3].replace(/^article-(desktop|window)\.html$/, 'post.html?slug=$1'), location.origin+'/');
        if (!['http:', 'https:', 'mailto:'].includes(url.protocol)) throw Error();
        result += '<a href="'+escape(url.href)+'">'+escape(m[2])+'</a>';
      } catch { result += escape(m[2]); }
    }
  }
  return result + escape(text.slice(cursor));
}

export function markdown(source, chapters = null) {
  const lines = source.replace(/\r/g,'').split('\n');
  const sections = [];
  let html = '', i = 0;
  const flush = () => { if (html) sections.push(html); html = ''; };
  while (i < lines.length) {
    let line = lines[i++];
    if (!line.trim()) continue;
    if (line.startsWith('```')) {
      const start = i;
      while (i < lines.length && !lines[i].startsWith('```')) i++;
      html += '<pre><code>'+escape(lines.slice(start,i++).join('\n'))+'</code></pre>';
    } else if (/^##\s/.test(line)) {
      flush();
      const title = line.slice(3).trim();
      if (chapters) {
        const n = String(chapters.length + 1).padStart(2,'0');
        const label = '<span aria-hidden="true">'+n+'</span>'+escape(title);
        chapters.push('<a href="#s'+n+'">'+label+'</a>');
        html = '<h2 id="s'+n+'" tabindex="-1">'+label+'</h2>';
      } else html = '<h2>'+inline(title)+'</h2>';
    } else if (/^>\s?/.test(line)) {
      html += '<blockquote>'+inline(line.slice(1))+'</blockquote>';
    } else if (/^([-*]|\d+\.)\s/.test(line)) {
      const ordered = /^\d/.test(line), tag = ordered ? 'ol' : 'ul';
      const prefix = ordered ? /^\d+\.\s/ : /^[-*]\s/;
      html += '<'+tag+'>';
      i--;
      while (i < lines.length && prefix.test(lines[i]))
        html += '<li>'+inline(lines[i++].replace(prefix,''))+'</li>';
      html += '</'+tag+'>';
    } else {
      while (i < lines.length && lines[i].trim() && !/^(##\s|>|```|[-*]\s|\d+\.\s)/.test(lines[i])) line += '\n'+lines[i++];
      html += '<p>'+inline(line)+'</p>';
    }
  }
  flush();
  return sections.map(s => '<section>'+s+'</section>').join('');
}
