// Source extraction helpers for the Tide Run verifier: pull named functions / statements out of the game
// files without running the browser code, so the harness re-uses the real generators (caveSystem, cellRng, ...).
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
export const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');
export const exists = rel => fs.existsSync(path.join(ROOT, rel));

// Scan from index `i` (pointing at an opening bracket) to the index just after its matching close.
// Skips strings, template literals (with ${} nesting), comments and (heuristically) regex literals.
export function matchClose(s, i) {
  const open = s[i], close = { '{': '}', '(': ')', '[': ']' }[open]; let depth = 0;
  const stack = [];  // template-literal nesting
  let prevSig = '(';
  for (; i < s.length; i++) {
    const c = s[i], n = s[i + 1];
    if (c === '/' && n === '/') { i = s.indexOf('\n', i); if (i < 0) return s.length; continue; }
    if (c === '/' && n === '*') { i = s.indexOf('*/', i + 2) + 1; continue; }
    if (c === '"' || c === "'") { for (i++; i < s.length && s[i] !== c; i++) if (s[i] === '\\') i++; prevSig = 'a'; continue; }
    if (c === '`') { i = skipTemplate(s, i); prevSig = 'a'; continue; }
    if (c === '/' && '(,=:[!&|?{};+-*%<>~^'.includes(prevSig)) { // regex literal
      let cls = false; for (i++; i < s.length; i++) { const d = s[i]; if (d === '\\') { i++; continue; } if (d === '[') cls = true; else if (d === ']') cls = false; else if (d === '/' && !cls) break; }
      prevSig = 'a'; continue; }
    if (c === open) depth++;
    else if (c === close) { depth--; if (depth === 0) return i + 1; }
    if (!/\s/.test(c)) prevSig = /[\w$)\]]/.test(c) ? 'a' : c;
  }
  throw new Error('unbalanced ' + open);
}
function skipTemplate(s, i) { // i at opening backtick; returns index of closing backtick
  for (i++; i < s.length; i++) { const c = s[i]; if (c === '\\') { i++; continue; } if (c === '`') return i;
    if (c === '$' && s[i + 1] === '{') { i = matchClose(s, i + 1) - 1; } }
  throw new Error('unterminated template');
}

// `function name(...) {...}` source text, or null
export function fnSrc(src, name) {
  const re = new RegExp('(?:^|[^\\w$.])function\\s+' + name.replace('$', '\\$') + '\\s*\\(', 'm'); const m = re.exec(src); if (!m) return null;
  const st = m.index + m[0].indexOf('function'); const b = src.indexOf('{', matchClose(src, src.indexOf('(', st)));
  return src.slice(st, matchClose(src, b));
}
// 1-based line number of a character index
export const lineOf = (src, idx) => src.slice(0, idx).split('\n').length;
export function fnLine(src, name) { const m = new RegExp('function\\s+' + name + '\\s*\\(').exec(src); return m ? lineOf(src, m.index) : -1; }

// a top-level statement starting with `head` (e.g. 'const SWIM =' or 'var SWIM ='), up to its terminating ';' at depth 0
export function stmtSrc(src, head) {
  const st = src.indexOf(head); if (st < 0) return null;
  for (let i = st + head.length; i < src.length; i++) { const c = src[i];
    if ('{(['.includes(c)) { i = matchClose(src, i) - 1; continue; }
    if (c === '`') { i = skipTemplate(src, i); continue; }
    if (c === '"' || c === "'") { for (i++; src[i] !== c; i++) if (src[i] === '\\') i++; continue; }
    if (c === ';' || c === '\n') return src.slice(st, i + 1); }
  return src.slice(st);
}
// the first source line matching a regex, with its 1-based number
export function grepLine(src, re) { const L = src.split('\n'); for (let i = 0; i < L.length; i++) if (re.test(L[i])) return { n: i + 1, text: L[i] }; return null; }
