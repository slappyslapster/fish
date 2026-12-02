// Builds /home/claude/dist/index.html from src: minifies WGSL strings, JS (terser) and the HTML shell.
import fs from 'fs';
import {minify} from 'terser';
import zlib from 'zlib';
import { fileURLToPath as __f2p } from 'url';
const ROOT = __f2p(new URL('..', import.meta.url)).replace(/\/$/, '');  // the project folder, wherever it lives
const src = fs.readFileSync(ROOT + '/src/index.src.html', 'utf8');
const m = src.match(/<script type="module">([\s\S]*)<\/script>/);
let js = m[1];
const wgsl = s => s
  .replace(/\/\/[^\n]*/g, '')
  .replace(/\s+/g, ' ')
  .replace(/ ?([{}()\[\];,:=+\-*\/<>!&|^%@.?]) ?/g, '$1')
  .trim();
js = js.replace(/\/\*wgsl\*\/`([^`]*)`/g, (_, s) => '`' + wgsl(s) + '`');
const out = await minify(js, {module: true, toplevel: true, compress: {passes: 2, ecma: 2022}, mangle: true, format: {ecma: 2022}});
const css = src.match(/<style>([\s\S]*?)<\/style>/)[1].replace(/\s*([{}:;,])\s*/g, '$1');
const html = `<!DOCTYPE html><meta charset=utf-8><title>Kelp Abyss</title><style>${css}</style><canvas id=c></canvas><div id=o>Growing the reef…</div><script type=module>${out.code}</script>`;
fs.mkdirSync(ROOT + '/dist', {recursive: true});
fs.writeFileSync(ROOT + '/dist/index.html', html);
const b = Buffer.byteLength(html), gz = zlib.gzipSync(html, {level: 9}).length, br = zlib.brotliCompressSync(html).length;
console.log(JSON.stringify({bytes: b, kib: +(b / 1024).toFixed(1), gzip: gz, brotli: br, srcBytes: Buffer.byteLength(src)}));
