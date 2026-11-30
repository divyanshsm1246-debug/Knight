import { esc } from './crypto';

export interface DiffOp {
  t: 'eq' | 'add' | 'del';
  text: string;
  a?: number;
  b?: number;
}

export function lcsOps(A: string[], B: string[]): DiffOp[] {
  const n = A.length, m = B.length;
  const dp = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = A[i] === B[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const ops: DiffOp[] = [];
  let i = 0, j = 0;
  while (i < n && j < m) {
    if (A[i] === B[j]) { ops.push({ t: 'eq', text: A[i] }); i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) ops.push({ t: 'del', text: A[i++] });
    else ops.push({ t: 'add', text: B[j++] });
  }
  while (i < n) ops.push({ t: 'del', text: A[i++] });
  while (j < m) ops.push({ t: 'add', text: B[j++] });
  return ops;
}

export function diffLines(a: string, b: string): DiffOp[] {
  const A = a === '' || a == null ? [] : String(a).split('\n');
  const B = b === '' || b == null ? [] : String(b).split('\n');
  const n = A.length, m = B.length;
  let s = 0;
  while (s < n && s < m && A[s] === B[s]) s++;
  let e = 0;
  while (e < n - s && e < m - s && A[n - 1 - e] === B[m - 1 - e]) e++;
  const a2 = A.slice(s, n - e);
  const b2 = B.slice(s, m - e);
  const mid: DiffOp[] =
    a2.length * b2.length > 4000000
      ? [...a2.map((t): DiffOp => ({ t: 'del', text: t })), ...b2.map((t): DiffOp => ({ t: 'add', text: t }))]
      : lcsOps(a2, b2);
  const ops: DiffOp[] = [];
  for (let i = 0; i < s; i++) ops.push({ t: 'eq', text: A[i] });
  ops.push(...mid);
  for (let i = n - e; i < n; i++) ops.push({ t: 'eq', text: A[i] });
  let al = 1, bl = 1;
  ops.forEach((o) => {
    if (o.t !== 'add') o.a = al++;
    if (o.t !== 'del') o.b = bl++;
  });
  return ops;
}

export function wordMarks(oldLine: string, newLine: string): [string, string] {
  const tok = (s: string) => String(s).split(/(\s+|[^\w\s])/).filter((x) => x !== '');
  const A = tok(oldLine), B = tok(newLine);
  if (A.length * B.length > 40000) return [esc(oldLine), esc(newLine)];
  const ops = lcsOps(A, B);
  let del = '', add = '';
  ops.forEach((o) => {
    if (o.t === 'eq') { del += esc(o.text); add += esc(o.text); }
    else if (o.t === 'del') del += `<u class="dw dw-del">${esc(o.text)}</u>`;
    else add += `<u class="dw dw-add">${esc(o.text)}</u>`;
  });
  return [del, add];
}

export function renderFileDiffHtml(aText: string, bText: string, ctx = 3) {
  const ops = diffLines(aText, bText);
  const html: (string | undefined)[] = new Array(ops.length);
  for (let i = 0; i < ops.length; ) {
    if (ops[i].t !== 'del') { i++; continue; }
    let d = i;
    while (d < ops.length && ops[d].t === 'del') d++;
    let a = d;
    while (a < ops.length && ops[a].t === 'add') a++;
    const dels = d - i, adds = a - d;
    for (let k = 0; k < Math.min(dels, adds); k++) {
      const [x, y] = wordMarks(ops[i + k].text, ops[d + k].text);
      html[i + k] = x;
      html[d + k] = y;
    }
    i = a;
  }
  const add = ops.filter((o) => o.t === 'add').length;
  const del = ops.filter((o) => o.t === 'del').length;
  const show = new Array(ops.length).fill(false);
  ops.forEach((o, i) => {
    if (o.t !== 'eq') {
      for (let k = Math.max(0, i - ctx); k <= Math.min(ops.length - 1, i + ctx); k++) show[k] = true;
    }
  });
  let out = '', hidden = 0;
  const flush = () => {
    if (hidden) {
      out += `<div class="df-gap" style="padding:4px 12px;font-size:.72rem;color:#687076;background:rgba(120,140,255,.08);text-align:center;">⋯ ${hidden} unchanged line${hidden === 1 ? '' : 's'}</div>`;
      hidden = 0;
    }
  };
  ops.forEach((o, i) => {
    if (!show[i]) { hidden++; return; }
    flush();
    const sign = o.t === 'add' ? '+' : o.t === 'del' ? '−' : ' ';
    out += `<div class="df-line df-${o.t}"><span class="df-ln">${o.a == null ? '' : o.a}</span><span class="df-ln">${o.b == null ? '' : o.b}</span><span class="df-sign">${sign}</span><code>${html[i] != null ? html[i] : esc(o.text)}</code></div>`;
  });
  flush();
  return { html: out || '<div class="df-gap">No changes</div>', add, del };
}
