// Raio-x: uma olhada leve por dentro da peça. Não é fatiamento: são 24 cortes finos, pintados com as partes que o reconhecimento já achou.
// Também separa as peças de um arquivo que vem desmontado, para montar depois de impresso. Sem DOM; roda fora da tela principal.
import{caixa,solidos}from'./vida.js';
const N=24,LADO=200,E3=[0,1,2];
/** Parte de cada triângulo pelos sólidos soltos, do maior para o menor (até 255). null = bloco só. */
export function soltas(tri){const s=solidos(tri);if(s.length<2)return null;const de=new Uint8Array(tri.length/9).fill(255);s.forEach((g,k)=>{for(const t of g)de[t]=Math.min(k,254);});return{n:Math.min(s.length,255),de};}
/** {w, h, n: cortes, dados: 0 = vazio, senão parte+1, melhor: corte que mais mostra o que se mexe, mexe:[bool]}. move = partes que se mexem. */
export function raioX(tri,de,partes,move=[]){
  const nt=tri.length/9,[a,b]=caixa(tri),lado=Math.max(b[0]-a[0],b[1]-a[1]),alt=b[2]-a[2];if(!(nt&&lado>0&&alt>0))return null;
  const p=LADO/lado,w=Math.ceil((b[0]-a[0])*p)+4,h=Math.ceil((b[1]-a[1])*p)+4,dados=new Uint8Array(w*h*N),mexe=Array.from({length:partes},(_,i)=>move.includes(i)),linhas=Array.from({length:h},()=>[]),zs=Array.from({length:N},(_,k)=>a[2]+(k+.5)/N*alt),cx=x=>(x-a[0])*p+2,cy=y=>(y-a[1])*p+2;
  const por=zs.map(()=>[]);for(let t=0,o=0;t<nt;t++,o+=9){const z0=Math.min(tri[o+2],tri[o+5],tri[o+8]),z1=Math.max(tri[o+2],tri[o+5],tri[o+8]);for(let k=Math.max(0,Math.floor((z0-a[2])/alt*N-.5));k<N&&zs[k]<=z1;k++)if(zs[k]>=z0)por[k].push(o);}
  let melhor=N>>1,nota=-1;
  for(let k=0;k<N;k++){const z=zs[k];for(const l of linhas)l.length=0;
    for(const o of por[k]){let s=null,d=null;for(const[i,j]of[[0,3],[3,6],[6,0]]){const zi=tri[o+i+2],zj=tri[o+j+2];if(zi>=z===zj>=z)continue;const f=(z-zi)/(zj-zi),q=[cx(tri[o+i]+(tri[o+j]-tri[o+i])*f),cy(tri[o+i+1]+(tri[o+j+1]-tri[o+i+1])*f)];if(zj>zi)s=q;else d=q;}
      if(!s||!d||s[1]===d[1])continue;const v=d[1]>s[1]?1:-1,y0=Math.min(s[1],d[1]),y1=Math.max(s[1],d[1]),c=de?de[o/9]:0;for(let y=Math.max(0,Math.ceil(y0-.5));y<h&&y+.5<y1;y++)linhas[y].push([s[0]+(d[0]-s[0])*(y+.5-s[1])/(d[1]-s[1]),v,c]);}
    const visto=new Set();let area=0;
    for(let y=0;y<h;y++){const l=linhas[y].sort((x,z)=>x[0]-z[0]),abre=new Map();
      for(const[x,v,c]of l){const e=abre.get(c)||{n:0,x:0};if(!e.n)e.x=x;e.n+=v;abre.set(c,e);if(e.n)continue; // só pinta trecho que fecha: malha furada não risca a tela
        for(let i=Math.max(0,Math.round(e.x));i<Math.min(w,Math.max(Math.round(x),Math.round(e.x)+1));i++)dados[(k*h+(h-1-y))*w+i]=c+1;visto.add(c);if(mexe[c])area+=x-e.x;}}
    const v=[...visto].filter(c=>mexe[c]).length*1e6+(visto.size>1?1e3:0)*visto.size+area;if(v>nota){nota=v;melhor=k;}}
  return{w,h,n:N,dados,melhor,mexe};}
/** Arquivo desmontado: as peças ficam lado a lado na mesa, nenhuma dentro ou colada na outra. {n, de} ou null. */
export function separarKit(tri,maximo=40){
  const s=soltas(tri);if(!s||s.n>250)return null;const lo=Array.from({length:s.n},()=>[1/0,1/0,1/0]),hi=lo.map(()=>[-1/0,-1/0,-1/0]);
  for(let t=0;t<s.de.length;t++){const c=s.de[t];if(c===255)continue;for(let k=0;k<9;k++){const x=tri[t*9+k],e=k%3;if(x<lo[c][e])lo[c][e]=x;if(x>hi[c][e])hi[c][e]=x;}}
  const pai=lo.map((_,i)=>i),raiz=x=>{while(pai[x]!==x)x=pai[x];return x;};let mudou=true;
  // caixas que se cruzam, ou quase, são a mesma peça: brinquedo impresso já montado nunca é desmontado
  while(mudou){mudou=false;for(let i=0;i<s.n;i++)for(let j=i+1;j<s.n;j++){const x=raiz(i),y=raiz(j);if(x===y||!E3.every(e=>lo[x][e]<hi[y][e]+.5&&lo[y][e]<hi[x][e]+.5))continue;const m=Math.min(x,y),o=Math.max(x,y);pai[o]=m;for(const e of E3){lo[m][e]=Math.min(lo[m][e],lo[o][e]);hi[m][e]=Math.max(hi[m][e],hi[o][e]);}mudou=true;}}
  const g=[...new Set(pai.map((_,i)=>raiz(i)))],chao=Math.min(...g.map(i=>lo[i][2]));if(g.length<2||g.length>maximo||g.some(i=>lo[i][2]>chao+1))return null;
  const novo=pai.map((_,i)=>g.indexOf(raiz(i))),de=new Uint8Array(s.de.length);
  for(let t=0;t<de.length;t++){if(s.de[t]!==255){de[t]=novo[s.de[t]];continue;}let m=1/0;for(let k=0;k<g.length;k++){let d=0;for(const e of E3){const x=tri[t*9+e];d+=Math.max(lo[g[k]][e]-x,x-hi[g[k]][e],0)**2;}if(d<m){m=d;de[t]=k;}}} // migalha vai com a peça mais perto
  return{n:g.length,de};}
