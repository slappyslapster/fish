// Offline manta inspection: renders the real vsMa/fsMa shaders from many angles. Back-facing fragments are painted
// magenta and the background is pure green, so any hole (green) or visible inside (magenta) shows up immediately.
import {chromium} from '/opt/npm-tools/node_modules/playwright/index.mjs';
import fs from 'fs';
const src=fs.readFileSync('/home/claude/src/stream.src.html','utf8');
const S={};for(const m of src.matchAll(/const (S_[A-Z]+)=\/\*wgsl\*\/`([^`]*)`/g))S[m[1]]=m[2].split("CAPV").join("49152u");
const MODE=process.env.MODE||'normal';let F=MODE=='ff'?S.S_F.replace("if(dot(n,V)<0.){n=normalize(n-V*(dot(n,V)-.05));}","if(i.uv.y>1.2&&i.uv.y<5.){return vec4f(1.);}if(top){return select(vec4f(1.,1.,0.,1.),vec4f(1.,0.,0.,1.),ff);}return select(vec4f(0.,1.,1.,1.),vec4f(0.,0.,1.,1.),ff);"):S.S_F;
if(F===S.S_F)F=S.S_F.replace("if((i.uv.y<=1.01||bot)&&dot(n,V)<0.){discard;}if(dot(n,V)<0.){n=-n;}","if((i.uv.y<=1.01||bot)&&dot(n,V)<0.){discard;}if(dot(n,V)<0.){return vec4f(1.,0.,1.,1.);}");
const code=S.S_U+S.S_B+S.S_N+S.S_L+F;
const views=JSON.parse(process.argv[2]||'[[0,1,-9],[0,3,-8],[0,-2,-8],[0,-4,-6],[0,0.5,-5],[3,1,-7],[-5,-1,-5],[0,6,-3]]');
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--enable-unsafe-webgpu','--use-angle=swiftshader','--use-webgpu-adapter=swiftshader']});
const p=await b.newPage();await p.goto('file:///home/claude/tools/blank.html');
p.on('console',m=>console.log('[c]',m.text().slice(0,300)));
const out=await p.evaluate(async({code,views,STY,SK,HZ,SW0,SW1,FP,FA})=>{
 const ad=await navigator.gpu.requestAdapter(),dev=await ad.requestDevice();const W=640,H=400;
 const m=dev.createShaderModule({code});const ci=await m.getCompilationInfo();const errs=ci.messages.filter(x=>x.type=='error').map(x=>x.lineNum+':'+x.message);if(errs.length)return {errs};
 const A=GPUShaderStage.VERTEX|GPUShaderStage.FRAGMENT|GPUShaderStage.COMPUTE;
 const l0=dev.createBindGroupLayout({entries:[{binding:0,visibility:A,buffer:{}},{binding:1,visibility:A,texture:{sampleType:'depth'}},{binding:2,visibility:A,sampler:{type:'comparison'}},{binding:3,visibility:A,texture:{}},{binding:4,visibility:A,sampler:{}}]});
 const l1=dev.createBindGroupLayout({entries:[{binding:0,visibility:A,buffer:{type:'read-only-storage'}}]});
 const pip=dev.createRenderPipeline({layout:dev.createPipelineLayout({bindGroupLayouts:[l0,l1]}),vertex:{module:m,entryPoint:'vsMa',constants:{SH:0}},fragment:{module:m,entryPoint:'fsMa',constants:{SH:0},targets:[{format:'rgba8unorm'}]},primitive:{topology:'triangle-list',cullMode:'none'},depthStencil:{format:'depth32float',depthWriteEnabled:true,depthCompare:'greater'}});
 const uB=dev.createBuffer({size:768,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});
 const shT=dev.createTexture({size:[4,4],format:'depth32float',usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.RENDER_ATTACHMENT}),caT=dev.createTexture({size:[4,4],format:'rgba16float',usage:GPUTextureUsage.TEXTURE_BINDING});
 const g0=dev.createBindGroup({layout:l0,entries:[{binding:0,resource:{buffer:uB}},{binding:1,resource:shT.createView()},{binding:2,resource:dev.createSampler({compare:'less'})},{binding:3,resource:caT.createView()},{binding:4,resource:dev.createSampler()}]});
 const fb=dev.createBuffer({size:64,usage:GPUBufferUsage.STORAGE});const g1=dev.createBindGroup({layout:l1,entries:[{binding:0,resource:{buffer:fb}}]});
 const col=dev.createTexture({size:[W,H],format:'rgba8unorm',usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.COPY_SRC}),dep=dev.createTexture({size:[W,H],format:'depth32float',usage:GPUTextureUsage.RENDER_ATTACHMENT});
 const rb=dev.createBuffer({size:W*H*4,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});
 const res=[];
 for(const [cx,cy,cz] of views){const UF=new Float32Array(192);const P=[0,-20,0],c=[P[0]+cx,P[1]+cy,P[2]+cz];
  const dx=P[0]-c[0],dy=P[1]-c[1],dz=P[2]-c[2],dl=Math.hypot(dx,dy,dz),yaw=Math.atan2(dx,dz),pitch=Math.asin(dy/dl);
  const cyw=Math.cos(yaw),syw=Math.sin(yaw),cpi=Math.cos(pitch),spi=Math.sin(pitch),fx=syw*cpi,fy=spi,fz=cyw*cpi;let rx=-fz,rz=fx,rl=Math.hypot(rx,rz);rx/=rl;rz/=rl;const ux=-rz*fy,uy=rz*fx-rx*fz,uz=rx*fy;
  const VW=new Float32Array([rx,ux,-fx,0,0,uy,-fy,0,rz,uz,-fz,0,-(rx*c[0]+rz*c[2]),-(ux*c[0]+uy*c[1]+uz*c[2]),fx*c[0]+fy*c[1]+fz*c[2],1]);
  const TY=Math.tan(30*Math.PI/180),TX=TY*W/H,PR=new Float32Array(16);PR[0]=1/TX;PR[5]=1/TY;PR[11]=-1;PR[14]=.08;const VP=new Float32Array(16);
  for(let i=0;i<4;i++)for(let j=0;j<4;j++){let s=0;for(let k=0;k<4;k++)s+=PR[k*4+j]*VW[i*4+k];VP[i*4+j]=s}
  UF.set(VP,0);UF.set([...c,3.],32);UF.set([.3,.93,.21,1/2048],36);UF.set([W,H,1/W,1/H],40);UF.set([0,2*TY/H,0,0],72);UF[74]=1;
  UF.set([0,-20,0,0],116);UF.set([0,0,1,1],120);UF.set([0,0,0,0],124);UF.set([1,0,0,0],128);UF.set([.62,0,STY,SK],184);UF.set([SW0,SW1,HZ,0],188);UF[124]=FP;UF[125]=FA;
  dev.queue.writeBuffer(uB,0,UF);const e=dev.createCommandEncoder();const r=e.beginRenderPass({colorAttachments:[{view:col.createView(),clearValue:[0,.5,0,1],loadOp:'clear',storeOp:'store'}],depthStencilAttachment:{view:dep.createView(),depthClearValue:0,depthLoadOp:'clear',depthStoreOp:'store'}});
  r.setPipeline(pip);r.setBindGroup(0,g0);r.setBindGroup(1,g1);r.draw(24*14*12+6,1);r.end();e.copyTextureToBuffer({texture:col},{buffer:rb,bytesPerRow:W*4},[W,H]);dev.queue.submit([e.finish()]);
  await rb.mapAsync(GPUMapMode.READ);const a=new Uint8ClampedArray(rb.getMappedRange().slice(0));rb.unmap();
  let mag=0;for(let i=0;i<a.length;i+=4)if(a[i]>200&&a[i+1]<60&&a[i+2]>200)mag++;
  const cv=new OffscreenCanvas(W,H);cv.getContext('2d').putImageData(new ImageData(a,W,H),0,0);const bl=await cv.convertToBlob({type:'image/png'});const fr=new FileReader();const url=await new Promise(rs=>{fr.onload=()=>rs(fr.result);fr.readAsDataURL(bl)});res.push({view:[cx,cy,cz],mag,url});}
 return {res};},{code,views,STY:+(process.env.TY||0),SK:+(process.env.SK||0),HZ:+(process.env.HZ||0),SW0:+(process.env.SW0||0),SW1:+(process.env.SW1||0),FP:+(process.env.FP||0),FA:+(process.env.FA||0)});
if(out.errs){console.log(out.errs);process.exit(1)}
out.res.forEach((r,i)=>{fs.writeFileSync('/tmp/'+(process.env.OUT||'manta')+'_'+i+'.png',Buffer.from(r.url.split(',')[1],'base64'));console.log(i,JSON.stringify(r.view),'magenta px',r.mag)});
await b.close();
