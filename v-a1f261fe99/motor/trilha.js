// Porta de motor/montar.py: trilha sintetizada, 120 BPM, 48 kHz (AAC do navegador pede 44,1 ou 48).
import {estilo as tocar,TEM} from './estilos.js';
export function trilha(rt,R=48000,estilo='padrao'){if(TEM.includes(estilo))return tocar(rt,R,estilo);
  const D=rt.total,N=Math.round(R*D),L=new Float32Array(N+R),Q=new Float32Array(N+R),PI2=2*Math.PI;let sem=3;
  const u=()=>{sem=(sem+0x6D2B79F5)|0;let t=Math.imul(sem^sem>>>15,1|sem);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;},gauss=()=>Math.sqrt(-2*Math.log(u()+1e-12))*Math.cos(PI2*u());
  const gera=(d,f)=>{const n=Math.floor(R*d),a=new Float32Array(n);for(let i=0;i<n;i++)a[i]=f(i/R,i);return a;};
  const poe=(s,t,g=1,pan=0)=>{const i=Math.max(0,Math.floor(t*R)),n=Math.min(s.length,L.length-i),a=g*(1-Math.max(0,pan)),b=g*(1+Math.min(0,pan));for(let k=0;k<n;k++){L[i+k]+=s[k]*a;Q[i+k]+=s[k]*b;}};
  const cache=new Map(),memo=(k,f)=>{if(!cache.has(k))cache.set(k,f());return cache.get(k);};
  const nota=(f,d,tipo=0,dec=5)=>memo([f,d,tipo,dec].join(),()=>gera(d,t=>{let o;if(tipo===1){o=0;for(let k=1;k<8;k++)o+=Math.sin(PI2*f*k*t)/k*Math.exp(-t*k*1.6);o*=.7;}else o=Math.sin(PI2*f*t+.9*Math.sin(PI2*f*2*t)*Math.exp(-t*9));return o*Math.exp(-t*dec)*Math.min(1,t*300);}));
  const kick=()=>memo('k',()=>gera(.42,t=>Math.sin(PI2*(46*t+9.5*(1-Math.exp(-t*28))/2.2))*Math.exp(-t*8)));
  const chiado=(d,dec,alta=true)=>{let p=0;if(alta)return gera(d,t=>{const g=gauss(),o=g-p;p=g;return o*Math.exp(-t*dec);});const f=new Float32Array(40);let s=0,j=0;return gera(d,t=>{const g=gauss();s+=g-f[j];f[j]=g;j=(j+1)%40;return s/40*4*Math.exp(-t*dec);});};
  const hz=m=>440*2**((m-69)/12),esc=[57,60,64,67,69,72,76,79],ac=[[57,[69,72,76]],[53,[69,72,77]],[48,[67,72,76]],[55,[67,71,74]]];
  const cresc=(t0,d)=>{let p=0;poe(gera(d,t=>{const g=gauss(),o=g-p;p=g;return o*(t/d)**3;}),t0,.22);poe(gera(d,t=>Math.sin(PI2*(180*t+416*t*t/d))*(t/d)**2.5),t0,.10);};
  const bum=t0=>{poe(gera(2.2,t=>Math.sin(PI2*(38*t+8*(1-Math.exp(-t*7))))*Math.exp(-t*2.3)),t0,.95);poe(chiado(1.4,3.4),t0,.2);poe(chiado(.5,9,false),t0,.5);};
  const compasso=(t0,t1)=>{for(let b=Math.round(t0*2);b<Math.ceil(t1*2-1e-6);b++){const tt=b*.5,[ba,no]=ac[(b>>1)%4];if(tt<t0-1e-6)continue;poe(kick(),tt,.75);if(tt+.25<t1)poe(chiado(.09,40),tt+.25,.16);
    if(b%2){poe(chiado(.22,16),tt,.22);poe(nota(190,.15,0,25),tt,.25);}for(const h of[0,.1875,.375])if(tt+h<t1)poe(nota(hz(ba-12),.3,1,7),tt+h,.26);no.forEach((x,k)=>poe(nota(hz(x+((b>>4)%2?12:0)),.6,0,5.5),tt+.125*k,.12,(k-1)*.5));}};
  rt.cenas.forEach((s,i)=>{const t0=s.t,d=s.d,c=s.cena;
    if(c==='impressao'||c==='montagem'){const im=c==='impressao',n=Math.floor((d-.6)/.1165);
      for(let j=0;j<n;j++){const x=j/Math.max(1,n),f=hz(esc[(j*3)%8]+(x>.6?12:0));poe(gera(.1,t=>{const q=Math.sin(PI2*f*t);return(im?Math.sign(q)*.35+q:q*1.1)*Math.exp(-t*14);}),t0+.3+j*.1165,(.05+.09*x)*(im?1:.7),(j%2?-1:1)*.35);}
      for(let j=0;j<Math.floor(d*4);j++)poe(chiado(.05,70),t0+j*.25,.05+.12*j/(d*4),.3);if(d>5.5)for(let j=4;j<Math.floor(d*2)-3;j++)poe(kick(),t0+j*.5,.42);const q=Math.min(1.6,d*.4);cresc(t0+d-q,q);}
    else if(c==='fecho')compasso(t0,t0+2);
    else if(c==='impacto'){const b=s.bate,a=Math.max(0,b-.5);cresc(a,b-a);compasso(i?t0:b,t0+d);}
    else compasso(t0,t0+d);});
  for(const b of rt.cliques){poe(nota(1250,.12,0,45),b,.34);poe(nota(420,.16,1,30),b+.012,.3);poe(chiado(.05,90),b,.3);}
  for(const b of rt.teclas||[]){poe(nota(2350,.05,0,90),b,.3);poe(nota(980,.06,1,70),b+.004,.22);poe(chiado(.025,160),b,.34);poe(chiado(.02,190),b+.13,.16);poe(nota(3100,.03,0,120),b+.13,.12);}
  for(const t of rt.trocas){poe(chiado(.35,8),t-.02,.22);[81,84,88,93].forEach((x,i)=>poe(nota(hz(x),1.2,0,3.2),t+i*.03,.11,(i-1.5)*.4));}
  for(const t of rt.cortes){poe(chiado(.18,20),Math.max(0,t-.02),.26);poe(nota(hz(93),.5,0,8),t,.10);}
  rt.batidas.forEach(bum);const F=rt.fecho;[45,57,64,69,72,76].forEach((x,i)=>poe(nota(hz(x),1.9,i<2?1:0,1.7),F+2,.17,(i%3-1)*.4));poe(kick(),F+2,.85);
  let mx=0;const e=L.subarray(0,N),d=Q.subarray(0,N);for(const c of[e,d])for(let i=0;i<N;i++){c[i]=Math.tanh(c[i]*1.15);mx=Math.max(mx,Math.abs(c[i]));}
  const fd=Math.floor(.25*R);for(const c of[e,d])for(let i=0;i<N;i++)c[i]*=.8/mx*(i>N-fd?(N-i)/fd:1);return{R,e,d,N};}
