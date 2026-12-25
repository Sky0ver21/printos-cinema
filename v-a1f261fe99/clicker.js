// Especialista em clickers: descobre qual peça é o botão, para onde ela afunda e quantos milímetros, só pela geometria.
// Um botão de verdade tem curso (anda um pouco e bate), anda guiado (preso dos lados), é menor que a base e aparece por fora.
// Encaixe de tecla mecânica (furo quadrado de 14 mm, cruz de 4,1 mm), mola e nome do arquivo somam pontos. Medidas em mm.
import{Conta,solidos,espalhar,caixa,rodar}from'./vida.js';
export{solidos};
const E3=[0,1,2],MAX_TRI=1500000,MOLA=/\b(mola|spring|switch)/i,TAMPA=/bot[aã]o|button|tecla|cap\b/i,BOTAO=/click|clique|bot[aã]o|button|tecla|keycap|\bkey\b|fidget|push|press/i,FIM_CURSO=8,MIN_CURSO=.8;
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],nor=a=>{const l=Math.hypot(...a)||1;return a.map(x=>x/l);},cru=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],neg=a=>a.map(x=>-x);
const junta=l=>{const r=new Float32Array(l.reduce((s,t)=>s+t.length,0));let k=0;for(const t of l){r.set(t,k);k+=t.length;}return r;};
/** Volume do sólido pela soma dos tetraedros. */
function volume(t){const o=[t[0],t[1],t[2]];let s=0;for(let i=0;i<t.length;i+=9){const a=t[i]-o[0],b=t[i+1]-o[1],c=t[i+2]-o[2],d=t[i+3]-o[0],e=t[i+4]-o[1],f=t[i+5]-o[2],g=t[i+6]-o[0],h=t[i+7]-o[1],j=t[i+8]-o[2];s+=a*(e*j-f*h)-b*(d*j-f*g)+c*(d*h-e*g);}return Math.abs(s/6);}
/** Só os triângulos que encostam na caixa. */
function perto(t,a,b){const s=[];fora:for(let o=0;o<t.length;o+=9){for(let k=0;k<3;k++)if(Math.max(t[o+k],t[o+3+k],t[o+6+k])<a[k]||Math.min(t[o+k],t[o+3+k],t[o+6+k])>b[k])continue fora;s.push(o);}const r=new Float32Array(s.length*9);s.forEach((o,i)=>r.set(t.subarray(o,o+9),i*9));return r;}
/** Pontos de pts que estão fora de todas as peças da lista. */
function deFora(conta,pts,lista){let r=pts;for(const t of lista){if(!r.length)break;const a=conta.raios(r,t,[.0131,.0373,1])[0],b=conta.raios(r,t,[1,.0217,.0519])[0];r=r.filter((_,i)=>{const k=i/3|0;return!(a[k]%2&&b[k]%2);});}return r;}
/** O segundo menor valor: um ponto solto não decide. */
const menor2=l=>{let a=1/0,b=1/0;for(const x of l)if(x<a){b=a;a=x;}else if(x<b)b=x;return b;};
/** Quanto o grupo B anda na direção d até bater em R. */
function anda(conta,pb,tb,pr,tr,d){return menor2([...conta.raios(pb,tr,d)[1],...conta.raios(pr,tb,neg(d))[1]].filter(x=>x<1/0).concat(1/0,1/0));}
/** Move pontos: gira em volta de c (graus em x, y, z) e desloca. m = [dx,dy,dz,gx,gy,gz]. */
function mover(t,m,c){const g=Math.PI/180,l=Math.hypot(m[3],m[4],m[5]),R=l>1e-9?rodar([m[3]/l,m[4]/l,m[5]/l],l*g):[1,0,0,0,1,0,0,0,1],r=new Float32Array(t.length);for(let i=0;i<t.length;i+=3){const x=t[i]-c[0],y=t[i+1]-c[1],z=t[i+2]-c[2];for(let k=0;k<3;k++)r[i+k]=R[k*3]*x+R[k*3+1]*y+R[k*3+2]*z+c[k]+m[k];}return r;}
/** Montagem feita à mão fica um pouco torta e as peças se cruzam. Procura o menor ajuste (até 3 mm e 8 graus) que assenta a peça no encaixe. */
function assentar(conta,t,resto){const[a,b]=caixa(t),c=E3.map(k=>(a[k]+b[k])/2),lon=[1e9,1e9,1e9],R=resto.map(x=>perto(x,a.map(v=>v-5),lon)),pb=espalhar(t,a,b,260),viz=junta(resto.map(x=>perto(x,a.map(v=>v-4),b.map(v=>v+4))));if(!viz.length)return[];
  const pr=espalhar(viz,a.map(v=>v-3),b.map(v=>v+3),420),raio=Math.max(...E3.map(k=>b[k]-a[k]))/2,volta=m=>{const n=m.slice(0,3).map(x=>-x),g=m.slice(3).map(x=>-x),p=pr.map((v,i)=>v+n[i%3]);return mover(p,[0,0,0,...g],c);};
  const cruza=m=>{const p=mover(pb,m,c);let s=0;for(const x of R)s+=conta.dentro(p,x);return s+conta.dentro(volta(m),t);},custo=m=>cruza(m)+.5*Math.hypot(m[0],m[1],m[2])+.5*Math.hypot(m[3],m[4],m[5])*raio*.0175;
  const zero=[0,0,0,0,0,0],antes=cruza(zero);if(antes<3||antes>.55*(pb.length+pr.length)/3)return[];
  // passos pequenos e retos primeiro: os grandes tendem a arrancar a peça do encaixe em vez de alinhar
  const todos=[];for(const[passos,eixos]of[[[.3,.15],3],[[.6,.3,.15],6],[[1.2,.6,.3,.15],6]]){let x=zero,w=custo(x);for(const passo of passos){for(let n=0;n<7;n++){let melhor=null;for(let e=0;e<eixos;e++)for(const s of[1,-1]){const q=[...x];q[e]+=s*(e<3?passo:passo*57.3/Math.max(raio,3)*.6);if(Math.hypot(q[0],q[1],q[2])>3||Math.hypot(q[3],q[4],q[5])>8)continue;const c=custo(q);if(c<w-1e-6){w=c;melhor=q;}}if(!melhor)break;x=melhor;}}todos.push(x);if(cruza(x)<=2&&eixos===3)break;}
  return todos.filter(m=>cruza(m)<=Math.max(4,antes*.25)).map(m=>({t:mover(t,m,c),m}));}
/** Contornos fechados do corte da peça na altura h do eixo k: [largura, comprimento, área, a, b]. */
function contornos(t,k,h){const i=(k+1)%3,j=(k+2)%3,de=new Map(),ch=p=>Math.round(p[0]*500)+','+Math.round(p[1]*500);
  for(let o=0;o<t.length;o+=9){const p=[];for(let e=0;e<3;e++){const a=o+e*3,b=o+(e+1)%3*3,x=t[a+k]-h,y=t[b+k]-h;if((x<0)!==(y<0)){const q=x/(x-y);p.push([t[a+i]+(t[b+i]-t[a+i])*q,t[a+j]+(t[b+j]-t[a+j])*q,x<0]);}}if(p.length===2){const[a,b]=p[0][2]?p:[p[1],p[0]];de.set(ch(a),[a,b]);}}
  const r=[];while(de.size){const[c0,s0]=de.entries().next().value;let s=s0,c=c0,ar=0,n=0;const a=[1/0,1/0],b=[-1/0,-1/0];while(s&&n++<20000){de.delete(c);ar+=s[0][0]*s[1][1]-s[1][0]*s[0][1];for(let e=0;e<2;e++){a[e]=Math.min(a[e],s[0][e]);b[e]=Math.max(b[e],s[0][e]);}c=ch(s[1]);if(c===c0)break;s=de.get(c);}if(c===c0&&n>2)r.push([b[0]-a[0],b[1]-a[1],Math.abs(ar/2),a,b]);}return r;}
/** Marcas de tecla mecânica: furo quadrado de 14 mm e cruz de 4,1 mm, sempre dentro de um contorno maior. */
export function encaixes(t){const r={furo:false,cruz:false};if(t.length/9>400000)return r;const[a,b]=caixa(t);
  for(const k of E3){if(b[k]-a[k]<1.2)continue;for(const f of[.04,.12,.22,.35,.5,.65,.78,.88,.96]){const l=contornos(t,k,a[k]+(b[k]-a[k])*f+.0137);for(const c of l){const dentro=l.some(m=>m!==c&&m[2]>c[2]&&m[3][0]<=c[3][0]&&m[3][1]<=c[3][1]&&m[4][0]>=c[4][0]&&m[4][1]>=c[4][1]);if(!dentro)continue;
    if(Math.abs(c[0]-14)<=.45&&Math.abs(c[1]-14)<=.45&&c[2]/c[0]/c[1]>.93)r.furo=true;if(Math.abs(c[0]-4.1)<=.35&&Math.abs(c[1]-4.1)<=.35&&c[2]/c[0]/c[1]>.36&&c[2]/c[0]/c[1]<.68)r.cruz=true;}if(r.furo&&r.cruz)return r;}}return r;}

/** partes: [{tri, nome, local?}] já no lugar. Devolve {botao:[índices], eixo, curso, confianca, provas, candidatos} ou null.
 *  op.nome = nome do arquivo; op.eixos = direções das ligações; op.botao = índice que a pessoa escolheu. */
export function acharClicker(partes,op={}){
  const n=partes.length;if(n<2||partes.reduce((s,p)=>s+p.tri.length,0)/9>MAX_TRI)return null;const conta=new Conta();conta.n=-2.4e10; // assentar peça pesada pede cinco vezes o limite dos bichos (perto de 2 s no computador)
  
  const P=partes.map((p,i)=>{const[a,b]=caixa(p.tri),d=E3.map(k=>b[k]-a[k]),cx=d.reduce((s,x)=>s*Math.max(x,.01),1);return{i,tri:p.tri,nome:p.nome||'',a,b,cx,oco:volume(p.tri)/cx,mola:MOLA.test(p.nome||'')&&!TAMPA.test(p.nome||'')};}),ordem=[...P].sort((x,y)=>y.cx-x.cx),base=ordem[0];
  let furo=false,cruz=false;for(const p of ordem.slice(0,24)){const e=encaixes(partes[p.i].local||p.tri);p.furo=e.furo;p.cruz=e.cruz;furo||=e.furo;cruz||=e.cruz;}
  const quais=op.botao!=null?[P[op.botao]]:ordem.filter(p=>p!==base&&!p.mola&&Math.max(...E3.map(k=>p.b[k]-p.a[k]))>=4).slice(0,24),achados=[];
  // folga de encaixe comum passa de 0,3 mm: curso tão curto só vale com o nome ou a pessoa dizendo que é botão
  const medir=(B,fora)=>{const MIN=op.botao!=null?.3:BOTAO.test(B[0].nome)||n===2&&BOTAO.test(op.nome||'')?.5:MIN_CURSO; // B = peças que andam juntas; fora = ignoradas (mola)
    const tb=junta(B.map(p=>p.tri)),[a,b]=caixa(tb),m=FIM_CURSO+3,R=P.filter(p=>!B.includes(p)&&!fora.includes(p)&&!p.mola).map(p=>({p,t:perto(p.tri,a.map(x=>x-m),b.map(x=>x+m))})).filter(r=>r.t.length);if(!R.length)return null;
    const tr=junta(R.map(r=>r.t)),p0=espalhar(tb,a,b,700),pb=deFora(conta,p0,R.map(r=>perto(r.p.tri,a.map(x=>x-1),[1e9,1e9,1e9])));if(pb.length<p0.length*.8)return null; // fundida na outra: não é botão
    const pr=deFora(conta,espalhar(tr,a.map(x=>x-m),b.map(x=>x+m),1000),B.map(p=>p.tri)),cb=E3.map(k=>(a[k]+b[k])/2),alvo=E3.map(k=>(base.a[k]+base.b[k])/2-cb[k]);
    const dirs=[];for(const d of[...(op.eixos||[]).flatMap(e=>[nor(e),neg(nor(e))]),[0,0,-1],[0,0,1],[0,1,0],[0,-1,0],[1,0,0],[-1,0,0],Math.hypot(...alvo)>1?nor(alvo):null])if(d&&!dirs.some(x=>dot(x,d)>.999))dirs.push(d);
    let bom=null,bate=null;for(const d of dirs){const c=anda(conta,pb,tb,pr,tr,d);if(c<(dot(d,nor(alvo))>.5?MIN:MIN_CURSO)){if(dot(d,alvo)>0&&(!bate||dot(d,alvo)>bate.f)){const q=conta.raios(pb,tr,d)[1].map((x,i)=>x<=c+.05?i:-1).filter(i=>i>=0);bate={f:dot(d,alvo),q,d};}continue;}if(c>FIM_CURSO)continue;
      const u=nor(cru(d,Math.abs(d[2])<.9?[0,0,1]:[1,0,0])),v=cru(d,u),preso=[u,neg(u),v,neg(v)].filter(x=>anda(conta,pb,tb,pr,tr,x)<=1.5).length,livre=conta.raios(pb,tr,neg(d))[0].reduce((s,x)=>s+(x===0),0)/(pb.length/3);
      if(preso<3||livre<.3)continue;const nota=.35+.25*(preso/4)+(c>=1.2&&c<=6?.08:0)+.05*Math.min(1,livre)+(dot(d,nor(alvo))>.5?.04:-.25)-(c<1.2?.15:0); // para o lado ou curso mínimo: costuma ser só folga
      if(!bom||nota>bom.nota)bom={nota,d,c,preso};}
    if(bom)return bom;if(!bate)return null;for(const r of R){if(r.p===base)continue;const pt=[];for(const i of bate.q)pt.push(pb[i*3],pb[i*3+1],pb[i*3+2]);if(pt.length&&conta.raios(pt,r.t,bate.d)[1].some(x=>x<MIN))return{trava:r.p};}return null;};
  let tentou=0;try{for(const p of quais){let B=[p],fora=[],r=null,mola=P.some(x=>x.mola);for(let v=0;v<4;v++){r=medir(B,fora);if(!r?.trava)break;if(r.trava.oco<.35&&r.trava.cx<base.cx*.6){fora=[...fora,r.trava];mola=true;}else B=[...B,r.trava];r=null;}
      if(r?.trava)r=null;
      if((!r||r.nota<.6)&&tentou<6){const l=assentar(conta,p.tri,P.filter(q=>q!==p&&!q.mola).map(q=>q.tri));if(l.length)tentou++;for(const t of l){const era=p.tri,q=(p.tri=t.t,medir([p],[]));p.tri=era;if(q&&!q.trava&&(q.c+=dot(t.m,q.d))>=MIN_CURSO&&(q.c>=1.2||(q.nota-=.15))&&(!r||q.nota>r.nota)){r=q;r.torta=true;B=[p];fora=[];}}}
      if(!r)continue;let nota=r.nota;const provas=[`afunda ${r.c.toFixed(1).replace('.',',')} mm e para`,'anda guiado, sem sair do lado'];
      if(p.cruz||cruz&&furo){nota+=.25;provas.push('tem encaixe em cruz de tecla mecânica');}if(furo){nota+=.15;provas.push('tem furo de 14 mm para chave mecânica');}if(mola){nota+=.2;provas.push('tem mola');}if(BOTAO.test(p.nome)||BOTAO.test(op.nome||'')){nota+=.2;provas.push('o nome indica um botão');}if(p.cx<base.cx*.5)nota+=.05;
      // o que está em cima do botão (letra, enfeite) sobe e desce com ele
      const t=junta(B.map(x=>x.tri));for(const q of P){if(B.includes(q)||q===base||fora.includes(q)||q.mola||q.cx>p.cx)continue;const pq=espalhar(q.tri,q.a,q.b,200);if(anda(conta,pq,q.tri,[],new Float32Array(0),r.d)===1/0&&menor2([...conta.raios(pq,t,r.d)[1]].concat(1/0,1/0))<.3)B.push(q);}
      achados.push({botao:B.map(x=>x.i).sort((x,y)=>x-y),eixo:r.d.map(x=>+x.toFixed(5)),curso:+Math.min(4,Math.max(.3,r.c*.92)).toFixed(2),confianca:Math.min(1,+nota.toFixed(2)),provas,cx:p.cx});}}catch(e){if(!achados.length&&op.botao==null)return null;}
  achados.sort((x,y)=>y.confianca-x.confianca||x.cx-y.cx);
  // na dúvida sobre a direção, o botão afunda para a base
  const reto=p=>{const c=E3.map(k=>(base.a[k]+base.b[k]-p.a[k]-p.b[k])/2);let k=0;for(const e of E3)if(Math.abs(c[e])>Math.abs(c[k]))k=e;const d=[0,0,0];d[k]=c[k]>0?1:-1;if(p===base)d.fill(0),d[2]=-1;return{d,k,c};};
  const manda=achados[0];if(manda&&(manda.confianca>=.25||op.botao!=null)){delete manda.cx;if(manda.confianca<.5&&manda.botao.length&&P[manda.botao[0]]!==base){const{d,c}=reto(P[manda.botao[0]]);if(dot(manda.eixo,nor(c))<.5){manda.eixo=d;manda.curso=Math.max(1.8,manda.curso);}}return manda;}
  if(op.botao!=null){const p=P[op.botao],{d,k}=reto(p);return{botao:[p.i],eixo:d,curso:+Math.min(3,Math.max(1,(p.b[k]-p.a[k])*.12)).toFixed(2),confianca:0,provas:[]};}
  return furo&&cruz?{botao:null,desmontado:true,confianca:0,provas:['achei o furo de 14 mm e o encaixe em cruz, mas as peças estão separadas']}:null;}

/** Batidas do dedo em dois segundos de música (120 por minuto): tá, tá, tá-tá, pausa. */
export const DEDO=[0,.5,1,1.25];
/** Quanto o botão está afundado no instante t, de 0 a 1. Chega ao fundo em cima da batida. */
export function aperto(t){let r=0;const c=((t%2)+2)%2;for(const b of DEDO)for(const o of[b,b+2]){const u=c-o;if(u>=-.08&&u<0)r=Math.max(r,((u+.08)/.08)**2);else if(u>=0&&u<=.06)r=Math.max(r,1);else if(u>.06&&u<.22){const k=(u-.06)/.16;r=Math.max(r,1-k*k*(3-2*k));}}return r;}
/** Instantes dos cliques entre a e z. */
export function cliquesDe(a,z){const r=[];for(let k=Math.floor(a/2)*2;k<z;k+=2)for(const b of DEDO)if(k+b>=a&&k+b<=z)r.push(k+b);return r;}
/** Até onde o botão vai conforme a força: Suave metade do curso, Normal três quartos, Forte o curso inteiro, nunca além. Igual no roteiro.py. */
export const fundo=E=>Math.min(1,.125+.625*E);
