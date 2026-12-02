// Builds /home/claude/dist/stream.html: shared renderer + game layer, minified.
import fs from 'fs';
import {minify} from 'terser';
import zlib from 'zlib';
import { fileURLToPath as __f2p } from 'url';
const ROOT = __f2p(new URL('..', import.meta.url)).replace(/\/$/, '');  // the project folder, wherever it lives
const src = fs.readFileSync(ROOT + '/src/stream.src.html', 'utf8');
let js = src.match(/<script type="module">([\s\S]*)<\/script>/)[1];
const wgsl = s => s.replace(/\/\/[^\n]*/g, '').replace(/\s+/g, ' ').replace(/ ?([{}()\[\];,:=+\-*\/<>!&|^%@.?]) ?/g, '$1').trim();
js = js.replace(/\/\*wgsl\*\/`([^`]*)`/g, (_, s) => '`' + wgsl(s) + '`');
const min = !process.argv.includes('--dev');
const scene = min ? (await minify(js, {module: true, toplevel: true, compress: {passes: 2}, mangle: true})).code : js;
let gjs = fs.readFileSync(ROOT + '/game/ls.js', 'utf8');
{ const b64 = f => fs.readFileSync(ROOT + '/game/' + f).toString('base64'); gjs = gjs.replace('/*UI*/', () => fs.readFileSync(ROOT + '/game/ui.js', 'utf8').replace('__LIL__', b64('lil.woff2')).replace('__NUN__', b64('nun.woff2'))); }
gjs = gjs.replace('/*META*/', () => fs.readFileSync(ROOT + '/game/meta.js', 'utf8'));  // a function, so `$&`-style sequences in the source stay literal
// Tide Run modules (one shared scope with ls.js); a missing file becomes a null module, which ls.js treats as absent
for (const [mk, f, v] of [['/*ROAD*/', 'road.js', 'ROAD'], ['/*HAZ*/', 'hazards.js', 'HAZ'], ['/*RUNMETA*/', 'runmeta.js', 'RUNMETA']]) gjs = gjs.replace(mk, () => fs.existsSync(ROOT + '/game/' + f) ? fs.readFileSync(ROOT + '/game/' + f, 'utf8') : 'var ' + v + ' = null;');
gjs = gjs.replace(/const WG = `([\s\S]*?)`;/, (m, s) => 'const WG = `' + wgsl(s) + '`;');
const TEST = process.argv.includes('--test'); if (TEST) gjs = gjs.replace('new URLSearchParams(location.search)', "new URLSearchParams('debug&auto' + (location.hash === '#touch' ? '&touch' : ''))") ; if (TEST) { const th = fs.readFileSync(ROOT + '/build/test_hooks.js', 'utf8').split('\n// --keys--\n'); gjs = th[0] + '\n' + gjs + '\n' + th[1]; }
const game = min ? (await minify(gjs, {compress: {passes: 2}, mangle: true})).code : gjs;
const css = src.match(/<style>([\s\S]*?)<\/style>/)[1].replace(/\s*([{}:;,])\s*/g, '$1');
const html = `<!DOCTYPE html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover"><meta name=theme-color content=#012><title>Lumen Tide · Endless</title><style>${css}#o{display:none}</style><canvas id=c></canvas><div id=o>Growing the reef…</div><script>${game}</script><script type=module>${scene}</script>`;
fs.mkdirSync(ROOT + '/dist', {recursive: true});
fs.writeFileSync(TEST ? ROOT + '/dist/stream_test.html' : ROOT + '/dist/stream.html', html);
const b = Buffer.byteLength(html);
console.log(JSON.stringify({bytes: b, kib: +(b / 1024).toFixed(1), gzip: zlib.gzipSync(html, {level: 9}).length}));
