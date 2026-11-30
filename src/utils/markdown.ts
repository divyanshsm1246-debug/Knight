import { esc } from './crypto';

export function miniMarkdown(src: string): string {
  const lines = String(src || '').replace(/\r/g, '').split('\n');
  let out = '';
  let inCode = false;
  let list: 'ul' | 'ol' | null = null;
  let para: string[] = [];

  const inline = (t: string) =>
    esc(t)
      .replace(/`([^`]+)`/g, '<code style="background:rgba(255,255,255,.08);padding:1px 5px;border-radius:5px;font-family:JetBrains Mono,monospace;font-size:.85em;">$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
      .replace(/(^|[^*])\*([^*]+)\*/g, '$1<i>$2</i>')
      .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer" style="color:#F3C623;text-decoration:underline;">$1</a>');

  const flushP = () => {
    if (para.length) {
      out += '<p style="margin:6px 0;line-height:1.6;">' + inline(para.join(' ')) + '</p>';
      para = [];
    }
  };
  const flushL = () => {
    if (list) {
      out += '</' + list + '>';
      list = null;
    }
  };

  lines.forEach((l) => {
    if (/^```/.test(l)) {
      flushP();
      flushL();
      out += inCode
        ? '</code></pre>'
        : '<pre style="background:rgba(0,0,0,.45);padding:12px;border-radius:10px;overflow:auto;margin:8px 0;font-family:JetBrains Mono,monospace;font-size:.8em;"><code>';
      inCode = !inCode;
      return;
    }
    if (inCode) {
      out += esc(l) + '\n';
      return;
    }
    let m: RegExpExecArray | null;
    if ((m = /^(#{1,4})\s+(.*)/.exec(l))) {
      flushP();
      flushL();
      const lvl = m[1].length;
      out += `<h${lvl} style="margin:12px 0 6px;font-weight:700;color:#F0F0F0;">${inline(m[2])}</h${lvl}>`;
      return;
    }
    if ((m = /^\s*[-*]\s+(.*)/.exec(l))) {
      flushP();
      if (list !== 'ul') {
        flushL();
        out += '<ul style="padding-left:1.4em;margin:6px 0;list-style:disc;">';
        list = 'ul';
      }
      out += '<li>' + inline(m[1]) + '</li>';
      return;
    }
    if ((m = /^\s*\d+\.\s+(.*)/.exec(l))) {
      flushP();
      if (list !== 'ol') {
        flushL();
        out += '<ol style="padding-left:1.4em;margin:6px 0;list-style:decimal;">';
        list = 'ol';
      }
      out += '<li>' + inline(m[1]) + '</li>';
      return;
    }
    if (!l.trim()) {
      flushP();
      flushL();
      return;
    }
    if ((m = /^>\s?(.*)/.exec(l))) {
      flushP();
      flushL();
      out += '<blockquote style="border-left:3px solid rgba(255,255,255,.2);padding-left:12px;color:#9BA1A6;margin:8px 0;">' + inline(m[1]) + '</blockquote>';
      return;
    }
    flushL();
    para.push(l.trim());
  });
  if (inCode) out += '</code></pre>';
  flushP();
  flushL();
  return out;
}
