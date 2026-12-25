// Cenas de gravação criadas na 1.0. Um lugar só: a prévia (web/previa.js) e o gravador (online/motor/cena.js) leem daqui, para os dois mostrarem a mesma coisa.
// cam(u,U,d)  az e el em graus, dist (11.7 = peça inteira no quadro), foco 0..1 = altura da peça que fica no meio, perto 0..1 = quanto o foco vale
// pose(u,U,d) ang em radianos, sobe (altura), sq (achata), esc (tamanho), corte 0..1 (até onde a peça aparece), abre 0..1 (peças separadas), luz 0..1
// u = segundos dentro da cena, d = duração, U = u/d. Tudo é função do tempo: o mesmo segundo dá sempre a mesma imagem.
const PI=Math.PI,cl=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),io=x=>{x=cl(x);return x*x*x*(x*(6*x-15)+10);},sai=x=>1-(1-cl(x))**3,mola=(x,f=2,q=5)=>x<=0?0:1-Math.exp(-q*x)*Math.cos(2*PI*f*x),mix=(a,b,k)=>a+(b-a)*k;
const inteira={az:0,el:7,dist:11.7,foco:.5,perto:0};
/** Quanto uma peça fica longe da outra, em raios. */
const VAO=2.12;
/** Grupo em triângulo, a principal na frente: posições em raios e meia largura. */
export function formacao(n){const l=[];let j=0,maior=0;while(l.length<n){const q=Math.min(j+1,n-l.length);for(let i=0;i<q;i++)l.push([(i-(q-1)/2)*VAO,j*VAO*.88]);maior=Math.max(maior,q);j++;}const m=(j-1)*VAO*.88*.42;return{l:l.map(([x,y])=>[x,y-m]),meia:(maior-1)/2*VAO+1};}
export const NOVAS={
  surge:{nome:'Surge',texto:'Aparece girando do nada',plano:'free',
    cam:(u,U)=>({...inteira,az:8-16*U,el:5+3*U}),pose:u=>({esc:Math.max(.001,mola(u,1.3,4.5)),ang:-2.5*PI*(1-sai(u/1.3))})},
  lados:{nome:'Quatro lados',texto:'Para em cada lado da peça',plano:'free',
    cam:(u,U)=>({...inteira,el:8+3*Math.sin(U*PI),dist:11.4}),pose:(u,U,d)=>{const n=4,p=d/n,i=Math.min(n-1,Math.floor(u/p)),k=(u-i*p)/Math.min(.55,p*.6);return{ang:-(i+mola(k*.55,1,6))*PI/2,sq:.03*Math.exp(-9*Math.max(0,k))*Math.sin(k*9)};}},
  zoom:{nome:'Do detalhe ao todo',texto:'Começa de perto e se afasta',plano:'pro',titulo:false,
    cam:(u,U)=>{const k=io((U-.12)/.78);return{az:mix(-38,0,k),el:mix(12,7,k),dist:mix(3.6,11.7,k),foco:mix(.62,.5,k),perto:1-k};},pose:(u,U)=>({ang:-.25*(1-U)})},
  subida:{nome:'Subida',texto:'A câmera sobe da base ao topo',plano:'pro',titulo:false,
    cam:(u,U)=>{const k=io(U/.86);return{az:mix(-40,38,U),el:mix(4,16,k),dist:mix(4.4,5.4,U),foco:mix(.08,.9,k),perto:1};},pose:()=>({})},
  flutua:{nome:'Flutua',texto:'Sai da mesa e gira no ar',plano:'pro',
    cam:(u,U)=>({...inteira,az:6*Math.sin(U*PI),el:3+3*U,dist:12.4}),pose:(u,U,d)=>{const k=io(u/Math.min(1,d*.25))*(1-io((u-d+Math.min(.7,d*.22))/Math.min(.55,d*.18)));return{sobe:k*(.42+.07*Math.sin(u*2.4)),ang:2*PI*io(U)};}},
  salto:{nome:'Pula no ritmo',texto:'Um pulo a cada batida',plano:'pro',
    cam:(u,U)=>({...inteira,az:-6+12*U,el:6,dist:12.1}),pose:(u,U,d)=>{const N=Math.max(1,Math.floor(d+1e-6)),fim=u>=N-1e-6,n=fim?N:Math.floor(u+1e-6),q=fim?0:u-n,v=cl((q-.16)/.68),no=q>.16&&q<.84,p=fim?.16+Math.max(0,u-N):q>=.84?q-.84:n?q+.16:9;return{sobe:no?1.9*v*(1-v):0,ang:(n+io(v))*2*PI*Math.max(1,Math.round(N/4))/N,sq:no?.09*Math.sin(v*PI):-.13*Math.sin(cl(p/.32)*PI)};}},
  camadas:{nome:'Some e volta',texto:'A peça se desfaz e volta em camadas',plano:'premium',
    cam:(u,U)=>({...inteira,az:-7+14*U,el:13-5*U,dist:11.6}),pose:(u,U)=>({corte:U<.42?1-io(U/.42)*.97:.03+.97*io((U-.45)/.45),ang:.5*Math.sin(U*2*PI)})},
  cima:{nome:'Vista de cima',texto:'Começa do alto e desce até a frente',plano:'premium',titulo:false,
    cam:(u,U)=>{const k=io((U-.08)/.8);return{az:mix(-50,0,k),el:mix(74,7,k),dist:mix(9.6,11.7,k),foco:.5,perto:1-k};},pose:()=>({})},
  luz:{nome:'Acende a luz',texto:'Sai do escuro e a luz revela a peça',plano:'premium',
    cam:(u,U)=>({...inteira,az:12-20*U,el:5+2*U,dist:11.2}),pose:(u,U,d)=>{const a=cl(u/Math.min(2.4,d*.6)),pisca=a>.34&&a<.4?.5:a>.46&&a<.5?.35:0;return{luz:Math.max(.045,io((a-.5)/.5),pisca),ang:-.6*(1-io(U))};}},
  explode:{nome:'Desmonta e monta',texto:'As peças se afastam e voltam',plano:'premium',titulo:false,encaixe:true,
    cam:(u,U)=>({...inteira,az:-22+44*U,el:12-4*U}),pose:(u,U)=>({abre:io((U-.1)/.28)*(1-io((U-.6)/.27)),ang:0})},
};
export const PLANO_CENA=Object.fromEntries(Object.entries(NOVAS).map(([k,v])=>[k,v.plano]));
/** Câmera e pose juntas, com o que faltar no valor neutro. */
export function novaCena(c,u,d){const n=NOVAS[c];if(!n)return null;const U=cl(u/d);return{...n.cam(u,U,d),sobe:0,sq:0,esc:1,ang:0,luz:1,abre:0,corte:null,...n.pose(u,U,d)};}
export const MAX_COPIAS=10,CONTAS=[1,3,6,10];
/** Quantas peças o aparelho aguenta de uma vez, pelo peso da malha. */
export const aguenta=tri=>Math.max(1,Math.min(MAX_COPIAS,Math.floor(1.5e6/Math.max(1,tri))));
/** Coleção: tamanho e lugar de cada peça na mesa. Fileiras no chão, a de trás nos vãos da frente. dm = medidas [x,y,z] de cada peça já virada; devolve [{e: escala, x, y}]. Igual no filme.py. */
export function fileiras(dm){const n=dm.length,pl=n===2||n===4?2:3,mx=Math.max(...dm.flat()),cel=3.05/pl,filas=Math.ceil(n/pl),lado=(f,nf)=>{if(filas<2)return 0;if(filas===2)return(Math.min(pl,n-pl)-pl)%2?0:f?.25:-.25;const s=(f%3-1)/3-(nf%2?0:.5);return s<-.5?s+1:s;};
  return dm.map((d,j)=>{const f=Math.floor(j/pl),nf=Math.min(pl,n-f*pl);return{e:Math.min(cel*.86/(Math.hypot(d[0],d[1])*.82),(filas>1?1.75:2.4)/d[2],filas>1?1.08/d[1]:1/0)*(.62+.38*Math.sqrt(Math.max(...d)/mx)),x:(j%pl-(nf-1)/2+lado(f,nf))*cel,y:(f-(filas-1)/2)*1.15};});}
/** Impressão peça por peça: onde cada uma fica na mesa. cx = [[menor, maior]] já no tamanho da cena; lim = meia largura que cabe. Devolve [{x, y, e}] (centro e escala).
 *  Peças que já estão lado a lado no chão ficam onde estão; as montadas são deitadas em fileiras. */
export function naMesa(cx,lim){const n=cx.length,chao=Math.min(...cx.map(c=>c[0][2])),alt=Math.max(...cx.map(c=>c[1][2]))-chao,meio=c=>[(c[0][0]+c[1][0])/2,(c[0][1]+c[1][1])/2],bate=(a,b)=>[0,1].every(k=>a[0][k]<b[1][k]&&b[0][k]<a[1][k]);
  if(cx.every((c,i)=>c[0][2]<chao+alt*.03&&!cx.some((o,j)=>j>i&&bate(c,o))))return cx.map(c=>({x:meio(c)[0],y:meio(c)[1],e:1}));
  const w=cx.map(c=>c[1][0]-c[0][0]),h=cx.map(c=>c[1][1]-c[0][1]),f=.12*Math.max(...w,...h),larg=Math.max(...w,Math.sqrt(w.reduce((s,x,i)=>s+(x+f)*(h[i]+f),0))*1.25),r=[],filas=[];
  for(const i of[...cx.keys()].sort((a,b)=>h[b]-h[a])){let l=filas.at(-1);if(!l||l.w+f+w[i]>larg)filas.push(l={w:-f,h:0,l:[]});l.l.push([i,l.w+f+w[i]/2]);l.w+=f+w[i];l.h=Math.max(l.h,h[i]);}
  const H=filas.reduce((s,l)=>s+l.h+f,-f),e=Math.min(1,lim/(Math.hypot(Math.max(...filas.map(l=>l.w)),H)/2));let y=-H/2;for(const l of filas){for(const[i,x]of l.l)r[i]={x:(x-l.w/2)*e,y:(y+l.h/2)*e,e};y+=l.h+f;}return r;}
/** Quanto da peça i, de n, já foi impresso na cena de d segundos, e quanto as peças ainda estão na mesa (1) ou no lugar final (0). */
export const vezDe=(u,d,n,i,pre=0)=>pre&&u<pre?1-io(u/pre):cl(cl((u-.25-pre)/(d-.85-pre))*n-i),largar=(u,d)=>1-io((u-d+.5)/.42);
const SO_UMA=['impressao','montagem','explode'];
/** Quem está em cena: {k: tamanho do grupo, palco: raio da mesa em mesas, l:[{x,y,z,giro,e,sq,c}]}. Posições já no tamanho do palco; as cópias têm sempre a mesma medida da principal.
 *  o = {n: peças pedidas, cada: uma cor em cada, nc: quantas cores, raio, max: quantas cabem no aparelho, veio: a cena anterior mostrava uma só} */
export function elenco(cena,u,d,o){
  const max=Math.max(1,o.max??MAX_COPIAS),cabe=meia=>Math.min(1,1.72/(meia*o.raio)),n=Math.min(o.n||1,max);let r;
  if(n<2||SO_UMA.includes(cena))return{k:1,palco:1,l:[{x:0,y:0,z:0,giro:0,e:1,sq:0,c:0}]};
  else{const F=formacao(n),perto=cena==='detalhes'?1:cl(novaCena(cena,u,d)?.perto||0),k=mix(cabe(F.meia),1,perto),[x0,y0]=F.l[0];
    r={k,palco:1.25,l:F.l.map(([x,y],i)=>({x:x-x0*perto,y:y-y0*perto,c:o.cada?i:0,e:o.veio&&i?Math.max(0,mola(u-.08-.07*i,1.1,9)):1}))};}
  const q=o.raio*r.k;return{k:r.k,palco:r.palco,l:r.l.map(p=>({z:0,giro:0,e:1,sq:0,...p,x:p.x*q,y:p.y*q,c:p.c%Math.max(1,o.nc)}))};}
