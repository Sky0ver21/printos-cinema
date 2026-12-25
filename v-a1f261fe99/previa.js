// Prévia WebGL2 do palco: lê STL, mostra a peça solta (modo livre) ou encena a linha do tempo (modo linha).
import{posar,VIDA_LIGADA}from'./vida.js';import{aperto,fundo}from'./clicker.js';import{NOVAS,novaCena,elenco,aguenta,fileiras,naMesa,vezDe,largar}from'./cenas.js';
export function lerSTL(buf){
  const dv=new DataView(buf);let v=null;
  if(buf.byteLength>=84){const n=dv.getUint32(80,true);
    if(n>0&&84+n*50<=buf.byteLength){v=new Float32Array(n*9);
      for(let i=0,o=96,k=0;i<n;i++,o+=14)for(let j=0;j<9;j++,o+=4)v[k++]=dv.getFloat32(o,true);}}
  if(!v){const t=new TextDecoder().decode(buf),a=[];const re=/vertex\s+(\S+)\s+(\S+)\s+(\S+)/g;let m;
    while((m=re.exec(t)))a.push(+m[1],+m[2],+m[3]);
    if(a.length<9)throw new Error('Não consegui ler a peça neste STL.');v=new Float32Array(a.slice(0,a.length-a.length%9));}
  const mn=[1/0,1/0,1/0],mx=[-1/0,-1/0,-1/0];
  for(let i=0;i<v.length;i++){const e=i%3,x=v[i];if(x<mn[e])mn[e]=x;if(x>mx[e])mx[e]=x;}
  const cx=(mn[0]+mx[0])/2,cy=(mn[1]+mx[1])/2;let raio=0;for(let i=0;i<v.length;i+=3)raio=Math.max(raio,Math.hypot(v[i]-cx,v[i+1]-cy));
  let pal=null,ci=null;if(buf.byteLength>=84&&dv.getUint8(14)===0&&dv.getUint8(15)===67){const k=Math.min(21,dv.getUint8(16)),n=v.length/9;pal=[];ci=new Uint8Array(n);for(let i=0;i<k;i++)pal.push('#'+[0,1,2].map(j=>dv.getUint8(17+i*3+j).toString(16).padStart(2,'0')).join('').toUpperCase());for(let i=0,o=132;i<n;i++,o+=50){const c=dv.getUint16(o,true);ci[i]=c<=k?c:0;}if(!pal.length)pal=null;}
  const d=new Float32Array(v.length*2);
  for(let i=0;i<v.length;i+=9){
    const ax=v[i+3]-v[i],ay=v[i+4]-v[i+1],az=v[i+5]-v[i+2],bx=v[i+6]-v[i],by=v[i+7]-v[i+1],bz=v[i+8]-v[i+2];
    let x=ay*bz-az*by,y=az*bx-ax*bz,z=ax*by-ay*bx;const l=Math.hypot(x,y,z)||1;x/=l;y/=l;z/=l;
    for(let j=0;j<3;j++){const s=i+j*3,o=s*2;d[o]=v[s];d[o+1]=v[s+1];d[o+2]=v[s+2];d[o+3]=x;d[o+4]=y;d[o+5]=z;}}
  return{pal,ci,dados:d,n:v.length/3,mn,mx,med:mx.map((a,i)=>a-mn[i]),raio:raio||1};
}
const VS=`#version 300 es
in vec3 p;in vec3 n;in vec4 q0;in float el;uniform vec4 J[180];uniform float vivo;flat out vec4 K;out vec3 O;uniform vec4 mv;uniform vec3 mc,md;uniform mat4 M;uniform vec3 off;uniform float g,t,asp,esc,sq,base;uniform vec2 pan;uniform vec4 gp;out vec2 D;out vec3 N;out float h;out vec3 P;
// Movimento: mesmas fórmulas do motor de vídeo. mv = tipo, tempo, força, eixo comprido; mc = centro e base; md = medidas.
vec3 mexe(vec3 a){if(mv.x<.5)return a;const float PI=3.14159265;vec3 v=a-mc;float E=mv.z,t=mv.y,H=md.z,h=v.z/H;
if(mv.x<1.5){if(mv.w>1.5){float s=h;v.x+=E*.075*H*(.35+.65*s)*sin(2.*PI*(1.25*s-t));}else if(mv.w>.5){float s=v.y/md.y+.5;v.x+=E*.075*md.y*(.35+.65*s)*sin(2.*PI*(1.25*s-t));}else{float s=v.x/md.x+.5;v.y+=E*.075*md.x*(.35+.65*s)*sin(2.*PI*(1.25*s-t));}}
else if(mv.x<2.5){float b=E*.38*h*sin(2.*PI*t+.6),c=cos(b),s=sin(b);v=vec3(v.x*c-v.y*s+E*.16*sin(PI*t)*H*h*h,v.x*s+v.y*c,v.z*(1.+E*.035*sin(4.*PI*t)));}
else if(mv.x<3.5){float q=fract(t),w=max(0.,(q-.3)/.7),z=q<.3?1.-E*.14*sin(PI*q/.3):1.+E*.07*sin(PI*w),b=E*.12*sin(PI*t),c=cos(b),s=sin(b);v.xy/=sqrt(z);v.z=v.z*z+E*.42*.72*4.*w*(1.-w);v.xy=vec2(v.x*c-v.y*s,v.x*s+v.y*c);}
else if(mv.x>8.5){float q=fract(t*2.),p=q<.12?q/.12:exp(-5.*(q-.12)),b=E*.12*p*(mod(floor(t*2.),2.)<.5?1.:-1.),c=cos(b),s=sin(b);v*=1.+E*.11*p;v.xy=vec2(v.x*c-v.y*s,v.x*s+v.y*c);}
else if(mv.x>7.5){float b=E*1.5*h*sin(PI*t),c=cos(b),s=sin(b),k=sin(PI*t);v.xy*=1.-E*.1*k*k*sin(PI*clamp(h,0.,1.));v.xy=vec2(v.x*c-v.y*s,v.x*s+v.y*c);}
else if(mv.x>6.5){float g=pow(max(h,0.),1.5)*H,k=sin(2.8*PI*t+1.);v.xy*=1.-E*.05*k;v.z*=1.+E*.07*k;v.x+=E*.1*g*sin(2.*PI*(1.4*t-.55*h));v.y+=E*.05*g*cos(2.*PI*(1.1*t-.5*h));}
else if(mv.x>5.5){float a=E*.1*sin(PI*t),b=E*.08*cos(PI*t),c=cos(a),s=sin(a);v.z-=H*.5;v=vec3(v.x*c+v.z*s,v.y,-v.x*s+v.z*c);c=cos(b);s=sin(b);v=vec3(v.x,v.y*c-v.z*s,v.y*s+v.z*c);v.z+=H*.5+E*(.16*H+.09*max(md.x,md.y)+.04*H*sin(PI*t));b=E*.5*sin(PI*t*.5);c=cos(b);s=sin(b);v.xy=vec2(v.x*c-v.y*s,v.x*s+v.y*c);}
else{float b=E*.15*sin(2.*PI*t),c=cos(b),s=sin(b),pe=(b>0.?.35:-.35)*md.x;v.x-=pe;v=vec3(v.x*c+v.z*s,v.y,-v.x*s+v.z*c);v.x+=pe;v.z+=E*.05*H*abs(sin(2.*PI*t));b=E*.12*sin(2.*PI*t);c=cos(b);s=sin(b);v.xy=vec2(v.x*c-v.y*s,v.x*s+v.y*c);}
return v+mc;}
void main(){D=p.xy;K=q0;vec3 k=(M*vec4(p,1)).xyz;h=k.z;O=k;vec3 n1=n;if(vivo>.5){int e=int(el+.5)*3;vec4 a=J[e],b=J[e+1],c=J[e+2],w=vec4(p,1);n1=vec3(dot(a.xyz,n),dot(b.xyz,n),dot(c.xyz,n));k=(M*vec4(dot(a,w),dot(b,w),dot(c,w),1)).xyz;}vec3 n0=mat3(M)*n1;if(mv.x>.5){vec3 a=normalize(n0),b=normalize(cross(a,abs(a.z)>.9?vec3(1,0,0):vec3(0,0,1))),c=cross(a,b),z=mexe(k);n0=cross(mexe(k+b*.01)-z,mexe(k+c*.01)-z);k=z;}k.z=base+(k.z-base)*sq;k.xy*=1./sqrt(max(sq,.2));k+=off;vec3 nn=n0;
float c=cos(g),s=sin(g);mat3 R=mat3(c,s,0,-s,c,0,0,0,1);vec3 q=R*k,m=normalize(R*nn);q=vec3(q.xy*gp.w,base+(q.z-base)*gp.w)+gp.xyz; // gp = lugar e tamanho desta cópia no grupo
float a=cos(t),b=sin(t);vec3 w=vec3(q.x,q.z*a+q.y*b,-q.y*a+q.z*b)*esc;w.xy+=pan;N=vec3(m.x,m.z*a+m.y*b,-m.y*a+m.z*b);
P=w;float z=max(.05,5.6-w.z);float f=4.73;gl_Position=vec4(w.x*f,w.y*f*asp,1.062*z-.619,z);}`;
const FS=`#version 300 es
precision highp float;in vec3 N;flat in vec4 K;uniform vec2 usa;in float h;in vec3 P;uniform vec3 ca,cb;uniform float corte,troca,claro,disco;in vec2 D;in vec3 O;uniform int acab;uniform vec3 c2,luzA,luzB,bal;out vec4 o;
float hs(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453);}
float ru(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hs(i),hs(i+vec3(1,0,0)),f.x),mix(hs(i+vec3(0,1,0)),hs(i+vec3(1,1,0)),f.x),f.y),mix(mix(hs(i+vec3(0,0,1)),hs(i+vec3(1,0,1)),f.x),mix(hs(i+vec3(0,1,1)),hs(i+vec3(1,1,1)),f.x),f.y),f.z);}
void main(){if(disco>0.){float q=1.-smoothstep(.1,1.,length(D));o=vec4(0,0,0,q*q*disco);return;}if(h>corte)discard;vec3 n=normalize(N);if(!gl_FrontFacing)n=-n;
vec3 c=pow(h<troca?mix(cb,K.rgb,K.a*usa.y):mix(ca,K.rgb,K.a*usa.x),vec3(2.2));
if(acab==6)c=mix(c,pow(c2,vec3(2.2)),smoothstep(.5,.66,abs(ru(O*9.+ru(O*21.)*1.4)-.5)*-2.2+1.)*.8);
if(acab==7){float a=ru(vec3(O.xy*3.,O.z*1.2));c*=.62+.5*smoothstep(.2,.8,abs(sin((O.z+a*.35)*34.)));}
if(acab==8)c=mix(c,pow(c2,vec3(2.2)),smoothstep(-.35,.35,n.x));vec3 v=normalize(vec3(0,0,5.6)-P);
float k=max(dot(n,normalize((vec3(-.55,.75,.65)+bal))),0.),f=max(dot(n,normalize(vec3(.9,.1,.5))),0.);
float s=pow(max(dot(n,normalize(normalize((vec3(-.55,.75,.65)+bal))+v)),0.),38.);float r=pow(1.-max(dot(n,v),0.),3.);
float cam=.997+.003*sin(h*260.);
vec3 mei=normalize(normalize((vec3(-.55,.75,.65)+bal))+v);float lar=pow(max(dot(n,mei),0.),9.),bri=acab==1?0.:.28;
vec3 x=c*(.13+1.05*k*luzA+.28*f*luzB)*cam+luzA*s*bri+luzB*vec3(1.,.72,.42)*r*(.34-.2*claro);
if(acab==1)x=c*(.2+.95*k*luzA+.3*f*luzB)*cam;
if(acab==2)x+=(c*1.5+.12)*lar*luzA+vec3(1)*s*.35;
if(acab==3){float e=.5+.5*sin(n.y*7.+n.x*3.);x=c*(.1+.55*k+1.25*e*e)*cam+c*lar*1.6+vec3(1)*s*.5;}
if(acab==4){float q=1.-max(dot(n,v),0.);x=c*(.5+.4*k+.75*q)+vec3(1)*(s*.7+q*q*.35);}
if(acab==5)x=mix(c,vec3(1),.12)*(.8+.4*k)+c*pow(1.-max(dot(n,v),0.),1.5)*.9;
float b=smoothstep(.045,0.,corte-h)*step(corte,3.)+smoothstep(.04,0.,abs(h-troca))*step(abs(troca),3.);
x+=vec3(1.,.55,.2)*b*1.3;o=vec4(pow(x/(1.+.18*x),vec3(1./2.2)),1);}`;
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255),lim=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),PI=Math.PI;
const io=x=>{x=lim(x);return x*x*(3-2*x);},sai=x=>1-(1-lim(x))**4,mola=(t,f=2.4,d=5.5)=>t<0?0:1-Math.exp(-d*t)*Math.cos(2*PI*f*t),treme=(t,f=9,d=7)=>t<0?0:Math.exp(-d*t)*Math.sin(2*PI*f*t);
const ap=(m,p)=>[0,4,8].map(i=>m[i]*p[0]+m[i+1]*p[1]+m[i+2]*p[2]+m[i+3]);
const FORA=9,AC=['padrao','fosco','seda','metalico','translucido','brilha','marmore','madeira','bicolor'];
// Luz principal e contraluz de cada cenário; 1 no fim = fundo claro.
const LUZ={noite:[1,.95,.88,1,.95,.9,0],papel:[1,1,1,1,1,1,1],vibrante:[1,1,1,1,1,1,1],estudio:[1.08,1.08,1.1,1.1,1.1,1.15,1],fantasia:[1.05,.95,.9,1.1,.6,1.5,0],futebol:[1.1,1.12,1.05,.9,1.15,.9,0],corrida:[1.1,1,.88,1.5,.75,.45,0],neon:[.75,1,1.2,1.8,.4,1.2,0],espaco:[.95,.95,1.15,.8,.7,1.5,0]};
const FIXO=['estudio','fantasia','futebol','corrida','neon','espaco']; // câmera e fundo parados: só a peça e a luz se mexem
export class Previa{
  constructor(cv,calmo){this.cv=cv;this.calmo=calmo;this.malhas=new Map();this.g=.6;this.vel=0;this.alvo=0;this.t=.3;this.dg=0;this.dt=0;this.esc=1;this.vEsc=0;this.corte=FORA;this.troca=-FORA;
    this.ca=this.cb=[.77,.5,.23];this.cores=[this.ca,this.ca,this.ca];this.claro=0;this.luz=LUZ.noite;this.ac=0;this.c2=[1,1,1];this.fotoOn=false;this.ang={az:0,el:12,zoom:1};this.az=0;this.el=12;this.zo=1;this.ativo=true;this.modo='livre';this.solta=null;this.palco=null;this.tempo=0;this.blocos=[];this.fotos=[];this.arrastou=null;
    const gl=this.gl=cv.getContext('webgl2',{alpha:true,antialias:true,premultipliedAlpha:true});if(!gl)return;
    const p=gl.createProgram();for(const[a,s]of[[gl.VERTEX_SHADER,VS],[gl.FRAGMENT_SHADER,FS]]){const h=gl.createShader(a);gl.shaderSource(h,s);gl.compileShader(h);
      if(!gl.getShaderParameter(h,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(h));gl.attachShader(p,h);}
    gl.bindAttribLocation(p,0,'p');gl.bindAttribLocation(p,1,'n');gl.bindAttribLocation(p,2,'q0');gl.bindAttribLocation(p,3,'el');gl.linkProgram(p);gl.useProgram(p);this.u={};
    for(const k of['gp','J','vivo','mv','mc','md','usa','M','off','g','t','asp','esc','sq','base','pan','ca','cb','corte','troca','claro','disco','acab','c2','luzA','luzB','bal'])this.u[k]=gl.getUniformLocation(p,k);gl.enable(gl.DEPTH_TEST);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    this.chao=gl.createVertexArray();gl.bindVertexArray(this.chao);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,0,0,0,1,1,-1,0,0,0,1,1,1,0,0,0,1,-1,-1,0,0,0,1,1,1,0,0,0,1,-1,1,0,0,0,1]),gl.STATIC_DRAW);for(const l of[0,1]){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,3,gl.FLOAT,false,24,l*12);}gl.bindVertexArray(null);
    let x0=null,y0=0,dedo=null;cv.addEventListener('pointerdown',e=>{if(x0!==null)return;dedo=e.pointerId;x0=e.clientX;y0=e.clientY;cv.setPointerCapture(e.pointerId);this.vel=0;});cv.addEventListener('wheel',e=>{if(!this.fotoOn)return;e.preventDefault();this.ang.zoom=lim(this.ang.zoom*Math.exp(-e.deltaY*.0012),.6,2);this.girou?.();},{passive:false});
    cv.addEventListener('pointermove',e=>{if(x0===null||e.pointerId!==dedo)return;const d=(e.clientX-x0)*.011,v=(e.clientY-y0)*.006;x0=e.clientX;y0=e.clientY;
      if(this.fotoOn){const A=this.ang;A.az=((A.az+d*57.3+180)%360+360)%360-180;A.el=lim(A.el+v*57.3,-5,80);this.az=A.az;this.el=A.el;this.girou?.();}else if(this.modo==='livre'){this.g+=d;this.alvo=this.g;this.t=lim(this.t+v,-.2,1.3);this.arrastou?.();}else{this.dg+=d;this.dt=lim(this.dt+v,-.6,1);}});
    const f=e=>{if(e.pointerId===dedo)x0=null;};cv.addEventListener('pointerup',f);cv.addEventListener('pointercancel',f);this.preso=()=>x0!==null;
    /* modo leve: 30 quadros por segundo com algo acontecendo, 2 com tudo parado */let mexeu=performance.now(),feito=0;if(window.PrintOSLeve)for(const e of['pointerdown','pointermove','wheel','keydown','input','click','change'])addEventListener(e,()=>{mexeu=performance.now();},{capture:true,passive:true});this.acordar=()=>{mexeu=performance.now();};
    this.ult=performance.now();const q=a=>{requestAnimationFrame(q);if(window.PrintOSLeve){const vivo=this.tocando||a-mexeu<1800||this.corte<5||this.troca>-5;if(a-feito<(vivo?30:500))return;feito=a;}const dt=Math.min(.05,(a-this.ult)/1000);this.ult=a;while(this.fotos.length&&performance.now()-a<10)this.fotografar(this.fotos.shift());if(this.ativo)this.quadro(dt);};requestAnimationFrame(q);
  }
  guardar(id,m){const gl=this.gl;const o={pal:m.pal,n:m.n,mn:m.mn,mx:m.mx,med:m.med,raio:m.raio};this.malhas.set(id,o);if(!gl)return;o.vao=gl.createVertexArray();gl.bindVertexArray(o.vao);o.b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,o.b);gl.bufferData(gl.ARRAY_BUFFER,m.dados,gl.STATIC_DRAW);
    for(const l of[0,1]){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,3,gl.FLOAT,false,24,l*12);}if(m.pal){const q=new Uint8Array(m.n*4),ps=m.pal.map(h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)));for(let i=0;i<m.n;i++){const c=ps[m.ci[i/3|0]-1];if(c){q[i*4]=c[0];q[i*4+1]=c[1];q[i*4+2]=c[2];q[i*4+3]=255;}}o.bk=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,o.bk);gl.bufferData(gl.ARRAY_BUFFER,q,gl.STATIC_DRAW);gl.enableVertexAttribArray(2);gl.vertexAttribPointer(2,4,gl.UNSIGNED_BYTE,true,0,0);}gl.bindVertexArray(null);}
  esquecer(id){const o=this.malhas.get(id);if(!o)return;o.parar?.();this.gl?.deleteBuffer(o.b);if(o.be)this.gl?.deleteBuffer(o.be);if(o.bc)this.gl?.deleteBuffer(o.bc);if(o.bk)this.gl?.deleteBuffer(o.bk);this.gl?.deleteVertexArray(o.vao);this.malhas.delete(id);}
  /** Bicho articulado? null = não (ou recurso desligado). {partes, juntas, palpite:{tipo, nome, confianca, porque}}. Roda em outra thread, uma peça por vez, com limite de tempo. */
  reconhecer(id,nome=''){const o=this.malhas.get(id);if(!VIDA_LIGADA||!this.gl||!o||o.n>4500000||typeof Worker==='undefined')return Promise.resolve(null);
    if(o.reconhecido)return o.reconhecido;let livre;const antes=this.filaVida;this.filaVida=new Promise(r=>{livre=r;}); // a próxima peça só começa quando esta acabar
    return o.reconhecido=Promise.resolve(antes).then(()=>this.malhas.get(id)===o?this.acharVida(o,nome,livre):(livre(),null)).catch(e=>{console.warn(e);livre();return null;});}
  /** Triângulos da peça, tirados da placa de vídeo. */
  triangulos(o){const gl=this.gl,tri=new Float32Array(o.n*3),pd=new Float32Array(6*65536);gl.bindBuffer(gl.ARRAY_BUFFER,o.b);for(let i=0;i<o.n;i+=65536){const q=Math.min(65536,o.n-i);gl.getBufferSubData(gl.ARRAY_BUFFER,i*24,pd,0,q*6);for(let k=0;k<q;k++){const a=(i+k)*3,b=k*6;tri[a]=pd[b];tri[a+1]=pd[b+1];tri[a+2]=pd[b+2];}}return tri;}
  /** Clicker? pecas: [{id, nome, matriz}]. Devolve {n: quantas partes, r: {botao, eixo, curso, confianca, provas} ou null} ou null. Roda em outra thread. */
  clicker(pecas,op={}){const l=pecas.map(p=>this.malhas.get(p.id));if(!this.gl||!l.length||l.some(o=>!o)||l.reduce((s,o)=>s+o.n,0)>4500000||typeof Worker==='undefined')return Promise.resolve(null);
    const k=JSON.stringify([pecas,op]),g=this.clicks||=new Map();if(g.has(k))return g.get(k);if(g.size>40)g.clear();const antes=this.filaVida;let livre;this.filaVida=new Promise(r=>{livre=r;});
    const q=Promise.resolve(antes).then(()=>new Promise(ok=>{if(l.some((o,i)=>this.malhas.get(pecas[i].id)!==o))return ok(null);const partes=pecas.map((p,i)=>({tri:this.triangulos(l[i]),nome:p.nome,matriz:p.matriz})),w=new Worker(new URL('clicker-trabalho.js',import.meta.url),{type:'module'}),fim=v=>{clearTimeout(tempo);w.terminate();ok(v);},tempo=setTimeout(()=>fim(null),25000);
      w.onerror=e=>{e.preventDefault?.();fim(null);};w.onmessage=({data:d})=>fim({n:d.n,r:d.r,de:d.de});w.postMessage({partes,...op},partes.map(p=>p.tri.buffer));})).catch(e=>{console.warn(e);return null;}).finally(livre);g.set(k,q);q.then(v=>{if(!v)g.delete(k);});return q;}
  /** Marca na malha quais triângulos são do botão (peça única com vários sólidos). */
  marcarBotao(id,de,botao){const o=this.malhas.get(id),gl=this.gl;if(!o||!gl||!de)return;const q=botao.join();if(o.botao===q)return;const e=new Uint8Array(o.n);for(let i=0;i<o.n;i++)e[i]=botao.includes(de[i/3|0])?1:0;o.bc||=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,o.bc);gl.bufferData(gl.ARRAY_BUFFER,e,gl.STATIC_DRAW);o.botao=q;}
  /** Qual rótulo vale agora na malha: partes do bicho ou botão do clicker. */
  rotulo(o,b){if(!b||o.rot===b)return;const gl=this.gl;gl.bindVertexArray(o.vao);gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.enableVertexAttribArray(3);gl.vertexAttribPointer(3,1,gl.UNSIGNED_BYTE,false,0,0);gl.bindVertexArray(null);o.rot=b;}
  acharVida(o,nome,livre){return new Promise(ok=>{const gl=this.gl,tri=new Float32Array(o.n*3),pd=new Float32Array(6*65536);gl.bindBuffer(gl.ARRAY_BUFFER,o.b);
      for(let i=0;i<o.n;i+=65536){const q=Math.min(65536,o.n-i);gl.getBufferSubData(gl.ARRAY_BUFFER,i*24,pd,0,q*6);for(let k=0;k<q;k++){const a=(i+k)*3,b=k*6;tri[a]=pd[b];tri[a+1]=pd[b+1];tri[a+2]=pd[b+2];}}
      const w=new Worker(new URL('vida-trabalho.js',import.meta.url),{type:'module'}),parar=o.parar=()=>{clearTimeout(tempo);w.terminate();o.parar=null;ok(null);livre();},tempo=setTimeout(parar,25000);
      w.onerror=e=>{e.preventDefault?.();parar();};
      w.onmessage=({data:d})=>{if(!o.parar)return;if(d.fim)return parar();if(d.extra){Object.assign(o,{raiox:d.extra.raiox,kit:d.extra.kit,partes:d.extra.partes,movem:d.extra.movem});return;}if('r'in d){const r=d.r;if(!r)return parar();
          const e=new Uint8Array(o.n);for(let i=0;i<o.n;i++)e[i]=r.de[i/3|0];gl.bindVertexArray(o.vao);o.be=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,o.be);gl.bufferData(gl.ARRAY_BUFFER,e,gl.STATIC_DRAW);gl.bindVertexArray(null);
          o.vida={};ok({partes:r.partes.length,juntas:r.juntas.length,palpite:r.palpite});}else if(d.plano)o.vida[d.plano.bicho]=d.plano;};
      w.postMessage({tri,nome},[tri.buffer]);});}
  /** Caixa da peça depois de virada de frente: [menor, maior]. Fora do ângulo reto é preciso olhar os pontos; guarda o último giro. */
  caixaVirada(m,graus){const g=graus*PI/180,c=Math.cos(g),s=Math.sin(g);if(m.virada?.graus===graus)return m.virada.cx;const reto=!(graus%90)||!m.b,t=reto?null:this.triangulos(m),n=reto?4:m.n;let x0=1/0,x1=-1/0,y0=1/0,y1=-1/0;for(let i=0;i<n;i++){const a=reto?(i&1?m.mx:m.mn)[0]:t[i*3],b=reto?(i&2?m.mx:m.mn)[1]:t[i*3+1],x=c*a-s*b,y=s*a+c*b;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;}const cx=[[x0,y0,m.mn[2]],[x1,y1,m.mx[2]]];m.virada={graus,cx};return cx;}
  /* Cenário: {tipo:'unico'|'colecao'|'montagem', graus, pecas:[{id,graus,cor,matriz,eixo}]} */
  cenario(c){const ps=c.pecas.filter(p=>this.malhas.has(p.id));if(!ps.length)return null;let mn=[1/0,1/0,1/0],mx=[-1/0,-1/0,-1/0],r=0;const s={tipo:c.tipo,g:(c.graus||0)*PI/180,pecas:[]};
    if(c.tipo==='montagem'){for(const p of ps){const m=this.malhas.get(p.id);for(let i=0;i<8;i++){const q=ap(p.matriz,[i&1?m.mx[0]:m.mn[0],i&2?m.mx[1]:m.mn[1],i&4?m.mx[2]:m.mn[2]]);q.forEach((v,e)=>{mn[e]=Math.min(mn[e],v);mx[e]=Math.max(mx[e],v);});}}
      r=Math.hypot(mx[0]-mn[0],mx[1]-mn[1])/2;}
    else if(c.tipo==='colecao'){const cx=ps.map(p=>this.caixaVirada(this.malhas.get(p.id),p.graus||0)),dm=cx.map(([a,b])=>b.map((x,k)=>Math.max(x-a[k],1e-6)));mn=[0,0,0];mx=[0,0,0]; // a mesma mesa do vídeo, nas medidas do vídeo
      fileiras(dm).forEach((l,i)=>{const q=[dm[i][0]*l.e/2,dm[i][1]*l.e/2],[a,b]=cx[i];Object.assign(ps[i],l,{meio:[(a[0]+b[0])/2,(a[1]+b[1])/2]});[l.x,l.y].forEach((v,e)=>{mn[e]=Math.min(mn[e],v-q[e]);mx[e]=Math.max(mx[e],v+q[e]);});mx[2]=Math.max(mx[2],dm[i][2]*l.e);r=Math.max(r,Math.abs(l.x)+q[0],Math.abs(l.y)+q[1]);});}
    else{const m=this.malhas.get(ps[0].id);ps[0].x=r=m.raio;mn=[0,0,0];mx=[r*2,0,m.med[2]];}
    const c0=mn.map((a,i)=>(a+mx[i])/2),hz=(mx[2]-mn[2])/2;const R=s.R=Math.max(r,hz*.78,1e-6);s.alt=hz/R;
    for(const p of ps){const m=this.malhas.get(p.id),o={m,orig:!!p.original,cor:p.cor?rgb(p.cor):null,ac:p.cor?Math.max(0,AC.indexOf(p.acabamento==='cromado'?'metalico':p.acabamento)):null,c2:rgb(p.cor_b||'#FFFFFF'),g:(p.graus||0)*PI/180,x:p.x,eixo:p.eixo};
      if(c.tipo==='montagem'){const k=p.matriz,ce=ap(k,m.mn.map((a,i)=>(a+m.mx[i])/2));o.M=[k[0]/R,k[1]/R,k[2]/R,(k[3]-c0[0])/R,k[4]/R,k[5]/R,k[6]/R,(k[7]-c0[1])/R,k[8]/R,k[9]/R,k[10]/R,(k[11]-c0[2])/R,0,0,0,1];
        let d=p.eixo||ce.map((v,i)=>v-c0[i]);const l=Math.hypot(...d);d=l>1e-3?d.map(v=>v/l):[0,0,1];if(!p.eixo)d[2]+=.35;o.dir=d;o.bb=[0,1,2,3,4,5,6,7].map(i=>ap(o.M,[i&1?m.mx[0]:m.mn[0],i&2?m.mx[1]:m.mn[1],i&4?m.mx[2]:m.mn[2]]));}
      else if(c.tipo==='colecao'){const a=Math.cos(o.g),b=Math.sin(o.g),[x,y]=p.meio;o.k=p.e/R;o.px=p.x/R;o.py=p.y/R;o.cx=a*x+b*y;o.cy=a*y-b*x;o.bz=m.mn[2];}else{o.k=1/R;o.px=(p.x-c0[0])/R;o.py=0;o.cx=(m.mn[0]+m.mx[0])/2;o.cy=(m.mn[1]+m.mx[1])/2;o.bz=m.mn[2];}s.pecas.push(o);}
    s.rx=(mx[0]-mn[0])/2/R;s.ry=(mx[1]-mn[1])/2/R;if(c.tipo==='unico'){const m=this.malhas.get(ps[0].id).med;s.rx=m[0]/2/R;s.ry=m[1]/2/R;}s.c0=c0;s.hz=hz;{const rr=c.tipo==='unico'?this.malhas.get(ps[0].id).raio:r,e=Math.min(2.75/Math.max(2*hz,1e-6),1.18/Math.max(rr,1e-6));s.filme=R*e;s.raio=rr*e;s.tri=ps.reduce((a,p)=>a+this.malhas.get(p.id).n/3,0);}if(c.tipo==='montagem'){s.lig=c.conexoes||[];s.arv=null;}if(c.tipo!=='montagem')s.g=c.tipo==='unico'?s.pecas[0].g:0;return s;}
  soltar(id,graus,entrada){this.solta=this.cenario({tipo:'unico',pecas:[{id,graus:0}]});this.soltaId=id;this.modo='livre';this.alvo=graus*PI/180;if(!this.solta)return;
    if(entrada&&!this.calmo()){this.corte=-this.solta.alt;this.esc=.82;this.vEsc=0;this.g=this.alvo-2.2;this.vel=6;}else if(this.calmo())this.g=this.alvo;}
  soltarCenario(c,entrada){this.solta=this.cenario(c);this.modo='livre';if(!this.solta)return;this.alvo=(c.tipo==='montagem'?c.graus||0:0)*PI/180;if(entrada&&!this.calmo()){this.corte=-this.solta.alt;this.esc=.82;this.g=this.alvo-2.2;this.vel=6;}}
  acabar(a){this.ac=Math.max(0,AC.indexOf(a?.acabamento==='cromado'?'metalico':a?.acabamento));this.c2=rgb(a?.cor_b||'#FFFFFF');}
  iluminar(t){this.luz=LUZ[t]||LUZ.noite;this.claro=this.luz[6];this.fixo=FIXO.includes(t);}
  frente(graus){let a=graus*PI/180;a+=Math.round((this.g-a)/(2*PI))*2*PI;this.alvo=a;this.modo='livre';if(this.calmo())this.g=a;}
  grausAtual(){return((this.g*180/PI)%360+540)%360-180;}
  cor(h){const c=rgb(h);if(c.join()===this.cb.join())return;this.cb=c;this.troca=this.calmo()||!this.solta?-FORA:-this.solta.alt;if(this.troca===-FORA)this.ca=c;}
  /** Cores do vídeo: a principal e as variações, cada uma com o seu acabamento. */
  paleta(cs,ac=[]){this.cores=cs.map(rgb);this.acs=cs.map((_,i)=>[Math.max(0,AC.indexOf(ac[i]?.acabamento==='cromado'?'metalico':ac[i]?.acabamento)),rgb(ac[i]?.cor_b||'#FFFFFF')]);}
  /** Quem aparece agora: uma peça só ou o grupo de cópias, nas medidas do vídeo convertidas para as da prévia. */
  turma(s,cena,x,d,veio){const g=this.grupo;if(!(g?.n>1)||s.tipo==='colecao')return null;const G=elenco(cena,x,d,{n:g.n,cada:g.cada,nc:this.cores.length,raio:Math.max(.2,s.raio),max:aguenta(s.tri),veio});return G.l.length>1?G.l.map(m=>({...m,gp:[m.x/s.filme,m.y/s.filme,0,G.k*m.e]})):null;}
  /** Quantas cópias deste conjunto o aparelho aguenta. */
  cabem(ids){return aguenta(ids.reduce((a,id)=>a+(this.malhas.get(id)?.n||0)/3,0));}
  pulso(){if(!this.calmo())this.vel=7;}
  foto(id,graus,cv,cor,original){this.fotos.push({id,graus,cv,cor,original});}
  fotografar({id,graus,cv,cor,original}){const s=this.cenario({tipo:'unico',pecas:[{id,graus}]});if(!s||!this.gl)return;const c=rgb(cor);this.tela(cv.width,cv.height);this.limpar();
    this.pintar(s,{g:s.g,t:.28,perto:true,original,semChao:true,esc:.92*Math.min(1,cv.height/cv.width),ca:c,cb:c});const x=cv.getContext('2d');x.clearRect(0,0,cv.width,cv.height);x.drawImage(this.cv,0,0);cv.dataset.ok=1;this.sujo=true;}
  tela(w,h){if(this.cv.width!==w||this.cv.height!==h){this.cv.width=w;this.cv.height=h;}this.w=w;this.h=h;this.gl.viewport(0,0,w,h);}
  limpar(){const gl=this.gl;gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);}
  // Boneco: cada peça gira em volta do ponto onde encosta na peça-mãe, da maior para as pontas.
  arvore(s){if(s.arv)return s.arv;const n=s.pecas.length,cx=s.pecas.map(p=>[0,1,2].map(e=>[Math.min(...p.bb.map(q=>q[e])),Math.max(...p.bb.map(q=>q[e]))])),vol=cx.map(c=>c.reduce((a,[x,y])=>a*(y-x+.01),1)),r=vol.indexOf(Math.max(...vol)),fila=[r],no=new Map([[r,{mae:null,nivel:0}]]);
    while(fila.length){const a=fila.shift();for(const l of s.lig){const b=l.a===a?l.b:l.b===a?l.a:-1;if(b<0||no.has(b)||b>=n)continue;no.set(b,{mae:a,nivel:no.get(a).nivel+1,j:[0,1,2].map(e=>(Math.max(cx[a][e][0],cx[b][e][0])+Math.min(cx[a][e][1],cx[b][e][1]))/2)});fila.push(b);}}return s.arv=no;}
  juntas(s,t,E){const no=this.arvore(s),T=s.pecas.map(()=>[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]),mu=(a,b)=>a.map((_,i)=>{const l=i>>2,c=i&3;return a[l*4]*b[c]+a[l*4+1]*b[4+c]+a[l*4+2]*b[8+c]+a[l*4+3]*b[12+c];});let k=0;
    for(const[i,q]of no){if(q.mae!==null){const a=E*(.2+.06*Math.min(q.nivel,5))*Math.sin(PI*t*(1+k%2)+1.7*k),c=Math.cos(a),n=Math.sin(a),[x,y,z]=q.j,R=k%2?[1,0,0,0,0,c,-n,y-c*y+n*z,0,n,c,z-n*y-c*z,0,0,0,1]:[c,0,n,x-c*x-n*z,0,1,0,0,-n,0,c,z+n*x-c*z,0,0,0,1];T[i]=mu(T[q.mae],R);}k++;}this._mu=mu;return T;}
  forcaDe(cena,x,d){if(!this.mov||this.calmo())return 0;if(cena==='impressao'||cena==='montagem'||cena==='explode')return 0;const ini=cena==='impacto'?Math.min(.5,d*.3)+.35:0;return this.mov.forca*(cena==='detalhes'?.5:1)*io((x-ini)/.5)*(cena==='fim'?1:1-io((x-d+.3)/.3));}
  pintar(s,o){const gl=this.gl,u=this.u,prop=s.tipo!=='montagem';gl.uniform1f(u.t,o.t);gl.uniform1f(u.asp,this.w/this.h);gl.uniform1f(u.esc,o.esc);gl.uniform1f(u.sq,o.sq??1);gl.uniform1f(u.base,-s.alt);gl.uniform2f(u.pan,o.px||0,(o.py||0)-(o.perto?0:Math.max(0,.6-s.alt)*o.esc));
    gl.uniform1f(u.corte,o.corte??FORA);gl.uniform1f(u.troca,o.troca??-FORA);gl.uniform1f(u.claro,this.claro);
    // Luz orgânica: ondas lentas de períodos diferentes, que nunca se repetem do mesmo jeito.
    const org=this.fixo&&!this.fotoOn&&!this.calmo(),q=performance.now()/1000,fa=(org?1+.1*Math.sin(q*.83)+.07*Math.sin(q*1.37+1):1)*(o.luz??1),fb=(org?1+.18*Math.sin(q*.61+2)+.1*Math.sin(q*1.13):1)*(o.luz??1);
    gl.uniform3fv(u.luzA,this.luz.slice(0,3).map(v=>v*fa));gl.uniform3fv(u.luzB,this.luz.slice(3,6).map(v=>v*fb));gl.uniform3f(u.bal,org?.42*Math.sin(q*.47)+.16*Math.sin(q*1.09):0,org?.2*Math.sin(q*.39+1.5):0,0);gl.uniform1f(u.g,0);gl.uniform1f(u.vivo,0);
    // Sombra de contato na mesa: uma elipse sob o conjunto, colada na base; encolhe enquanto a peça está no ar.
    const gente=o.turma||[{gp:[0,0,0,1],c:0}];gl.uniform4f(u.gp,0,0,0,1);if(!o.semChao)for(const m of gente){if(m.gp[3]<.01)continue;const k=1/(1+(o.dz||0)*.5)*m.gp[3],rx=(s.rx||1)*1.18*k,ry=(s.ry||1)*1.3*k,a=(o.orbita||0)+(s.tipo==='colecao'?0:o.g),c=Math.cos(a),n=Math.sin(a);gl.enable(gl.BLEND);gl.depthMask(false);gl.uniform1f(u.disco,.62*k);gl.uniform3f(u.off,0,0,0);gl.uniformMatrix4fv(u.M,true,[c*rx,-n*ry,0,m.gp[0],n*rx,c*ry,0,m.gp[1],0,0,1,-s.alt-.004,0,0,0,1]);gl.uniform1f(u.corte,FORA);gl.bindVertexArray(this.chao);gl.drawArrays(gl.TRIANGLES,0,6);gl.disable(gl.BLEND);gl.depthMask(true);gl.uniform1f(u.disco,0);gl.uniform1f(u.corte,o.corte??FORA);}
    gl.vertexAttrib4f(2,0,0,0,0);const TI={cobra:1,danca:2,pulo:3,passo:4,levitar:6,gelatina:7,torcao:8,batida:9},E=o.E||0,vv=E>0&&this.mov.tipo==='vida',bon=E>0&&this.mov.tipo==='boneco'&&s.tipo==='montagem'&&s.lig?.length,ck=E>0&&this.mov.tipo==='clicker'&&s.tipo!=='colecao',ka=ck?aperto(o.seg)*fundo(this.mov.forca)*Math.min(1,2*E/this.mov.forca)*this.mov.curso:0,ke=ck?this.mov.eixo.map(x=>x*ka):null,tp=E>0&&!bon&&!vv&&!ck?TI[this.mov.tipo]||(this.gomos?1:2):0,Tj=bon?this.juntas(s,o.seg,E):null,fr=s.tipo==='unico'?(o.frente??s.g):0,solto=tp&&s.tipo==='unico';
    gl.uniform1f(u.g,o.orbita??(solto?o.g-fr:prop?0:o.g));
    for(const m of gente){if(m.gp[3]<.01)continue;gl.uniform4fv(u.gp,m.gp);const nc=this.cores.length,ia=(Math.max(0,this.cores.indexOf(o.ca))+m.c)%nc,ib=(Math.max(0,this.cores.indexOf(o.cb))+m.c)%nc,pinta=o.mandaCor||m.c>0,q=pinta?{ca:this.cores[ia],cb:this.cores[ib]}:o;s.pecas.forEach((p,i)=>{let M=p.M;const w=o.vez?o.vez(i):1;if(w<=0)return;if(prop){const a=s.tipo==='unico'?(solto?fr:o.g):p.g+o.g,k=p.k,c=Math.cos(a)*k,n=Math.sin(a)*k;M=[c,-n,0,p.px-c*p.cx+n*p.cy,n,c,0,p.py-n*p.cx-c*p.cy,0,0,k,-p.bz*k-s.alt,0,0,0,1];}
      if(o.mesa)M=o.mesa(M,p,i);if(o.vez)gl.uniform1f(u.corte,w<1?-s.alt+(prop?p.m.med[2]*p.k:(()=>{const z=p.bb.map(v=>v[2]);return(Math.max(...z)-Math.min(...z))*(o.mesa?s.mesa[i].e:1);})())*w:FORA);
      if(Tj)M=this._mu(Tj[i],M);if(ck&&s.tipo==='montagem'&&this.mov.botao.includes(i)){M=[...M];for(const e of[0,1,2])M[3+e*4]+=ke[e]/s.R;}gl.uniform4f(u.mv,0,0,0,0);const pl=vv&&s.tipo==='unico'&&p.m.vida?.[this.mov.bicho||'cobra'];gl.uniform1f(u.vivo,pl?1:0);if(pl)this.rotulo(p.m,p.m.be);if(ck&&s.tipo==='unico'&&p.m.bc){this.rotulo(p.m,p.m.bc);gl.uniform1f(u.vivo,1);gl.uniform4fv(u.J,[1,0,0,0,0,1,0,0,0,0,1,0,1,0,0,ke[0],0,1,0,ke[1],0,0,1,ke[2]]);}if(pl)gl.uniform4fv(u.J,posar(pl,o.seg,E).flatMap(([R,d])=>[R[0],R[1],R[2],d[0],R[3],R[4],R[5],d[1],R[6],R[7],R[8],d[2]]));
      if(tp){let mn=[-s.rx||-1,-s.ry||-1,-s.alt],mx=[s.rx||1,s.ry||1,s.alt];if(prop){const a=s.tipo==='unico'?fr:p.g+o.g,c=Math.abs(Math.cos(a)),n=Math.abs(Math.sin(a)),X=p.m.med[0]/2*p.k,Y=p.m.med[1]/2*p.k,x=c*X+n*Y,y=n*X+c*Y;mn=[p.px-x,p.py-y,-s.alt];mx=[p.px+x,p.py+y,-s.alt+p.m.med[2]*p.k];}
        const d=mx.map((v,e)=>Math.max(v-mn[e],1e-3)),eu=d[2]>1.4*Math.max(d[0],d[1])?2:d[0]>=d[1]?0:1;gl.uniform4f(u.mv,tp,o.seg*(this.gomos&&this.mov.tipo==='boneco'?.5:1),E,eu);gl.uniform3f(u.mc,(mn[0]+mx[0])/2,(mn[1]+mx[1])/2,mn[2]);gl.uniform3f(u.md,...d);}
      gl.uniformMatrix4fv(u.M,true,M);const e=o.voo?o.voo(i,s.pecas.length)*.75:0,d=p.dir||[0,0,1];gl.uniform3f(u.off,d[0]*e,d[1]*e,d[2]*e+(o.dz||0));
      // a cor do arquivo ou de cada peça vale só para a principal; as variações pintam tudo de uma cor
      const pr=p.cor&&(!pinta||!ib&&!ia),dela=s.tipo==='colecao'&&i%3?this.cores[Math.min(i%3,nc-1)]:p.cor, // na coleção as peças alternam as três primeiras cores, como no vídeo
        or=o.original??(s.tipo==='montagem'?p.orig:this.original),v=pinta&&ib?this.acs[ib]:pr?[p.ac,p.c2]:[this.ac,this.c2];gl.uniform2f(u.usa,or&&(!pinta||!ia)?1:0,or&&(!pinta||!ib)?1:0);gl.uniform1i(u.acab,v[0]);gl.uniform3fv(u.c2,v[1]);gl.uniform3fv(u.ca,dela&&(!pinta||!ia)?dela:q.ca);gl.uniform3fv(u.cb,dela&&(!pinta||!ib)?dela:q.cb);gl.bindVertexArray(p.m.vao);gl.drawArrays(gl.TRIANGLES,0,p.m.n);});}}
  // Encenação aproximada de cada modelo de gravação. x = segundos dentro da cena, d = duração.
  encenar(cena,x,d,s){const u=lim(x/d),[a]=this.cores,A=s.alt,o={g:0,t:.26,esc:.9,ca:a,cb:a};
    const n=novaCena(cena,x,d);if(n){const q=PI/180;o.g=n.ang-n.az*q;o.t=n.el*q;o.esc=.9*11.7/n.dist;o.sq=1+n.sq;o.dz=n.sobe*.6;o.luz=n.luz;if(n.corte!==null&&n.corte<.998)o.corte=-A+2*A*n.corte;if(n.perto){o.perto=n.perto>.5;o.py=-(2*n.foco-1)*A*o.esc*Math.cos(o.t)*n.perto;}
      if(n.esc!==1){o.py=(o.py||0)-A*.9*(1-n.esc);o.esc*=n.esc;}if(cena==='explode'){o.voo=()=>n.abre;o.esc-=.24*n.abre;}return o;}
    if(cena==='impressao'&&this.imprimir==='uma'&&s.pecas.length>1){const n=s.pecas.length,k=s.tipo==='montagem'?largar(x,d):0;o.g=-.55+.6*io(u);o.t=.5-.12*u;o.esc=.8+.08*u;o.vez=i=>vezDe(x,d,n,i);
      if(k>0){s.mesa||=naMesa(s.pecas.map(p=>[0,1].map(q=>[0,1,2].map(e=>Math[q?'max':'min'](...p.bb.map(b=>b[e]))))),1.3/s.filme);o.mesa=(M,p,i)=>{const l=s.mesa[i],e=1+(l.e-1)*k,b=[0,1,2].map(q=>Math.min(...p.bb.map(v=>v[q]))),t=[0,1].map(q=>Math.max(...p.bb.map(v=>v[q]))),c=[(b[0]+t[0])/2,(b[1]+t[1])/2],D=[c[0]+(l.x-c[0])*k-e*c[0],c[1]+(l.y-c[1])*k-e*c[1],b[2]+(-A-b[2])*k-e*b[2]+(k<1?.3*Math.sin(PI*k):0)];return M.map((v,j)=>j>11?v:v*e+(j%4===3?D[j>>2]:0));};}}
    else if(cena==='impressao'){o.g=-.75+.95*io(u);o.t=.42-.2*u;o.corte=u>.93?FORA:-A+2*A*lim(u/.9);o.esc=.84+.1*u;}
    else if(cena==='montagem'){const n=s.pecas.length,ini=Math.min(.6,d*.2),pas=Math.max(0,(d-ini-1)/Math.max(1,n));o.g=-.6+.9*io(u);o.t=.36-.12*u;o.esc=.68+.24*io((u-.35)/.6);o.voo=i=>1-mola(x-ini-i*pas,2,6);}
    else if(cena==='impacto'){const q=Math.min(.5,d*.3),y=x-q;o.g=-.45+.5*sai(u);o.t=.16+.1*u;if(y<0)o.dz=3.4*(1-(x/q)**2);else{o.sq=1-.26*treme(y,3.2,6);o.py=.09*treme(y,8,6);o.px=.04*treme(y,11,7);}o.esc=.84+.1*sai(y/2);}
    else if(cena==='giro'){o.g=2*PI*(u*.55+io(u)*.45);o.t=.24+.1*Math.sin(u*PI);}
    else if(cena==='detalhes'){const n=Math.max(2,Math.round(d/.75)),i=Math.min(n-1,Math.floor(u*n)),k=u*n-i,L=[[.5,.5,2.3,-.3,.5],[-.7,.12,2.6,.4,-.35],[1.5,.2,2.1,0,.1],[-.15,.85,1.9,.2,0],[2.6,.3,2.5,-.3,.35],[.2,-.05,2.8,.1,-.6]][i%6];o.g=L[0]+.22*k;o.t=L[1];o.perto=true;o.esc=L[2]+.18*k;o.px=L[3]*.7;o.py=-L[4]*A*o.esc*.8;}
    else if(cena==='cores'){o.mandaCor=true;const cs=this.cores,nc=Math.min(cs.length,Math.max(2,Math.floor((d-.85)/.5))),f=d/nc,i=Math.min(nc-1,Math.floor(x/f)),k=(x-i*f)/Math.min(.6,f*.6);o.g=-.4+.8*io(u)+.12*Math.sin(x*2);o.cb=cs[i];o.ca=i?cs[i-1]:cs[0];if(i&&k<1)o.troca=-A+2*A*io(k);else o.ca=cs[i];o.esc=.9+.05*treme(x-i*f,2,4);}
    else{const m=this.calmo()?1:mola(x,1.1,3.6);o.g=.9*(1-m);o.t=.2;o.esc=.62+.12*sai(x/1.2);}
    return o;}
  quadro(dt){const cv=this.cv,r=window.PrintOSNitidez?.()??Math.min(2,devicePixelRatio||1),w=Math.round(cv.clientWidth*r),h=Math.round(cv.clientHeight*r);if(!w||!h||!this.gl)return;this.tela(w,h);this.limpar();
    if(this.fotoOn&&this.palco){const A=this.ang,k=this.calmo()?1:1-Math.exp(-dt*9);this.az+=(((A.az-this.az)%360+540)%360-180)*k;this.el+=(A.el-this.el)*k;this.zo+=(A.zoom-this.zo)*k;
      // Mesmo giro do vídeo: az vira a cena no sentido anti-horário visto de cima, a partir da frente.
      const s=this.palco,az=this.az*Math.PI/180,o={t:this.el*Math.PI/180,esc:.86*this.zo*Math.min(1,h/w),ca:this.cores[0],cb:this.cores[0]};if(s.tipo==='unico'){o.g=s.g;o.orbita=az;}else if(s.tipo==='colecao'){o.g=0;o.orbita=az;}else{o.g=s.g+az;}o.turma=this.turma(s,'giro',9,9);if(o.turma&&s.tipo==='unico'){o.g=s.g+az;o.orbita=undefined;}this.pintar(s,o);return;}
    if(this.modo==='linha'&&this.palco){let x=this.tempo,b=null;for(b of this.blocos){if(x<b.seg)break;x-=b.seg;}if(!b)return;x=Math.min(x,b.seg);const ant=this.blocos[this.blocos.indexOf(b)-1];
      if(this.tocando&&!this.preso()){const k=Math.exp(-dt*5);this.dg*=k;this.dt*=k;}
      const o=this.encenar(b.cena,x,b.seg,this.palco);o.turma=this.turma(this.palco,b.cena==='fim'?'giro':b.cena,x,b.seg,!!ant&&['impressao','montagem','explode'].includes(ant.cena));if(this.fixo&&b.cena!=='detalhes'&&b.cena!=='surge'&&(b.cena==='explode'||NOVAS[b.cena]?.titulo!==false)){o.t=.24;o.esc=b.cena==='montagem'?.8:b.cena==='fim'?.74:.88;o.px=o.py=0;}o.g+=this.palco.g+this.dg;if(this.palco.tipo==='colecao'){o.orbita=o.g;o.g=0;} /* a mesa gira inteira, como no vídeo */o.t+=this.dt;o.E=this.forcaDe(b.cena,x,b.seg);o.seg=this.tempo;if(o.E&&!this.fixo&&this.palco.alt<.5&&b.cena!=='detalhes')o.t+=.35;this.pintar(this.palco,o);return;}
    const s=this.solta;if(!s)return;this.dg=this.dt=0;
    if(!this.preso()){const n=Math.ceil(dt/.012)||1,p=dt/n;for(let i=0;i<n;i++){this.vel+=((this.alvo-this.g)*34-this.vel*7.5)*p;this.g+=this.vel*p;}}
    if(this.corte<5){this.corte+=dt*s.alt*2/1.15;if(this.corte>s.alt+.05)this.corte=FORA;}
    if(this.troca>-5){this.troca+=dt*s.alt*2/.5;if(this.troca>s.alt+.05){this.troca=-FORA;this.ca=this.cb;}}
    this.vEsc+=((1-this.esc)*150-this.vEsc*13)*dt;this.esc+=this.vEsc*dt;
    this.pintar(s,{turma:this.corte>5&&!this.semTurma?this.turma(s,'giro',9,9):null,g:this.g+(this.calmo()||this.preso()?0:.05*Math.sin(performance.now()/1400)),t:this.t,esc:this.esc*.92,corte:this.corte,troca:this.troca,ca:this.ca,cb:this.cb,frente:this.alvo,E:this.mov&&!this.calmo()&&this.corte>5&&!this.fotoOn?this.mov.forca:0,seg:performance.now()/1000});}
}
