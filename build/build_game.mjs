// Builds /home/claude/dist/game.html: shared renderer + game layer, minified.
import fs from 'fs';
import {minify} from 'terser';
import zlib from 'zlib';
import { fileURLToPath as __f2p } from 'url';
const ROOT = __f2p(new URL('..', import.meta.url)).replace(/\/$/, '');  // the project folder, wherever it lives
const src = fs.readFileSync(ROOT + '/src/index.src.html', 'utf8');
let js = src.match(/<script type="module">([\s\S]*)<\/script>/)[1];
const wgsl = s => s.replace(/\/\/[^\n]*/g, '').replace(/\s+/g, ' ').replace(/ ?([{}()\[\];,:=+\-*\/<>!&|^%@.?]) ?/g, '$1').trim();
js = js.replace(/\/\*wgsl\*\/`([^`]*)`/g, (_, s) => '`' + wgsl(s) + '`');
const min = !process.argv.includes('--dev');
const scene = min ? (await minify(js, {module: true, toplevel: true, compress: {passes: 2}, mangle: true})).code : js;
let gjs = fs.readFileSync(ROOT + '/game/fw.js', 'utf8');
gjs = gjs.replace(/const WG = `([\s\S]*?)`;/, (m, s) => 'const WG = `' + wgsl(s) + '`;');
const game = min ? (await minify(gjs, {compress: {passes: 2}, mangle: true})).code : gjs;
const css = src.match(/<style>([\s\S]*?)<\/style>/)[1].replace(/\s*([{}:;,])\s*/g, '$1');
const html = `<!DOCTYPE html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover"><meta name=theme-color content=#012><title>Fathomwake</title><style>${css}#o{display:none}</style><canvas id=c></canvas><div id=o>Growing the reef…</div><script>${game}</script><script type=module>${scene}</script>`;
fs.mkdirSync(ROOT + '/dist', {recursive: true});
fs.writeFileSync(ROOT + '/dist/game.html', html);
const b = Buffer.byteLength(html);
console.log(JSON.stringify({bytes: b, kib: +(b / 1024).toFixed(1), gzip: zlib.gzipSync(html, {level: 9}).length}));
