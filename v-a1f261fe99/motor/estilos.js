// Biblioteca de músicas do vídeo: tudo composto e tocado por este código, sem gravação nem melodia de ninguém. Roda também no Worker.
// Grade: 16 passos de 1/8 s por compasso (120 BPM, compasso de 2 s). Os estilos lentos usam a mesma grade em meio tempo.
import {instrumentos,COMERCIAIS} from './comerciais.js';
const PI2=2*Math.PI,hz=m=>440*2**((m-69)/12);
export function estilo(rt,R,id){
  const D=rt.total,N=Math.round(R*D),L0=new Float32Array(N+R),Q0=new Float32Array(N+R),E=ESTILOS[id],F=rt.fecho,fim=F+2;let sem=11,L=L0,Q=Q0;
  const u=()=>{sem=(sem+0x6D2B79F5)|0;let t=Math.imul(sem^sem>>>15,1|sem);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;},ru=()=>u()*2-1;
  const cache=new Map(),memo=(k,f)=>{let v=cache.get(k);if(!v)cache.set(k,v=f());return v;},gera=(d,f)=>{const n=Math.floor(R*d),a=new Float32Array(n),q=Math.min(n,Math.floor(R*.006));for(let i=0;i<n;i++)a[i]=f(i/R,i)*(n-i<q?(n-i)/q:1);return a;};
  const poe=(s,t,g=1,pan=0)=>{const i=Math.max(0,Math.round(t*R)),n=Math.min(s.length,L.length-i),a=g*(1-Math.max(0,pan)),b=g*(1+Math.min(0,pan)),X=L,Y=Q;for(let k=0;k<n;k++){X[i+k]+=s[k]*a;Y[i+k]+=s[k]*b;}};
  // ruído filtrado: alto (0..1) tira grave, baixo (0..1) tira agudo
  const ruido=(d,dec,alto,baixo=1,at=.0005)=>{let a=0,b=0;return gera(d,t=>{const x=ru();b+=(x-b)*baixo;a+=(b-a)*(1-alto);return(b-a)*Math.exp(-t*dec)*Math.min(1,t/at);});};
  const I={
    bumbo:(p=50,s=8,d=.45)=>memo(['k',p,s,d].join(),()=>gera(d,t=>Math.sin(PI2*(p*t+4.2*(1-Math.exp(-t*30))))*Math.exp(-t*s)+(t<.004?.3*(1-t/.004):0))),
    grave808:(m,d)=>memo(['8',m,d].join(),()=>gera(d,t=>Math.tanh(1.7*Math.sin(PI2*(hz(m)*t+1.3*(1-Math.exp(-t*35)))))*Math.exp(-t*1.9)*Math.min(1,(d-t)*20))),
    caixa:(ton=185,dec=17)=>memo(['c',ton,dec].join(),()=>{const r=ruido(.3,dec,.55,.8);return gera(.3,(t,i)=>r[i]*1.1+.55*Math.sin(PI2*ton*t)*Math.exp(-t*26));}),
    palma:()=>memo('p',()=>{const r=ruido(.3,1,.5,.5);return gera(.3,(t,i)=>r[i]*1.7*(Math.exp(-((t%.011)*260))*(t<.033?1:0)+Math.exp(-Math.max(0,t-.03)*24)*(t>=.03?1:0)));}),
    prato:(d=.06,dec=70)=>memo(['h',d,dec].join(),()=>ruido(d,dec,.86)),aro:()=>memo('r',()=>gera(.06,t=>(Math.sin(PI2*1700*t)+.6*Math.sin(PI2*2500*t))*Math.exp(-t*95))),
    chocalho:()=>memo('s',()=>ruido(.1,34,.8,.7,.018)),surdo:(m,d=.5)=>memo(['u',m,d].join(),()=>gera(d,t=>(Math.sin(PI2*(m*t+.5*(1-Math.exp(-t*40))))+.25*Math.sin(PI2*m*1.6*t)*Math.exp(-t*20))*Math.exp(-t*6.5))),
    tamborim:()=>memo('t',()=>{const r=ruido(.07,60,.6);return gera(.07,(t,i)=>r[i]*.8+Math.sin(PI2*820*t)*Math.exp(-t*70));}),agogo:f=>memo('a'+f,()=>gera(.22,t=>(Math.sin(PI2*f*t)+.5*Math.sin(PI2*f*2.76*t))*Math.exp(-t*19))),
    // corda puxada (Karplus-Strong): violão e guitarra
    corda:(m,d,br=.5,dur=.996)=>memo(['v',m,d,br,dur].join(),()=>{const p=R/hz(m)-.5,n=Math.floor(p),fr=COMERCIAIS[id]?n+1-p:p-n,b=new Float32Array(n+1);let a=0;for(let i=0;i<=n;i++){a+=(ru()-a)*br;b[i]=a;}let j=0,ant=0;return gera(d,t=>{const k=(j+1)%(n+1),x=b[j]*(1-fr)+b[k]*fr,y=(x+ant)*.5*dur;ant=x;b[j]=y;j=k;return y*1.8*Math.min(1,t*900);});}),
    piano:(m,d,v=1)=>memo(['i',m,d,v].join(),()=>{const f=hz(m),w=[],n=Math.min(9,Math.floor(9000/f));for(let k=1;k<=n;k++)w.push([PI2*(f*k*Math.sqrt(1+.00035*k*k)),Math.exp(-(k-1)*(.62-.22*v))/Math.sqrt(k),1.1+k*.55+f/420]);const r=ruido(.03,150,.3,.4);return gera(d,(t,i)=>{let o=0;for(let j=0;j<w.length;j++){const h=w[j];o+=h[1]*Math.sin(h[0]*t)*Math.exp(-t*h[2]);}return(o*.6+(i<r.length?r[i]*.12:0))*Math.min(1,t*500);});}),
    eletrico:(m,d)=>memo(['e',m,d].join(),()=>{const f=hz(m);return gera(d,t=>Math.sin(PI2*f*t+(1.1*Math.exp(-t*5)+.18)*Math.sin(PI2*f*t)+.35*Math.exp(-t*22)*Math.sin(PI2*f*14*t))*Math.exp(-t*2.1)*(1+.13*Math.sin(PI2*4.6*t))*Math.min(1,t*250));}),
    // serra e quadrada com harmônicos contados, para não chiar
    onda:(m,d,{q=0,corte=2600,env=0,dec=3,at=.004,des=0}={})=>memo(['o',m,d,q,corte,env,dec,at,des].join(),()=>{const f=hz(m),n=Math.min(26,Math.floor(11000/f)),h=[];for(let k=1;k<=n;k+=q?2:1)h.push(k);const vol=(k,c)=>1/k/(1+(f*k/c)**4),W=Float64Array.from(h,k=>PI2*f*k),D=Float64Array.from(h,k=>PI2*f*k*(1+des)),A=env?null:Float64Array.from(h,k=>vol(k,corte)); // filtro parado: o volume de cada harmônico é um só
      return gera(d,t=>{const c=env?corte*(1+env*Math.exp(-t*9)):0;let o=0;for(let j=0;j<h.length;j++){const k=h[j],a=A?A[j]:vol(k,c);if(a<.002)break;o+=a*Math.sin(W[j]*t);if(des)o+=a*Math.sin(D[j]*t+k);}return o*.6*Math.exp(-t*dec)*Math.min(1,t/at);});}),
    cama:(m,d)=>memo(['m',m,d].join(),()=>{const f=hz(m),q=[1,2,3,4,5],G=Float64Array.from(q,k=>Math.exp(-k*.55)),A=Float64Array.from(q,k=>PI2*f*k),B=Float64Array.from(q,k=>PI2*f*k*1.004),C=Float64Array.from(q,k=>PI2*f*k*.9965);return gera(d,t=>{let o=0;for(let j=0;j<5;j++)o+=G[j]*(Math.sin(A[j]*t)+Math.sin(B[j]*t+j+1)+Math.sin(C[j]*t+2*(j+1)));return o*.3*Math.min(1,t/(d*.35))*Math.min(1,(d-t)/(d*.35));});}),
    sino:(m,d)=>memo(['n',m,d].join(),()=>{const f=hz(m);return gera(d,t=>(Math.sin(PI2*f*t+1.6*Math.exp(-t*3)*Math.sin(PI2*f*3.5*t)))*Math.exp(-t*2.2)*Math.min(1,t*300));}),
    // guitarra: tônica, quinta e oitava juntas dentro da distorção
    guitarra:(m,d,abafa)=>memo(['g',m,d,abafa].join(),()=>{const c=[m,m+7,m+12].map(x=>I.corda(x,d,.9,abafa?.965:.9985));let a=0,b=0;return gera(d,(t,i)=>{const x=Math.tanh(7*(c[0][i]+.8*c[1][i]+.6*c[2][i]));a+=(x-a)*.36;b+=(a-b)*.5;return b*.75*(abafa?Math.exp(-t*9):Math.exp(-t*.7));});}),
  };
  if(COMERCIAIS[id])Object.assign(I,instrumentos({R,gera,memo,ruido,hz,I}));
  const S={I,poe,hz,u,ate:Math.min(fim,D)},passo=.125,comp=2,nc=Math.ceil(fim/comp-1e-6);
  // a música tem partes: abre com o tema, enche, respira e volta mais forte. O último compasso é sempre cheio.
  const nivel=b=>b>=nc-1||nc<6&&b?3:b<nc-2||nc<6?(b<10?[1,2,2,2,3,3,3,3,0,1]:[3,3,3,3,2,2,3,3,0,1])[b%10]:3;
  // com E.pulsa a bateria fica numa pista e o resto em outra, que abaixa a cada bumbo
  const ML=E.pulsa?new Float32Array(N+R):null,MQ=ML&&new Float32Array(N+R),pes=[];
  for(let b=0;b*comp<fim-1e-6;b++){S.nivel=nivel(b);S.vira=b<nc-1&&(b%4===3||nivel(b+1)>S.nivel+1);if(COMERCIAIS[id]&&b&&S.nivel===3&&nivel(b-1)<3)poe(I.estouro(),b*comp,.14);
    E.toca(S,b,b*comp,(f,t,g,p)=>{if(t<fim-.01){if(ML){L=ML;Q=MQ;}poe(f,t,g*(t<.02?.9:1),p);L=L0;Q=Q0;}},(txt,f,g,p=0,t0=b*comp)=>{if(ML&&(f===I.soco()||g>=.8))for(let i=0;i<txt.length;i++)if(txt[i]==='x'&&t0+i*passo<fim-.01)pes.push(t0+i*passo);for(let i=0;i<txt.length;i++){const c=txt[i];if(c==='.'||c===' ')continue;const t=t0+i*passo;if(t<fim-.01)poe(f,t,g*(c==='x'?1:c==='o'?.55:.3),p);}});}
  if(ML){const Z=32,v=new Float32Array(Math.ceil((N+R)/Z)+1).fill(1),n=Math.floor(.3*R/Z);for(const t of pes){const i0=Math.round(t*R/Z);for(let i=0;i<n&&i0+i<v.length;i++){const k=i/n;v[i0+i]=Math.min(v[i0+i],1-E.pulsa*(1-k*k*(3-2*k))*Math.min(1,i/3));}}
    const X=L0,Y=Q0;for(let i=0;i<X.length;i++){const q=i/Z,a=q|0,g=v[a]+(v[a+1]-v[a])*(q-a);X[i]+=ML[i]*g;Y[i]+=MQ[i]*g;}}
  // o que acontece no vídeo aparece na música, no peso de cada estilo
  const TECLA=k=>memo(['tecla',k].join(),()=>gera(.05,t=>(Math.sin(PI2*(k?3100:2350)*t)*.6+Math.sin(PI2*(k?1500:980)*t)*.45+Math.sin(PI2*7919*t+5*Math.sin(PI2*4177*t))*.5)*Math.exp(-t*(k?150:95))*Math.min(1,t*4000)));
  const G=E.efeito??1;for(const b of rt.batidas){const d=Math.min(1.2,b);let p=0;if(d>.15)poe(gera(d,t=>{const g=ru(),o=g-p;p=g;return o*(t/d)**3;}),b-d,.13*G);poe(gera(1.5,t=>Math.sin(PI2*(40*t+3*(1-Math.exp(-t*9))))*Math.exp(-t*3)),b,.75*G);poe(ruido(1,5,.4,.5),b,.3*G);}
  for(const b of rt.teclas||[]){poe(TECLA(0),b,.42);poe(TECLA(1),b+.13,.2);}
  for(const t of rt.cliques)poe(I.aro(),t,.3);for(const t of rt.cortes)poe(I.prato(.18,22),Math.max(0,t-.01),.14);rt.trocas.forEach((t,j)=>E.troca?E.troca(S,t,j):poe(I.sino(81+[0,3,7][j%3],.9),t,.12));
  E.final(S,fim);
  if(E.sala){const[tam,vol]=E.sala,C=[1557,1617,1491,1422].map(x=>Math.round(x*tam*R/44100));for(const[X,o]of[[L,0],[Q,23]]){ // os quatro ecos andam juntos, numa passada só; a soma arredonda na mesma ordem de sempre
    const[c0,c1,c2,c3]=C.map(c=>c+o),b0=new Float32Array(c0),b1=new Float32Array(c1),b2=new Float32Array(c2),b3=new Float32Array(c3),fr=Math.fround;let j0=0,j1=0,j2=0,j3=0,l0=0,l1=0,l2=0,l3=0;
    for(let i=0;i<X.length;i++){const x=X[i]*.3,y0=b0[j0],y1=b1[j1],y2=b2[j2],y3=b3[j3];l0+=(y0-l0)*.45;l1+=(y1-l1)*.45;l2+=(y2-l2)*.45;l3+=(y3-l3)*.45;b0[j0]=x+l0*.8;b1[j1]=x+l1*.8;b2[j2]=x+l2*.8;b3[j3]=x+l3*.8;if(++j0===c0)j0=0;if(++j1===c1)j1=0;if(++j2===c2)j2=0;if(++j3===c3)j3=0;X[i]+=fr(fr(fr(y0+y1)+y2)+y3)*vol*.4;}}}
  if(COMERCIAIS[id])mestre(L,Q,N,R,E.cor);
  let mx=1e-9;const e=L.subarray(0,N),d=Q.subarray(0,N),ga=COMERCIAIS[id]?1:E.ganho??1;for(const c of[e,d])for(let i=0;i<N;i++){c[i]=Math.tanh(c[i]*ga);mx=Math.max(mx,Math.abs(c[i]));}
  const fd=Math.floor(.35*R);for(const c of[e,d])for(let i=0;i<N;i++)c[i]*=.8/mx*(i>=N-fd?((N-1-i)/fd)**1.5:1);return{R,e,d,N};}
/** Masterização: puxa o equilíbrio entre grave, corpo e brilho para o de música comercial e deixa todas no mesmo volume. */
function mestre(L,Q,N,R,cor=[.36,.28,.22,.1,.04]){const[f0,f1,f2,f3]=[120,500,2000,6000].map(x=>1-Math.exp(-PI2*x/R));
  // cinco faixas por quatro filtros em fila; g = ganho de cada faixa, ou null para só medir a energia
  const corre=g=>{let soma=0,e0=0,e1=0,e2=0,e3=0,e4=0;const[g0,g1,g2,g3,g4]=g||[0,0,0,0,0];for(const X of[L,Q]){let a=0,b=0,c=0,d=0;for(let i=0;i<N;i++){const x=X[i];a+=f0*(x-a);b+=f1*(x-b);c+=f2*(x-c);d+=f3*(x-d);const p=b-a,q=c-b,r=d-c,s=x-d;if(g){const o=a*g0+p*g1+q*g2+r*g3+s*g4;X[i]=o;soma+=o*o;}else{e0+=a*a;e1+=p*p;e2+=q*q;e3+=r*r;e4+=s*s;}}}return g?soma:[e0,e1,e2,e3,e4];};
  const en=corre(null),T=en.reduce((a,b)=>a+b)||1,soma=corre(en.map((x,j)=>Math.min(2.6,Math.max(.45,(cor[j]*T/Math.max(1e-9,x))**.35)))),v=.25/Math.sqrt(soma/(2*N)||1);for(const X of[L,Q])for(let i=0;i<N;i++)X[i]*=v;}
const ac=(S,ns,t,g,f,ab=0)=>ns.forEach((m,k)=>S.poe(f(m),t+k*ab,g,(k/(ns.length-1||1)-.5)*.7));
const ESTILOS={...COMERCIAIS,
  lofi:{ganho:1.1,efeito:.6,sala:[.7,.25],toca({I,poe},b,t,nota,bat){const A=[[50,[65,69,72,76]],[55,[65,69,71,74]],[48,[64,67,71,74]],[57,[64,67,72,76]]][b%4];
      bat('x.....o...x.....',I.bumbo(48,9),.8);bat('....x.......x...',I.caixa(170,22),.42);[0,2,4,6,8,10,12,14].forEach((i,k)=>nota(I.prato(.05,80),t+i*.125+(k%2?.03:0),k%2?.16:.1,.3));
      A[1].forEach((m,k)=>{nota(I.eletrico(m,1.9),t+k*.012,.17,(k-1.5)*.3);nota(I.eletrico(m,.7),t+1.28+k*.01,.1,(k-1.5)*.3);});nota(I.onda(A[0]-12,.9,{corte:320,dec:1.6}),t,.55);nota(I.onda(A[0]-12,.5,{corte:320,dec:2}),t+1.25,.42);
      const m=[[76,0],[74,3],[72,6],[69,11]];if(b%2)m.forEach(([x,i])=>nota(I.eletrico(x+12*(b%4===3),.8),t+i*.125+.02,.12,.25));},
    final(S,t){ac(S,[48,60,64,67,71,74],t,.2,m=>S.I.eletrico(m,1.4),.03);}},
  eletronica:{ganho:1.2,sala:[.5,.12],toca({I},b,t,nota,bat){const A=[[45,[57,60,64]],[41,[57,60,65]],[48,[55,60,64]],[43,[55,59,62]]][b%4];bat('x...x...x...x...',I.bumbo(48,8),1);bat('..x...x...x...x.',I.prato(.16,24),.24,.1);bat('....x.......x...',I.palma(),.4);
      for(let i=0;i<16;i++)if(i%4)nota(I.onda(A[0]-12,.12,{corte:900,env:1.5,dec:9}),t+i*.125,.42);const arp=[0,1,2,1,2,0,1,2,0,2,1,2,0,1,2,1];for(let i=0;i<16;i++)nota(I.onda(A[1][arp[i]]+12*(1+(i%8>4)),.22,{corte:2200,env:1.2,dec:8,des:.006}),t+i*.125,.15,i%2?.45:-.45);
      for(const i of[2,6,10,14])A[1].forEach(m=>nota(I.onda(m,.2,{corte:1800,dec:7,des:.008}),t+i*.125,.13));},
    final(S,t){ac(S,[33,45,57,60,64,69],t,.3,m=>S.I.onda(m,1.3,{corte:1800,dec:2.2,des:.007}));S.poe(S.I.bumbo(48,6),t,1);}},
  funk:{ganho:1.25,toca({I},b,t,nota,bat){bat('x..x..x.....x...',I.bumbo(54,8),1);bat('...x..x...x.x...',I.surdo(118,.28),.6,-.15);bat('......x...x..x..',I.surdo(168,.22),.5,.2);bat('....x..x....x...',I.palma(),.42);bat('x.o.x.o.x.o.x.o.',I.chocalho(),.22,.35);
      const r=[45,45,43,41][b%4],m=[[0,69],[3,69],[6,72],[8,71],[11,69],[14,67]];nota(I.grave808(r-12,.55),t,.6);nota(I.grave808(r-12,.4),t+.75,.5);nota(I.grave808(r-10,.35),t+1.5,.45);m.forEach(([i,x])=>nota(I.onda(x-(b%4===3?2:0),.17,{q:1,corte:3000,dec:9}),t+i*.125,.17,i%2?.2:-.2));if(b%2)bat('........o..o..o.',I.agogo(740),.25,.4);},
    final(S,t){S.poe(S.I.bumbo(54,6),t,1);S.poe(S.I.palma(),t,.5);S.poe(S.I.grave808(33,1.2),t,.6);ac(S,[57,64,69],t,.16,m=>S.I.onda(m,.5,{q:1,corte:2600,dec:5}));}},
  violao:{ganho:1.3,efeito:.45,sala:[.8,.22],toca({I},b,t,nota,bat){const A=[[43,50,55,59,62,67],[40,47,55,59,64,67],[48,52,55,60,64,67],[50,57,62,66,69,74]][b%4];[0,3,4,2,5,3,4,2].forEach((k,i)=>nota(I.corda(A[k],1.9,.5),t+i*.25+.004*(i%3),i%4?.42:.55,(k-2.5)*.16));nota(I.corda(A[0]+(b%4===0?7:0),1.3,.4),t+1,.45,-.1);
      if(b%2)[[A[5]+2,1.5],[A[5],1.75]].forEach(([m,x])=>nota(I.corda(m,1,.6),t+x,.34,.3));bat('....o.......o...',I.surdo(92,.2),.35);bat('..-.o.-...-.o.-.',I.chocalho(),.12,.4);},
    final(S,t){ac(S,[43,47,50,55,59,67],t,.42,m=>S.I.corda(m,1.6,.55),.035);}},
  piano:{ganho:1.15,efeito:.4,sala:[1.1,.42],toca({I},b,t,nota){const A=[[41,[60,65,69,72]],[43,[59,62,67,71]],[45,[60,64,69,72]],[36,[60,64,67,72]]][b%4];nota(I.piano(A[0],3,.7),t,.5,-.2);nota(I.piano(A[0]+12,2,.5),t+1,.26,-.15);[0,1,2,3,2,1,2,3].forEach((k,i)=>nota(I.piano(A[1][k],1.8,.45),t+i*.25,.2+(i?0:.06),.1+(k-1.5)*.18));
      [[79,0],[77,.75],[76,1.25]].forEach(([m,x])=>{if(b%2===0)nota(I.piano(m-[0,2][(b>>1)%2],2,.8),t+x,.3,.25);});},
    final(S,t){ac(S,[36,48,60,64,67,76],t,.34,m=>S.I.piano(m,1.9,.7),.045);}},
  cinema:{ganho:1.25,efeito:1.25,sala:[1.3,.4],toca({I},b,t,nota){const r=[38,38,34,36][b%4],c=[[62,65,69],[62,65,69],[58,62,65],[60,64,67]][b%4];c.forEach((m,k)=>nota(I.cama(m-12,2.6),t,.2,(k-1)*.5));nota(I.cama(r,2.6),t,.4);for(let i=0;i<16;i++)nota(I.onda(r+(i%8===6?3:i%8===3?1:0)+12,.16,{corte:700+45*Math.min(20,b*2),dec:11}),t+i*.125,i%4?.2:.34,i%2?.25:-.25);
      nota(I.surdo(46,.9),t,.95);nota(I.surdo(46,.7),t+1.5,.6);nota(I.surdo(62,.5),t+1.75,.55);if(b%2)nota(I.sino(c[2]+12,1.8),t+1,.12,.4);},
    final(S,t){S.poe(S.I.surdo(40,1.2),t,1.2);ac(S,[26,38,50,57,62,69],t,.32,m=>S.I.onda(m,1.4,{corte:1100,dec:1.7,at:.02,des:.006}));}},
  '8bits':{ganho:1.1,efeito:.5,toca({I},b,t,nota){const A=[[48,[72,76,79]],[43,[71,74,79]],[45,[72,76,81]],[41,[72,77,81]]][b%4],q=(m,d,g,x,p)=>nota(I.onda(m,d,{q:1,corte:7000,dec:4}),t+x,g,p);for(let i=0;i<16;i++)q(A[1][i%3]-12,.07,.12,i*.125,.4);for(let i=0;i<8;i++)q(A[0]-(i%2?0:12),.2,.28,i*.25,0);
      const m=[[79,76,72,76,79,84,79,0],[78,74,71,74,79,0,83,79],[81,76,72,0,76,81,84,81],[81,77,72,77,84,83,81,79]][b%4];m.forEach((x,i)=>x&&q(x,.22,.27,i*.25,-.25));for(const i of[0,4,8,12])nota(I.bumbo(70,18,.14),t+i*.125,.55);for(const i of[4,12])nota(I.prato(.12,34),t+i*.125,.3);for(let i=2;i<16;i+=4)nota(I.prato(.03,120),t+i*.125,.2);},
    troca(S,t){[84,88,91].forEach((m,i)=>S.poe(S.I.onda(m,.08,{q:1,corte:7000,dec:5}),t+i*.05,.2));},
    final(S,t){[72,76,79,84].forEach((m,i)=>S.poe(S.I.onda(m,i===3?.7:.09,{q:1,corte:7000,dec:3}),t+i*.07,.32));S.poe(S.I.onda(48,.7,{q:1,corte:4000,dec:3}),t,.3);}},
  samba:{ganho:1.3,toca({I},b,t,nota,bat){bat('....x.......x...',I.surdo(64,.6),1);bat('x.......x.......',I.surdo(82,.35),.55);bat('x.x..x.x.x.x..x.',I.tamborim(),.34,.35);bat('xo-xxo-xxo-xxo-x',I.chocalho(),.26,-.35);bat('...x..x....x..x.',I.caixa(230,30),.2,.1);
      nota(I.agogo(880),t+.25,.16,.5);nota(I.agogo(660),t+.5,.16,.5);nota(I.agogo(880),t+1.125,.16,.5);const A=[[48,[60,64,69,74]],[45,[61,64,67,73]],[50,[60,65,69,72]],[43,[59,65,69,76]]][b%4];for(const i of[0,3,6,8,11,14])A[1].forEach((m,k)=>nota(I.corda(m,.34,.7,.985),t+i*.125+k*.006,.24,-.25));nota(I.corda(A[0]-12,.8,.3),t,.6);nota(I.corda(A[0]-5,.8,.3),t+.75,.45);nota(I.corda(A[0]-12,.8,.3),t+1,.55);nota(I.corda(A[0]-8,.6,.3),t+1.75,.4);},
    final(S,t){S.poe(S.I.surdo(64,.8),t,1.1);S.poe(S.I.tamborim(),t,.4);ac(S,[36,48,60,64,69,74],t,.4,m=>S.I.corda(m,1.3,.6),.012);}},
  rock:{ganho:1.15,sala:[.5,.12],toca({I},b,t,nota,bat){const r=[40,43,45,40][b%4],r2=[40,43,45,38][b%4];bat('x.....x.x.x.....',I.bumbo(55,10,.35),1);bat('....x.......x...',I.caixa(190,13),.75);bat('x.x.x.x.x.x.x.x.',I.prato(.09,38),.22,.3);if(b%4===0)nota(I.prato(.9,4),t,.3,-.3);
      for(const p of[-.75,.75]){nota(I.guitarra(r,.95,0),t+(p>0?.008:0),.34,p);for(const i of[4,5,6])nota(I.guitarra(r+(i===6&&b%2?3:0),.14,1),t+.5+i*.125,.36,p);nota(I.guitarra(r2+(p>0?0:0),.5,0),t+1.5,.34,p);}for(let i=0;i<8;i++)nota(I.onda((i>5?r2:r)-12,.24,{corte:650,dec:3}),t+i*.25,.45);},
    final(S,t){S.poe(S.I.bumbo(55,7),t,1);S.poe(S.I.prato(1,6),t,.2);for(const p of[-.7,.7])S.poe(S.I.guitarra(40,1.6,0),t,.5,p);S.poe(S.I.onda(28,1.3,{corte:600,dec:1.5}),t,.5);}},
  trap:{ganho:1.2,efeito:.8,sala:[.9,.2],toca({I},b,t,nota,bat){const r=[36,36,32,34][b%4];nota(I.grave808(r,b%2?.7:1.1),t,.95);nota(I.grave808(r,.45),t+(b%2?.75:1.25),.75);if(b%2)nota(I.grave808(r+3,.4),t+1.5,.7);bat('x.......x.......',I.bumbo(52,14,.2),.6);bat('........x.......',I.palma(),.75);bat('x.x.x.x.x.x.x.x.',I.prato(.04,95),.26,.25);
      const n=b%2?6:3;for(let i=0;i<n;i++)nota(I.prato(.03,120),t+1.5+i*.375/n,.12+.03*i,.25);[[72,0],[75,.375],[79,.75],[77,1.25],[75,1.5]].forEach(([m,x],i)=>nota(I.sino(m+(b%4===2?-4:b%4===3?-2:0),1.1),t+x,.17,i%2?.45:-.45));nota(I.cama(r+24,2.4),t,.12);},
    final(S,t){S.poe(S.I.grave808(36,1.5),t,1);S.poe(S.I.palma(),t,.6);ac(S,[72,75,79],t,.2,m=>S.I.sino(m,1.5));}},
  ambiente:{ganho:1,efeito:.35,sala:[1.6,.55],toca({I},b,t,nota){const A=[[48,55,64,71],[45,52,64,67],[41,53,60,69],[43,50,62,69]][b%4];A.forEach((m,k)=>nota(I.cama(m,3.6),Math.max(0,t-.5),.27,(k-1.5)*.45));[[0,83],[.5,79],[1.125,76],[1.5,86]].forEach(([x,m],i)=>{if((b+i)%3)nota(I.sino(m-(b%4===2?3:0)-12*(i%2),2.2),t+x,.09,i%2?.6:-.6);});if(b%2===0)nota(I.surdo(44,1.1),t,.4);},
    final(S,t){ac(S,[36,48,55,64,71,79],t,.2,m=>S.I.sino(m,1.7),.06);ac(S,[48,55,64],t-.4,.2,m=>S.I.cama(m,1.7));}},
};
export const TEM=Object.keys(ESTILOS);
