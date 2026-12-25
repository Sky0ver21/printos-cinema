// Visor 3D da Montagem: WebGL2 puro, várias peças, desenha só quando algo muda.
// Matrizes em lista de 16 por linhas (translação em 3, 7, 11), como no contrato.
export const V={
  soma:(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k],sub:(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],vezes:(a,k)=>[a[0]*k,a[1]*k,a[2]*k],
  dot:(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cruz:(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],
  tam:a=>Math.hypot(a[0],a[1],a[2]),norm(a){const l=Math.hypot(a[0],a[1],a[2])||1;return[a[0]/l,a[1]/l,a[2]/l]},
  base(n){const a=Math.abs(n[2])>.9?[1,0,0]:[0,0,1],u=V.norm(V.cruz(a,n));return[u,V.cruz(n,u)]}};
export const M={
  id:()=>[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],
  mult(a,b){const r=new Array(16);for(let i=0;i<4;i++)for(let j=0;j<4;j++)r[i*4+j]=a[i*4]*b[j]+a[i*4+1]*b[4+j]+a[i*4+2]*b[8+j]+a[i*4+3]*b[12+j];return r},
  trans:t=>[1,0,0,t[0],0,1,0,t[1],0,0,1,t[2],0,0,0,1],
  inv(m){const t=[m[3],m[7],m[11]];// rígida
    return[m[0],m[4],m[8],-(m[0]*t[0]+m[4]*t[1]+m[8]*t[2]),m[1],m[5],m[9],-(m[1]*t[0]+m[5]*t[1]+m[9]*t[2]),m[2],m[6],m[10],-(m[2]*t[0]+m[6]*t[1]+m[10]*t[2]),0,0,0,1]},
  ponto:(m,p)=>[m[0]*p[0]+m[1]*p[1]+m[2]*p[2]+m[3],m[4]*p[0]+m[5]*p[1]+m[6]*p[2]+m[7],m[8]*p[0]+m[9]*p[1]+m[10]*p[2]+m[11]],
  dir:(m,n)=>[m[0]*n[0]+m[1]*n[1]+m[2]*n[2],m[4]*n[0]+m[5]*n[1]+m[6]*n[2],m[8]*n[0]+m[9]*n[1]+m[10]*n[2]],
  deQuat([x,y,z,w]){return[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w),0,2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w),0,2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y),0,0,0,0,1]},
  quat(m){const t=m[0]+m[5]+m[10];let x,y,z,w,s;if(t>0){s=.5/Math.sqrt(t+1);w=.25/s;x=(m[9]-m[6])*s;y=(m[2]-m[8])*s;z=(m[4]-m[1])*s}
    else if(m[0]>m[5]&&m[0]>m[10]){s=2*Math.sqrt(1+m[0]-m[5]-m[10]);w=(m[9]-m[6])/s;x=.25*s;y=(m[1]+m[4])/s;z=(m[2]+m[8])/s}
    else if(m[5]>m[10]){s=2*Math.sqrt(1+m[5]-m[0]-m[10]);w=(m[2]-m[8])/s;x=(m[1]+m[4])/s;y=.25*s;z=(m[6]+m[9])/s}
    else{s=2*Math.sqrt(1+m[10]-m[0]-m[5]);w=(m[4]-m[1])/s;x=(m[2]+m[8])/s;y=(m[6]+m[9])/s;z=.25*s}
    const l=Math.hypot(x,y,z,w)||1;return[x/l,y/l,z/l,w/l]},
  // gira t (0..1, pode passar de 1) do caminho da identidade até q
  parteQuat(q,t){let[x,y,z,w]=q;if(w<0){x=-x;y=-y;z=-z;w=-w}const s=Math.hypot(x,y,z);if(s<1e-7)return[0,0,0,1];const a=Math.atan2(s,w)*t,k=Math.sin(a)/s;return[x*k,y*k,z*k,Math.cos(a)]},
  eixo(e,g,c=[0,0,0]){const a=g*Math.PI/360,s=Math.sin(a),n=V.norm(e),r=M.deQuat([n[0]*s,n[1]*s,n[2]*s,Math.cos(a)]);return M.mult(M.trans(c),M.mult(r,M.trans(V.vezes(c,-1))))},
  // normaliza a rotação, para muitos giros seguidos não entortarem a peça
  limpa(m){const r=M.deQuat(M.quat(m));r[3]=m[3];r[7]=m[7];r[11]=m[11];return r.map(x=>Math.abs(x)<1e-9?0:x)},
  // base (u,v,n) com escala e origem p
  marco(p,u,v,n,su,sv,sn){return[u[0]*su,v[0]*sv,n[0]*sn,p[0],u[1]*su,v[1]*sv,n[1]*sn,p[1],u[2]*su,v[2]*sv,n[2]*sn,p[2],0,0,0,1]}};
export const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);
const LUZ=V.norm([-.5,-.62,1]);
const VS=`#version 300 es
layout(location=0) in vec3 p;layout(location=1) in vec3 n;layout(location=3) in vec4 k;uniform mat4 vp,m,lz;out vec3 N,P,L;out vec4 S;flat out vec4 K;out float h;
void main(){L=p;K=k;vec4 w=m*vec4(p,1);P=w.xyz;N=mat3(m)*n;h=p.z;S=lz*vec4(P+normalize(N)*.12,1);gl_Position=vp*w;}`;
const FS=`#version 300 es
precision highp float;precision highp sampler2DShadow;in vec3 N,P,L;in vec4 S;flat in vec4 K;in float h;uniform float arq;uniform vec3 corb;uniform int acab;uniform vec3 cor,cor2,olho,luz,faixa;uniform float sel,som,alfa,brilho;uniform sampler2DShadow sm;out vec4 o;
float sombra(){vec3 q=S.xyz*.5+.5;if(som<.5||q.x<0.||q.y<0.||q.x>1.||q.y>1.)return 1.;float s=0.;for(int i=-1;i<2;i++)for(int j=-1;j<2;j++)s+=texture(sm,vec3(q.xy+vec2(i,j)*1.3/1536.,q.z-.0022));return s/9.;}
float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float ru(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
void main(){vec3 n=normalize(N),v=normalize(olho-P);if(dot(n,v)<0.)n=-n;float zc=floor(P.z/faixa.z)*faixa.z;vec3 c=pow(faixa.y>.5&&zc>faixa.x?cor2:mix(cor,K.rgb,K.a*arq),vec3(2.2));
vec3 cb=pow(corb,vec3(2.2));float ks=.22,kr=.16,kd=1.,ke=0.;
if(acab==1){ks=.02;kr=.05;}else if(acab==2){ks=.55;kr=.45;}else if(acab==3){ks=.8;kr=.3;kd=.62;}else if(acab==4){ks=.5;kr=.5;}else if(acab==5)ke=.55;
else if(acab==6){float q=ru(L*2.1)*.6+ru(L*4.7)*.4;c=mix(c,cb,smoothstep(.6,.67,q));ks=.06;}
else if(acab==7){float q=length(L.xy*vec2(1.,.22)+ru(L*vec3(.12,.12,.05))*9.);c*=.62+.38*smoothstep(-.7,.8,sin(q*2.3+ru(L*.8)*2.));ks=.03;}
else if(acab==8)c=mix(c,cb,smoothstep(-.22,.22,dot(n,normalize(vec3(.9,-.35,0.)))));
float s=sombra(),k=max(dot(n,luz),0.)*s,f=max(dot(n,normalize(vec3(.9,-.3,.25))),0.),b=.5+.5*n.z;
float e=pow(max(dot(n,normalize(luz+v)),0.),42.)*s,r=pow(1.-max(dot(n,v),0.),3.);
float cam=1.-.035*(.5+.5*sin(h*31.4))*(1.-abs(n.z))*smoothstep(.35,.08,fwidth(h));
vec3 x=c*(.16+.2*b+.98*k+.26*f)*cam*kd+mix(vec3(1.,.94,.86),c*1.6,acab==3||acab==2?.55:0.)*e*ks+vec3(1.,.78,.52)*r*kr*(acab==2?.6:1.)+c*ke;
if(acab==2||acab==3){vec3 q=reflect(-v,n);float w=acab==3?1.:.6;x+=c*w*(pow(max(0.,1.-abs(q.z-.25)*1.6),4.)*.85+pow(max(0.,1.-abs(q.x+.55)*2.2),3.)*.5)+vec3(1.,.95,.88)*w*pow(max(dot(q,luz),0.),acab==3?9.:4.)*.16;}
// cromado: reflete um estúdio com horizonte escuro, uma luz larga em cima e duas faixas dos lados
if(acab==9){vec3 q=reflect(-v,n);float z=q.z,l=.14+.5*smoothstep(.02,-.55,z)+1.25*smoothstep(.22,.34,z)*smoothstep(1.05,.62,z)+.42*smoothstep(.8,1.,z)+1.3*smoothstep(.2,.1,abs(q.x+.5))*smoothstep(-.5,.1,z)+.7*smoothstep(.12,.05,abs(q.x-.72));l*=.5+.62*smoothstep(-.35,.75,sin(dot(P,vec3(.05,-.034,.03))+q.x*2.2+q.z));x=c*l*(.62+.38*s)*cam+mix(vec3(1.),c,.4)*(.9*pow(max(dot(q,luz),0.),60.)*s+.3*r);}

x+=vec3(1.,.62,.28)*sel*(r*.9+.05)+c*brilho+vec3(1.,.6,.25)*faixa.y*smoothstep(faixa.z*2.6,0.,abs(P.z-faixa.x))*.9;o=vec4(pow(x/(1.+.2*x),vec3(1./2.2))*alfa,alfa);}`;
const VC=`#version 300 es
layout(location=0) in vec3 p;uniform mat4 vp,m;out vec2 q;void main(){vec4 w=m*vec4(p,1);q=p.xy;gl_Position=vp*w;}`;
const FC=`#version 300 es
precision highp float;precision highp sampler2DShadow;in vec2 q;uniform mat4 lz;uniform float raio,abaixo,passo;uniform sampler2DShadow sm;uniform vec2 centro;out vec4 o;
float g(vec2 p,float s){vec2 a=abs(fract(p/s-.5)-.5)/fwidth(p/s);return 1.-min(min(a.x,a.y),1.);}
void main(){float d=length(q-centro)/raio;float fim=smoothstep(1.,.25,d);vec4 S=lz*vec4(q,0.,1);vec3 t=S.xyz*.5+.5;float s=0.;for(int i=-2;i<3;i++)for(int j=-2;j<3;j++)s+=texture(sm,vec3(t.xy+vec2(i,j)*1.8/1536.,t.z-.001));s=1.-s/25.;
float a=(g(q,passo)*.10+g(q,passo*5.)*.16)*fim*abaixo;float k=s*.6*fim*abaixo;vec3 c=vec3(.89,.68,.45);o=vec4(c*a*(1.-k),a+k*(1.-a));}`;
const VM=`#version 300 es
layout(location=0) in vec3 p;layout(location=1) in vec3 n;uniform mat4 vp,m;out vec3 N,W;void main(){vec4 w=m*vec4(p,1);W=w.xyz;N=n;gl_Position=vp*w;}`;
const FM=`#version 300 es
precision highp float;in vec3 N,W;uniform vec4 cor;uniform float t,onda;uniform vec3 olho;out vec4 o;
void main(){float a=cor.a;vec3 c=cor.rgb;if(onda>.5){float w=.5+.5*sin((W.x+W.y+W.z)*1.1-t*5.);a*=.72+.28*w;}else c*=.72+.28*abs(N.z)+.18*N.x;o=vec4(c*a,a);}`;
const VD=`#version 300 es
layout(location=0) in vec3 p;layout(location=1) in vec3 n;layout(location=2) in vec2 q;uniform mat4 vp;uniform float raio;out vec2 u;out vec3 N;void main(){u=q;N=n;gl_Position=vp*vec4(p+n*raio,1);}`,FD=`#version 300 es
precision highp float;in vec2 u;in vec3 N;uniform sampler2D sm;uniform vec4 cor;uniform vec3 luz;uniform float som;out vec4 o;void main(){float a=smoothstep(.35,.65,texture(sm,u).a);if(a<.02)discard;vec3 c=pow(cor.rgb,vec3(2.2))*(.35+.95*max(dot(normalize(N),luz),0.))*som;a*=cor.a;o=vec4(pow(c/(1.+.2*c),vec3(1./2.2))*a,a);}`;
const ACAB=['padrao','fosco','seda','metalico','translucido','brilha','marmore','madeira','bicolor','cromado'];
const ZS=`#version 300 es
layout(location=0) in vec3 p;uniform mat4 vp,m;void main(){gl_Position=vp*m*vec4(p,1);}`,ZF=`#version 300 es
precision mediump float;void main(){}`;
const UNI=['arq','corb','acab','cor2','faixa','vp','m','lz','cor','olho','luz','sel','som','alfa','brilho','sm','raio','abaixo','passo','centro','t','onda'];

const LADO=globalThis.PrintOSLeve?768:1536; // lado do mapa de sombra
export class Visor{
  constructor(cv){this.cv=cv;this.modelos=new Map();this.itens=new Map();this.marcas=[];this.brilhos=new Map();this.mapas=new Map();this.mapaA=0;this.tarefas=new Set();
    this.cam={g:-.62,t:.5,d:260,c:[0,0,20]};this.alvo={g:-.62,t:.5,d:260,c:[0,0,20]};this.sujo=this.sombraSuja=true;this.tempo=0;
    const gl=this.gl=cv.getContext('webgl2',{alpha:true,antialias:true,premultipliedAlpha:true,powerPreference:'high-performance'});if(!gl)throw new Error('Este navegador não abre o 3D (WebGL2).');
    this.pp=this.prog(VS,FS);this.pc=this.prog(VC,FC);this.pm=this.prog(VM,FM);this.pz=this.prog(ZS,ZF);this.pd=this.prog(VD,FD);
    this.chao=this.malhaPeq([-1,-1,0,1,-1,0,1,1,0,-1,-1,0,1,1,0,-1,1,0]);this.formas={cilindro:this.malhaPeq(...cilindro()),anel:this.malhaPeq(...anel()),caixa:this.malhaPeq(...caixa())};
    this.tx=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,this.tx);gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,LADO,LADO);
    for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
    this.fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,this.fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,this.tx,0);gl.drawBuffers([gl.NONE]);gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    this.lz=M.id();this.antes=null;this.depois=null;this.ult=performance.now();new ResizeObserver(()=>this.sujo=true).observe(cv);
    cv.addEventListener('webglcontextlost',e=>{e.preventDefault();this.perdido=true;this.aoPerder?.()});
    const q=a=>{requestAnimationFrame(q);const dt=Math.min(.05,Math.max(0,(a-this.ult)/1000));this.ult=a;if(!this.perdido)this.passo(dt)};requestAnimationFrame(q)}
  prog(v,f){const gl=this.gl,p=gl.createProgram();for(const[a,s]of[[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){const h=gl.createShader(a);gl.shaderSource(h,s);gl.compileShader(h);if(!gl.getShaderParameter(h,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(h));gl.attachShader(p,h)}
    gl.linkProgram(p);const u={};for(const k of UNI)u[k]=gl.getUniformLocation(p,k);return{p,u}}
  malhaPeq(v,n){const gl=this.gl,vao=gl.createVertexArray();gl.bindVertexArray(vao);const bufs=[];[v,n].forEach((d,i)=>{if(!d)return;const b=gl.createBuffer();bufs.push(b);gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(d),gl.STATIC_DRAW);gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,0,0)});gl.bindVertexArray(null);return{vao,n:v.length/3,bufs}}
  // malha = resultado de geo.preparar: v (vértices soldados), t (índices)
  carregar(id,malha){if(this.modelos.has(id))return this.modelos.get(id);const gl=this.gl,{v,t}=malha,nt=t.length/3,buf=new ArrayBuffer(nt*48),f=new Float32Array(buf),b=new Int8Array(buf);
    const mn=[1/0,1/0,1/0],mx=[-1/0,-1/0,-1/0];
    for(let i=0;i<nt;i++){const a=t[i*3]*3,c=t[i*3+1]*3,d=t[i*3+2]*3,ax=v[a],ay=v[a+1],az=v[a+2],ux=v[c]-ax,uy=v[c+1]-ay,uz=v[c+2]-az,wx=v[d]-ax,wy=v[d+1]-ay,wz=v[d+2]-az;
      let x=uy*wz-uz*wy,y=uz*wx-ux*wz,z=ux*wy-uy*wx;const l=127/(Math.hypot(x,y,z)||1);x*=l;y*=l;z*=l;
      for(let j=0;j<3;j++){const s=t[i*3+j]*3,o=(i*3+j)*4;for(let e=0;e<3;e++){const q=v[s+e];f[o+e]=q;if(q<mn[e])mn[e]=q;if(q>mx[e])mx[e]=q}const k=o*4+12;b[k]=x;b[k+1]=y;b[k+2]=z}}
    const vao=gl.createVertexArray(),bf=gl.createBuffer();gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,bf);gl.bufferData(gl.ARRAY_BUFFER,buf,gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,16,0);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,3,gl.BYTE,true,16,12);
    let bk=null;if(malha.pal){const q=new Uint8Array(nt*12),ps=malha.pal.map(h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)));for(let i=0;i<nt;i++){const c=ps[malha.ci[i]-1];if(c)for(let j=0;j<3;j++)q.set([...c,255],i*12+j*4)}bk=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,bk);gl.bufferData(gl.ARRAY_BUFFER,q,gl.STATIC_DRAW);gl.enableVertexAttribArray(3);gl.vertexAttribPointer(3,4,gl.UNSIGNED_BYTE,true,0,0)}gl.bindVertexArray(null);
    const c=mn.map((a,i)=>(a+mx[i])/2),m={malha,vao,bf,bk,n:nt*3,min:mn,max:mx,centro:c,raio:V.tam(V.sub(mx,c))||1};this.modelos.set(id,m);this.sujo=true;return m}
  soltar(id){const m=this.modelos.get(id);if(!m)return;for(const x of this.mapas.get(id)||[]){for(const b of x.m.bufs)this.gl.deleteBuffer(b);this.gl.deleteVertexArray(x.m.vao)}this.mapas.delete(id);this.gl.deleteBuffer(m.bf);if(m.bk)this.gl.deleteBuffer(m.bk);this.gl.deleteVertexArray(m.vao);this.modelos.delete(id)}
  por(uid,o){const i=this.itens.get(uid)||{uid,mat:M.id(),cor:[1,1,1],sel:0,selAlvo:0,alfa:1,brilho:0,onda:1};Object.assign(i,o);this.itens.set(uid,i);this.sujo=this.sombraSuja=true;return i}
  // a cor nova sobe pela peça, camada por camada; atraso em segundos para pintar várias em cascata
  tingir(uid,cor,atraso=0){const i=this.itens.get(uid);if(!i)return;if(this.seco){i.cor=cor;i.onda=1}else{i.corDe=i.cor;i.cor=cor;i.onda=-atraso/.85-.001}this.sujo=true}
  tirar(uid){this.itens.delete(uid);for(const[k,b]of this.brilhos)if(b.uid===uid)this.apagarBrilho(k);this.sujo=this.sombraSuja=true}
  // acende uma face: chave única por papel ("mouse", "A", "B")
  brilhar(chave,uid,tris,cor){const a=this.brilhos.get(chave);if(a&&a.uid===uid&&a.tris===tris)return;if(a)this.apagarBrilho(chave);const it=this.itens.get(uid);if(!it)return;
    const{v,t}=this.modelos.get(it.modelo).malha,d=new Float32Array(tris.length*9);let k=0;for(const i of tris)for(let j=0;j<3;j++){const s=t[i*3+j]*3;d[k++]=v[s];d[k++]=v[s+1];d[k++]=v[s+2]}
    this.brilhos.set(chave,{uid,tris,cor:rgb(cor),a:0,alvo:1,m:this.malhaPeq(d)});this.sujo=true}
  apagarBrilho(chave){const b=this.brilhos.get(chave);if(!b)return;this.brilhos.delete(chave);b.alvo=0;this.brilhos.set(Symbol(),b);this.sujo=true}
  // mapa de superfícies de um modelo: cada grupo de triângulos com a sua cor
  mapear(id,partes){const mo=this.modelos.get(id);if(!mo||this.mapas.has(id))return;const{v,t,n}=mo.malha;
    this.mapas.set(id,partes.filter(p=>p.tris.length).map(({tris,cor})=>{const d=new Float32Array(tris.length*9),q=new Float32Array(tris.length*9);let k=0;for(const i of tris)for(let j=0;j<3;j++){const s=t[i*3+j]*3;for(let e=0;e<3;e++){q[k]=n[i*3+e];d[k++]=v[s+e]}}return{cor:rgb(cor),m:this.malhaPeq(d,q)}}));this.sujo=true}
  // tarefa(dt) devolve true enquanto precisa continuar
  tarefa(f){this.tarefas.add(f);return()=>this.tarefas.delete(f)}
  eixos(){const c=this.cam,a=Math.cos(c.t),f=[-Math.sin(c.g)*a*-1,-Math.cos(c.g)*a,Math.sin(c.t)];// f aponta do alvo para a câmera
    const r=V.norm(V.cruz([0,0,1],f)),u=V.cruz(f,r);return{f,r,u,olho:V.soma(c.c,f,c.d)}}
  matrizes(){const{f,r,u,olho}=this.eixos(),w=this.cv.clientWidth||1,h=this.cv.clientHeight||1,k=3.6*Math.min(1,w/h*1.15);
    const vi=[...r,-V.dot(r,olho),...u,-V.dot(u,olho),...f,-V.dot(f,olho),0,0,0,1],n=Math.max(.5,this.cam.d*.03),z=this.cam.d*4+3000;
    this.k=k;this.olho=olho;this.vp=M.mult([k*h/w,0,-(this.desvio||0),0,0,k,-(this.desvioY||0),0,0,0,-(z+n)/(z-n),-2*z*n/(z-n),0,0,-1,0],vi)}
  raio(x,y){this.matrizes();const w=this.cv.clientWidth,h=this.cv.clientHeight,{f,r,u,olho}=this.eixos(),a=(x/w*2-1-(this.desvio||0))*w/h/this.k,b=(1-y/h*2-(this.desvioY||0))/this.k;return{o:olho,d:V.norm(V.soma(V.soma(V.vezes(f,-1),r,a),u,b))}}
  projetar(p){const m=this.vp,w=m[12]*p[0]+m[13]*p[1]+m[14]*p[2]+m[15];return{x:((m[0]*p[0]+m[1]*p[1]+m[2]*p[2]+m[3])/w*.5+.5)*this.cv.clientWidth,y:(.5-(m[4]*p[0]+m[5]*p[1]+m[6]*p[2]+m[7])/w*.5)*this.cv.clientHeight,atras:w<=0}}
  // tamanho em mm de um pixel na distância do ponto p
  mmPorPx(p){return V.tam(V.sub(p,this.olho))*2/this.k/this.cv.clientHeight}
  pegar(x,y,clicar){const{o,d}=this.raio(x,y);let m=null;for(const it of this.itens.values()){if(it.oculto||it.fantasma)continue;const mo=this.modelos.get(it.modelo),c=M.ponto(it.mat,mo.centro),l=V.sub(c,o),s=V.dot(l,d);if(V.dot(l,l)-s*s>mo.raio*mo.raio)continue;
      const i=M.inv(it.mat),h=clicar(mo.malha,M.ponto(i,o),M.dir(i,d));if(h&&(!m||h.dist<m.dist))m={...h,uid:it.uid}}return m}
  limites(uids){const mn=[1/0,1/0,1/0],mx=[-1/0,-1/0,-1/0];for(const it of this.itens.values()){if(it.oculto||uids&&!uids.includes(it.uid))continue;const c=this.cantos(it.modelo,it.base||it.mat);for(let e=0;e<3;e++){mn[e]=Math.min(mn[e],c.min[e]);mx[e]=Math.max(mx[e],c.max[e])}}return mn[0]===1/0?null:{min:mn,max:mx}}
  cantos(id,mat){const m=this.modelos.get(id),mn=[1/0,1/0,1/0],mx=[-1/0,-1/0,-1/0];for(let i=0;i<8;i++){const p=M.ponto(mat,[i&1?m.max[0]:m.min[0],i&2?m.max[1]:m.min[1],i&4?m.max[2]:m.min[2]]);for(let e=0;e<3;e++){mn[e]=Math.min(mn[e],p[e]);mx[e]=Math.max(mx[e],p[e])}}return{min:mn,max:mx}}
  enquadrar(uids,folga=1.08){const b=this.limites(uids);if(!b)return;const c=b.min.map((a,i)=>(a+b.max[i])/2),r=Math.max(12,V.tam(V.sub(b.max,c)));this.alvo.c=c;const w=this.cv.clientWidth*(1-Math.abs(this.desvioAlvo||0))/(this.cv.clientHeight||1);this.matrizes();folga/=1-Math.abs(this.desvioYAlvo||0);this.alvo.d=r*this.k*folga/Math.min(1,w)*1.02}
  passo(dt){let vivo=false;for(const f of[...this.tarefas]){if(f(dt)===false)this.tarefas.delete(f);else vivo=true}
    const c=this.cam,a=this.alvo,s=this.seco?1:1-Math.exp(-dt*11);const ds=(this.desvioAlvo||0)-(this.desvio||0);if(Math.abs(ds)>1e-4){this.desvio=(this.desvio||0)+ds*s;this.sujo=true}const dy=(this.desvioYAlvo||0)-(this.desvioY||0);if(Math.abs(dy)>1e-4){this.desvioY=(this.desvioY||0)+dy*s;this.sujo=true}let dif=Math.abs(a.g-c.g)+Math.abs(a.t-c.t)+Math.abs(a.d-c.d)/c.d+V.tam(V.sub(a.c,c.c))/c.d;
    if(dif>1e-4){c.g+=(a.g-c.g)*s;c.t+=(a.t-c.t)*s;c.d+=(a.d-c.d)*s;c.c=c.c.map((x,i)=>x+(a.c[i]-x)*s);this.sujo=true}
    for(const i of this.itens.values()){if(i.onda<1){i.onda+=dt/.85;this.sujo=true}const d=i.selAlvo-i.sel;if(Math.abs(d)>.004){i.sel+=d*Math.min(1,dt*14);this.sujo=true}if(i.brilho>.004){i.brilho*=Math.exp(-dt*5);this.sujo=true}else i.brilho=0}
    for(const[k,b]of this.brilhos){const d=b.alvo-b.a;if(Math.abs(d)>.01)b.a+=d*Math.min(1,dt*16);else if(!b.alvo){for(const x of b.m.bufs)this.gl.deleteBuffer(x);this.gl.deleteVertexArray(b.m.vao);this.brilhos.delete(k)}this.sujo=true}
    this.tempo+=dt;if(this.sujo||vivo||this.brilhos.size&&!this.seco){this.sujo=false;this.desenhar();this.depois?.()}}
  sombras(){const gl=this.gl;let b=null;for(const it of this.itens.values())if(!it.oculto){const c=this.cantos(it.modelo,it.mat);b=b?{min:b.min.map((x,e)=>Math.min(x,c.min[e])),max:b.max.map((x,e)=>Math.max(x,c.max[e]))}:c}
    if(!b)b={min:[-1,-1,0],max:[1,1,1]};b.min[2]=Math.min(0,b.min[2]);const c=b.min.map((a,i)=>(a+b.max[i])/2),r=V.tam(V.sub(b.max,c))*1.05,[u,v]=V.base(LUZ);
    this.lz=[u[0]/r,u[1]/r,u[2]/r,-V.dot(u,c)/r,v[0]/r,v[1]/r,v[2]/r,-V.dot(v,c)/r,-LUZ[0]/r/2,-LUZ[1]/r/2,-LUZ[2]/r/2,V.dot(LUZ,c)/r/2,0,0,0,1];
    this.chaoC=[Math.round(c[0]/50)*50,Math.round(c[1]/50)*50];this.chaoR=Math.max(140,r*3.2);
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.fb);gl.viewport(0,0,LADO,LADO);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.clear(gl.DEPTH_BUFFER_BIT);gl.useProgram(this.pz.p);gl.uniformMatrix4fv(this.pz.u.vp,true,this.lz);
    for(const it of this.itens.values()){if(it.oculto||it.alfa<.5)continue;const m=this.modelos.get(it.modelo);gl.uniformMatrix4fv(this.pz.u.m,true,it.mat);gl.bindVertexArray(m.vao);gl.drawArrays(gl.TRIANGLES,0,m.n)}
    gl.bindFramebuffer(gl.FRAMEBUFFER,null)}
  peca(it,som){const gl=this.gl,u=this.pp.u,m=this.modelos.get(it.modelo);gl.uniformMatrix4fv(u.m,true,it.mat);gl.uniform3fv(u.cor,it.cor);if(it.onda<1){const c=this.cantos(it.modelo,it.mat),a=c.min[2],h=c.max[2]-a,k=Math.max(0,it.onda);gl.uniform3fv(u.cor2,it.corDe);gl.uniform3f(u.faixa,a+(h*1.06)*k-(it.onda<=0?1:0)*h,1,Math.max(.2,h/46))}else gl.uniform3f(u.faixa,0,0,1);gl.uniform1f(u.arq,it.arq&&m.bk?1:0);gl.vertexAttrib4f(3,0,0,0,0);gl.uniform1f(u.sel,it.sel);gl.uniform1f(u.alfa,it.alfa);gl.uniform1f(u.brilho,it.brilho);gl.uniform1f(u.som,som);gl.uniform1i(u.acab,Math.max(0,ACAB.indexOf(it.acab)));gl.uniform3fv(u.corb,it.corB||it.cor);gl.bindVertexArray(m.vao);gl.drawArrays(gl.TRIANGLES,0,m.n)}
  desenhar(){this.antes?.();const gl=this.gl,cv=this.cv,r=window.PrintOSNitidez?.()??Math.min(2,devicePixelRatio||1),w=Math.round(cv.clientWidth*r),h=Math.round(cv.clientHeight*r);if(!w||!h)return;if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}
    if(this.sombraSuja){this.sombraSuja=false;this.sombras()}
    this.matrizes();gl.viewport(0,0,w,h);gl.clearColor(0,0,0,0);gl.depthMask(true);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.tx);
    const p=this.pp;gl.useProgram(p.p);gl.uniformMatrix4fv(p.u.vp,true,this.vp);gl.uniformMatrix4fv(p.u.lz,true,this.lz);gl.uniform3fv(p.u.olho,this.olho);gl.uniform3fv(p.u.luz,LUZ);gl.disable(gl.BLEND);
    const claros=[];for(const it of this.itens.values())if(!it.oculto){if(it.alfa<.99||it.acab==='translucido')claros.push(it);else this.peca(it,1)}
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    if(this.itens.size||this.sempreChao){const c=this.pc,R=this.chaoR,o=this.chaoC;gl.useProgram(c.p);gl.uniformMatrix4fv(c.u.vp,true,this.vp);gl.uniformMatrix4fv(c.u.m,true,[R,0,0,o[0],0,R,0,o[1],0,0,1,-.03,0,0,0,1]);// q recebe p.xy: refaz em mm
      gl.uniformMatrix4fv(c.u.lz,true,M.mult(this.lz,[R,0,0,o[0],0,R,0,o[1],0,0,1,0,0,0,0,1]));gl.uniform1f(c.u.raio,1);gl.uniform2f(c.u.centro,0,0);gl.uniform1f(c.u.passo,10/R);gl.uniform1f(c.u.abaixo,this.olho[2]>0?1:.12);gl.depthMask(false);gl.bindVertexArray(this.chao.vao);gl.drawArrays(gl.TRIANGLES,0,6)}
    if(claros.length){gl.useProgram(p.p);gl.depthMask(false);for(const it of claros){const a=it.alfa;if(it.raioX){gl.disable(gl.DEPTH_TEST);it.alfa=a*it.raioX;this.peca(it,0);gl.enable(gl.DEPTH_TEST);it.alfa=a}if(it.acab==='translucido')it.alfa=a*.68;gl.depthMask(a>.99);this.peca(it,1);gl.depthMask(false);it.alfa=a}}
    if(this.letras)this.desenharLetras();
    const k=this.pm;gl.useProgram(k.p);gl.uniformMatrix4fv(k.u.vp,true,this.vp);gl.uniform1f(k.u.t,this.tempo);gl.depthMask(false);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(-2,-4);gl.uniform1f(k.u.onda,1);
    if(this.mapaA>.01){gl.uniform1f(k.u.onda,0);gl.polygonOffset(-1,-2);for(const it of this.itens.values()){const q=!it.oculto&&this.mapas.get(it.modelo);if(q)for(const x of q){gl.uniformMatrix4fv(k.u.m,true,it.mat);gl.uniform4f(k.u.cor,...x.cor,this.mapaA*.86);gl.bindVertexArray(x.m.vao);gl.drawArrays(gl.TRIANGLES,0,x.m.n)}}gl.polygonOffset(-2,-4);gl.uniform1f(k.u.onda,1)}
    for(const b of this.brilhos.values()){const it=this.itens.get(b.uid);if(!it||it.oculto)continue;gl.uniformMatrix4fv(k.u.m,true,it.mat);gl.uniform4f(k.u.cor,...b.cor,b.a*.72);gl.bindVertexArray(b.m.vao);gl.drawArrays(gl.TRIANGLES,0,b.m.n)}
    gl.uniform1f(k.u.onda,0);
    for(const m of this.marcas){const f=this.formas[m.forma];let mat=m.mat;if(m.uid){const it=this.itens.get(m.uid);if(!it||it.oculto)continue;mat=M.mult(it.mat,mat)}gl.uniformMatrix4fv(k.u.m,true,mat);gl.bindVertexArray(f.vao);
      if(m.raioX){gl.disable(gl.DEPTH_TEST);gl.uniform4f(k.u.cor,...m.cor,m.a*m.raioX);gl.drawArrays(gl.TRIANGLES,0,f.n);gl.enable(gl.DEPTH_TEST)}
      gl.depthMask(!!m.solido);gl.uniform4f(k.u.cor,...m.cor,m.a);gl.drawArrays(gl.TRIANGLES,0,f.n);gl.depthMask(false)}
    gl.disable(gl.POLYGON_OFFSET_FILL);gl.depthMask(true);gl.bindVertexArray(null)}
  // letras de prévia: uma malha fina com o texto como máscara, empilhada para dar espessura
  porLetras(o){const gl=this.gl,a=this.letras;if(a){for(const b of a.bufs)gl.deleteBuffer(b);gl.deleteVertexArray(a.vao);if(!o||o.tela)gl.deleteTexture(a.tx);this.letras=null}this.sujo=true;if(!o)return;
    const vao=gl.createVertexArray(),bufs=[];gl.bindVertexArray(vao);[[o.pos,3],[o.nor,3],[o.uv,2]].forEach(([d,k],i)=>{const b=gl.createBuffer();bufs.push(b);gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(d),gl.STATIC_DRAW);gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,k,gl.FLOAT,false,0,0)});gl.bindVertexArray(null);
    let tx=a?.tx;if(o.tela){tx=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tx);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,o.tela);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.generateMipmap(gl.TEXTURE_2D);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v)}
    this.letras={...o,vao,bufs,tx,n:o.pos.length/3}}
  desenharLetras(){const gl=this.gl,l=this.letras,p=this.pd;gl.useProgram(p.p);gl.uniformMatrix4fv(p.u.vp,true,this.vp);gl.uniform3fv(p.u.luz,LUZ);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,l.tx);gl.bindVertexArray(l.vao);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(-2,-4);
    if(l.raioX){gl.disable(gl.DEPTH_TEST);gl.uniform4f(p.u.cor,...l.cor,l.raioX);gl.uniform1f(p.u.som,1);gl.uniform1f(p.u.raio,0);gl.drawArrays(gl.TRIANGLES,0,l.n);gl.enable(gl.DEPTH_TEST)}
    const k=l.alto>0?14:1;gl.depthMask(l.alto>0);for(let i=0;i<k;i++){gl.uniform4f(p.u.cor,...l.cor,1);gl.uniform1f(p.u.som,i===k-1?1:.5);gl.uniform1f(p.u.raio,k>1?l.alto*i/(k-1):0);gl.drawArrays(gl.TRIANGLES,0,l.n)}gl.depthMask(false);gl.disable(gl.POLYGON_OFFSET_FILL);gl.bindTexture(gl.TEXTURE_2D,this.tx)}
  // foto da peça para a bandeja: devolve um canvas pronto
  miniatura(id,cor,lado=176){const gl=this.gl,m=this.modelos.get(id),n=lado*2,cx={...this.cam},vp=this.vp,ol=this.olho,cv=this.cv;
    const fb=gl.createFramebuffer(),rc=gl.createRenderbuffer(),rz=gl.createRenderbuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
    gl.bindRenderbuffer(gl.RENDERBUFFER,rc);gl.renderbufferStorage(gl.RENDERBUFFER,gl.RGBA8,n,n);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,rc);
    gl.bindRenderbuffer(gl.RENDERBUFFER,rz);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,n,n);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,rz);
    this.cv={clientWidth:1,clientHeight:1};this.cam={g:-.6,t:.62,d:m.raio*3.75,c:m.centro};this.matrizes();
    gl.viewport(0,0,n,n);gl.clearColor(0,0,0,0);gl.depthMask(true);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.BLEND);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    const p=this.pp;gl.useProgram(p.p);gl.uniformMatrix4fv(p.u.vp,true,this.vp);gl.uniformMatrix4fv(p.u.lz,true,this.lz);gl.uniform3fv(p.u.olho,this.olho);gl.uniform3fv(p.u.luz,LUZ);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.tx);
    this.peca({modelo:id,arq:true,mat:M.id(),cor:rgb(cor),sel:0,alfa:1,brilho:0,onda:1},0);const px=new Uint8ClampedArray(n*n*4);gl.readPixels(0,0,n,n,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(px.buffer));
    gl.bindVertexArray(null);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.deleteFramebuffer(fb);gl.deleteRenderbuffer(rc);gl.deleteRenderbuffer(rz);this.cv=cv;this.cam=cx;this.vp=vp;this.olho=ol;this.sujo=true;
    const a=document.createElement('canvas');a.width=a.height=n;a.getContext('2d').putImageData(new ImageData(px,n,n),0,0);const s=document.createElement('canvas');s.width=s.height=lado;const x=s.getContext('2d');x.imageSmoothingQuality='high';x.translate(0,lado);x.scale(1,-1);x.drawImage(a,0,0,lado,lado);return s}
}
function cilindro(k=40){const v=[],n=[];for(let i=0;i<k;i++){const a=i/k*2*Math.PI,b=(i+1)/k*2*Math.PI,A=[Math.cos(a),Math.sin(a)],B=[Math.cos(b),Math.sin(b)];
  const q=(...p)=>v.push(...p),m=(...p)=>n.push(...p);q(...A,0,...B,0,...B,1,...A,0,...B,1,...A,1);m(...A,0,...B,0,...B,0,...A,0,...B,0,...A,0);q(0,0,1,...A,1,...B,1,0,0,0,...B,0,...A,0);for(let j=0;j<6;j++)m(0,0,j<3?1:-1)}return[v,n]}
function anel(k=56,d=.8){const v=[],n=[];for(let i=0;i<k;i++){const a=i/k*2*Math.PI,b=(i+1)/k*2*Math.PI,A=[Math.cos(a),Math.sin(a)],B=[Math.cos(b),Math.sin(b)];v.push(A[0]*d,A[1]*d,0,...A,0,...B,0,A[0]*d,A[1]*d,0,...B,0,B[0]*d,B[1]*d,0);for(let j=0;j<6;j++)n.push(0,0,1)}return[v,n]}
function caixa(){const v=[],n=[];for(let e=0;e<3;e++)for(const s of[-1,1]){const a=(e+1)%3,b=(e+2)%3;for(const[i,j]of[[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]){const p=[0,0,0];p[e]=s;p[a]=i;p[b]=j;p[2]=(p[2]+1)/2;v.push(...p);const q=[0,0,0];q[e]=s;n.push(...q)}}return[v,n]}
