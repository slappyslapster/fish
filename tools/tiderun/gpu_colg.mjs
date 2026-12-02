// GPU check of the renderer's colG() (headless Chrome, WebGPU on SwiftShader; no world generation, just one compute pass):
//  (a) no road: the new src/stream.src.html against the pre-road renderer, bit for bit, on Free Swim terrain settings
//  (b) road: the new colG with ROAD's table and islands against the JS mirror colR() in game/road.js
//  (c) fog(): dusk strength UF[130] = 0 against the old renderer, bit for bit (and .5 must change it)
//   node tools/tiderun/gpu_colg.mjs [--old src/stream.src.pre_road.html] [--chrome google-chrome] [--seed 3]
import fs from 'fs'; import os from 'os'; import path from 'path'; import { spawn } from 'child_process';
import { ROOT, loadRoad } from './road_lib.mjs';
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
const OLD = arg('old', 'src/stream.src.pre_road.html'), CHROME = arg('chrome', 'google-chrome'), SEED = +arg('seed', 3);
const wg = f => { const js = fs.readFileSync(path.join(ROOT, f), 'utf8').match(/<script type="module">([\s\S]*)<\/script>/)[1], get = n => js.match(new RegExp('const ' + n + '=/\\*wgsl\\*/`([^`]*)`'))[1];
  return (get('S_U') + get('S_N') + get('S_GEN')).replace('CAPV', '4096u') + '\n@group(1) @binding(0) var<storage,read_write> TO:array<vec4f>;@group(1) @binding(1) var<storage,read> TI:array<vec2f>;\n@compute @workgroup_size(64) fn tcol(@builtin(global_invocation_id) g:vec3u){if(g.x>=arrayLength(&TI)){return;}TO[g.x]=colG(TI[g.x]);}\n'; };
// fog(): S_U+S_B+S_N+S_L with a compute entry (inputs: colour, point; the uniform U at group 0 binding 0)
const wf = f => { const js = fs.readFileSync(path.join(ROOT, f), 'utf8').match(/<script type="module">([\s\S]*)<\/script>/)[1], get = n => js.match(new RegExp('const ' + n + '=/\\*wgsl\\*/`([^`]*)`'))[1];
  return (get('S_U') + get('S_B') + get('S_N') + get('S_L')).replace('CAPV', '4096u') + '\n@group(1) @binding(0) var<storage,read_write> TO:array<vec4f>;@group(1) @binding(1) var<storage,read> TI:array<vec4f>;\n@compute @workgroup_size(64) fn tcol(@builtin(global_invocation_id) g:vec3u){if(g.x>=arrayLength(&TI)/2u){return;}TO[g.x]=vec4f(fog(TI[g.x*2u].xyz,TI[g.x*2u+1u].xyz),0.);}\n'; };
const ufog = z => { const F = new Float32Array(192); F.set([3, -20, 7, 12.5], 32); const l = Math.hypot(.3, .9, .3); F.set([.3 / l, .9 / l, .3 / l, .004], 36); F.set([1, 0, z, 0], 128); return Array.from(F); };
const ptsF = []; for (let i = 0; i < 2048; i++) ptsF.push(Math.random(), Math.random(), Math.random(), 0, (Math.random() - .5) * 400, -60 * Math.random(), (Math.random() - .5) * 400, 0);
// SP uniform: Free Swim terrain (D.floor -36, seed 47.5, tr/tq), no landmarks, X4 off
const spf = (n, road, isl) => { const F = new Float32Array(n); F.set([-.12, 0, 0, 1], 44); F.set([-36, 0, 0, 47.5], 48); F.set([1, 18, 12, .5], 52); F.set([.75, 1, 1, 1.2], 56); if (isl) { isl.slice(0, 4).forEach((v, i) => F.set(v, 3176 + i * 4)); F[3142] = Math.min(isl.length, 4); } if (road) { F.set(road, 3192); F[3143] = road[2]; } return Array.from(F); };
// points: (a) a 6 km × 6 km scatter; (b) along and across the road around a build position, with the mirror's heights
const ptsA = []; for (let i = 0; i < 4096; i++) ptsA.push((Math.random() - .5) * 6000, (Math.random() - .5) * 6000);
const ctx = loadRoad(), R = ctx.ROAD; R.reset(SEED); const S = R.segI(14), p = R.ahead(0, 0, (S.s0 + S.s1) / 2); ctx.clear(); R.build(p.x, p.z); const g = {}; R.gmap(g);
const cx = (Math.floor(p.x / 600) + .5) * 600, cz = (Math.floor(p.z / 600) + .5) * 600, ptsB = [], expB = [];
for (let i = 0; i < 2048; i++) { const q = R.seg(cx + (Math.random() - .5) * 1500, cz + (Math.random() - .5) * 1500), w = R.W(q.s, (Math.random() - .5) * 360); if (Math.abs(w[0] - cx) > 750 || Math.abs(w[1] - cz) > 750) continue; ptsB.push(w[0], w[1]); expB.push(R.col(w[0], w[1]).h); }
const page = `<!doctype html><body><pre id=o>pending</pre><script>
const o=document.getElementById('o');const A=${JSON.stringify(ptsA)},B=${JSON.stringify(ptsB)},EB=${JSON.stringify(expB)};
const CO=${JSON.stringify(wg(OLD))},CN=${JSON.stringify(wg('src/stream.src.html'))},SO=${JSON.stringify(spf(3192))},SN=${JSON.stringify(spf(3772))},SR=${JSON.stringify(spf(3772, Array.from(g.road), ctx.ISL.slice(0, 4)))};
const FO=${JSON.stringify(wf(OLD))},FN=${JSON.stringify(wf('src/stream.src.html'))},PF=${JSON.stringify(ptsF)},U0=${JSON.stringify(ufog(0))},U5=${JSON.stringify(ufog(.5))};
async function run(d,code,sp,pts,ub=9,per=2){const m=d.createShaderModule({code});const ci=await m.getCompilationInfo();if(ci.messages.some(x=>x.type=='error'))throw new Error(ci.messages.map(x=>x.lineNum+':'+x.message).join(';'));
 const pl=d.createComputePipeline({layout:'auto',compute:{module:m,entryPoint:'tcol'}});const n=pts.length/per,U=d.createBuffer({size:sp.length*4,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),I=d.createBuffer({size:pts.length*4,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST}),Ob=d.createBuffer({size:n*16,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC}),Rb=d.createBuffer({size:n*16,usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST});
 d.queue.writeBuffer(U,0,new Float32Array(sp));d.queue.writeBuffer(I,0,new Float32Array(pts));const e=d.createCommandEncoder(),c=e.beginComputePass();c.setPipeline(pl);c.setBindGroup(0,d.createBindGroup({layout:pl.getBindGroupLayout(0),entries:[{binding:ub,resource:{buffer:U}}]}));c.setBindGroup(1,d.createBindGroup({layout:pl.getBindGroupLayout(1),entries:[{binding:0,resource:{buffer:Ob}},{binding:1,resource:{buffer:I}}]}));c.dispatchWorkgroups(Math.ceil(n/64));c.end();e.copyBufferToBuffer(Ob,0,Rb,0,n*16);d.queue.submit([e.finish()]);await Rb.mapAsync(GPUMapMode.READ);return new Float32Array(Rb.getMappedRange().slice(0));}
(async()=>{try{const a=await navigator.gpu.requestAdapter(),d=await a.requestDevice();o.textContent='running';
 const ro=await run(d,CO,SO,A),rn=await run(d,CN,SN,A);const bo=new Uint32Array(ro.buffer),bn=new Uint32Array(rn.buffer);let diff=0;for(let i=0;i<bo.length;i++)if(bo[i]!==bn[i])diff++;
 const fo=new Uint32Array((await run(d,FO,U0,PF,0,8)).buffer),fn=new Uint32Array((await run(d,FN,U0,PF,0,8)).buffer),f5=new Uint32Array((await run(d,FN,U5,PF,0,8)).buffer);let fd=0,f5d=0;for(let i=0;i<fo.length;i++){if(fo[i]!==fn[i])fd++;if(fo[i]!==f5[i])f5d++;}
 const rr=await run(d,CN,SR,B);let mx=0,mi=-1,n05=0;const W5=[];for(let i=0;i<EB.length;i++){const e=Math.abs(rr[i*4]-EB[i]);if(e>.05){n05++;W5.push([+e.toFixed(3),B[i*2].toFixed(1),B[i*2+1].toFixed(1)]);}if(e>mx){mx=e;mi=i;}}
 o.textContent='RESULT '+JSON.stringify({fogBitDiffs0:fd,fogDiffs05:f5d,fogVals:fo.length,noRoadPoints:A.length/2,noRoadBitDiffs:diff,roadPoints:EB.length,roadMaxAbsDh:mx,over5cm:n05,list:W5.slice(0,8),worst:mi>=0?[B[mi*2],B[mi*2+1],rr[mi*4],EB[mi]]:null});}catch(e){o.textContent='ERROR '+e.message;}})();
</script>`;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'colg-')), file = path.join(dir, 'colg.html'); fs.writeFileSync(file, page);
const port = 9400 + (process.pid % 400), ch = spawn(CHROME, ['--headless=new', '--no-sandbox', '--enable-unsafe-webgpu', '--enable-features=Vulkan', '--enable-unsafe-swiftshader', `--remote-debugging-port=${port}`, '--user-data-dir=' + path.join(dir, 'prof'), 'file://' + file], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms)); let ws;
for (let k = 0; k < 60 && !ws; k++) { await sleep(300); try { const l = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); const pg = l.find(t => t.type === 'page'); if (pg) ws = pg.webSocketDebuggerUrl; } catch (e) {} }
const sock = new WebSocket(ws); await new Promise(r => sock.onopen = r); let id = 0; const pend = new Map(); sock.onmessage = m => { const d = JSON.parse(m.data); if (pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); } };
const ev = e => new Promise(r => { const i = ++id; pend.set(i, r); sock.send(JSON.stringify({ id: i, method: 'Runtime.evaluate', params: { expression: e, returnByValue: true } })); });
let out = ''; for (let k = 0; k < 400; k++) { await sleep(1000); const r = await ev("document.getElementById('o').textContent"); out = r.result && r.result.result ? r.result.result.value : ''; if (/^(RESULT|ERROR)/.test(out)) break; }
ch.kill("SIGKILL"); await sleep(500); try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5 }); } catch (e) {} console.log(out);
const res = out.startsWith('RESULT') ? JSON.parse(out.slice(7)) : null, ok = res && res.noRoadBitDiffs === 0 && res.roadMaxAbsDh < .05 && res.fogBitDiffs0 === 0 && res.fogDiffs05 > 0;
console.log(res ? `(a) no road: ${res.noRoadBitDiffs}/${res.noRoadPoints} points differ from the pre-road renderer (bitwise)\n(b) road: GPU colG vs road.js colR max |Δh| ${res.roadMaxAbsDh.toExponential(2)} m over ${res.roadPoints} points\n(c) fog(): ${res.fogBitDiffs0}/${res.fogVals} values differ from the old renderer at dusk strength 0 (bitwise); at strength .5, ${res.fogDiffs05} differ` : 'no result');
console.log(ok ? 'PASS' : 'FAIL'); process.exit(ok ? 0 : 1);
