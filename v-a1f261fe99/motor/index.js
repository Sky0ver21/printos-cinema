// Motor web do PrintOS Cinema. Módulo ES, sem dependências. Use a partir da PÁGINA (não do service worker).
//
//   import {gravarFilme,tirarFoto,suporte} from './motor/index.js';
//   const s = await suporte();             // {video, som, foto, motivo, aviso}  textos prontos para a tela
//   const mp4 = await gravarFilme(cfg, {lerModelo, progresso, quadro, sinal, avisar});
//   const png = await tirarFoto(cfg, {lerModelo, sinal, avisar});
//
// cfg        igual ao cfg.json do servidor. pecas[].stl = o que lerModelo recebe (id do modelo). Na foto, cfg.foto = {az,el,zoom,largura,altura,textos}.
// lerModelo  async (id) => ArrayBuffer | Uint8Array | Blob com um STL. Chamado uma vez por id diferente.
// progresso  (quadrosFeitos, quadrosTotal)
// quadro     (n, Blob jpeg) de tempos em tempos, para mostrar o andamento; sempre inclui o quadro da capa (total - 98), em 1080x1920.
// sinal      AbortSignal. Cancelar rejeita com AbortError.
// avisar     (texto) problema que não impede, por exemplo vídeo sem som.
// Erros: Error com message pronta para mostrar e .codigo = 'sem_suporte' | 'peca' | 'placa' | 'gravacao'.
const aqui=import.meta.url;
export class ErroMotor extends Error{constructor(codigo,texto){super(texto);this.codigo=codigo;}}
const cancelado=()=>new DOMException('Gravação cancelada.','AbortError');
let ns;const nucleo=()=>ns??=import(new URL('nucleo.js',aqui).href);
let sup;
export const suporte=()=>sup??=nucleo().then(m=>m.suporte());

async function paraBuffer(x){if(x instanceof Blob)return x.arrayBuffer();if(ArrayBuffer.isView(x))return x.buffer.slice(x.byteOffset,x.byteOffset+x.byteLength);return x?.slice?.(0);}
/** O quadro vem do gravador em pontos crus; vira JPEG aqui na página. */
const jpeg=({l,a,px})=>new Promise((ok,no)=>{const c=document.createElement('canvas');c.width=l;c.height=a;c.getContext('2d').putImageData(new ImageData(px,l,a),0,0);c.toBlob(b=>b?ok(b):no(new Error('imagem')),'image/jpeg',l>400?.9:.8);});
/** Música da pessoa: corta no ponto escolhido, repete se for curta, iguala o volume e some no fim. */
async function minhaMusica(m,cenas,ler){
  const R=48000,total=(cenas?.reduce((s,c)=>s+(+c.segundos||0),0)||8)+3,N=Math.round(R*total);let b;
  try{b=await new OfflineAudioContext(2,R,R).decodeAudioData(await paraBuffer(await ler(m.arquivo)));}catch{throw new ErroMotor('musica','Não consegui abrir a sua música. Escolha o arquivo de novo em Música.');}
  const c0=b.getChannelData(0),c1=b.numberOfChannels>1?b.getChannelData(1):c0,i0=Math.min(Math.floor((m.inicio||0)*R),Math.max(0,b.length-R)),n=b.length-i0,e=new Float32Array(N),d=new Float32Array(N),X=Math.min(Math.floor(R*.05),n>>2);let mx=1e-6;
  for(let i=0;i<N;i++){const k=i%n,g=Math.min(1,k/X,(n-1-k)/X),q=n>=N?Math.min(1,i/400):g;e[i]=c0[i0+k]*q;d[i]=c1[i0+k]*q;mx=Math.max(mx,Math.abs(e[i]),Math.abs(d[i]));}
  const F=Math.floor(R*.8),v=Math.min(4,.8/mx);for(let i=0;i<N;i++){const g=v*(i>=N-F?(N-1-i)/F:1);e[i]*=g;d[i]*=g;}return{R,N,e,d};}
async function rodar(tipo,cfg,o={}){
  const s=await suporte();if(tipo==='filme'?!s.video:!s.foto)throw new ErroMotor('sem_suporte',s.motivo);if(o.sinal?.aborted)throw cancelado();
  if(tipo==='filme'&&s.aviso)o.avisar?.(s.aviso);
  const c=structuredClone(cfg);if(globalThis.PrintOSLeve||s.so720)c.leve=true;if(!c.pecas?.length)c.pecas=[{stl:c.modelo_stl,matriz:null,cor:null}];const modelos={};
  for(const p of c.pecas)if(!(p.stl in modelos)){let b=null;try{b=await paraBuffer(await o.lerModelo(p.stl));}catch{}if(!b?.byteLength)throw new ErroMotor('peca','Não encontrei uma das peças deste vídeo. Escolha o arquivo de novo.');modelos[p.stl]=b;if(o.sinal?.aborted)throw cancelado();}
  if(tipo==='filme'&&c.musica?.id==='propria'){c.musica.pcm=await minhaMusica(c.musica,c.cenas,o.lerModelo);if(o.sinal?.aborted)throw cancelado();}
  const quadros=[],ev={progresso:(a,b)=>o.progresso?.(a,b),quadro:(n,q)=>{if(o.quadro)quadros.push(jpeg(q).then(b=>o.sinal?.aborted?0:o.quadro(n,b)).catch(e=>console.warn(e)));},avisar:t=>o.avisar?.(t)};
  if(s.worker){let w;try{w=new Worker(new URL('trabalho.js',aqui).href,{type:'module'});}catch{}
    if(w){try{return await new Promise((ok,no)=>{// matar o gravador no meio de um quadro derruba a aba no Chrome: pede para parar e espera ele fechar o codificador
        const parar=()=>{w.postMessage({parar:true});setTimeout(()=>no(cancelado()),5000);};o.sinal?.addEventListener('abort',parar,{once:true});
        w.onmessage=({data:d})=>{if(o.sinal?.aborted){if(d.t==='fim'||d.t==='erro')no(cancelado());}else if(d.t==='fim'){o.sinal?.removeEventListener('abort',parar);Promise.all(quadros).then(()=>ok(d.blob));}else if(d.t==='erro'){o.sinal?.removeEventListener('abort',parar);no(new ErroMotor(d.codigo||'gravacao',d.texto));}else ev[d.t]?.(...d.a);};
        w.onerror=e=>{e.preventDefault?.();no(o.sinal?.aborted?cancelado():new ErroMotor('gravacao','O gravador parou. Feche outras abas e tente de novo.'));};w.postMessage({tipo,cfg:c,modelos},Object.values(modelos));});}finally{w.terminate();}}}
  const b=await(await nucleo()).executar(tipo,c,modelos,ev,o.sinal);await Promise.all(quadros);return b;
}
/** @returns {Promise<Blob>} MP4 H.264 1080x1920, 30 quadros por segundo, com som quando o navegador codifica AAC. */
export const gravarFilme=(cfg,o)=>rodar('filme',cfg,o);
/** @returns {Promise<Blob>} PNG no tamanho de cfg.foto. */
export const tirarFoto=(cfg,o)=>rodar('foto',cfg,o);
