// Junta tudo: lê as peças, escolhe a qualidade que a placa aguenta, desenha, codifica e empacota. Roda na página ou num Worker.
import {preparar} from './malha.js';import {Motor} from './cena.js';import {trilha} from './trilha.js';import {mp4} from './mp4.js';
class Falha extends Error{constructor(c,t){super(t);this.codigo=c;}}
let W=1080,H=1920;const CODECS=['avc1.640028','avc1.4d0028','avc1.42e028','avc1.640032'],AAC={codec:'mp4a.40.2',sampleRate:48000,numberOfChannels:2,bitrate:192000};
const tela=(w,h)=>{if(typeof OffscreenCanvas!=='undefined')return new OffscreenCanvas(w,h);const c=document.createElement('canvas');c.width=w;c.height=h;return c;};
const blobDe=(c,tipo,q)=>c.convertToBlob?c.convertToBlob({type:tipo,quality:q}):new Promise((o,n)=>c.toBlob(b=>b?o(b):n(new Error('imagem')),tipo,q)),respira=()=>new Promise(o=>{const c=new MessageChannel();c.port1.onmessage=()=>{c.port1.close();o();};c.port2.postMessage(0);});
async function config(){if(typeof VideoEncoder==='undefined'||typeof VideoFrame==='undefined')return null;
  for(const codec of CODECS)for(const taxa of[8e6,5e6]){const c={codec,width:W,height:H,bitrate:taxa,framerate:30,latencyMode:'quality',avc:{format:'avc'}};try{if((await VideoEncoder.isConfigSupported(c)).supported)return c;}catch{}}return null;}
const temAAC=async()=>{try{return typeof AudioEncoder!=='undefined'&&!!(await AudioEncoder.isConfigSupported(AAC)).supported;}catch{return false;}};
export async function suporte(){
  const r={video:false,som:false,foto:false,worker:false,motivo:'',aviso:''};let gl=null;const c=tela(4,4);try{gl=c.getContext('webgl2');}catch{}
  if(!gl){if(typeof document!=='undefined'){const d=document.createElement('canvas');gl=d.getContext('webgl2');}if(!gl){r.motivo='Este navegador não abre o 3D. Atualize o navegador ou use o Chrome ou o Edge.';return r;}}
  else r.worker=typeof Worker!=='undefined'&&typeof OffscreenCanvas!=='undefined'&&typeof c.convertToBlob==='function';
  const cor=gl.getExtension('EXT_color_buffer_float')||gl.getExtension('EXT_color_buffer_half_float');gl.getExtension('WEBGL_lose_context')?.loseContext();
  if(!cor){r.motivo='A placa de vídeo deste aparelho não consegue desenhar as cenas. Tente em um computador.';return r;}r.foto=true;
  [W,H]=globalThis.PrintOSLeve?[720,1280]:[1080,1920];let ok=await config();if(!ok&&W>720){[W,H]=[720,1280];ok=await config();r.so720=!!ok;}
  if(!ok){r.motivo='Este navegador não grava vídeo. Use o Chrome ou o Edge no computador, ou tire uma foto da peça aqui mesmo.';return r;}
  r.video=true;r.som=await temAAC();if(!r.som)r.aviso='Neste navegador o vídeo sai sem som. No Chrome ou no Edge ele sai com a trilha.';return r;}
let fontes;const carregarFontes=()=>fontes??=Promise.all([['600','Poppins-600i'],['900','Poppins-900i']].map(async([w,f])=>{const x=new FontFace('PoppinsT',`url(${new URL(`fontes/${f}.woff2`,import.meta.url).href})`,{weight:w,style:'italic'});await x.load();(typeof document!=='undefined'?document.fonts:self.fonts).add(x);})).catch(()=>{});
const NIVEIS=[{nome:'alta',K:8,msaa:4,sombra:2048,luzes:4},{nome:'média',K:4,msaa:4,sombra:2048,luzes:4},{nome:'leve',K:3,msaa:2,sombra:1024,luzes:4},{nome:'mínima',K:2,msaa:2,sombra:1024,luzes:2}];
const espera=(m)=>{const g=m.gl,b=new Uint8Array(4);g.bindFramebuffer(g.FRAMEBUFFER,null);g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,b);if(g.isContextLost())throw new Falha('placa','A placa de vídeo parou. Feche outras abas e tente de novo.');};
const abrir=(cfg,geo,op,L=W,A=H)=>{let m;try{m=new Motor(tela(L,A),{W:L,H:A,...op});m.carregar(cfg,geo);}catch(e){m?.soltar();throw e.codigo?e:new Falha('placa',/navegador|placa/.test(e.message)?e.message:'A placa de vídeo não aguentou esta cena. Tente uma peça mais leve.');}return m;};
const copia=g=>({...g,malhas:g.malhas.map(m=>({...m}))}); // o Motor solta os dados depois de mandar para a placa
function medir(m,K,n=2){const N=m.rt.quadros;m.quadro(Math.floor(N/3),1);espera(m);const t=performance.now();for(let i=0;i<n;i++)m.quadro(Math.floor(N*(.3+.4*i/n)),K);espera(m);return(performance.now()-t)/n;}
export async function executar(tipo,cfg,modelos,ev={},sinal){
  [W,H]=cfg.leve&&tipo!=='foto'?[720,1280]:[1080,1920]; // computador fraco: 720p tem menos da metade dos pontos
  await carregarFontes();let geo;try{geo=preparar(cfg,modelos);}catch(e){throw new Falha('peca',/STL|vazia/.test(e.message)?e.message:'Não consegui abrir uma das peças. Exporte de novo como STL ou 3MF.');}
  return tipo==='foto'?foto(cfg,geo,sinal):filme(cfg,geo,ev,sinal);}
/** O quadro que está na tela, lido direto da placa. Copiar para uma tela 2D dentro do Worker derrubava a aba no Chrome quando ela fechava no meio da gravação. */
function lerQuadro(gl,l,a,exige){const F=gl.createFramebuffer(),R=gl.createRenderbuffer(),px=new Uint8ClampedArray(l*a*4);gl.bindRenderbuffer(gl.RENDERBUFFER,R);gl.renderbufferStorage(gl.RENDERBUFFER,gl.RGBA8,l,a);
  gl.disable(gl.SCISSOR_TEST);gl.bindFramebuffer(gl.READ_FRAMEBUFFER,null);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,F);gl.framebufferRenderbuffer(gl.DRAW_FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,R);if(exige&&gl.checkFramebufferStatus(gl.DRAW_FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw new Falha('placa','A placa de vídeo ficou sem memória. Feche outras abas e tente de novo.');gl.blitFramebuffer(0,0,W,H,0,a,l,0,gl.COLOR_BUFFER_BIT,gl.LINEAR);
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER,F);gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);gl.readPixels(0,0,l,a,gl.RGBA,gl.UNSIGNED_BYTE,px);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.bindRenderbuffer(gl.RENDERBUFFER,null);gl.deleteFramebuffer(F);gl.deleteRenderbuffer(R);return{l,a,px};}
const pare=s=>{if(s?.aborted)throw new DOMException('Gravação cancelada.','AbortError');};
async function foto(cfg,geo,sinal){
  const f=cfg.foto||{},L=Math.round(f.largura||1080),A=Math.round(f.altura||1350),c={...cfg,cenas:[{cena:'giro',segundos:2}],segundos:5};let m=abrir(c,copia(geo),{msaa:2,sombra:1024},L,A);
  try{const ms=medir(m,2)/2,K=ms<8?(L*A>2.5e6?128:256):ms<40?64:ms<120?32:16;if(ms<40){m.soltar();m=abrir(c,geo,{msaa:4,sombra:2048},L,A);}pare(sinal);m.quadro(Math.round((m.rt.fecho+2.5)*30),K,f);espera(m);const b=await blobDe(m.cv,'image/png');pare(sinal);return b;}finally{m.soltar();}}
async function filme(cfg,geo,ev,sinal){
  const conf=await config();if(!conf)throw new Falha('sem_suporte','Este navegador não grava vídeo. Use o Chrome ou o Edge no computador.');
  // mede na qualidade leve e sobe só se sobrar folga
  let nv=2,m=null,ms;try{m=abrir(cfg,copia(geo),NIVEIS[2]);ms=medir(m,2)/2;}catch(e){m?.soltar();m=null;if(e.codigo!=='placa')throw e;ms=999;await new Promise(o=>setTimeout(o,800));pare(sinal);}nv=ms<11?0:ms<28?1:ms<80?2:3;if(cfg.leve)nv=Math.max(2,nv);if(nv!==2){m?.soltar();m=null;await respira();try{m=abrir(cfg,copia(geo),NIVEIS[nv]);}catch(e){if(e.codigo!=='placa'||nv===3)throw e;nv=3;await new Promise(o=>setTimeout(o,800));pare(sinal);m=abrir(cfg,copia(geo),NIVEIS[3]);}}
  let seguro=false,caiu=false;
  for(;;){try{return await gravar(m,cfg,seguro?await configSegura(conf):conf,NIVEIS[nv],ev,sinal,ms,seguro);}catch(e){if(e.codigo==='recusou'&&!seguro)seguro=true;else if(e.codigo==='placa'&&nv!==3&&!caiu){caiu=true;nv=3;}else throw e.codigo==='recusou'?new Falha('gravacao',e.message):e;}finally{m.soltar();}
    await new Promise(o=>setTimeout(o,800));pare(sinal);m=abrir(cfg,copia(geo),NIVEIS[nv]);}} // a placa caiu: recomeça no mínimo; o gravador recusou os quadros (placa dividida com outra aba): recomeça pela memória comum
/** Espera p, mas atende o cancelamento e desiste se o navegador travar no fim. */
const ate=(p,sinal,max=60000)=>new Promise((ok,no)=>{const t=performance.now(),r=setInterval(()=>{try{pare(sinal);if(performance.now()-t>max)throw new Falha('gravacao','O gravador de vídeo deste navegador travou. Feche outras abas e tente de novo.');}catch(e){clearInterval(r);no(e);}},200);p.then(v=>{clearInterval(r);ok(v);},e=>{clearInterval(r);no(e);});});
async function configSegura(c){const s={...c,hardwareAcceleration:'prefer-software'};try{if((await VideoEncoder.isConfigSupported(s)).supported)return s;}catch{}return c;}
async function gravar(m,cfg,conf,nivel,ev,sinal,ms,seguro){
  const rt=m.rt,N=rt.quadros,capa=Math.max(0,N-98),t0=performance.now();let erro=null,som=null,querSom=false,K=nivel.K;const am=[];let desc,cor,pa=Promise.resolve();
  if(cfg.musica?.id!=='nenhuma'&&await temAAC()){querSom=true;pa=(async()=>{const p=cfg.musica?.pcm||trilha(rt,48000,cfg.musica?.id),a=[];let d;const e=new AudioEncoder({output:(c,md)=>{const b=new Uint8Array(c.byteLength);c.copyTo(b);a.push({d:b});if(md?.decoderConfig?.description)d=md.decoderConfig.description;},error:()=>{som=null;}});e.configure(AAC);
    for(let i=0;i<p.N;i+=4800){const n=Math.min(4800,p.N-i),b=new Float32Array(n*2);b.set(p.e.subarray(i,i+n));b.set(p.d.subarray(i,i+n),n);const x=new AudioData({format:'f32-planar',sampleRate:48000,numberOfChannels:2,numberOfFrames:n,timestamp:Math.round(i/.048),data:b});e.encode(x);x.close();}await e.flush();e.close();if(d&&a.length)som={R:48000,canais:2,desc:d,am:a};})().catch(()=>{som=null;});}
  const enc=new VideoEncoder({output:(c,md)=>{const d=new Uint8Array(c.byteLength);c.copyTo(d);am.push({d,chave:c.type==='key',t:c.timestamp});const q=md?.decoderConfig;if(q?.description){desc=q.description;const s=q.colorSpace;if(s&&s.matrix&&s.matrix!=='rgb')cor=[{bt709:1,smpte170m:6,bt470bg:5}[s.primaries]||1,{bt709:1,smpte170m:6,'iec61966-2-1':13}[s.transfer]||1,{bt709:1,smpte170m:6,bt470bg:5}[s.matrix]||1,s.fullRange?1:0];}},error:x=>{erro=x;}});
  const olha=()=>{pare(sinal);if(m.gl.isContextLost())throw new Falha('placa','A placa de vídeo parou no meio da gravação. Feche outras abas e tente de novo.');if(erro)throw new Falha('recusou','O navegador não conseguiu gravar o vídeo. Feche outras abas e tente de novo.');};
  try{enc.configure(conf);let ult=t0,qu=0,marca=performance.now(),nm=0;
    for(let n=0;n<N;n++){olha();m.quadro(n,K);const q={timestamp:Math.round(n*1e6/30),duration:33333},f=seguro?new VideoFrame(lerQuadro(m.gl,W,H,true).px,{...q,format:'RGBX',codedWidth:W,codedHeight:H}):new VideoFrame(m.cv,q);try{enc.encode(f,{keyFrame:n%30===0});}catch(e){if(!erro)throw e;}finally{f.close();}
      if(n===capa)ev.quadro?.(n,lerQuadro(m.gl,W,H));else if(performance.now()-qu>700){qu=performance.now();ev.quadro?.(n,lerQuadro(m.gl,360,640));}
      const t=performance.now();while(enc.encodeQueueSize>3&&!erro){await new Promise(o=>{enc.addEventListener('dequeue',o,{once:true});setTimeout(o,500);});pare(sinal);if(performance.now()-t>30000)throw new Falha('gravacao','O gravador de vídeo deste navegador travou. Feche outras abas e tente de novo.');}
      if(++nm===12){const a=performance.now(),q=(a-marca)/12;if(q>420&&K>1)K--;marca=a;nm=0;} // ficou pesado no meio: menos amostras, sem parar
      if(performance.now()-ult>90||n===N-1){ult=performance.now();ev.progresso?.(n+1,N);await respira();}}
    try{await ate(enc.flush(),sinal);}catch(e){if(!erro)throw e;}await ate(pa,sinal);olha();if(!desc||am.length!==N)throw new Falha('gravacao','O vídeo saiu incompleto. Tente de novo.');am.sort((a,b)=>a.t-b.t);
    const b=mp4({video:{w:W,h:H,escala:30000,dur:1000,desc,cor,am},audio:som});if(querSom&&!som)ev.avisar?.('O vídeo ficou pronto, mas sem som: este aparelho falhou ao gravar a música. Feche outras abas e grave de novo.');console.info('PrintOS Cinema',JSON.stringify({qualidade:nivel.nome,ms_medido:+ms.toFixed(1),amostras:K,triangulos:m.geo.tri,quadros:N,segundos:+((performance.now()-t0)/1000).toFixed(1),som:!!som,seguro:!!seguro}));return b;}
  finally{if(enc.state!=='closed')enc.close();await Promise.race([pa,new Promise(o=>setTimeout(o,3000))]);}}
