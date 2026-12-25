// STL -> malha indexada pronta para a placa: posição float32 + normal int8, vinco de 35 graus como no Blender.
import {fileiras} from '../cenas.js';
import {articular,planejar,solidos,VIDA_LIGADA} from '../vida.js';
export function lerSTL(buf){
  const dv=new DataView(buf);
  if(buf.byteLength>=84){const n=dv.getUint32(80,true);
    if(n&&84+n*50<=buf.byteLength){const v=new Float32Array(n*9);for(let i=0,o=96,k=0;i<n;i++,o+=14)for(let j=0;j<9;j++,o+=4)v[k++]=dv.getFloat32(o,true);return v;}}
  const a=[],re=/vertex\s+(\S+)\s+(\S+)\s+(\S+)/g,t=new TextDecoder().decode(buf);let m;while((m=re.exec(t)))a.push(+m[1],+m[2],+m[3]);
  if(a.length<9)throw new Error('Não consegui ler a peça neste STL.');return new Float32Array(a.slice(0,a.length-a.length%9));
}
/** Cores que vieram no arquivo: paleta no cabeçalho e índice (0 = nenhuma) por triângulo. */
export function lerCores(buf){
  const dv=new DataView(buf);if(buf.byteLength<84||dv.getUint8(14)!==0||dv.getUint8(15)!==67)return null;const k=Math.min(21,dv.getUint8(16)),n=Math.min(dv.getUint32(80,true),Math.floor((buf.byteLength-84)/50)),pal=[],ci=new Uint8Array(n);
  for(let i=0;i<k;i++)pal.push('#'+[0,1,2].map(j=>dv.getUint8(17+i*3+j).toString(16).padStart(2,'0')).join(''));for(let i=0,o=132;i<n;i++,o+=50){const c=dv.getUint16(o,true);ci[i]=c<=k?c:0;}return pal.length?{pal,ci}:null;}
// Mesma arrumação do filme.py: peça única e montagem cabem em 2,75 de altura e 1,18 de raio; coleção vai para fileiras no chão, a de trás nos vãos da frente.
export function preparar(cfg,modelos){
  const arr=cfg.arranjo||(cfg.conexoes?.length?'montagem':'unico'),rad=g=>(+g||0)*Math.PI/180,lidos=new Map(),ps=cfg.pecas.map(p=>{
    let v=lidos.get(p.stl);if(!v)lidos.set(p.stl,v=lerSTL(modelos[p.stl]));v=v.slice();const m=p.matriz||[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],g=rad(arr==='colecao'?p.frente_graus:cfg.frente_graus),c=Math.cos(g),s=Math.sin(g);
    for(let i=0;i<v.length;i+=3){const x=v[i],y=v[i+1],z=v[i+2],a=m[0]*x+m[1]*y+m[2]*z+m[3],b=m[4]*x+m[5]*y+m[6]*z+m[7];v[i]=c*a-s*b;v[i+1]=s*a+c*b;v[i+2]=m[8]*x+m[9]*y+m[10]*z+m[11];}
    const det=m[0]*(m[5]*m[10]-m[6]*m[9])-m[1]*(m[4]*m[10]-m[6]*m[8])+m[2]*(m[4]*m[9]-m[5]*m[8]);
    const q=p.original?lerCores(modelos[p.stl]):null;if(det<0)for(let i=0;i<v.length;i+=9)for(let k=0;k<3;k++){const t=v[i+3+k];v[i+3+k]=v[i+6+k];v[i+6+k]=t;}return{v,base:0,pal:q?.pal||null,ci:q?.ci||null};});lidos.clear();
  const cx3=v=>{const a=[1/0,1/0,1/0],b=[-1/0,-1/0,-1/0];for(let i=0;i<v.length;i+=3)for(let k=0;k<3;k++){const x=v[i+k];if(x<a[k])a[k]=x;if(x>b[k])b[k]=x;}return[a,b];};
  // bicho articulado: partes e juntas saem do arquivo original, antes de girar e pôr no palco
  const mo=cfg.movimento,vida=VIDA_LIGADA&&mo?.tipo==='vida'&&ps.length===1&&arr!=='colecao'?acharVida(modelos[cfg.pecas[0].stl],cfg,mo.bicho):null,aperta=mo?.tipo==='clicker'&&ps.length===1&&arr!=='colecao'?acharBotao(modelos[cfg.pecas[0].stl],mo.botao):null;
  let alt,mm,raio,esc,esp=null;
  if(arr==='colecao'&&ps.length>1){const cx=ps.map(p=>cx3(p.v)),dm=cx.map(([a,b])=>b.map((x,k)=>Math.max(x-a[k],1e-6))),lugar=fileiras(dm);alt=0;
    ps.forEach((p,j)=>{const d=dm[j],[a,b]=cx[j],{e,x,y}=lugar[j],z=0,v=p.v;
      for(let i=0;i<v.length;i+=3){v[i]=(v[i]-(a[0]+b[0])/2)*e+x;v[i+1]=(v[i+1]-(a[1]+b[1])/2)*e+y;v[i+2]=(v[i+2]-a[2])*e+z;}p.base=z;alt=Math.max(alt,z+d[2]*e);});
    esc=1;mm=dm[0][2];raio=1.25;}
  else{const cx=ps.map(p=>cx3(p.v)),mn=[0,1,2].map(k=>Math.min(...cx.map(c=>c[0][k]))),mx=[0,1,2].map(k=>Math.max(...cx.map(c=>c[1][k]))),x0=(mn[0]+mx[0])/2,y0=(mn[1]+mx[1])/2,dz=Math.max(mx[2]-mn[2],1e-6);let r0=1e-6;
    for(const{v}of ps)for(let i=0;i<v.length;i+=3)r0=Math.max(r0,Math.hypot(v[i]-x0,v[i+1]-y0));esc=Math.min(2.75/dz,1.18/r0);
    for(const{v}of ps)for(let i=0;i<v.length;i+=3){v[i]=(v[i]-x0)*esc;v[i+1]=(v[i+1]-y0)*esc;v[i+2]=(v[i+2]-mn[2])*esc;}alt=dz*esc;mm=dz;raio=r0*esc;esp={x:x0,y:y0,z:mn[2],esc,g:rad(cfg.frente_graus)};}
  if(![alt,raio,esc].every(Number.isFinite))throw new Error('Esta peça está vazia ou danificada.');
  const fonte=arr==='colecao'?ps.slice(0,1):ps,total=ps.reduce((s,p)=>s+p.v.length/9,0),nf=fonte.reduce((s,p)=>s+p.v.length/9,0),passo=nf>120000?Math.ceil(nf/120000):1,am=new Float32Array(Math.ceil(nf/passo)*9);let k=0,t=0;
  for(const p of fonte)for(let i=0;i<p.v.length;i+=9)if(t++%passo===0){am.set(p.v.subarray(i,i+9),k);k+=9;}
  const gomos=!!cfg.movimento&&!(ps.length>1&&cfg.conexoes?.length); // bicho articulado: cada gomo solto vira uma parte rígida
  return{arr,alt,mm,raio,esc,esp,vida:vida&&{...vida,matriz:cfg.pecas[0].matriz||null},tri:total,amostra:am.subarray(0,k),malhas:ps.map(p=>{const[a,b]=cx3(p.v),el=vida?{n:vida.plano.n,de:vida.de}:mo?.tipo==='clicker'?aperta:gomos?rotulos(p.v,arr==='colecao'?60/Math.max(.001,b[2]-a[2]):1/esc):null,m=indexar(p.v,p.ci,el?.de);p.v=p.ci=null;return{...m,ne:el?.n||1,pal:p.pal,base:p.base,mn:a,mx:b,alt:b[2]-p.base,c:a.map((x,i)=>(x+b[i])/2),ptp:b.map((x,i)=>x-a[i])};})};
}
/** Peça única com botão: parte 1 = o que afunda, parte 0 = o resto. */
function acharBotao(stl,botao){const v=lerSTL(stl),s=solidos(v),de=new Uint8Array(v.length/9);let n=0;for(const b of botao||[])for(const t of s[b]||[]){de[t]=1;n++;}return n&&n<de.length?{n:2,de}:null;}
function acharVida(stl,cfg,bicho){const v=lerSTL(stl),r=articular(v,[cfg.nome,cfg.pecas[0].nome].filter(Boolean).join(' '));const p=r&&planejar(v,r,bicho);return p?.teto?{plano:p,de:r.de}:null;}
/** Sólidos soltos de uma malha, do maior para o menor: {n, de: parte de cada triângulo}. Casca dentro de outra fica junto; migalha vai para a primeira. */
function rotulos(v,mm){
  const nt=v.length/9,nc=nt*3;if(nt>1500000)return null;let tam=1024;while(tam<nc*1.6)tam*=2;const hash=new Int32Array(tam).fill(-1),pai=new Int32Array(nc),q=1e5,raiz=x=>{while(pai[x]!==x){pai[x]=pai[pai[x]];x=pai[x];}return x;},une=(a,b)=>{a=raiz(a);b=raiz(b);if(a!==b)pai[Math.max(a,b)]=Math.min(a,b);};
  for(let i=0;i<nc;i++){pai[i]=i;const x=Math.round(v[i*3]*q),y=Math.round(v[i*3+1]*q),z=Math.round(v[i*3+2]*q);let h=Math.imul(x,73856093)^Math.imul(y,19349663)^Math.imul(z,83492791);h=(h^(h>>>15))&(tam-1);
    for(;;){const e=hash[h];if(e<0){hash[h]=i;break;}if(Math.round(v[e*3]*q)===x&&Math.round(v[e*3+1]*q)===y&&Math.round(v[e*3+2]*q)===z){pai[i]=raiz(e);break;}h=(h+1)&(tam-1);}}
  for(let i=0;i<nc;i+=3){une(i,i+1);une(i,i+2);}
  const m=new Map(),de=new Int32Array(nt);for(let t=0;t<nt;t++){const r=raiz(t*3);let k=m.get(r);if(!k)m.set(r,k={k:m.size,n:0,t:[],a:[1/0,1/0,1/0],b:[-1/0,-1/0,-1/0]});de[t]=k.k;k.n++;k.t.push(t);for(let j=0;j<9;j++){const e=j%3,x=v[t*9+j];if(x<k.a[e])k.a[e]=x;if(x>k.b[e])k.b[e]=x;}}
  if(m.size<2)return null;const L=[...m.values()].map(c=>({...c,d:Math.hypot(...c.b.map((x,i)=>x-c.a[i]))*mm})).filter(c=>c.d>=1&&c.n>=4).sort((x,y)=>y.d-x.d),nova=new Uint8Array(m.size);let orc=4e7,n=0;const gr=[];
  const dentro=(p,ts)=>{const X=.5773,Y=.2113,Z=.7887;let k=0;for(const t of ts){const o=t*9,ax=v[o],ay=v[o+1],az=v[o+2],ux=v[o+3]-ax,uy=v[o+4]-ay,uz=v[o+5]-az,wx=v[o+6]-ax,wy=v[o+7]-ay,wz=v[o+8]-az,hx=Y*wz-Z*wy,hy=Z*wx-X*wz,hz=X*wy-Y*wx,D=ux*hx+uy*hy+uz*hz;if(Math.abs(D)<1e-14)continue;const sx=p[0]-ax,sy=p[1]-ay,sz=p[2]-az,u=(sx*hx+sy*hy+sz*hz)/D;if(u<0||u>1)continue;const qx=sy*uz-sz*uy,qy=sz*ux-sx*uz,qz=sx*uy-sy*ux,w=(qx*X+qy*Y+qz*Z)/D;if(w<0||u+w>1)continue;if((wx*qx+wy*qy+wz*qz)/D>1e-9)k++;}return k%2===1;};
  nova:for(const c of L){for(const g of gr)if(orc>0&&c.a.every((x,j)=>x>=g.a[j]-1e-5)&&c.b.every((x,j)=>x<=g.b[j]+1e-5)){orc-=3*g.n;let s=0;for(const i of[0,Math.floor(c.n/3),Math.floor(2*c.n/3)]){const o=c.t[i]*9;s+=dentro([v[o],v[o+1],v[o+2]],g.t);}if(s>=2){nova[c.k]=g.e;continue nova;}}c.e=nova[c.k]=Math.min(255,n++);gr.push(c);}
  if(n<2||n>60)return null;return{n,de:Uint8Array.from(de,x=>nova[x])};}
function indexar(v,ci,el){
  const nc=v.length/3,nt=nc/3;let tam=1;while(tam<nc)tam<<=1;const hash=new Int32Array(tam).fill(-1),q=1e5,id=new Uint32Array(nc),rep=new Uint32Array(nc);let nv=0;
  for(let i=0;i<nc;i++){const x=Math.round(v[i*3]*q),y=Math.round(v[i*3+1]*q),z=Math.round(v[i*3+2]*q);
    let h=(Math.imul(x,73856093)^Math.imul(y,19349663)^Math.imul(z,83492791));h=(h^(h>>>15))&(tam-1);
    for(;;){const e=hash[h];if(e<0){hash[h]=nv;rep[nv]=i;id[i]=nv++;break;}const r=rep[e]*3;
      if(Math.round(v[r]*q)===x&&Math.round(v[r+1]*q)===y&&Math.round(v[r+2]*q)===z){id[i]=e;break;}h=(h+1)&(tam-1);}}
  const fn=new Float32Array(nt*3),ar=new Float32Array(nt);
  for(let t=0;t<nt;t++){const o=t*9,ax=v[o+3]-v[o],ay=v[o+4]-v[o+1],az=v[o+5]-v[o+2],bx=v[o+6]-v[o],by=v[o+7]-v[o+1],bz=v[o+8]-v[o+2];
    const x=ay*bz-az*by,y=az*bx-ax*bz,z=ax*by-ay*bx,l=Math.hypot(x,y,z);ar[t]=l;const k=1/(l||1);fn[t*3]=x*k;fn[t*3+1]=y*k;fn[t*3+2]=z*k;}
  const ini=new Uint32Array(nv+1);for(let i=0;i<nc;i++)ini[id[i]+1]++;for(let i=0;i<nv;i++)ini[i+1]+=ini[i];
  const pos=ini.slice(0,nv),lst=new Uint32Array(nc);for(let i=0;i<nc;i++)lst[pos[id[i]]++]=i;
  const idx=new Uint32Array(nc),buf=new ArrayBuffer(nc*16),F=new Float32Array(buf),I=new Int32Array(buf),E=el?new Uint8Array(nc):null;let n=0;const LIM=Math.cos(35*Math.PI/180);
  for(let a=0;a<nv;a++){const i0=ini[a],i1=ini[a+1],n0=n;
    for(let i=i0;i<i1;i++){const cr=lst[i],t=cr/3|0,fx=fn[t*3],fy=fn[t*3+1],fz=fn[t*3+2];if(!ar[t]){idx[cr]=n0;continue;}let x=0,y=0,z=0;
      for(let j=i0;j<i1;j++){const u=lst[j]/3|0,gx=fn[u*3],gy=fn[u*3+1],gz=fn[u*3+2];if(fx*gx+fy*gy+fz*gz>=LIM){x+=gx*ar[u];y+=gy*ar[u];z+=gz*ar[u];}}
      const l=127/(Math.hypot(x,y,z)||1),emp=((Math.round(x*l)&255)|((Math.round(y*l)&255)<<8)|((Math.round(z*l)&255)<<16)|(ci?ci[t]<<24:0)),pe=el?el[t]:0;
      let k=n0;for(;k<n;k++)if(I[k*4+3]===emp&&(!E||E[k]===pe))break;
      if(k===n){const o=cr*3;F[k*4]=v[o];F[k*4+1]=v[o+1];F[k*4+2]=v[o+2];I[k*4+3]=emp;if(E)E[k]=pe;n++;}idx[cr]=k;}
    if(n===n0){const o=rep[a]*3;F[n*4]=v[o];F[n*4+1]=v[o+1];F[n*4+2]=v[o+2];I[n*4+3]=127<<16;n++;}}
  return{dados:buf.slice(0,n*16),idx,nv:n,elo:E?.slice(0,n)||null};
}
