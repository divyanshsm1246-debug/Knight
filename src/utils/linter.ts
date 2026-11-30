import type { LintIssue } from '../types/knight';
import { extOf } from './crypto';

export const COMPILER_LANGS: [string, string, string][] = [
  ['javascript', 'JavaScript', 'console.log("Hello from Knight!");'],
  ['python', 'Python', 'name = input() or "Knight"\nprint(f"Hello, {name}!")'],
  ['typescript', 'TypeScript', 'const msg: string = "Hello from TypeScript";\nconsole.log(msg);'],
  ['java', 'Java', 'public class Main {\n  public static void main(String[] args) {\n    System.out.println("Hello from Java");\n  }\n}'],
  ['c', 'C', '#include <stdio.h>\nint main() {\n  printf("Hello from C\\n");\n  return 0;\n}'],
  ['cpp', 'C++', '#include <iostream>\nint main() {\n  std::cout << "Hello from C++" << std::endl;\n  return 0;\n}'],
  ['csharp', 'C#', 'using System;\nclass Program {\n  static void Main() {\n    Console.WriteLine("Hello from C#");\n  }\n}'],
  ['go', 'Go', 'package main\nimport "fmt"\nfunc main() {\n  fmt.Println("Hello from Go")\n}'],
  ['rust', 'Rust', 'fn main() {\n    println!("Hello from Rust");\n}'],
  ['kotlin', 'Kotlin', 'fun main() {\n    println("Hello from Kotlin")\n}'],
  ['swift', 'Swift', 'print("Hello from Swift")'],
  ['dart', 'Dart', 'void main() {\n  print("Hello from Dart");\n}'],
  ['php', 'PHP', '<?php\necho "Hello from PHP\\n";'],
  ['ruby', 'Ruby', 'puts "Hello from Ruby"'],
  ['perl', 'Perl', 'print "Hello from Perl\\n";'],
  ['lua', 'Lua', 'print("Hello from Lua")'],
  ['r', 'R', 'cat("Hello from R\\n")'],
  ['scala', 'Scala', 'object Main extends App {\n  println("Hello from Scala")\n}'],
  ['haskell', 'Haskell', 'main :: IO ()\nmain = putStrLn "Hello from Haskell"'],
  ['elixir', 'Elixir', 'IO.puts("Hello from Elixir")'],
  ['fsharp', 'F#', 'printfn "Hello from F#"'],
  ['groovy', 'Groovy', 'println "Hello from Groovy"'],
  ['ocaml', 'OCaml', 'let () = print_endline "Hello from OCaml"'],
  ['pascal', 'Pascal', "program Hello;\nbegin\n  writeln('Hello from Pascal');\nend."],
  ['fortran', 'Fortran', 'program hello\n  print *, "Hello from Fortran"\nend program hello'],
  ['cobol', 'COBOL', '       IDENTIFICATION DIVISION.\n       PROGRAM-ID. HELLO.\n       PROCEDURE DIVISION.\n           DISPLAY "Hello from COBOL".\n           STOP RUN.'],
  ['prolog', 'Prolog', ":- initialization(main).\nmain :- write('Hello from Prolog'), nl."],
  ['bash', 'Bash', 'echo "Hello from Bash"'],
  ['sql', 'SQL (SQLite)', "CREATE TABLE t(x INT);\nINSERT INTO t VALUES (1),(2),(3);\nSELECT SUM(x) FROM t;"],
];

export const LANG_SAMPLES: Record<string, string> = Object.fromEntries(COMPILER_LANGS.map((l) => [l[0], l[2]]));

interface LintCfg {
  slash?: boolean;
  block?: boolean;
  sq?: boolean;
  dq?: boolean;
  bt?: boolean;
  tpl?: boolean;
  regex?: boolean;
  multiRaw?: boolean;
  hash?: boolean;
  hashAny?: boolean;
  multi?: boolean;
  triple?: boolean;
}

const LINT_CFG: Record<string, LintCfg> = {
  js: { slash: true, block: true, sq: true, dq: true, bt: true, tpl: true, regex: true },
  c: { slash: true, block: true, sq: true, dq: true },
  go: { slash: true, block: true, sq: true, dq: true, bt: true, multiRaw: true },
  rust: { slash: true, block: true, dq: true },
  php: { slash: true, hash: true, block: true, sq: true, dq: true, multi: true },
  py: { hash: true, hashAny: true, sq: true, dq: true, triple: true },
  hash: { hash: true, sq: true, dq: true, multi: true },
  css: { block: true, sq: true, dq: true },
  json: {},
};

export const LINT_BY_EXT: Record<string, string> = {
  js: 'js', mjs: 'js', jsx: 'js', ts: 'js', tsx: 'js', json: 'json', html: 'html', htm: 'html', css: 'css',
  py: 'py', java: 'c', c: 'c', h: 'c', cpp: 'c', cc: 'c', cs: 'c', kt: 'c', swift: 'c', dart: 'c', scala: 'c',
  go: 'go', rs: 'rust', php: 'php', rb: 'hash', sh: 'hash', pl: 'hash', r: 'hash', lua: 'hash', ex: 'hash', exs: 'hash',
};

export const LINT_BY_TERM_LANG: Record<string, string> = {
  javascript: 'js', typescript: 'js', python: 'py', java: 'c', c: 'c', cpp: 'c', csharp: 'c', kotlin: 'c',
  swift: 'c', dart: 'c', scala: 'c', go: 'go', rust: 'rust', php: 'php', ruby: 'hash', perl: 'hash',
  lua: 'hash', r: 'hash', bash: 'hash', elixir: 'hash', groovy: 'c',
};

export function lintKindForFile(name: string): string | null {
  return LINT_BY_EXT[extOf(name)] || null;
}

export function scanBrackets(src: string, cfg: LintCfg) {
  const issues: LintIssue[] = [];
  const stack: { ch?: string; t?: string; line: number; col: number }[] = [];
  const pairs: Record<string, string> = { ')': '(', ']': '[', '}': '{' };
  const lineDepth: Record<number, number> = { 1: 0 };
  const lineInStr: Record<number, boolean> = { 1: false };
  const n = src.length;
  let i = 0;
  let line = 1;
  let col = 1;
  let multi = false;
  let lastSig = '';
  let lastWord = '';
  let fatal = false;
  let strErr = false;

  const adv = (k = 1) => {
    for (let j = 0; j < k && i < n; j++) {
      if (src[i] === '\n') {
        line++;
        col = 1;
        lineDepth[line] = stack.length;
        lineInStr[line] = multi;
      } else {
        col++;
      }
      i++;
    }
  };
  const err = (l: number, c: number, message: string, severity: 'error' | 'warning' = 'error') =>
    issues.push({ line: l, col: c, severity, message });
  const REGEX_AFTER = /^(return|typeof|instanceof|in|of|case|delete|void|throw|new|else|do|yield|await)$/;

  const scanTemplate = (sl: number, sc: number) => {
    multi = true;
    while (i < n) {
      const c = src[i];
      if (c === '\\') { adv(2); continue; }
      if (c === '`') { adv(); multi = false; lastSig = '`'; return; }
      if (cfg.tpl && c === '$' && src[i + 1] === '{') {
        stack.push({ t: 'tpl', line: sl, col: sc });
        adv(2);
        multi = false;
        lastSig = '{';
        return;
      }
      adv();
    }
    multi = false;
    err(sl, sc, 'Unterminated template string (a ` was never closed).');
  };

  while (i < n && !fatal) {
    const ch = src[i];
    const two = src.slice(i, i + 2);
    if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r') { adv(); continue; }
    if (cfg.slash && two === '//') { while (i < n && src[i] !== '\n') adv(); continue; }
    if (cfg.hash && ch === '#' && (cfg.hashAny || i === 0 || /\s/.test(src[i - 1]))) {
      while (i < n && src[i] !== '\n') adv();
      continue;
    }
    if (cfg.block && two === '/*') {
      const sl = line, sc = col, end = src.indexOf('*/', i + 2);
      if (end < 0) { err(sl, sc, 'Comment opened with /* is never closed.'); break; }
      adv(end + 2 - i);
      continue;
    }
    if (cfg.triple && (src.slice(i, i + 3) === '"""' || src.slice(i, i + 3) === "'''")) {
      const q = src.slice(i, i + 3), sl = line, sc = col;
      adv(3);
      multi = true;
      let closed = false;
      while (i < n) {
        if (src[i] === '\\') { adv(2); continue; }
        if (src.slice(i, i + 3) === q) { adv(3); closed = true; break; }
        adv();
      }
      multi = false;
      if (!closed) err(sl, sc, 'Triple-quoted string is never closed.');
      lastSig = '"';
      continue;
    }
    if ((ch === '"' && cfg.dq) || (ch === "'" && cfg.sq)) {
      const q = ch, sl = line, sc = col;
      adv();
      let closed = false;
      while (i < n) {
        const c = src[i];
        if (c === '\\') { adv(2); continue; }
        if (c === q) { adv(); closed = true; break; }
        if (c === '\n' && !cfg.multi) break;
        adv();
      }
      if (!closed) { err(sl, sc, `Unterminated string: the ${q} opened here is never closed on that line.`); strErr = true; }
      lastSig = '"';
      continue;
    }
    if (ch === '`' && cfg.bt) { const sl = line, sc = col; adv(); scanTemplate(sl, sc); continue; }
    if (
      cfg.regex &&
      ch === '/' &&
      (lastSig === '' || /[(,=:[!&|?{};+\-*%<>~^]/.test(lastSig) || (lastSig === 'a' && REGEX_AFTER.test(lastWord)))
    ) {
      const si = i, sl = line, sc = col;
      let inClass = false, ok = false;
      adv();
      while (i < n && src[i] !== '\n') {
        const c = src[i];
        if (c === '\\') { adv(2); continue; }
        if (c === '[') inClass = true;
        else if (c === ']') inClass = false;
        else if (c === '/' && !inClass) { adv(); ok = true; break; }
        adv();
      }
      if (ok) { lastSig = '/re'; continue; }
      i = si; line = sl; col = sc; adv(); lastSig = '/';
      continue;
    }
    if (ch === '(' || ch === '[' || ch === '{') { stack.push({ ch, line, col }); lastSig = ch; adv(); continue; }
    if (ch === ')' || ch === ']' || ch === '}') {
      const top = stack[stack.length - 1];
      if (ch === '}' && top && top.t === 'tpl') { stack.pop(); adv(); scanTemplate(top.line, top.col); continue; }
      if (strErr) { fatal = true; break; }
      if (!top) { err(line, col, `Unexpected '${ch}' with nothing open to close.`); fatal = true; break; }
      if (top.ch !== pairs[ch]) {
        err(line, col, `Found '${ch}' but the '${top.ch}' opened on line ${top.line} is still open.`);
        fatal = true;
        break;
      }
      stack.pop();
      lastSig = ch;
      adv();
      continue;
    }
    if (/[A-Za-z_$]/.test(ch)) {
      let w = '';
      while (i < n && /[\w$]/.test(src[i])) { w += src[i]; adv(); }
      lastWord = w;
      lastSig = 'a';
      continue;
    }
    if (/[0-9]/.test(ch)) { while (i < n && /[\w.]/.test(src[i])) adv(); lastSig = '0'; continue; }
    lastSig = ch;
    adv();
  }
  if (!fatal && !strErr) {
    stack.filter((s) => !s.t).slice(-3).forEach((s) => err(s.line, s.col, `'${s.ch}' opened here is never closed.`));
  }
  return { issues, lineDepth, lineInStr };
}

export function lintJsEngine(src: string, lineOffset = 0): LintIssue[] {
  const blank = (m: string) => m.replace(/[^\n]/g, ' ');
  const code = src
    .replace(/^\s*import\s[\s\S]*?from\s*['"][^'"]+['"];?/gm, blank)
    .replace(/^\s*import\s*['"][^'"]+['"];?/gm, blank)
    .replace(/^(\s*)export\s+default\s+/gm, '$1')
    .replace(/^(\s*)export\s+(?=[\w{*])/gm, '$1');
  const AsyncFn = Object.getPrototypeOf(async function () {}).constructor as new (body: string) => unknown;
  const test = (text: string) => {
    try { new AsyncFn(text); return null; }
    catch (e) { return e instanceof Error ? e.message : 'Syntax error'; }
  };
  const msg = test(code);
  if (!msg) return [];
  const lines = code.split('\n');
  let lineNo = lines.length;
  if (lines.length <= 4000 && !/end of input/i.test(msg)) {
    let lo = 1, hi = lines.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (test(lines.slice(0, mid).join('\n')) === msg) hi = mid;
      else lo = mid + 1;
    }
    lineNo = lo;
  }
  return [{ line: lineNo + lineOffset, col: 1, severity: 'error', message: 'JavaScript syntax error: ' + msg }];
}

export function lintJson(src: string): LintIssue[] {
  if (!src.trim()) return [];
  try { JSON.parse(src); return []; }
  catch (e) {
    const m = String(e instanceof Error ? e.message : e);
    let line = 1, col = 1;
    const lc = /line (\d+) column (\d+)/.exec(m);
    const pos = /position (\d+)/.exec(m);
    if (lc) { line = +lc[1]; col = +lc[2]; }
    else if (pos) {
      const before = src.slice(0, +pos[1]).split('\n');
      line = before.length;
      col = before[before.length - 1].length + 1;
    }
    return [{ line, col, severity: 'error', message: 'Invalid JSON: ' + m }];
  }
}

export function lintPython(src: string): LintIssue[] {
  const { issues, lineDepth, lineInStr } = scanBrackets(src, LINT_CFG.py);
  if (issues.length) return issues;
  const lines = src.split('\n');
  let tabs = false, spaces = false, expectBlock = false;
  const blockHead = /^\s*(def|class|if|elif|else|for|while|try|except|finally|with|async\s+def|async\s+for|async\s+with)\b/;
  lines.forEach((raw, idx) => {
    const ln = idx + 1;
    if (lineInStr[ln] || lineDepth[ln] > 0) return;
    const code = raw.replace(/#.*$/, '');
    if (!code.trim()) return;
    const ind = /^([ \t]*)/.exec(code)?.[1] || '';
    if (ind.includes('\t')) tabs = true;
    if (ind.includes(' ')) spaces = true;
    if (expectBlock && !ind) issues.push({ line: ln, col: 1, severity: 'error', message: 'Expected an indented block after the : on the line above.' });
    expectBlock = false;
    if (blockHead.test(code) && !/:\s*(\\|#|$)/.test(code.trimEnd())) {
      issues.push({ line: ln, col: code.length, severity: 'warning', message: 'Looks like a Python block header missing ":" at the end.' });
    }
    if (/:\s*$/.test(code.trimEnd())) expectBlock = true;
  });
  if (tabs && spaces) issues.push({ line: 1, col: 1, severity: 'error', message: 'Tabs and spaces are mixed for indentation (Python rejects this).' });
  return issues;
}

export function lintHtml(src: string): LintIssue[] {
  const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr', '!doctype']);
  const issues: LintIssue[] = [];
  const stack: { tag: string; line: number }[] = [];
  let i = 0, line = 1;
  const linesBetween = (a: number, b: number) => {
    let n = 0;
    for (let k = a; k < b; k++) if (src[k] === '\n') n++;
    return n;
  };
  while (i < src.length) {
    const lt = src.indexOf('<', i);
    if (lt < 0) break;
    line += linesBetween(i, lt);
    if (src.slice(lt, lt + 4) === '<!--') {
      const end = src.indexOf('-->', lt + 4);
      if (end < 0) { issues.push({ line, col: 1, severity: 'error', message: 'HTML comment <!-- is never closed.' }); break; }
      line += linesBetween(lt, end + 3);
      i = end + 3;
      continue;
    }
    let gt = -1, q: string | null = null;
    for (let k = lt + 1; k < src.length; k++) {
      const c = src[k];
      if (q) { if (c === q) q = null; }
      else if (c === '"' || c === "'") q = c;
      else if (c === '>') { gt = k; break; }
    }
    if (gt < 0) { issues.push({ line, col: 1, severity: 'error', message: 'Unclosed "<" in HTML tag.' }); break; }
    const inner = src.slice(lt + 1, gt).trim();
    const close = inner[0] === '/';
    const selfClose = inner.endsWith('/');
    const m = /^\/?\s*([A-Za-z!][\w:-]*)/.exec(inner);
    if (m) {
      const tag = m[1].toLowerCase();
      if (!close && (tag === 'script' || tag === 'style') && !selfClose) {
        const end = src.toLowerCase().indexOf('</' + tag, gt + 1);
        if (end < 0) { issues.push({ line, col: 1, severity: 'error', message: `<${tag}> is never closed with </${tag}>.` }); break; }
        if (tag === 'script' && !/\btype\s*=\s*['"]module/i.test(inner) && !/\bsrc\s*=/.test(inner)) {
          const offset = line + linesBetween(lt, gt + 1) - 1;
          issues.push(...lintJsEngine(src.slice(gt + 1, end), offset));
        }
        const closeGt = src.indexOf('>', end);
        line += linesBetween(lt, (closeGt < 0 ? end + 8 : closeGt + 1));
        i = (closeGt < 0 ? end + 8 : closeGt + 1);
        continue;
      }
      if (!VOID.has(tag) && !tag.startsWith('!')) {
        if (close) {
          if (!stack.length || stack[stack.length - 1].tag !== tag) {
            const top = stack[stack.length - 1];
            issues.push({ line, col: 1, severity: 'warning', message: top ? `Found </${tag}> while <${top.tag}> (line ${top.line}) is still open.` : `Unexpected </${tag}> with no matching <${tag}>.` });
          } else {
            stack.pop();
          }
        } else if (!selfClose) {
          stack.push({ tag, line });
        }
      }
    }
    line += linesBetween(lt, gt + 1);
    i = gt + 1;
  }
  stack.slice(-3).forEach((s) => issues.push({ line: s.line, col: 1, severity: 'warning', message: `<${s.tag}> opened here is never closed.` }));
  return issues;
}

export function lintSource(kind: string, src: string, opts?: { ts?: boolean }): LintIssue[] {
  let res: LintIssue[] = [];
  try {
    if (kind === 'json') res = lintJson(src);
    else if (kind === 'html') res = lintHtml(src);
    else if (kind === 'py') res = lintPython(src);
    else if (LINT_CFG[kind]) {
      res = scanBrackets(src, LINT_CFG[kind]).issues;
      if (kind === 'js' && !res.length && !opts?.ts) res = lintJsEngine(src, 0);
    }
  } catch (e) {
    res = [{ line: 1, col: 1, severity: 'warning', message: 'The error finder could not read this file: ' + (e instanceof Error ? e.message : String(e)) }];
  }
  return res.sort((a, b) => a.line - b.line || a.col - b.col);
}

export function runJsLocally(code: string, stdin = ''): Promise<{ stdout: string; stderr: string; status?: string }> {
  return new Promise((resolve) => {
    const head = `const out = [], lines = ${JSON.stringify(String(stdin || ''))}.split('\\n'); let li = 0;
const fmt = (a) => a.map(x => typeof x === 'string' ? x : (() => { try { return JSON.stringify(x, null, 2); } catch { return String(x); } })()).join(' ');
const console = { log: (...a) => out.push(fmt(a)), info: (...a) => out.push(fmt(a)), warn: (...a) => out.push(fmt(a)), error: (...a) => out.push('ERR ' + fmt(a)) };
const prompt = () => (li < lines.length ? lines[li++] : null);
const readline = prompt;
const __line = (e) => { const m = /:(\\d+):\\d+/.exec(String(e && e.stack || '')); return m ? +m[1] - OFFSET : 0; };
self.onmessage = async () => {
  try { await (async () => {
`;
    const OFFSET = (head.match(/\n/g) || []).length;
    const tail = `\n  })(); postMessage({ stdout: out.join('\\n'), stderr: '', status: 'Accepted' }); }
  catch (e) { const l = __line(e); postMessage({ stdout: out.join('\\n'), stderr: (e && e.name ? e.name + ': ' + e.message : String(e)) + (l > 0 ? '\\n    at line ' + l : ''), status: 'Runtime Error' }); }
};`;
    const src = head.replace('OFFSET', String(OFFSET)) + code + tail;
    let w: Worker | undefined;
    let url = '';
    try {
      url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
      w = new Worker(url);
    } catch (e) {
      resolve({ stdout: '', stderr: 'Could not start the in-browser runner: ' + (e instanceof Error ? e.message : String(e)) });
      return;
    }
    const done = (r: { stdout: string; stderr: string; status?: string }) => {
      clearTimeout(t);
      w?.terminate();
      URL.revokeObjectURL(url);
      resolve(r);
    };
    const t = setTimeout(() => done({ stdout: '', stderr: 'Stopped: the code ran for more than 8 seconds.' }), 8000);
    w.onmessage = (e) => done(e.data);
    w.onerror = (e) => done({ stdout: '', stderr: (e.message || 'Script error') + (e.lineno ? '\n    at line ' + (e.lineno - OFFSET) : '') });
    w.postMessage(1);
  });
}
