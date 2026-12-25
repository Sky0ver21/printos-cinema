// Bichos articulados impressos já montados: acha partes e juntas pela malha, dá um palpite de bicho e calcula o movimento "vida".
// Mesmo cálculo, na mesma ordem, do malha.py: mudou aqui, mude lá (testes/test_movimentos.py confere). Medidas em mm, no espaço do arquivo STL.
/** Chave geral (há outra igual no malha.py). false = o recurso some da tela e o movimento "vida" vira "danca". */
export const VIDA_LIGADA=true;
export const BICHOS=['cobra','lagarto','peixe','polvo','boneco'];
const PI=Math.PI,MAX_PARTES=60,MAX_SOLIDOS=12000,MAX_TRI_VIDA=1500000,ORCAMENTO=6e9,GRAUS=[2,4,7,10,14,18,23,28],DIRECOES=[];
for(const x of[-1,0,1])for(const y of[-1,0,1])for(const z of[-1,0,1])if(x||y||z)DIRECOES.push([x+.013,y+.007,z+.011]);
class Demais extends Error{}
const soma=a=>{let s=0;for(const x of a)s+=x;return s;},E3=[0,1,2],maior=(a,b)=>a.map((x,i)=>Math.max(x,b[i])),menor=(a,b)=>a.map((x,i)=>Math.min(x,b[i])),mais=(a,k)=>a.map(x=>x+k),vazia=(l,h)=>E3.some(i=>l[i]>=h[i]);

class Conta{
  constructor(){this.n=0;}
  gastar(n){this.n+=n;if(this.n>ORCAMENTO)throw new Demais();}
  /** Raios paralelos a d: quantas faces cada ponto encontra e a distância até a primeira. pts: 3 números por ponto; tri: 9 por triângulo. */
  raios(pts,tri,d){
    const np=pts.length/3,nt=tri.length/9,vezes=new Int32Array(np),perto=new Float64Array(np).fill(1/0);this.gastar(np*nt);if(!np||!nt)return[vezes,perto];
    let k=0;for(const i of[1,2])if(Math.abs(d[i])>Math.abs(d[k]))k=i;const i=(k+1)%3,j=(k+2)%3,fi=d[i]/d[k],fj=d[j]/d[k],oi=pts[i],oj=pts[j],ok=pts[k],u=new Float64Array(np),v=new Float64Array(np),q=new Float64Array(np);let v0=1/0,v1=-1/0;
    for(let a=0;a<np;a++){const c=pts[a*3+k]-ok;q[a]=c;u[a]=pts[a*3+i]-oi-c*fi;const y=v[a]=pts[a*3+j]-oj-c*fj;if(y<v0)v0=y;if(y>v1)v1=y;}
    const ordem=Array.from(u.keys()).sort((a,b)=>u[a]-u[b]),us=Float64Array.from(ordem,a=>u[a]),u0=us[0],u1=us[np-1],dk=d[k];
    for(let f=0,o=0;f<nt;f++,o+=9){
      const w0=tri[o+k]-ok,w1=tri[o+3+k]-ok,w2=tri[o+6+k]-ok,a0=tri[o+i]-oi-w0*fi,a1=tri[o+3+i]-oi-w1*fi,a2=tri[o+6+i]-oi-w2*fi,lo=Math.min(a0,a1,a2),hi=Math.max(a0,a1,a2);if(hi<u0||lo>u1)continue;
      const b0=tri[o+j]-oj-w0*fj,b1=tri[o+3+j]-oj-w1*fj,b2=tri[o+6+j]-oj-w2*fj;if(Math.max(b0,b1,b2)<v0||Math.min(b0,b1,b2)>v1)continue;
      const p1=a1-a0,q1=b1-b0,p2=a2-a0,q2=b2-b0,g=p1*q2-p2*q1;if(!(Math.abs(g)>1e-12))continue;
      let l=0,h=np;while(l<h){const m=l+h>>1;if(us[m]<lo)l=m+1;else h=m;}
      for(;l<np&&us[l]<=hi;l++){const n=ordem[l],x=us[l]-a0,y=v[n]-b0,r=(x*q2-y*p2)/g;if(!(r>=0))continue;const w=(y*p1-x*q1)/g;if(!(w>=0&&r+w<=1))continue;const s=(w0+r*(w1-w0)+w*(w2-w0)-q[n])/dk;if(s>1e-6){vezes[n]++;if(s<perto[n])perto[n]=s;}}
    }
    return[vezes,perto];}
  /** Quantos pontos estão dentro da malha: duas direções tortas precisam concordar. */
  dentro(pts,tri){const a=this.raios(pts,tri,[.0131,.0373,1])[0],b=[];for(let i=0;i<a.length;i++)if(a[i]%2)b.push(pts[i*3],pts[i*3+1],pts[i*3+2]);if(!b.length)return 0;return this.raios(b,tri,[1,.0217,.0519])[0].reduce((s,x)=>s+x%2,0);}
}
function caixa(t){const a=[1/0,1/0,1/0],b=[-1/0,-1/0,-1/0];for(let i=0;i<t.length;i+=3)for(let k=0;k<3;k++){const x=t[i+k];if(x<a[k])a[k]=x;if(x>b[k])b[k]=x;}return[a,b];}
function recorte(t,lo,hi){const s=[];fora:for(let o=0;o<t.length;o+=9){for(let k=0;k<3;k++){const a=t[o+k],b=t[o+3+k],c=t[o+6+k];if(!(Math.max(a,b,c)>=lo[k]&&Math.min(a,b,c)<=hi[k]))continue fora;}s.push(o);}
  if(s.length*9===t.length)return t;const r=new Float32Array(s.length*9);s.forEach((o,i)=>{for(let k=0;k<9;k++)r[i*9+k]=t[o+k];});return r;}
/** O recorte da caixa mais tudo que os raios de "dentro" ainda vão atravessar (subindo e para +x). Sem isso, a parede que falta troca dentro por fora. */
function alcance(t,lo,hi){const[,m]=caixa(t),z=Math.max(m[2]-lo[2],0),x=Math.max(m[0]-lo[0],0),h=[[hi[0]+.0131*z,hi[1]+.0373*z,1/0],[1/0,hi[1]+.0217*x,hi[2]+.0519*x]],s=[];
  for(let o=0;o<t.length;o+=9)if(h.some(b=>E3.every(k=>Math.max(t[o+k],t[o+3+k],t[o+6+k])>=lo[k]&&Math.min(t[o+k],t[o+3+k],t[o+6+k])<=b[k])))s.push(o);
  if(s.length*9===t.length)return t;const r=new Float32Array(s.length*9);s.forEach((o,i)=>r.set(t.subarray(o,o+9),i*9));return r;}
/** Até m pontos bem espalhados pela superfície que passa pela caixa. Sempre os mesmos. */
function espalhar(t,lo,hi,m){
  const n=t.length/9,ac=new Float64Array(n),r=[];let s=0;for(let f=0,o=0;f<n;f++,o+=9){const ax=t[o+3]-t[o],ay=t[o+4]-t[o+1],az=t[o+5]-t[o+2],bx=t[o+6]-t[o],by=t[o+7]-t[o+1],bz=t[o+8]-t[o+2],x=ay*bz-az*by,y=az*bx-ax*bz,z=ax*by-ay*bx;s+=Math.sqrt(x*x+y*y+z*z);ac[f]=s;}
  if(!(s>0))return r;
  for(let i=0;i<m*4&&r.length<m*3;i++){const q=(.5+i*.6180339887)%1*s;let u=(.5+i*.7548776662)%1,w=(.5+i*.5698402910)%1;if(u+w>1){u=1-u;w=1-w;}let l=0,h=n;while(l<h){const c=l+h>>1;if(ac[c]<q)l=c+1;else h=c;}const o=Math.min(l,n-1)*9,p=E3.map(k=>t[o+k]+(t[o+3+k]-t[o+k])*u+(t[o+6+k]-t[o+k])*w);if(E3.every(k=>p[k]>=lo[k]&&p[k]<=hi[k]))r.push(...p);}
  return r;}
/** Giro de a radianos em volta do eixo (matriz 3x3 por linhas). */
export function rodar([x,y,z],a){const c=Math.cos(a),s=Math.sin(a),f=1-c;return[c+x*x*f,x*y*f-z*s,x*z*f+y*s,y*x*f+z*s,c+y*y*f,y*z*f-x*s,z*x*f-y*s,z*y*f+x*s,c+z*z*f];}
const vira=R=>[R[0],R[3],R[6],R[1],R[4],R[7],R[2],R[5],R[8]],vez=(R,x,y,z)=>[R[0]*x+R[1]*y+R[2]*z,R[3]*x+R[4]*y+R[5]*z,R[6]*x+R[7]*y+R[8]*z],mm=(A,B)=>{const r=[];for(let l=0;l<9;l+=3)for(let c=0;c<3;c++)r.push(A[l]*B[c]+A[l+1]*B[3+c]+A[l+2]*B[6+c]);return r;};
const em=(pts,R,p)=>{const r=new Array(pts.length);for(let i=0;i<pts.length;i+=3){const q=vez(R,pts[i]-p[0],pts[i+1]-p[1],pts[i+2]-p[2]);r[i]=q[0]+p[0];r[i+1]=q[1]+p[1];r[i+2]=q[2]+p[2];}return r;};
/** Até quantos graus B gira em volta de p, para os dois lados, sem entrar em A. */
function giroLivre(conta,eixo,p,pa,ta,pb,tb){let bom=0;for(const g of GRAUS){for(const lado of[1,-1]){const R=rodar(eixo,lado*PI*g/180);if(conta.dentro(em(pb,R,p),ta)>2||conta.dentro(em(pa,vira(R),p),tb)>2)return bom;}bom=g;}return bom;}

function dentroDe(px,py,pz,t,ts){const X=.5773,Y=.2113,Z=.7887;let k=0;for(const f of ts){const p=f*9,ax=t[p],ay=t[p+1],az=t[p+2],ux=t[p+3]-ax,uy=t[p+4]-ay,uz=t[p+5]-az,vx=t[p+6]-ax,vy=t[p+7]-ay,vz=t[p+8]-az,hx=Y*vz-Z*vy,hy=Z*vx-X*vz,hz=X*vy-Y*vx,D=ux*hx+uy*hy+uz*hz;if(Math.abs(D)<1e-14)continue;
  const sx=px-ax,sy=py-ay,sz=pz-az,u=(sx*hx+sy*hy+sz*hz)/D;if(u<0||u>1)continue;const qx=sy*uz-sz*uy,qy=sz*ux-sx*uz,qz=sx*uy-sy*ux,w=(qx*X+qy*Y+qz*Z)/D;if(w<0||u+w>1)continue;if((vx*qx+vy*qy+vz*qz)/D>1e-9)k++;}return k%2===1;}
/** Triângulos de cada sólido solto, do maior para o menor. Migalhas saem; casca dentro de outra fica junto. */
function solidos(t){
  const n=t.length/9,nv=n*3;let cap=1024;while(cap<nv*1.6)cap*=2;const bits=new Int32Array(t.buffer,t.byteOffset,t.length),tab=new Int32Array(cap).fill(-1),pai=new Int32Array(nv),id=new Int32Array(nv),raiz=x=>{while(pai[x]!==x){pai[x]=pai[pai[x]];x=pai[x];}return x;},une=(a,b)=>{a=raiz(a);b=raiz(b);if(a!==b)pai[Math.max(a,b)]=Math.min(a,b);},z=x=>x===-2147483648?0:x;
  for(let i=0;i<nv;i++){pai[i]=i;const o=i*3;let h=Math.imul(z(bits[o]),0x9E3779B1)^Math.imul(z(bits[o+1]),0x85EBCA77)^Math.imul(z(bits[o+2]),0xC2B2AE3D);h=(h^h>>>15)&cap-1;for(;;){const j=tab[h];if(j<0){tab[h]=i;id[i]=i;break;}if(t[j*3]===t[o]&&t[j*3+1]===t[o+1]&&t[j*3+2]===t[o+2]){id[i]=j;break;}h=h+1&cap-1;}}
  for(let i=0;i<nv;i+=3){une(id[i],id[i+1]);une(id[i+1],id[i+2]);}
  const m=new Map();for(let f=0;f<n;f++){const r=raiz(id[f*3]);let g=m.get(r);if(!g)m.set(r,g={t:[],a:[1/0,1/0,1/0],b:[-1/0,-1/0,-1/0]});g.t.push(f);for(let j=0;j<9;j++){const e=j%3,x=t[f*9+j];if(x<g.a[e])g.a[e]=x;if(x>g.b[e])g.b[e]=x;}}
  if(m.size<2)return[];let vale=[...m.values()];for(const g of vale){const[x,y,w]=E3.map(k=>g.b[k]-g.a[k]);g.d=Math.sqrt(x*x+y*y+w*w);}
  vale=vale.filter(g=>g.d>=1&&g.t.length>=4).sort((x,y)=>y.d-x.d);if(vale.length>MAX_SOLIDOS)return[];
  const grupos=[];let orc=4e7;novo:for(const c of vale){for(const g of grupos){const o=g[0];if(orc>0&&E3.every(j=>c.a[j]>=o.a[j]-1e-3&&c.b[j]<=o.b[j]+1e-3)){orc-=3*o.t.length;let v=0;for(const i of[0,Math.floor(c.t.length/3),Math.floor(2*c.t.length/3)]){const p=c.t[i]*9;v+=dentroDe(t[p],t[p+1],t[p+2],t,o.t);}if(v>=2){g.push(c);continue novo;}}}grupos.push([c]);}
  return grupos.map(g=>g.length>1?g.flatMap(c=>c.t):g[0].t);}
const pega=(t,ix)=>{const r=new Float32Array(ix.length*9);for(let i=0;i<ix.length;i++)for(let k=0,o=ix[i]*9;k<9;k++)r[i*9+k]=t[o+k];return r;},faixa=n=>Array.from({length:n},(_,i)=>i),unicos=a=>[...new Set(a)].sort((x,y)=>x-y);

/** Partes e juntas de um brinquedo impresso já montado; null quando não há articulação (ou a malha é grande demais).
 *  {de: parte de cada triângulo, partes:[{c,min,max,vol}], juntas:[{a,b,p,eixo,graus,folga}], palpite:{tipo,nome,confianca,porque}} */
export function articular(tri,nome=''){
  const n=tri.length/9;if(!VIDA_LIGADA||!(n>=20&&n<=MAX_TRI_VIDA))return null;let r;try{r=articular_(tri);}catch(e){if(e instanceof Demais)return null;throw e;}if(r)r.palpite=palpite(nome,r);return r;}
function articular_(tri){
  let sol=solidos(tri);const conta=new Conta();if(sol.length<2||sol.length>4000)return null;let T=sol.map(i=>pega(tri,i)),cx=T.map(caixa),lo=cx.map(c=>c[0]),hi=cx.map(c=>c[1]);
  // 1. sólidos que se cruzam são um pedaço só (espinho enterrado no corpo). Cada um entra no maior que o atravessa;
  // nos outros, só se estiver bem enterrado (haste que une dois blocos), e não se apenas raspa (espinho no gomo vizinho).
  let dono=faixa(T.length);const raiz=x=>{while(dono[x]!==x)x=dono[x];return x;};for(let b=1;b<T.length;b++){let achou=false;for(let a=0;a<b;a++){if(!E3.every(k=>lo[a][k]<hi[b][k]&&hi[a][k]>lo[b][k]))continue;if(achou&&raiz(a)===raiz(b))continue;conta.gastar(5*(T[a].length+T[b].length)/9);const l=maior(lo[a],lo[b]),h=menor(hi[a],hi[b]),pb=espalhar(recorte(T[b],l,h),l,h,60),pa=espalhar(recorte(T[a],l,h),l,h,60);const x=conta.dentro(pb,T[a]),y=conta.dentro(pa,T[b]);if(achou?x>pb.length/6||y>pa.length/6:x>2||y>2){const c=raiz(a),d=raiz(b);dono[Math.max(c,d)]=Math.min(c,d);achou=true;}}}dono=dono.map((_,x)=>raiz(x));
  const juntar=ps=>{const g=unicos(dono).map(k=>dono.flatMap((x,i)=>x===k?[i]:[])).map(g=>g.length>1?g.flatMap(i=>ps[i]):ps[g[0]]);T=g.map(i=>pega(tri,i));cx=T.map(caixa);lo=cx.map(c=>c[0]);hi=cx.map(c=>c[1]);return g;};
  let ix=juntar(sol);sol=null;if(!(ix.length>=2&&ix.length<=4*MAX_PARTES))return null;
  // 2. junta = vizinho com folga que não sai em nenhuma das 26 direções. Vizinho preso e colado é o mesmo pedaço.
  const q=T.length,arestas=[],colados=[],soltos=[];
  for(let a=0;a<q;a++)for(let b=a+1;b<q;b++){const l=mais(maior(lo[a],lo[b]),-1),h=mais(menor(hi[a],hi[b]),1);if(vazia(l,h))continue;conta.gastar(5*(T[a].length+T[b].length)/9);const l2=mais(l,-2),h2=mais(h,2),ta=recorte(T[a],l2,h2),tb=recorte(T[b],l2,h2),pa=espalhar(recorte(ta,l,h),l,h,400),pb=espalhar(recorte(tb,l,h),l,h,400);if(pa.length<60||pb.length<60)continue;
    const da=new Float64Array(Math.min(100,pa.length/3)).fill(1/0),db=new Float64Array(Math.min(100,pb.length/3)).fill(1/0);let preso=true;
    for(const d of DIRECOES){const e=d.map(x=>-x);let bate=0;for(const f of[0,1]){const c=x=>f?x.slice(300):x.slice(0,300),[ca,xa]=conta.raios(c(pa),tb,d),[cb,xb]=conta.raios(c(pb),ta,e);for(const x of ca)if(x)bate++;for(const x of cb)if(x)bate++;if(!f){xa.forEach((x,i)=>{if(x<da[i])da[i]=x;});xb.forEach((x,i)=>{if(x<db[i])db[i]=x;});}if(bate>3)break;}if(bate<=3){preso=false;break;}}
    if(!preso){soltos.push([a,b]);continue;}const perto=Float64Array.from([...da,...db]).sort(),folga=perto[Math.floor(perto.length/5)];
    if(folga<.06)colados.push([a,b]);else if(folga<3){const lim=Math.max(folga*2.5,.5),s=[0,0,0];let m=0;for(const[P,D]of[[pa,da],[pb,db]])D.forEach((x,i)=>{if(x<lim){m++;for(const k of E3)s[k]+=P[i*3+k];}});arestas.push([a,b,s.map(x=>x/m),E3.map(k=>(Math.max(lo[a][k],lo[b][k])+Math.min(hi[a][k],hi[b][k]))/2),folga]);}}
  if(!arestas.length)return null;
  // 3. quem está colado, ou é enfeite solto sem junta, anda com o vizinho
  dono=faixa(q);const ligados=new Set(arestas.flatMap(r=>[r[0],r[1]]));
  for(const[x,y]of colados){const a=raiz(x),b=raiz(y);dono[Math.max(a,b)]=Math.min(a,b);}
  for(const[a,b]of soltos)for(const[x,y]of[[b,a],[a,b]])if(!ligados.has(x)&&raiz(x)===x&&raiz(y)!==x&&ligados.has(y)){dono[x]=raiz(y);break;}
  dono=dono.map((_,x)=>raiz(x));const novo=new Map(unicos(dono).map((k,i)=>[k,i])),dn=dono.slice();ix=juntar(ix);if(!(ix.length>=2&&ix.length<=MAX_PARTES))return null;
  // 4. árvore: junta que fecha um anel comprido (corrente, malha de elos) rasgaria ao mexer
  const viz=ix.map(()=>new Set()),juntas=[];
  for(const[x,y,p1,p2,folga]of arestas){const a=novo.get(dn[x]),b=novo.get(dn[y]);if(a===b||viz[a].has(b))continue;const passos=new Map([[a,0]]),fila=[a];for(const u of fila)for(const w of unicos(viz[u]))if(!passos.has(w)){passos.set(w,passos.get(u)+1);fila.push(w);}if(passos.has(b)){if(passos.get(b)>=4)return null;continue;}viz[a].add(b);viz[b].add(a);juntas.push([a,b,p1,p2,folga]);}
  // 5. eixo e folga de giro de cada junta, medidos: até onde gira sem uma parte entrar na outra
  const saida=[],arr=(x,k)=>Math.round(x*k)/k;for(const[a,b,p1,p2,folga]of juntas){const l=mais(maior(lo[a],lo[b]),-5),h=mais(menor(hi[a],hi[b]),5),l3=mais(l,-3),h3=mais(h,3),ta=alcance(T[a],l3,h3),tb=alcance(T[b],l3,h3),pa=espalhar(recorte(ta,l,h),l,h,250),pb=espalhar(recorte(tb,l,h),l,h,250),v=E3.map(k=>(lo[b][k]+hi[b][k]-lo[a][k]-hi[a][k])/2),c=Math.sqrt(v[0]*v[0]+v[1]*v[1]),lado=c>1e-6?[-v[1]/c,v[0]/c,0]:[1,0,0];let melhor=[-1];
    for(const eixo of[[0,0,1],lado]){for(const p of[p1,p2]){const g=giroLivre(conta,eixo,p,pa,ta,pb,tb);if(g>melhor[0])melhor=[g,p,eixo];if(g>=10)break;}if(melhor[0]>=7)break;}
    saida.push({a,b,p:melhor[1].map(x=>arr(x,1e3)),eixo:melhor[2].map(x=>arr(x,1e4)),graus:melhor[0],folga:arr(folga,100)});}
  if(!saida.some(j=>j.graus))return null;
  const nt=tri.length/9,de=new Uint8Array(nt).fill(255);ix.forEach((g,k)=>{for(const i of g)de[i]=k;});
  for(let i=0;i<nt;i++)if(de[i]===255){let m=1/0;const o=i*9,c=E3.map(k=>(Math.max(tri[o+k],tri[o+3+k],tri[o+6+k])+Math.min(tri[o+k],tri[o+3+k],tri[o+6+k]))/2);for(let k=0;k<ix.length;k++){let d=0;for(const e of E3)d+=Math.max(lo[k][e]-c[e],c[e]-hi[k][e],0)**2;if(d<m){m=d;de[i]=k;}}} // migalha anda com a parte mais próxima
  return{de,partes:ix.map((_,k)=>({c:E3.map(e=>(lo[k][e]+hi[k][e])/2),min:lo[k],max:hi[k],vol:(hi[k][0]-lo[k][0])*(hi[k][1]-lo[k][1])*(hi[k][2]-lo[k][2])})),juntas:saida};}

// (tipo, nome na tela, palavras). Palavra com * vale também no meio de outra ("flexiaxolotl").
const NOMES=[
  ["lagarto", "Axolote", "axolotl* axolote* ajolote*"],
  ["cobra", "Cobra", "cobra cobras snake* serpente* serpent* python viper* vibora* anaconda* naja"],
  ["cobra", "Centopeia", "centopeia* centipede* millipede* caterpillar* lagarta minhoca* worm worms enguia* eel"],
  ["peixe", "Tubarão", "tubarao* shark*"],
  ["peixe", "Baleia", "baleia* whale* orca golfinho* dolphin*"],
  ["peixe", "Peixe", "peixe* fish koi carpa betta sereia* mermaid*"],
  ["polvo", "Polvo", "polvo* octopus* lula squid* kraken* medusa jellyfish* tentacle* tentaculo*"],
  ["polvo", "Aranha", "aranha* spider* caranguejo* crab siri estrela starfish*"],
  ["lagarto", "Dragão", "dragao* dragon dragons dragones wyvern*"],
  ["lagarto", "Crocodilo", "crocodil* jacare* alligator*"],
  ["lagarto", "Dinossauro", "dinossauro* dinosaur* dino trex rex raptor*"],
  ["lagarto", "Tartaruga", "tartaruga* turtle* tortoise* jabuti*"],
  ["lagarto", "Lagarto", "lagarto* lagartixa* lizard* gecko* iguana* salamandra* salamander* camaleao* chameleon*"],
  ["lagarto", "Cachorro", "cachorro* cao dog dogs corgi* dachshund* salsicha puppy"],
  ["lagarto", "Gato", "gato gatos gatinho* cat cats kitten* raposa* fox lontra* otter*"],
  ["boneco", "Robô", "robo robos robot* mecha android"],
  ["boneco", "Boneco", "boneco* boneca* figure* dummy action esqueleto* skeleton* astronauta* astronaut* urso* bear teddy macaco* monkey*"],
];
const vizinhos=r=>{const v=r.partes.map(()=>[]);for(const j of r.juntas){v[j.a].push(j.b);v[j.b].push(j.a);}return v.map(x=>x.sort((a,b)=>a-b));};
/** [tipo, quantos braços ou patas, maior fila] pelo desenho das juntas. */
function forma(r){
  const viz=vizinhos(r),n=viz.length,longe=x=>{const de=new Map([[x,null]]),f=[x];for(const y of f)for(const z of viz[y])if(!de.has(z)){de.set(z,y);f.push(z);}const cam=[];let fim=f.at(-1);while(fim!==null){cam.push(fim);fim=de.get(fim);}return cam;};
  let fila=null,meio=0;for(let x=0;x<n;x++){if(viz[x].length<=1){const c=longe(longe(x)[0]);if(!fila||c.length>fila.length)fila=c;}if(viz[x].length>viz[meio].length)meio=x;}fila??=[0];
  const na=new Set(fila),fora=faixa(n).filter(x=>!na.has(x)&&viz[x].length),lados=fora.filter(x=>viz[x].some(y=>na.has(y))).length,g=viz[meio].length,presas=new Set(fora.flatMap(x=>viz[x].filter(y=>na.has(y))));
  if(!fora.length)return[fila.length>=4?'cobra':null,0,fila];if(g>=5&&g>=lados)return['polvo',g,fila];if(fila.length>=5&&presas.size>=2)return['lagarto',lados,fila];if(g>=3&&fila.length<=5)return['boneco',g,fila];return[null,lados,fila];}
/** Que bicho parece ser: primeiro pelo nome, depois pelo desenho das juntas. Na dúvida, tipo null. */
export function palpite(nome,r){
  const palavras=nome.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').match(/[a-z]+/g)||[],[f,lados,fila]=forma(r);
  for(const[tipo,titulo,lista]of NOMES)for(const alvo of lista.split(' ')){const achou=palavras.find(p=>alvo.endsWith('*')?p.includes(alvo.slice(0,-1)):p===alvo);if(achou)return{tipo,nome:titulo,confianca:f===null||f===tipo||f==='cobra'&&(tipo==='peixe'||tipo==='lagarto')?.9:.6,porque:`O nome do arquivo tem “${achou}”.`};}
  if(f==='cobra')return{tipo:f,nome:'Cobra',confianca:.5,porque:`São ${fila.length} partes em fila, sem patas separadas.`};
  if(f==='lagarto')return{tipo:f,nome:'Lagarto',confianca:.5,porque:`Uma fila de ${fila.length} partes com ${lados} patas dos lados.`};
  if(f==='polvo')return{tipo:f,nome:'Polvo',confianca:.5,porque:`São ${lados} braços saindo do meio.`};
  if(f==='boneco')return{tipo:f,nome:'Boneco',confianca:.4,porque:`São ${lados} partes presas a um corpo no meio.`};
  return{tipo:null,nome:'',confianca:.1,porque:'Não consegui reconhecer o bicho.'};}

/* ---------- movimento "vida" */
const TETOS=[1.4,1.1,.85,.65,.5,.35,.25,.15];
/** Como cada junta se mexe neste bicho: {n, teto, elos:[{f: parte, m: mãe, p, eixo, amp, lim, fase, per}]}, da mãe para as pontas. */
export function planejar(tri,r,bicho){
  const viz=vizinhos(r),n=viz.length,P=r.partes,[tipoF,,fila]=forma(r);bicho=BICHOS.includes(bicho)?bicho:r.palpite?.tipo||tipoF||'cobra';
  // cabeça = ponta mais grossa da fila; a onda corre da cabeça para a cauda
  let meio=0;for(let x=1;x<n;x++)if(viz[x].length>viz[meio].length||viz[x].length===viz[meio].length&&P[x].vol>P[meio].vol)meio=x;
  const espinha=bicho==='cobra'||bicho==='lagarto'||bicho==='peixe',casco=espinha&&fila.length<=3&&viz[meio].length>=3; // tartaruga: um corpo só com as patas em volta, não há fila
  const F=casco?[meio]:fila.slice(),peso=x=>soma(x.map(k=>P[k].vol));if(peso(F.slice(-2))>peso(F.slice(0,2)))F.reverse();const pos=new Map(F.map((x,i)=>[x,i])),nf=F.length;let raiz=0;
  if(espinha)raiz=F[Math.floor((nf-1)*{cobra:.5,lagarto:.35,peixe:.3}[bicho])];else raiz=meio;
  const pr=new Map(r.juntas.map(j=>[Math.min(j.a,j.b)*1000+Math.max(j.a,j.b),j])),elos=[],info=new Map([[raiz,{nivel:0}]]),ordem=[raiz],G=PI/180;let braco=0;const tronco=viz[raiz].length,conta={};
  for(const m of ordem)for(const f of viz[m]){if(info.has(f))continue;const j=pr.get(Math.min(m,f)*1000+Math.max(m,f)),im=info.get(m),i={nivel:im.nivel+1};info.set(f,i);ordem.push(f);let amp,fase,per=2,sg=1;
    if(espinha&&pos.has(m)&&pos.has(f)){const a=pos.get(m),b=pos.get(f),k=Math.min(a,b),s=k/Math.max(nf-2,1);sg=b>a?1:-1;
      if(bicho==='cobra'){amp=14*(.7+.3*s);fase=2*PI*k/Math.max(5,Math.min(12,nf*.55));}else if(bicho==='lagarto'){amp=12*(.6+.6*s);fase=2*PI*k/Math.max(nf,4);}else{amp=17*(.15+.85*s);fase=2*PI*k/Math.max(1.5*nf,4);per=1;}}
    else if(espinha){if(pos.has(m)){const k=pos.get(m),comprido=P[m].max[1]-P[m].min[1]>=P[m].max[0]-P[m].min[0],a=casco?[0,0]:P[F[Math.max(0,k-1)]].c,b=casco?(comprido?[0,1]:[1,0]):P[F[Math.min(nf-1,k+1)]].c,c=P[f].c,d=P[m].c,lado=(b[0]-a[0])*(c[1]-d[1])-(b[1]-a[1])*(c[0]-d[0])>0?1:0;conta[lado]=(conta[lado]||0)+1;i.fase=PI*(lado+conta[lado]);i.pata=1;}else{i.fase=im.fase;i.pata=im.pata+1;}amp=i.pata===1?18:11;fase=i.fase+.9*(i.pata-1);}
    else{i.braco=m===raiz?braco++:im.braco;if(bicho==='polvo'){amp=9+2*Math.min(i.nivel,4);fase=.8*i.nivel+2*PI*i.braco/Math.max(tronco,1);}else{amp=i.nivel===1?16:12;fase=PI*(i.braco%2)+.7*(i.nivel-1);}}
    elos.push({f,m,p:j.p,eixo:j.eixo,amp:sg*amp*G,lim:j.graus*.85*G,fase,per});}
  const plano={bicho,n,raiz,teto:1.4,elos};
  // o maior movimento em que nenhuma parte entra em outra que não é vizinha (bicho enrolado encosta em si mesmo)
  const T=P.map(()=>[]);for(let i=0;i<r.de.length;i++)T[r.de[i]].push(i);const M=T.map(i=>pega(tri,i)),pts=M.map((t,k)=>espalhar(t,mais(P[k].min,-1),mais(P[k].max,1),160)),c=new Conta(),junto=new Set(elos.flatMap(e=>[e.f*1000+e.m,e.m*1000+e.f]));
  const bate=(teto,parado)=>{plano.teto=teto;for(let q=0;q<(parado?1:8);q++){const X=posar(plano,q/4+.06,parado?0:1.4),cx=X.map(([R,d],k)=>{const a=[1/0,1/0,1/0],b=[-1/0,-1/0,-1/0];for(let i=0;i<8;i++){const v=vez(R,i&1?P[k].max[0]:P[k].min[0],i&2?P[k].max[1]:P[k].min[1],i&4?P[k].max[2]:P[k].min[2]);for(const e of E3){a[e]=Math.min(a[e],v[e]+d[e]);b[e]=Math.max(b[e],v[e]+d[e]);}}return[a,b];});
    for(let a=0;a<n;a++)for(let b=0;b<n;b++){if(a===b||junto.has(a*1000+b)||vazia(maior(cx[a][0],cx[b][0]),menor(cx[a][1],cx[b][1])))continue;const[Ra,da]=X[a],[Rb,db]=X[b],I=vira(Ra),Q=[],A=P[a];for(let i=0;i<pts[b].length;i+=3){const v=vez(Rb,pts[b][i],pts[b][i+1],pts[b][i+2]),w=vez(I,v[0]+db[0]-da[0],v[1]+db[1]-da[1],v[2]+db[2]-da[2]);if(E3.every(e=>w[e]>=A.min[e]&&w[e]<=A.max[e]))Q.push(...w);}if(Q.length>6&&c.dentro(Q,M[a])>2){if(!parado)return true;junto.add(a*1000+b);}}}return false;}; // parado: quem já se encosta em repouso não conta depois
  try{bate(1.4,true);for(const t of TETOS)if(!bate(t))return plano;}catch(e){if(!(e instanceof Demais))throw e;}
  plano.teto=0;return plano;} // não dá para mexer sem atravessar: quem chama usa outro movimento
/** Onde está cada parte no tempo t com força E: [[R 3x3 por linhas, d], ...], p' = R*p + d no espaço do arquivo. */
export function posar(plano,t,E){
  const X=Array.from({length:plano.n},()=>[[1,0,0,0,1,0,0,0,1],[0,0,0]]),e=Math.min(E*Math.min(1,plano.teto/1.4),plano.teto);
  for(const l of plano.elos){const a=Math.sign(l.amp)*Math.min(e*Math.abs(l.amp),l.lim)*Math.sin(2*PI*t/l.per-l.fase),R=rodar(l.eixo,a),q=vez(R,...l.p),[Rm,dm]=X[l.m],d=vez(Rm,l.p[0]-q[0],l.p[1]-q[1],l.p[2]-q[2]);X[l.f]=[mm(Rm,R),[d[0]+dm[0],d[1]+dm[1],d[2]+dm[2]]];}
  return X;}
export{Conta,solidos,espalhar,caixa};
