import type { Project } from '../types/knight';

function resolvePath(base: string, rel: string): string {
  const clean = rel.replace(/^\.\//, '').replace(/^\//, '').split('#')[0].split('?')[0];
  if (!base || !base.includes('/')) return clean;
  const dir = base.slice(0, base.lastIndexOf('/') + 1);
  return dir + clean;
}

function findFile(files: Record<string, string>, base: string, ref: string): string | null {
  const candidate = resolvePath(base, ref);
  if (files[candidate] !== undefined) return candidate;
  const clean = ref.replace(/^\.\//, '').replace(/^\//, '').split('#')[0].split('?')[0];
  if (files[clean] !== undefined) return clean;
  const byName = Object.keys(files).find((k) => k.toLowerCase() === clean.toLowerCase());
  return byName || null;
}

export function injectSecrets(html: string, secrets?: Record<string, string>): string {
  if (!secrets || !Object.keys(secrets).length) return html;
  let out = html;
  Object.entries(secrets).forEach(([name, value]) => {
    const v = JSON.stringify(value);
    const patterns = [
      new RegExp('import\\.meta\\.env\\.VITE_' + name, 'g'),
      new RegExp('process\\.env\\.' + name, 'g'),
      new RegExp("process\\.env\\[['\"]" + name + "['\"]\\]", 'g'),
    ];
    patterns.forEach((p) => {
      out = out.replace(p, v);
    });
  });
  const envScript = `<script>window.ENV = ${JSON.stringify(secrets)};</script>`;
  return out.includes('<head>') ? out.replace('<head>', '<head>' + envScript) : envScript + out;
}

export function inlineProject(project: Project, entryFile?: string): string {
  const files = project.files || {};
  const entry =
    entryFile ||
    Object.keys(files).find((n) => n.toLowerCase() === 'index.html') ||
    Object.keys(files).find((n) => /\.(html|htm)$/i.test(n));

  if (!entry || files[entry] === undefined) {
    return '<!DOCTYPE html><html><body style="font-family:sans-serif;background:#111;color:#eee;padding:30px"><h2>No HTML entry file</h2><p>Add an index.html file to preview this project.</p></body></html>';
  }

  let html = String(files[entry] || '');

  // Inline local <link rel="stylesheet" href="...">
  html = html.replace(/<link\b([^>]*?)href=["']([^"']+)["']([^>]*?)>/gi, (full, a, href, b) => {
    if (!/stylesheet/i.test(a + b) || /^(https?:|data:|\/\/)/i.test(href)) return full;
    const match = findFile(files, entry, href);
    if (!match) return full;
    return `<style>\n${files[match]}\n</style>`;
  });

  // Inline local <script src="..."></script>
  html = html.replace(/<script\b([^>]*?)src=["']([^"']+)["']([^>]*?)><\/script>/gi, (full, a, src, b) => {
    if (/^(https?:|data:|\/\/)/i.test(src)) return full;
    const match = findFile(files, entry, src);
    if (!match) return full;
    return `<script ${a} ${b}>\n${files[match]}\n</script>`;
  });

  // Inline local <img src="..."> data URLs
  html = html.replace(/(<img\b[^>]*?\bsrc=["'])([^"']+)(["'])/gi, (full, pre, src, post) => {
    if (/^(https?:|data:|\/\/)/i.test(src)) return full;
    const match = findFile(files, entry, src);
    if (!match) return full;
    return `${pre}${files[match]}${post}`;
  });

  // Bridge console + runtime errors to parent window
  const bridge = `<script>
(function(){
  var send = function(level, args){
    try{ parent.postMessage({ type: 'knight-preview-log', level: level, text: Array.prototype.slice.call(args).map(function(x){ return typeof x==='string'?x:JSON.stringify(x); }).join(' ') }, '*'); }catch(e){}
  };
  ['log','warn','error'].forEach(function(k){
    var orig = console[k];
    console[k] = function(){ send(k, arguments); if(orig) orig.apply(console, arguments); };
  });
  window.addEventListener('error', function(e){ send('error', [e.message + (e.lineno ? ' (line '+e.lineno+')' : '')]); });
})();
</script>`;

  html = injectSecrets(html, project.secrets);
  return html.includes('</head>') ? html.replace('</head>', bridge + '</head>') : bridge + html;
}
