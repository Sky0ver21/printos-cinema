import{NOVAS}from'./cenas.js';import{lerSTL,Previa}from'./previa.js';
import{doArquivo,carretel,criarPaleta,normalizar,nomeDe}from'./cores.js';
import{escolherPecas}from'./escolha.js';
import{criarFoto}from'./foto.js';
const $=i=>document.getElementById(i),mq=matchMedia('(prefers-reduced-motion:reduce)'),calmo=()=>mq.matches;
const MOLA=getComputedStyle(document.documentElement).getPropertyValue('--mola').trim(),SAI='cubic-bezier(.2,.8,.2,1)';
const anima=(el,k,o)=>calmo()?el.animate([{opacity:.3},{opacity:1}],{duration:120}):el.animate(k,{easing:SAI,fill:'backwards',...o});
const num=n=>Number(n).toLocaleString('pt-BR'),lim=(x,a,b)=>Math.max(a,Math.min(b,x)),meio=x=>Math.round(x*2)/2,cria=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e;};
const ic=n=>`<svg aria-hidden="true"><use href="#i-${n}"/></svg>`,seg=s=>num(meio(s))+' s';
const FIM=3,MIN=1.5,MAXP=8;
const CENAS={impressao:['Impressão','Camada por camada'],montagem:['Montagem','As peças voam e encaixam'],impacto:['Impacto','Cai do alto e crava'],giro:['Giro','Uma volta completa'],detalhes:['Detalhes','De perto, em cortes'],cores:['Cores','Troca de filamento']},NA_WEB=!!window.CINEMA_WEB;if(NA_WEB)for(const[k,v]of Object.entries(NOVAS))CENAS[k]=[v.nome,v.texto]; // as cenas novas existem no gravador do navegador
const ENCAIXE=c=>c==='montagem'||!!NOVAS[c]?.encaixe;let som=null,somEscolhido=null;
const cores=['#C47F3A','#3FB8A8','#EFE7DC'];let vac=[null,{acabamento:'padrao',cor_b:null},{acabamento:'padrao',cor_b:null}],copias={n:1,cada:true};const MAXCOR=8,CONTAS=[1,3,6,10];let acab={acabamento:'padrao',cor_b:null}; // vac = acabamento de cada variação; acab: // o acabamento vale para a cor principal
const TEMAS={noite:'Noite',papel:'Papel',vibrante:'Vibrante',estudio:'Estúdio',fantasia:'Fantasia',futebol:'Futebol',corrida:'Corrida',neon:'Neon',espaco:'Espaço'};
const MOVS={clicker:'Clicker',vida:'Ganha vida',cobra:'Onda',danca:'Dança',pulo:'Pulo',passo:'Passo',boneco:'Boneco',levitar:'Levitar',gelatina:'Gelatina',torcao:'Torção',batida:'Batida'},FORCAS=[[.6,'Suave'],[1,'Normal'],[1.4,'Forte']];
let original=true,mov={on:false,tipo:null,forca:1}; // cores que vieram no 3MF e movimento da peça
// 'Ganha vida': bichos articulados. O tipo de bicho escolhido vale para a peça em que foi escolhido.
const BICHOS={cobra:['Cobra','uma cobra'],lagarto:['Tartaruga, lagarto ou dragão','um lagarto ou dragão'],peixe:['Peixe','um peixe'],polvo:['Polvo ou aranha','um polvo ou uma aranha'],boneco:['Boneco','um boneco']};let juntas=null,chaveV=null,vezV=0,imprimir='uma';
let pendentes=[]; // peças do projeto que não abriram agora (sem resposta): continuam guardadas
let doPedido=false;let midia=[],ativa=null,linha=[],sugestao=true,sel=null,vista=null,junto=true,separar=false,proj={nome:'',preco:''},passado=[];
let filme=null,lote=[],itens=[],relogio=0,sessao=0,ultimoQ=-1,feitosQ=0,focoCor=0,enviando=false,porQuadro=null,tempo=0,tocando=false,chaveK=0,previa,foto=null;
try{previa=new Previa($('gl'),calmo);}catch(e){console.error(e);previa={gl:null,malhas:new Map(),guardar(){},esquecer(){},soltar(){},soltarCenario(){},cenario(){},frente(){},cor(){},paleta(){},pulso(){},foto(){},acabar(){},iluminar(){},ang:{},grausAtual:()=>0};}

async function api(u,o){let r;try{r=await fetch(u,o);}catch{throw new Error('O estúdio não respondeu. Recarregue a página.');}
  let j=null;try{j=await r.json();}catch{}
  if(!r.ok||j?.ok===false){const e=new Error(j?.mensagem||j?.erro||`Algo falhou, erro ${r.status}.`);e.status=r.status;throw e;}return j;}
const mandar=(u,m,d)=>api(u,{method:m,headers:{'Content-Type':'application/json'},body:JSON.stringify(d)});
let relAviso=0;function avisar(t){clearTimeout(relAviso);$('aviso').textContent=t||'';if(t){anima($('aviso'),[{transform:'translateY(-14px)',opacity:0},{transform:'none',opacity:1}],{duration:600,easing:MOLA});relAviso=setTimeout(()=>avisar(''),9000);}}
let relRec=0;function recado(t,acao,f,ms=6000){clearTimeout(relRec);const r=$('recado');r.textContent=t||'';if(!t)return;if(acao){const b=cria('button','',acao);b.type='button';b.onclick=()=>{recado('');f();};r.append(b);}anima(r,[{transform:'translateY(-14px)',opacity:0},{transform:'none',opacity:1}],{duration:600,easing:MOLA});relRec=setTimeout(()=>recado(''),ms);}
if(previa.gl===null)avisar('Este navegador está sem WebGL2: a prévia 3D não aparece, mas a gravação funciona.');
const est=()=>document.body.dataset.estado,editando=()=>est()==='previa'||est()==='vazio';

/* ---------- estados ---------- */
function estado(e){if(e==='gravando'||e==='pronto')foto?.sair();const b=document.body,mudou=est()!==e;b.dataset.estado=e;foto?.pinta();previa.ativo=e==='previa'||(e==='gravando'&&ultimoQ<0);
  $('campos').disabled=e==='gravando';$('tempo').classList.toggle('travada',e==='gravando'||e==='pronto');botaoGravar();
  for(const[p,s]of[['pGrava','gravando'],['pPronto','pronto']]){const el=$(p),on=s===e;if(on&&!el.classList.contains('on')){el.classList.add('on');[...el.children].forEach((c,i)=>anima(c,[{transform:'translateX(28px)',opacity:0},{transform:'none',opacity:1}],{duration:750,easing:MOLA,delay:80+i*50}));}else if(!on)el.classList.remove('on');}
  if(e!=='pronto')$('video').pause();if(e!=='gravando')$('quadros').classList.remove('on');if(editando())vista=null;
  if(mudou&&e!=='gravando')anima($('moldura'),[{transform:'scale(.955)'},{transform:'none'}],{duration:800,easing:MOLA});if(mudou&&(e==='gravando'||e==='pronto')&&scrollY>40)scrollTo({top:0,behavior:calmo()?'auto':'smooth'});desenhar();}
function botaoGravar(){const g=est()==='gravando',n=planejar().length;if(foto?.on&&!g){$('gravar').disabled=foto.ocupada||!midia.some(m=>m.pronta);$('gravarTxt').textContent=foto.ocupada?'Tirando foto':'Tirar foto';$('estima').textContent='';return;}$('gravar').disabled=g||enviando||!midia.some(m=>m.pronta);$('gravarTxt').textContent=g?'Criando':n>1?`Criar ${n} vídeos`:'Criar vídeo';
  const s=planejar().reduce((a,p)=>a+p.seg*30,0)*(porQuadro||0);$('estima').textContent=porQuadro&&s&&editando()?`Cerca de ${s<90?Math.max(10,Math.round(s/10)*10)+' s':Math.round(s/60)+' min'} para gravar`:'';}

/* ---------- letreiro ---------- */
function letras(el,txt,vago,tudo){const antes=tudo?'':el.dataset.t||'';if(!tudo&&antes===txt&&el.classList.contains('vago')===!!vago)return;
  let ig=0;while(ig<antes.length&&antes[ig]===txt[ig])ig++;el.dataset.t=txt;el.classList.toggle('vago',!!vago);el.setAttribute('aria-label',txt);el.textContent='';let i=0,k=0;
  txt.split(/(\s+)/).forEach(p=>{if(!p)return;if(/^\s+$/.test(p)){el.append(' ');i+=p.length;return;}const w=cria('span','pal');w.ariaHidden=true;
    for(const c of p){const b=cria('b','',c);w.append(b);if(i>=ig){anima(b,[{transform:'translate(-.12em,.7em) rotate(14deg)',opacity:0},{opacity:1,offset:.3},{transform:'none',opacity:1}],{duration:700,easing:MOLA,delay:Math.min(k*30,500)});k++;}i+=c.length;}el.append(w);});}
const val=i=>$(i).value.trim();
function compor(tudo){letras($('tNome'),val('nome')||'Nome da peça',!val('nome'),tudo);for(const[a,b]of[['tFrase','frase'],['tPreco','preco'],['tContato','contato']])letras($(a),val(b),false,tudo);faixaTextos();}
const cadaUm=()=>midia.length>1&&!junto;
const donoTexto=()=>midia.length>1&&junto?proj:ativa||proj;
['nome','frase','preco','contato'].forEach(i=>$(i).addEventListener('input',()=>{if(i==='nome'||i==='preco')donoTexto()[i]=$(i).value;compor();salvar();}));
function porTextos(tudo){const d=donoTexto();$('nome').value=d.nome||'';$('preco').value=d.preco||'';compor(tudo);}

/* ---------- filamentos e tema ---------- */
const nomeDaCor=i=>i?`Cor ${i+1}`:'Cor principal';
/** Os carretéis: a cor principal, as variações e o botão de pôr mais uma. */
function rolos(){const R=$('rolos'),mais=cores.length<MAXCOR&&NA_WEB;if(R.children.length===cores.length+(mais?1:0)&&R.dataset.n==cores.length)return;R.dataset.n=cores.length;R.textContent='';
  cores.forEach((_,i)=>{const b=cria('button','rolo');b.type='button';b.innerHTML='<span></span>';b.append(cria('small','',i?`Cor ${i+1}`:'Principal'));b.onclick=()=>abrirGaveta(i);R.append(b);});
  if(mais){const b=cria('button','rolo mais');b.type='button';b.innerHTML='<span><svg viewBox="0 0 50 50" aria-hidden="true"><circle cx="25" cy="25" r="19"/><path d="M25 17v16M17 25h16"/></svg></span>';b.append(cria('small','','Mais uma'));b.setAttribute('aria-label','Pôr mais uma cor');b.onclick=()=>{const usa=new Set(cores.map(c=>c.toUpperCase()));cores.push(['#C8232C','#1E4FC2','#F2C200','#1F9D55','#F07AA8','#7A3FB8','#111111','#F2F2F0','#E8641B'].find(c=>!usa.has(c))||'#C8232C');vac.push({acabamento:'padrao',cor_b:null});pintar();salvar();abrirGaveta(cores.length-1);};R.append(b);}}
const palDe=m=>m?.tipo==='peca'?previa.malhas.get(m.id)?.pal||null:null,comCores=()=>palDe(ativa)||midia.map(palDe).find(Boolean)||null;
const podeBoneco=()=>!!ativa&&(ativa.tipo==='montagem'?ativa.pecas.length>1&&!!ativa.conexoes?.length:ativa.solidos>1&&ativa.solidos<=60&&!(midia.length>1&&junto));
const bichoCerto=()=>mov.bicho&&(!mov.de||mov.de===ativa?.id)?mov.bicho:juntas?.palpite?.confianca>=.6?juntas.palpite.tipo:null,bicho=()=>bichoCerto()||juntas?.palpite?.tipo||'cobra';
const movAgora=()=>mov.on&&mov.tipo?mov.tipo==='vida'?{tipo:'vida',bicho:bicho(),forca:mov.forca}:mov.tipo==='clicker'?clickDe(clique):{tipo:mov.tipo,forca:mov.forca}:null;
// Clicker: a tela descobre a peça que afunda; se não achar, ou errar, a pessoa aponta.
let clique=null,chaveQ='',vezQ=0;const semBotao=new Set();const temPartes=m=>!!m?.pronta&&!(midia.length>1&&junto)&&!semBotao.has(m.id)&&(m.tipo==='montagem'?m.pecas.length>1&&m.pecas.length<=60:(m.solidos??2)>1&&(m.solidos??2)<=120);
const clickDe=c=>c?.r?.botao&&c.r.eixo?{tipo:'clicker',forca:mov.forca,botao:c.r.botao,eixo:c.r.eixo,curso:c.r.curso}:null;
const apertaEm=m=>mov.aperta&&mov.aperta.de===m.id?mov.aperta.i:undefined;
function clickerDe(m,botao=apertaEm(m)){if(!temPartes(m)||!previa.clicker)return Promise.resolve(null);const mo=m.tipo==='montagem',op={nome:`${m.arq||''} ${m.nome||''}`.trim(),...(mo?{eixos:(m.conexoes||[]).map(c=>c.eixo).filter(Boolean)}:{}),...(botao!=null?{botao}:{})};return previa.clicker(mo?m.pecas.map(p=>({id:p.modelo,nome:p.nome||'',matriz:p.matriz})):[{id:m.id}],op).then(c=>{if(c&&c.n<2)semBotao.add(m.id);if(c?.de&&c.r?.botao)previa.marcarBotao(m.id,c.de,c.r.botao);return c;});}
async function acharBotao(){const m=ativa,k=temPartes(m)?`${m.tipo==='montagem'?JSON.stringify(m.pecas.map(p=>[p.modelo,p.matriz])):m.id}|${apertaEm(m)??''}`:'';if(k===chaveQ)return;chaveQ=k;const v=++vezQ,mesmo=clique?.de===m?.id;if(!mesmo)clique=null;let c=null;if(k)try{c=await clickerDe(m);}catch(e){console.warn(e);}
  if(v!==vezQ)return;clique=c&&c.n>1?{r:c.r,n:c.n,de:m.id,m}:null;if(!clique&&mov.tipo==='clicker'&&m?.pronta&&!midia.some(x=>!x.pronta||temPartes(x)))mov={on:false,tipo:null,forca:mov.forca};extras();}
const nomeParte=(c,i)=>c.m.tipo==='montagem'?c.m.pecas[i]?.nome||`Peça ${i+1}`:i?`Parte ${i+1}`:'Parte maior';
function clickTela(){const on=mov.on&&mov.tipo==='clicker'&&!!clique,B=$('movC'),T=$('clickTxt');B.hidden=T.hidden=!on;const c=clique,r=c?.r,achou=r?.confianca>=.5;$('movDica').textContent=achou&&!mov.on?'Achei um botão que afunda: teste o Clicker':on?somEscolhido?.id==='propria'?'O botão afunda no ritmo; com a sua música, o som do clique não entra':somEscolhido?.id==='nenhuma'?'O botão afunda sozinho, sem som':'O botão afunda e faz clique no ritmo da música':'A peça se mexe como um boneco';if(!on)return;
  const mm=r?.curso?.toLocaleString('pt-BR',{maximumFractionDigits:1}),nome=r?.botao?nomeParte(c,r.botao[0]):'';
  T.firstChild.textContent=mov.aperta?.de===c.de?`${nome} afunda ${mm} mm. `:achou?`Achei o botão: ${nome}, que afunda ${mm} mm. `:r?.desmontado?'Parece um clicker desmontado. ':r?.botao?`Talvez seja ${nome}. Confira no vídeo. `:'Não achei o botão. ';
  T.lastChild.textContent=r?.desmontado?'Encaixe as peças em Montar para o botão funcionar, ou escolha abaixo qual delas afunda.':r?.botao&&mov.aperta?.de!==c.de?'Se não for esta, escolha a certa:':'Escolha a peça que afunda:';
  const n=c.n,q=c.de+n;if(B.dataset.q!==q){B.dataset.q=q;B.textContent='';for(let i=0;i<n;i++){const b=cria('button','',nomeParte(c,i));b.type='button';b.role='radio';b.onclick=()=>{mov.aperta={de:c.de,i};mexeu();};B.append(b);}}[...B.children].forEach((b,i)=>b.setAttribute('aria-checked',!!r?.botao?.includes(i)));}
async function acharJuntas(){const m=ativa;if(!m?.pronta||!previa.reconhecer)return;const pode=m.tipo==='peca'&&(m.solidos??2)>1&&!(midia.length>1&&junto),k=pode?m.id:'';if(k===chaveV)return;chaveV=k;const v=++vezV;juntas=null;let r=null;if(pode)try{r=await previa.reconhecer(m.id,`${m.arq||''} ${m.nome||''}`);}catch(e){console.warn(e);}
  if(v!==vezV)return;juntas=r;if(r&&mov.tipo&&(mov.auto||mov.tipo==='cobra')&&mov.tipo!=='clicker')mov.tipo='vida';if(!r&&mov.tipo==='vida')mov={on:false,tipo:null,forca:mov.forca};extras();}
function vidaTela(){$('movB').hidden=$('vidaTxt').hidden=!(mov.on&&mov.tipo==='vida'&&juntas);if(!juntas)return;const p=juntas.palpite||{},c=bichoCerto();$('vidaTxt').firstChild.textContent=p.confianca>=.6?`Parece: ${p.nome||BICHOS[p.tipo]?.[0]}. É isso? `:`Achei ${juntas.juntas} juntas. Que bicho é este? `;$('vidaTxt').lastChild.textContent=p.porque||'';[...$('movB').children].forEach(b=>b.setAttribute('aria-checked',b.dataset.v===c));}
// Raio-x: mostra por dentro o que se mexe. Só pinta o que o reconhecimento já achou; nada é fatiado.
const TONS=['#8d8f98','#ff8a3d','#3fd0bd','#ffd166','#c792ea','#6aa9ff','#ff6b8a','#9be36b'];let raioDe=null;
function raioTela(){const m=ativa,o=m?.tipo==='peca'&&m.pronta?previa.malhas.get(m.id):null,so=!!o&&(m.solidos??2)<2,r=o?.raiox,D=$('raio');D.hidden=!r&&!so||midia.length>1&&junto;D.classList.toggle('so',!r);if(!r){D.open=false;raioDe=null;$('raioTxt').textContent=so?'Bloco único: nada se mexe':'';return;}
  const b=clique?.r?.confianca>=.5,fica=o.partes-o.movem;$('raioTxt').textContent=o.movem?`${o.movem} ${o.movem>1?'partes se mexem':'parte se mexe'}, ${fica} ${fica>1?'firmes':'firme'}`:b?'Tem um botão que afunda':o.kit?`${o.kit.n} peças separadas, para montar`:`${o.partes} partes soltas, nenhuma gira`;
  if(raioDe!==r){raioDe=r;$('raioZ').value=r.melhor;}$('raioLeg').textContent=o.movem?'Colorido: se mexe. Cinza: fica firme. Arraste para subir ou descer o corte.':'Cada cor é uma parte. Arraste para subir ou descer o corte.';raioPinta();}
function raioPinta(){const r=raioDe,c=$('raioCv');if(!r)return;c.width=r.w;c.height=r.h;const x=c.getContext('2d'),I=x.createImageData(r.w,r.h),k=+$('raioZ').value*r.w*r.h,tem=r.mexe.some(Boolean),T=TONS.map(h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)));for(let i=0;i<r.w*r.h;i++){const v=r.dados[k+i];if(!v)continue;const t=T[tem?r.mexe[v-1]?1+(v-1)%7:0:(v-1)%8];I.data.set([...t,255],i*4);}x.putImageData(I,0,0);}
$('raioZ').oninput=raioPinta;
// Arquivo que vem desmontado: vira uma montagem, com cada peça no lugar em que está na mesa.
function kitTela(){const m=ativa,k=NA_WEB&&m?.tipo==='peca'&&m.pronta&&!(midia.length>1)?previa.malhas.get(m.id)?.kit:null;$('kit').hidden=!k;if(k)$('kitTxt').textContent=`Este arquivo tem ${k.n} peças para montar depois. O vídeo pode mostrar uma sendo impressa por vez.`;
  const vs=NA_WEB&&linha.some(l=>l.cena==='impressao')&&(m?.tipo==='montagem'?m.pecas.length>1:midia.length>1&&junto);$('impr').hidden=!vs;[...$('impr').children].forEach(b=>b.setAttribute('aria-checked',b.dataset.v===imprimir));previa.imprimir=imprimir;}
$('impr').onclick=e=>{const b=e.target.closest('button');if(!b||!editando())return;imprimir=b.dataset.v;kitTela();salvar();};
async function virarKit(m){const o=previa.malhas.get(m.id),k=o?.kit;if(!k||!editando())return;const B=$('kitSim');B.disabled=true;$('kitTxt').textContent='Separando as peças…';
  try{const buf=await(await fetch(`/api/modelo/${m.id}/stl`)).arrayBuffer(),pecas=[],conta=new Array(k.n).fill(0);for(const c of k.de)conta[c]++;
    for(let i=0;i<k.n;i++){const s=new Uint8Array(84+conta[i]*50);s.set(new Uint8Array(buf,0,80));new DataView(s.buffer).setUint32(80,conta[i],true);const lo=[1/0,1/0,1/0],v=new DataView(buf);let q=84;for(let t=0;t<k.de.length;t++){if(k.de[t]!==i)continue;const p=84+t*50;s.set(new Uint8Array(buf,p,50),q);q+=50;for(let a=0;a<9;a++)lo[a%3]=Math.min(lo[a%3],v.getFloat32(p+12+a*4,true));}
      const r=await api('/api/modelo?nome='+encodeURIComponent(`Peça ${i+1}.stl`),{method:'POST',body:new Blob([s])});await buscarMalha(r.id);const n=previa.malhas.get(r.id).mn;pecas.push({modelo:r.id,nome:`Peça ${i+1}`,cor:null,original:!!o.pal,matriz:[1,0,0,lo[0]-n[0],0,1,0,lo[1]-n[1],0,0,1,lo[2]-n[2],0,0,0,1]});}
    const g=await mandar('/api/montagens','POST',{nome:(m.nome||'Peça').trim(),pecas,conexoes:[]}),i=midia.indexOf(m);if(i<0)return;const n={k:++chaveK,tipo:'montagem',id:g.id,nome:m.nome,arq:m.arq,pecas,conexoes:[],preco:m.preco,info:'Abrindo as peças…',graus:m.graus||0,conf:1,ok:m.ok};imprimir='uma';
    if(sugestao||!linha.some(l=>l.cena==='impressao')){linha=[['impressao',Math.min(9,3+k.n*.8)],['giro',3.5]].map(([cena,seg])=>({k:++chaveK,cena,seg}));}
    midia[i]=n;if(ativa===m)ativa=null;chaveP='';listarPecas();await abrirMalha(n);}catch(e){console.warn(e);avisar(e.message||'Não consegui separar as peças.');}finally{B.disabled=false;extras();}}
$('kitSim').onclick=()=>{if(ativa)virarKit(ativa);};
function extras(){try{raioTela();kitTela();}catch(e){console.warn(e);}acharJuntas();acharBotao();const p=comCores(),b=$('corArq');b.hidden=!p;b.setAttribute('aria-checked',original);if(p){const q=b.querySelector('.pts');q.textContent='';p.slice(0,8).forEach(c=>{const x=cria('b');x.style.background=c;q.append(x);});}
  previa.original=original;previa.mov=movAgora();previa.gomos=ativa?.tipo==='peca'&&ativa.solidos>1&&ativa.solidos<=60;$('mov').setAttribute('aria-checked',mov.on);$('movOp').hidden=!mov.on;
  [...$('movT').children].forEach(b=>{b.setAttribute('aria-checked',b.dataset.v===mov.tipo);b.hidden=b.dataset.v==='boneco'?!podeBoneco()&&mov.tipo!=='boneco':b.dataset.v==='vida'?!juntas:b.dataset.v==='cobra'?mov.tipo!=='cobra':b.dataset.v==='clicker'&&!clique&&mov.tipo!=='clicker';});vidaTela();clickTela();[...$('movF').children].forEach(b=>b.setAttribute('aria-checked',+b.dataset.v===mov.forca));}
for(const[v,n]of Object.entries(MOVS)){const b=cria('button','',n);b.type='button';b.role='radio';b.dataset.v=v;b.onclick=()=>{mov.tipo=v;mov.auto=false;mexeu();};$('movT').append(b);}
for(const[v,[n]]of Object.entries(BICHOS)){const b=cria('button','',n);b.type='button';b.role='radio';b.dataset.v=v;b.onclick=()=>{mov.bicho=v;mov.de=ativa?.id;mexeu();};$('movB').append(b);}
for(const[v,n]of FORCAS){const b=cria('button','',n);b.type='button';b.role='radio';b.dataset.v=v;b.onclick=()=>{mov.forca=v;mexeu();};$('movF').append(b);}
function mexeu(){extras();if(previa.modo==='linha'&&!tocando&&ativa&&!foto?.on)soltarAtiva();salvar();}
$('mov').onclick=()=>{mov.on=!mov.on;if(mov.on&&!mov.tipo){mov.auto=true;mov.tipo=clique?.r?.confianca>=.5?'clicker':juntas?'vida':'danca';}mexeu();if(mov.on)[...$('movOp').querySelectorAll('button')].forEach((b,i)=>anima(b,[{transform:'translateY(12px) scale(.9)',opacity:0},{transform:'none',opacity:1}],{duration:480,easing:MOLA,delay:i*28}));};
$('corArq').onclick=()=>{original=!original;pintar();foto?.mudou();fotos();salvar();};
function pintar(){extras();rolos();copiasTela();const pal=original?comCores():null;[...$('rolos').children].slice(0,cores.length).forEach((l,i)=>{const v=i?{cor:cores[i],...vac[i]}:pal?{...doArquivo(pal),acabamento:acab.acabamento,cor_b:acab.cor_b}:{cor:cores[0],...acab};l.firstChild.innerHTML=carretel(v);l.title=nomeDe(v);l.setAttribute('aria-label',`${nomeDaCor(i)}: ${nomeDe(v)}. Trocar`);l.classList.toggle('on',i===focoCor);document.documentElement.style.setProperty('--c'+(i+1),cores[i]);});previa.acabar(acab);previa.cor(cores[focoCor]);previa.paleta(cores,vac);}
let volta=null;function abrirGaveta(i){focoCor=i;pintar();const g=$('gaveta');volta=document.activeElement;$('gavTit').textContent=nomeDaCor(i);$('gavTira').hidden=!i||cores.length<=2||!NA_WEB;$('gavDica').textContent=i?'Aparece na cena Cores e nas cópias da peça.':'A cor da peça no vídeo e na foto.';
  criarPaleta($('paleta'),{valor:i?{cor:cores[i],...vac[i]}:{cor:cores[0],...acab},soCor:i>0&&!NA_WEB,aoEscolher:(v,fim)=>{cores[i]=v.cor;if(i)vac[i]={acabamento:v.acabamento,cor_b:v.cor_b};if(!i)original=false;if(!i)acab={acabamento:v.acabamento,cor_b:v.cor_b};pintar();foto?.mudou();if(fim){if(!i)fotos();salvar();}}});
  g.hidden=false;anima(g,[{transform:'translateX(40px)',opacity:0},{transform:'none',opacity:1}],{duration:560,easing:MOLA});$('gavVolta').focus({preventScroll:true});}
function fecharGaveta(){if($('gaveta').hidden)return;$('gaveta').hidden=true;focoCor=0;pintar();volta?.focus?.({preventScroll:true});}
$('gavVolta').onclick=fecharGaveta;$('gavTira').onclick=()=>{const i=focoCor;if(!i||cores.length<=2)return;cores.splice(i,1);vac.splice(i,1);fecharGaveta();foto?.mudou();salvar();};
for(const n of CONTAS){const b=cria('button','',n===1?'Só uma':n+' peças');b.type='button';b.role='radio';b.dataset.v=n;b.onclick=()=>{copias.n=n;mudouCopias();};$('copN').append(b);}
$('copCor').onclick=()=>{copias.cada=!copias.cada;mudouCopias();};
function mudouCopias(){pintar();if(previa.modo==='linha'&&!tocando&&ativa&&!foto?.on)soltarAtiva();foto?.mudou();salvar();}
/** Várias cópias no mesmo vídeo: só para dar volume. Só existe no gravador do navegador e fora das coleções. */
const cabem=(m=ativa)=>m?.id?previa.cabem?.(m.tipo==='montagem'?m.pecas.map(p=>p.modelo):[m.id])??10:10,quantas=m=>Math.max(...CONTAS.filter(n=>n===1||n<=copias.n&&n<=cabem(m||ativa)));
function copiasTela(){const pode=NA_WEB&&!(midia.length>1&&junto);$('cop').hidden=!pode;const cabe=cabem(),qt=quantas();previa.grupo=pode?{n:qt,cada:copias.cada}:null;[...$('copN').children].forEach(b=>{b.setAttribute('aria-checked',+b.dataset.v===qt);b.disabled=+b.dataset.v>cabe;});$('copCor').hidden=qt<2;$('copCor').setAttribute('aria-checked',copias.cada);$('copPeso').hidden=cabe>=10;$('copPeso').textContent=cabe<3?'Esta peça é pesada demais para repetir no vídeo.':`Esta peça é pesada: cabem até ${cabe} no vídeo.`;}$('gaveta').addEventListener('keydown',e=>{if(e.key==='Escape')fecharGaveta();});
for(const[t,n]of Object.entries(TEMAS)){const l=cria('label');l.innerHTML=`<input type="radio" name="tema" value="${t}"${t==='noite'?' checked':''}><span class="cen" data-tema="${t}"><i class="fundo"></i><img src="amostras/tema_${t}.jpg" alt="" loading="lazy"></span><b>${n}</b>`;const im=l.querySelector('img');im.onload=()=>im.classList.add('on');im.onerror=()=>im.remove();l.querySelector('input').addEventListener('change',()=>{temar();previa.pulso();foto?.mudou();salvar();});$('temas').append(l);}
const tema=()=>document.querySelector('[name=tema]:checked').value;
function temar(){$('palco').dataset.tema=tema();previa.iluminar(tema());}
// Cores, acabamento e cenário vindos de um filme ou da sessão.
function porVisual(c){const hex=x=>/^#[0-9a-f]{6}$/i.test(x||''),vs=NA_WEB&&Array.isArray(c.variacoes)?c.variacoes.filter(v=>hex(v?.cor)).slice(0,MAXCOR-1):[];if(hex(c.cor))cores[0]=c.cor;if(vs.length)cores.splice(1,cores.length,...vs.map(v=>v.cor));else if(hex(c.cor2)||hex(c.cor3))cores.splice(1,cores.length,...[c.cor2,c.cor3].filter(hex));vac=cores.map((_,i)=>i?{acabamento:vs[i-1]?.acabamento||'padrao',cor_b:vs[i-1]?.cor_b||null}:null);copias={n:CONTAS.includes(c.copias?.n)?c.copias.n:1,cada:c.copias?.cada!==false};const v=normalizar({cor:cores[0],acabamento:c.acabamento,cor_b:c.cor_b});acab={acabamento:v.acabamento,cor_b:v.cor_b};original=c.original===true;mov=c.movimento?{on:true,...c.movimento,...(c.movimento.botao?.length&&(c.montagem||c.modelo)?{aperta:{de:c.montagem||c.modelo,i:c.movimento.botao[0]}}:{})}:{on:false,tipo:null,forca:1};const t=document.querySelector(`[name=tema][value="${CSS.escape(c.tema||'noite')}"]`);if(t)t.checked=true;pintar();temar();}

/* ---------- abas ---------- */
const abas=[...document.querySelectorAll('[role=tab]')];
// tela simples do celular: uma etapa por vez, com a prévia sempre à vista
const PASSOS=['peca','frente','cenas','textos','cores','final'];
function passo(n){document.body.dataset.passo=n;for(const b of document.querySelectorAll('#passos button'))b.setAttribute('aria-current',b.dataset.p===n?'step':'false');$('seguir').hidden=n==='final';if($('aba-'+n))aba(n,true);for(const c of document.querySelectorAll('.midia,form,.tempo'))c.scrollTop=0;if(n==='final')requestAnimationFrame(desenhar);}
function modoTela(){const c=!document.documentElement.classList.contains('leve');$('modoTela').textContent=c?'Usar a tela simples, por etapas':'Ver tudo em uma página só';}
$('passos').onclick=e=>{const b=e.target.closest('[data-p]');if(b)passo(b.dataset.p);};$('seguir').onclick=()=>passo(PASSOS[Math.min(5,PASSOS.indexOf(document.body.dataset.passo)+1)]);
$('modoTela').onclick=()=>{const c=document.documentElement.classList.toggle('leve');try{c?localStorage.removeItem('telaCompleta'):localStorage.telaCompleta='1';}catch{}modoTela();scrollTo(0,0);desenhar();};modoTela();
function aba(n,doPasso){if(!doPasso&&document.body.dataset.passo)return passo(n);fecharGaveta();abas.forEach((b,i)=>{const on=b.dataset.aba===n;b.setAttribute('aria-selected',on);b.tabIndex=on?0:-1;if(on)$('abaInd').style.transform=`translateX(${i*100}%)`;const p=$('aba-'+b.dataset.aba);if(on&&!p.classList.contains('on'))[...p.children].forEach((c,j)=>anima(c,[{transform:'translateX(22px)',opacity:0},{transform:'none',opacity:1}],{duration:650,easing:MOLA,delay:j*40}));p.classList.toggle('on',on);});}
abas.forEach((b,i)=>{b.onclick=()=>aba(b.dataset.aba);b.onkeydown=e=>{const d={ArrowRight:1,ArrowLeft:-1}[e.key];if(d){const o=abas[(i+d+3)%3];o.focus();aba(o.dataset.aba);}};});

/* ---------- arquivos ---------- */
const titulo=n=>n.replace(/(\.(stl|3mf|zip|gcode|gco|g|bgcode))+$/i,'').replace(/[_+-]+/g,' ').replace(/\s+/g,' ').trim().slice(0,24);
const origens={},arquivos=new Map(); // origem: arquivo com várias peças, para poder reabrir a escolha
let filaArq=Promise.resolve();
function receber(fs){fs=[...fs];if(!fs.length||est()==='gravando'||enviando)return;avisar('');if(est()==='pronto')voltar();
  // quem decide se o arquivo serve é o conteúdo, lido pela API: no celular o nome chega trocado ou sem extensão
  const novos=fs.map(f=>{const nm=doPedido&&proj.nome;doPedido=false;const m={k:++chaveK,tipo:'peca',nome:nm||titulo(f.name),arq:f.name,preco:ativa?.preco||proj.preco,info:'Lendo o arquivo…'};arquivos.set(m.k,f);midia.push(m);return m;});listarPecas();
  return filaArq=filaArq.then(async()=>{for(const m of novos){if(!midia.includes(m))continue;const f=arquivos.get(m.k);try{const j=await api('/api/pecas?nome='+encodeURIComponent(f.name),{method:'POST',body:f});if(midia.includes(m))await entrar(m,f,j.pecas||[]);}catch(e){descartar(m);avisar(`${f.name}: ${e.message}`);}}});}
function descartar(m){midia=midia.filter(x=>x!==m);chaveP='';listarPecas();if(!midia.length){linha=linha.length&&!sugestao?linha:[];estado('vazio');}}
async function entrar(m,f,pecas){if(!pecas.length)throw new Error('Não encontrei peças neste arquivo.');
  const batiza=()=>{if(!proj.nome)proj.nome=titulo(f.name);}; // só arquivo que abriu dá nome ao projeto
  if(pecas.length===1&&(pecas[0].qtd||1)===1){batiza();const p=pecas[0];original=true;Object.assign(m,{id:p.id,med:p.medidas_mm,solidos:p.solidos||1});return abrirMalha(m);}
  original=true;origens[m.k]={arq:f.name,pecas};arquivos.set(m.k,f);const zip=new Set(pecas.map(p=>p.arquivo)).size>1,ids=await perguntar(m.k,pecas.length<=MAXP?pecas.map(p=>p.id):[],!zip);if(!midia.includes(m))return;
  if(!ids)return descartar(m);batiza();
  if(ids==='inteiro'){const q=await api('/api/modelo?nome='+encodeURIComponent(f.name),{method:'POST',body:f});Object.assign(m,{id:q.id,med:q.medidas_mm,origem:m.k});return abrirMalha(m);}
  await aplicarEscolha(m.k,ids,m);}
async function miniatura(id,cv){const tinha=previa.malhas.has(id);await buscarMalha(id);previa.foto(id,-30,cv,cores[0],true);for(let i=0;i<60&&!cv.dataset.ok&&previa.gl;i++)await new Promise(q=>setTimeout(q,16));if(!tinha&&!midia.some(m=>m.id===id))previa.esquecer(id);}
const perguntar=(o,marcadas,inteiro)=>{parar();return escolherPecas({arquivo:origens[o].arq,pecas:origens[o].pecas,marcadas,desenhar:miniatura,inteiro,maximo:40});};
// Deixa no projeto só as peças marcadas; as que já estavam continuam com nome, preço e frente.
async function aplicarEscolha(o,ids,lugar){const velhas=midia.filter(m=>m.origem===o||m===lugar),i=Math.max(0,midia.indexOf(velhas[0])),novas=ids.map(id=>velhas.find(m=>m.id===id)||(p=>({k:++chaveK,tipo:'peca',id,origem:o,nome:titulo(p.nome||'')||titulo(origens[o].arq),arq:p.nome||origens[o].arq,med:p.medidas_mm,solidos:p.solidos||1,preco:lugar?.preco||ativa?.preco||'',info:'Lendo a peça…'}))(origens[o].pecas.find(p=>p.id===id)));
  midia=midia.filter(m=>!velhas.includes(m));midia.splice(i,0,...novas);if(!midia.includes(ativa))ativa=null;chaveP='';listarPecas();let abriu=!!ativa;
  for(const n of novas){if(n.pronta||!midia.includes(n))continue;try{await abrirMalha(n,abriu);if(abriu)acharFrente(n);abriu=true;listarPecas();}catch(e){descartar(n);avisar(`${n.nome}: ${e.message}`);}}
  if(!ativa&&midia[0]?.pronta)ativar(midia[0],true);if(midia.length)desenhar();salvar();}
async function trocarPecas(m){if(!editando())return;if(m.origem){const o=m.origem,ids=await perguntar(o,midia.filter(x=>x.origem===o).map(x=>x.id),false);if(Array.isArray(ids))await aplicarEscolha(o,ids,m.id&&origens[o].pecas.some(p=>p.id===m.id)?undefined:m);return;}
  m.info='Separando…';chaveP='';listarPecas();try{const b=await(await fetch(`/api/modelo/${m.id}/stl`)).blob(),j=await api('/api/pecas?separar=1&nome='+encodeURIComponent(m.nome+'.stl'),{method:'POST',body:b});m.info=medidas(m);chaveP='';listarPecas();if(j.pecas.length<2)return recado('Esta peça é um bloco só, não dá para separar.');
    origens[m.k]={arq:m.arq||m.nome,pecas:j.pecas.map((p,i)=>({...p,nome:p.nome||`Parte ${i+1}`}))};const ids=await perguntar(m.k,j.pecas.length<=MAXP?j.pecas.map(p=>p.id):[],false);if(Array.isArray(ids))await aplicarEscolha(m.k,ids,m);}catch(e){m.info=medidas(m);chaveP='';listarPecas();avisar(e.message);}}
const medidas=m=>m.med?m.med.map(x=>num(Math.round(x))).join(' × ')+' mm':'';
async function buscarMalha(id){if(previa.malhas.has(id))return;const r=await fetch(`/api/modelo/${id}/stl`);if(!r.ok){const e=new Error('Não consegui abrir a prévia desta peça.');e.status=r.status;throw e;}previa.guardar(id,lerSTL(await r.arrayBuffer()));}
async function abrirMalha(m,quieto){
  if(m.tipo==='montagem'){for(const p of m.pecas)await buscarMalha(p.modelo);m.info=`${m.pecas.length} peças montadas`;}
  else{await buscarMalha(m.id);const d=m.med||previa.malhas.get(m.id)?.med;m.med=d;m.info=medidas(m);}
  if(!midia.includes(m))return;m.pronta=true;m.graus??=0;if(quieto)return;
  if(!linha.length&&sugestao)linha=(m.tipo==='montagem'?[['montagem',4.5],['giro',3.5]]:[['impressao',4.5],['cores',3.5]]).map(([cena,s])=>({k:++chaveK,cena,seg:s}));
  ativar(m,true);if(est()!=='previa')estado('previa');else desenhar();acharFrente(m);salvar();}
async function acharFrente(m){let f;try{const id=m.tipo==='montagem'?null:m.id;if(!id)throw 0;f=await api(`/api/modelo/${id}/frente`);}catch{f={graus:m.graus||0,confianca:m.tipo==='montagem'?1:0,candidatas:[]};}
  if(!midia.includes(m))return;const cs=(f.candidatas||[]).map(c=>norm(c.graus)).slice(0,4);for(const g of[0,90,180,-90])if(cs.length<4&&!cs.some(c=>Math.abs(norm(c-g))<20))cs.push(g);m.cands=cs;m.conf=f.confianca;if(!m.ok)m.graus=duvida(m)?cs[0]:norm(f.graus);
  if(m===ativa){if(!tocando)previa.frente(m.graus);aba('frente');desenharFrente(true);}listarPecas();salvar();}
const duvida=m=>m.conf<.6&&!m.ok; // limite medido em 25 miniaturas pela GEOMETRIA
let olhando=false;
const norm=g=>{g=((g+180)%360+360)%360-180;return Math.round(g);};
const cenarioDe=m=>m.tipo==='montagem'?{tipo:'montagem',graus:m.graus,conexoes:m.conexoes,pecas:m.pecas.map((p,i)=>({id:p.modelo,original:p.original,cor:p.cor,acabamento:p.acabamento,cor_b:p.cor_b,matriz:p.matriz,eixo:m.conexoes?.find(c=>c.b===i)?.eixo}))}:{tipo:'unico',pecas:[{id:m.id,graus:m.graus}]};
function ativar(m,entrada){const troca=ativa!==m;ativa=m;olhando=false;if(!m)return;parar();if(m.tipo==='montagem')previa.soltarCenario(cenarioDe(m),entrada||troca);else previa.soltar(m.id,m.graus||0,entrada||troca);$('palco').dataset.txt='tudo';$('selo').textContent='Prévia';foto?.palco();porTextos(troca);
  ['mx','my','mz'].forEach((k,i)=>$(k).textContent=m.med?num(Math.round(m.med[i]*10)/10)+' mm':'–');$('medidas').hidden=!m.med;listarPecas();desenharFrente();pintar();}
let chaveP='';
function listarPecas(){const ul=$('pecas'),k=JSON.stringify([midia.map(m=>[m.k,m.nome,m.info,m.pronta,m.solidos,m.origem,m.ok,m.conf]),ativa?.k]);if(k===chaveP){return;}chaveP=k;const velhos=new Map([...ul.children].filter(e=>e.dataset.k).map(e=>[e.dataset.k,e]));ul.textContent='';
  if(!midia.length){const b=cria('button','vaziaP','Seus arquivos aparecem aqui.');b.type='button';b.onclick=()=>$('arquivo').click();const li=cria('li');li.append(b);ul.append(li);}
  for(const m of midia){let li=velhos.get(''+m.k);const novo=!li;if(novo){li=cria('li');li.dataset.k=m.k;li.innerHTML=`<button type="button" class="pc"><canvas width="96" height="96"></canvas><span><b></b><small></small></span></button><button type="button" class="tira">${ic('x')}</button><div class="varias" hidden><button type="button" class="bt mt">${ic('pecas')}Montar</button><button type="button" class="bt sp"></button></div>`;
      li.querySelector('.pc').onclick=()=>{if(li.dataset.puxou||!m.pronta||!editando())return;ativar(m);desenhar();};li.querySelector('.tira').onclick=()=>tirar(m);li.querySelector('.mt').onclick=()=>paraMontar(m);li.querySelector('.sp').onclick=()=>trocarPecas(m);puxar(li,m);}
    li.classList.toggle('on',m===ativa);li.querySelector('b').textContent=m.nome||m.arq;const s=li.querySelector('small'),pede=m.pronta&&duvida(m);s.textContent=pede?'Confirme a frente':m.info||'';s.classList.toggle('pede',!!pede);li.querySelector('.tira').setAttribute('aria-label','Remover '+(m.nome||m.arq));li.querySelector('.varias').hidden=!(m===ativa&&m.pronta&&(m.origem||m.solidos>1&&m.solidos<=80));li.querySelector('.sp').textContent=m.origem?'Trocar peças':`Separar em ${m.solidos}`;
    li.querySelector('.pc').setAttribute('aria-pressed',m===ativa);ul.append(li);fotoDe(m,li.querySelector('canvas'));if(novo)anima(li,[{transform:'translateX(-30px)',opacity:0},{transform:'none',opacity:1}],{duration:700,easing:MOLA});}
  const n=midia.length;$('juntar').hidden=n<2;const mont=midia.some(m=>m.tipo==='montagem'),nao=n>MAXP||mont;if(nao&&n>1)junto=false;[...$('juntar').children].forEach(b=>{b.setAttribute('aria-checked',(b.dataset.v==='1')===junto);b.disabled=b.dataset.v==='1'&&nao;});
  $('juntarDica').hidden=!(n>1&&nao);$('juntarDica').textContent=mont?'Uma montagem ocupa o vídeo inteiro.':`No mesmo vídeo cabem até ${MAXP} peças.`;botaoGravar();}
function fotoDe(m,cv){const id=m.tipo==='montagem'?m.pecas[0].modelo:m.id;if(!m.pronta)return;const or=m.tipo==='montagem'?!!m.pecas[0].original:original,ch=id+m.graus+cores[0]+or+JSON.stringify(acab);if(cv.dataset.ch===ch)return;cv.dataset.ch=ch;previa.foto(id,m.graus||0,cv,cores[0],or);}
function fotos(){midia.forEach(m=>{const c=$('pecas').querySelector(`[data-k="${m.k}"] canvas`);if(c)fotoDe(m,c);});desenharFrente(true);}
function tirar(m){if(!editando())return;const i=midia.indexOf(m);midia.splice(i,1);if(ativa===m){ativa=null;const o=midia[Math.min(i,midia.length-1)];if(o?.pronta)ativar(o);}listarPecas();if(!midia.length){parar();proj.nome='';$('nome').value='';estado('vazio');desenharFrente();}else desenhar();salvar();
  recado(`${m.nome||m.arq} saiu do projeto.`,'Desfazer',()=>{midia.splice(i,0,m);ativar(m);if(est()==='vazio')estado('previa');else desenhar();salvar();});}
function puxar(li,m){const pc=li.querySelector('.pc');pc.addEventListener('pointerdown',e=>{if(e.button||e.pointerType==='touch'||midia.length<2||!editando())return;const y0=e.clientY;let mv=false;delete li.dataset.puxou;
    const move=e=>{const d=e.clientY-y0;if(!mv&&Math.abs(d)<6)return;if(!mv){mv=true;li.dataset.puxou=1;li.classList.add('leva');li._y=li.offsetTop;}li.style.transform='';li.style.transform=`translateY(${li._y+d-li.offsetTop}px) scale(1.02)`;
      const c=li._y+d+li.offsetHeight/2,ls=[...li.parentNode.children],i=ls.indexOf(li);let j=i;ls.forEach((o,q)=>{if(o!==li){const oc=o.offsetTop+o.offsetHeight/2;if(q<i&&c<oc)j=Math.min(j,q);if(q>i&&c>oc)j=Math.max(j,q);}});
      if(j!==i){const a=ls.map(o=>o.offsetTop);j>i?ls[j].after(li):ls[j].before(li);midia.splice(j,0,midia.splice(i,1)[0]);ls.forEach((o,q)=>{if(o!==li&&a[q]!==o.offsetTop)anima(o,[{transform:`translateY(${a[q]-o.offsetTop}px)`},{transform:'none'}],{duration:500,easing:MOLA});});li.style.transform=`translateY(${li._y+d-li.offsetTop}px) scale(1.02)`;}};
    const fim=()=>{removeEventListener('pointermove',move);removeEventListener('pointerup',fim);removeEventListener('pointercancel',fim);if(!mv)return;const t=li.style.transform;li.style.transform='';anima(li,[{transform:t},{transform:'none'}],{duration:600,easing:MOLA});li.classList.remove('leva');chaveP='';desenhar();salvar();setTimeout(()=>delete li.dataset.puxou);};
    addEventListener('pointermove',move);addEventListener('pointerup',fim);addEventListener('pointercancel',fim);});
  pc.addEventListener('keydown',e=>{const d={ArrowUp:-1,ArrowDown:1}[e.key],i=midia.indexOf(m);if(!d||!e.altKey||!midia[i+d])return;e.preventDefault();midia.splice(i+d,0,midia.splice(i,1)[0]);chaveP='';listarPecas();desenhar();pc.focus();});}
$('juntar').onclick=e=>{const b=e.target.closest('button');if(!b||b.disabled||!editando())return;junto=b.dataset.v==='1';chaveP='';porTextos();listarPecas();desenhar();salvar();};
const banco=()=>new Promise((ok,no)=>{const q=indexedDB.open('printos',1);q.onupgradeneeded=()=>q.result.createObjectStore('pend');q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error);});
async function guardar(chave,v){const d=await banco();return new Promise((ok,no)=>{const t=d.transaction('pend','readwrite');t.objectStore('pend').put(v,chave);t.oncomplete=()=>{d.close();ok();};t.onerror=t.onabort=()=>{d.close();no(t.error);};});}
async function retirar(chave){const d=await banco();return new Promise((ok,no)=>{const t=d.transaction('pend','readwrite'),s=t.objectStore('pend'),g=s.get(chave);g.onsuccess=()=>s.delete(chave);t.oncomplete=()=>{d.close();ok(g.result);};t.onerror=()=>{d.close();no(t.error);};});}
async function paraMontar(m){try{const f=arquivos.get(m.origem||m.k);let fs=f?[f]:[];if(!f)for(const x of m.origem?midia.filter(x=>x.origem===m.origem):[m])fs.push(new File([await(await fetch(`/api/modelo/${x.id}/stl`)).blob()],x.nome+'.stl'));await guardar('montagem',fs);location.href='/printos-cinema/montagem.html#receber';}catch{avisar('Não consegui passar o arquivo. Abra a tela Montar e escolha-o lá.');}}
$('abrir').onclick=$('convite').onclick=()=>$('arquivo').click();$('arquivo').onchange=e=>{receber(e.target.files);e.target.value='';};
let prof=0;const temArq=e=>[...(e.dataTransfer?.types||[])].includes('Files');
addEventListener('dragenter',e=>{if(!temArq(e))return;e.preventDefault();if(!prof++&&!calmo()){$('palco').classList.add('sobre');$('moldura').animate([{transform:'none'},{transform:'scale(1.03)'}],{duration:500,easing:MOLA,fill:'forwards',id:'arr'});}});
const solta=()=>{prof=0;$('palco').classList.remove('sobre');$('moldura').getAnimations().filter(a=>a.id==='arr').forEach(a=>a.cancel());};
addEventListener('dragleave',e=>{if(--prof<=0)solta();});addEventListener('dragover',e=>e.preventDefault());addEventListener('drop',e=>{e.preventDefault();solta();receber(e.dataTransfer.files);});

/* ---------- frente ---------- */
const NS='http://www.w3.org/2000/svg';for(let i=0;i<24;i++){const l=document.createElementNS(NS,'path');l.setAttribute('d',i%6?'M0 -42V-46':'M0 -40V-50');l.setAttribute('transform',`rotate(${i*15})`);$('anel').querySelector('.ti').append(l);}
let chaveC='';
function desenharFrente(cartoes){const m=ativa,ha=!!m?.pronta;$('aba-frente').classList.toggle('semPeca',!ha);const pede=ha&&duvida(m);abas[0].classList.toggle('pede',!!pede);
  $('frTit').textContent=!ha?'Frente da peça':m.conf==null?'Procurando a frente…':pede?'Esta é a frente?':m.ok?'Frente escolhida':'Frente detectada';$('frDica').textContent=!ha?falar('Solte um arquivo e eu descubro qual lado fica de frente para a câmera.'):m.tipo==='montagem'?'Vire o conjunto até a frente ficar para você.':pede?'Fiquei em dúvida. Escolha um dos lados abaixo ou gire o anel.':'O vídeo começa por este lado. Para mudar, escolha outro ou gire o anel.';
  if(!ha)return;$('anelG').setAttribute('transform',`rotate(${-m.graus})`);$('anelT').textContent=m.graus+'°';$('anel').setAttribute('aria-valuenow',m.graus);
  $('frSim').hidden=!pede&&!olhando;$('frSim').textContent=olhando?'Usar o lado que estou vendo':'Sim, é a frente';$('frSim').classList.toggle('pede',!!pede);
  const c=$('cands'),ks=m.k+JSON.stringify([m.cands,acab,original])+cores[0];c.hidden=m.tipo==='montagem';if(m.cands&&(ks!==chaveC)){chaveC=ks;c.textContent='';m.cands.forEach((g,i)=>{const b=cria('button');b.type='button';b.setAttribute('aria-label',`Lado ${i+1}`);const cv=cria('canvas');cv.width=cv.height=120;b.append(cv);b.dataset.g=g;b.onclick=()=>virar(g);c.append(b);if(m.id)previa.foto(m.id,g,cv,cores[0],original);anima(b,[{transform:'translateY(16px) scale(.8)',opacity:0},{transform:'none',opacity:1}],{duration:650,easing:MOLA,delay:i*50});});}
  [...c.children].forEach(b=>b.setAttribute('aria-pressed',Math.abs(norm(b.dataset.g-m.graus))<3));}
function virar(g){const m=ativa;if(!m||!editando())return;if(tocando||previa.modo!=='livre'){parar();soltarAtiva();}m.graus=norm(g);m.ok=true;olhando=false;previa.frente(m.graus);desenharFrente();clearTimeout(virar.t);virar.t=setTimeout(()=>{fotos();chaveP='';listarPecas();cenar();salvar();},300);}
function soltarAtiva(){const g=previa.g;if(!ativa)return;if(ativa.tipo==='montagem')previa.soltarCenario(cenarioDe(ativa));else previa.soltar(ativa.id,ativa.graus);previa.g=g;previa.frente(ativa.graus);$('palco').dataset.txt='tudo';}
$('frEsq').onclick=()=>virar(ativa.graus-15);$('frDir').onclick=()=>virar(ativa.graus+15);
$('frSim').onclick=()=>{const m=ativa;if(olhando)return virar(previa.grausAtual());m.ok=true;desenharFrente();chaveP='';listarPecas();salvar();if(previa.modo==='livre'&&!calmo())previa.vel=3;setTimeout(()=>{if(ativa===m&&!val('preco'))aba('textos');},450);};
previa.arrastou=()=>{if(ativa&&!olhando){olhando=true;desenharFrente();}};
{const a=$('anel');let on=false;const gira=e=>{const r=a.getBoundingClientRect();virar(90-Math.atan2(e.clientY-r.y-r.height/2,e.clientX-r.x-r.width/2)*180/Math.PI);};a.onpointerdown=e=>{on=true;a.setPointerCapture(e.pointerId);gira(e);};a.onpointermove=e=>on&&gira(e);a.onpointerup=a.onpointercancel=()=>{on=false;};a.onkeydown=e=>{const d={ArrowRight:5,ArrowUp:5,ArrowLeft:-5,ArrowDown:-5}[e.key];if(d){e.preventDefault();virar(ativa.graus+d);}};}

/* ---------- modelos de gravação ---------- */
const ILU='<g><path class="a" d="M60 80 100 98 60 116 20 98Z"/><path class="b" d="M60 60 100 78 60 96 20 78Z"/><path class="c" d="M60 40 100 58 60 76 20 58Z"/></g>';
for(const[c,[n,d]]of Object.entries(CENAS)){const b=cria('button','mod');b.type='button';b.dataset.m=c;b.title=d;b.innerHTML=`<span class="tela"><svg class="ilu i-${c}" viewBox="0 0 120 173" aria-hidden="true">${ILU}</svg><video src="amostras/${c}.mp4" muted loop playsinline preload="metadata" tabindex="-1" aria-hidden="true"></video><span class="nu"></span></span><b>${n}</b>`;
  const v=b.querySelector('video');v.muted=true;v.onerror=()=>v.remove();v.onloadeddata=()=>{v.classList.add('on');if(!calmo())v.play().catch(()=>{});else v.currentTime=v.duration*.7;};b.setAttribute('aria-label',`${n}: ${d}. Adicionar à linha do tempo`);
  b.onclick=()=>{if(b.dataset.puxou)return;juntarCena(c);};
  b.addEventListener('pointerdown',e=>{delete b.dataset.puxou;if(e.button||e.pointerType==='touch'||b.getAttribute('aria-disabled')==='true'||!editando())return;const x0=e.clientX,y0=e.clientY;let f=null;const alvo=e=>{const r=$('cenas').getBoundingClientRect();return e.clientX>=r.x&&e.clientX<=r.right&&e.clientY>r.y-24&&e.clientY<r.bottom+24?(e.clientX-r.x)/pps:null;};
    const mv=e=>{if(!f){if(Math.hypot(e.clientX-x0,e.clientY-y0)<7)return;b.dataset.puxou=1;f=cria('div','fantasma',n);f.dataset.cena=c;document.body.append(f);}f.style.transform=`translate(${e.clientX-50}px,${e.clientY-22}px) rotate(-3deg)`;$('cenas').classList.toggle('alvo',alvo(e)!=null);};
    const up=e=>{removeEventListener('pointermove',mv);removeEventListener('pointerup',up);removeEventListener('pointercancel',up);$('cenas').classList.remove('alvo');if(!f)return;const t=alvo(e);f.remove();if(t!=null&&e.type==='pointerup'){let i=0,s=0;for(const l of linha){if(t<s+l.seg/2)break;s+=l.seg;i++;}juntarCena(c,sugestao?undefined:i);}setTimeout(()=>delete b.dataset.puxou);};
    addEventListener('pointermove',mv);addEventListener('pointerup',up);addEventListener('pointercancel',up);});
  $('modelos').append(b);}
function porSom(m){somEscolhido=NA_WEB&&m||null;som?.definir(somEscolhido);}
if(NA_WEB){const s=cria('div','','');s.id='secMus';s.innerHTML='<div class="cab"><h2>Música</h2></div><button type="button" class="bt" id="trocaMus"><span class="muNome">Padrão</span><span>Trocar música</span></button>';$('secMod').after(s);
  import('./musica.js').then(m=>m.musica({escolha:somEscolhido,trocou:x=>{somEscolhido=x;salvar();clickTela();},cenas:()=>{const l=linha.map(b=>({cena:b.cena,segundos:b.seg}));return l.length?l:[{cena:'giro',segundos:8}];},avisar})).then(x=>{som=x;som.definir(somEscolhido);const f=()=>{parar();som.abrir();};$('trocaMus').onclick=f;const o=$('onda');o.style.cursor='pointer';o.title='Trocar música';o.onpointerdown=o.onpointermove=null;o.onclick=f;const l=document.querySelector('.rot').lastElementChild,b=cria('button','','Música');b.type='button';b.id='rotMus';b.setAttribute('aria-label','Música: trocar');b.onclick=f;l.replaceWith(b);}).catch(e=>{console.warn(e);s.hidden=true;});}
const podeMontar=()=>!midia.length||midia.some(m=>m.tipo==='montagem'&&m.pecas.length>1);
function desenharModelos(){const usa={};linha.forEach((l,i)=>(usa[l.cena]??=[]).push(i+1));document.querySelectorAll('.mod').forEach(b=>{const u=usa[b.dataset.m]||[];b.classList.toggle('usa',!!u.length);if(u.length)b.querySelector('.nu').textContent=u.join(' ');if(ENCAIXE(b.dataset.m))b.setAttribute('aria-disabled',!podeMontar());});
  $('dicaMont').hidden=podeMontar();$('dicaMont').textContent='Montagem precisa de duas ou mais peças encaixadas na tela Montar.';$('dicaMod').textContent=falar(sugestao&&linha.length?'Já deixei uma sugestão. Toque em uma cena para escolher a sua.':'Toque nas cenas que você quer no vídeo.');
  $('separar').hidden=new Set(linha.map(l=>l.cena)).size<2;[...$('separar').children].forEach(b=>b.setAttribute('aria-checked',(b.dataset.v==='1')===separar));}
$('separar').onclick=e=>{const b=e.target.closest('button');if(!b||!editando())return;separar=b.dataset.v==='1';desenhar();salvar();};

/* ---------- linha do tempo ---------- */
const soma=l=>l.reduce((a,b)=>a+b.seg,0),blocos=()=>vista||linha,total=()=>blocos().length?soma(blocos())+FIM:0;
let pps=40,travaPps=false;
function marcarPasso(){passado.push(JSON.stringify([linha.map(l=>({...l})),sugestao]));if(passado.length>60)passado.shift();}
function juntarCena(c,i){if(est()==='pronto')voltar();if(!editando())return;if(ENCAIXE(c)&&!podeMontar())return recado('Esta cena precisa de peças encaixadas.','Abrir Montar',()=>{location.href='/printos-cinema/montagem.html';});
  if(!sugestao&&linha.length>=12)return avisar('Cabem até 12 cenas em um vídeo.');marcarPasso();if(sugestao){linha=[];sugestao=false;}if(soma(linha)+FIM+MIN>60){passado.pop();return avisar('O vídeo já está com 60 segundos. Encurte ou apague uma cena.');}
  const n={k:++chaveK,cena:c,seg:Math.min(linha.length?3:5,57-soma(linha))};linha.splice(i??linha.length,0,n);sel=n.k;desenhar();salvar();
  const el=$('cenas').querySelector(`[data-k="${n.k}"]`);if(el)anima(el.firstChild,[{transform:'translateY(22px)',opacity:0},{transform:'none',opacity:1}],{duration:650,easing:MOLA});if(ativa?.pronta){ir(soma(linha.slice(0,linha.indexOf(n))));tocar();}}
function duracao(T){if(!linha.length)return;T=lim(meio(T),Math.max(6,linha.length*MIN+FIM),60);const a=T-FIM,s=soma(linha);linha.forEach(l=>l.seg=Math.max(MIN,meio(l.seg*a/s)));let d=meio(a-soma(linha)),g=0;while(d&&g++<400){const o=[...linha].sort((x,y)=>y.seg-x.seg).find(l=>d>0||l.seg>MIN);if(!o)break;o.seg+=d>0?.5:-.5;d+=d>0?-.5:.5;}}
[8,11,15,30,60].forEach(t=>{const b=cria('button','',t+' s');b.type='button';b.dataset.t=t;b.onclick=()=>{if(!linha.length)return avisar('Escolha primeiro uma cena.');marcarPasso();duracao(t);desenhar();salvar();};$('atalhos').append(b);});
{const r=$('durR');let dentro=false;r.oninput=()=>{if(!dentro){marcarPasso();dentro=true;}duracao(+r.value);desenhar();};r.onchange=()=>{dentro=false;desenhar();salvar();};}
$('desfaz').onclick=()=>{const p=passado.pop();if(!p)return;[linha,sugestao]=JSON.parse(p);desenhar();salvar();};
$('apagaCena').onclick=()=>apagar(sel);
function apagar(k){const i=linha.findIndex(l=>l.k===k);if(i<0||!editando())return;marcarPasso();linha.splice(i,1);sugestao=false;sel=linha[Math.min(i,linha.length-1)]?.k??null;desenhar();salvar();$('cenas').querySelector('.sel')?.focus();}
function minimo(){const s=soma(linha);if(linha.length&&s<3)linha.at(-1).seg+=3-s;}
function desenhar(){minimo();desenharModelos();const w=$('cenas').clientWidth||600,bs=blocos(),T=total();if(!travaPps)pps=w/Math.max(9,T);
  const c=$('cenas'),velhos=new Map([...c.querySelectorAll('.bloco')].map(e=>[e.dataset.k,e]));let x=0;const todos=bs.length?[...bs,{k:'fim',cena:'fim',seg:FIM}]:[];c.querySelector('.vaziaL')?.remove();
  for(const b of todos){let el=velhos.get(''+b.k);velhos.delete(''+b.k);const X=x*pps,W=b.seg*pps;if(!el){el=cria('button','bloco');el.type='button';el.dataset.k=b.k;el.dataset.cena=b.cena;el.innerHTML='<span></span>';if(b.cena!=='fim'){el.append(cria('i','alca'));manejar(el,b.k);}else{el.classList.add('fim');el.tabIndex=-1;}c.append(el);el._x=X;}
    const nm=b.cena==='fim'?'Encerramento':CENAS[b.cena]?.[0]||b.cena;el.firstChild.innerHTML='';el.firstChild.append(nm,cria('small','',seg(b.seg)));el.setAttribute('aria-label',b.cena==='fim'?`Encerramento com nome, preço e contato, ${seg(b.seg)}`:`${nm}, ${seg(b.seg)}. Setas mudam a ordem, mais e menos mudam a duração, Delete apaga`);
    el.classList.toggle('sel',b.k===sel&&!vista);el.style.width=W+'px';if(!el.classList.contains('leva')){const de=el._x;el.style.transform=`translateX(${X}px)`;if(de!==X&&!travaPps)anima(el,[{transform:`translateX(${de}px)`},{transform:`translateX(${X}px)`}],{duration:550,easing:MOLA});el._x=X;}x+=b.seg;}
  velhos.forEach(e=>e.remove());if(!bs.length){const v=cria('span','vaziaL',falar(midia.length?'Escolha uma cena para começar':'Adicione uma peça e escolha uma cena'));c.append(v);}
  // A ordem no documento acompanha a visual, para o Tab e o leitor de tela.
  if(!travaPps){const q=[...c.querySelectorAll('.bloco')],o=todos.map(b=>q.find(e=>e.dataset.k===''+b.k));if(o.some((e,i)=>e!==q[i])){const foco=document.activeElement;o.forEach(e=>c.append(e));if(c.contains(foco))foco.focus({preventScroll:true});}}
  if(!c.querySelector('.andam'))c.append(cria('div','andam'));c.querySelector('.andam').style.width=T*pps+'px';
  const r=$('regua'),passo=pps>=34?1:pps>=16?2:5,chR=[passo,Math.ceil(w/pps)].join();if(r.dataset.ch!==chR){r.dataset.ch=chR;r.textContent='';for(let s=0;s*pps<w;s++)r.append(cria('span','',s%passo?'':s+(s?'':' s')));}[...r.children].forEach((e,i)=>{e.style.transform=`translateX(${i*pps}px)`;});
  $('durR').value=T;$('durT').textContent=T?seg(T):'';$('durR').disabled=!bs.length;[...$('atalhos').children].forEach(b=>{b.setAttribute('aria-pressed',+b.dataset.t===T);b.disabled=!bs.length||+b.dataset.t<bs.length*MIN+FIM;});$('desfaz').disabled=!passado.length;$('apagaCena').disabled=!linha.some(l=>l.k===sel);
  $('tTotal').textContent=rel(T);$('agulha').setAttribute('aria-valuemax',T);faixaTextos();onda(w,T);tempo=Math.min(tempo,T);agulhar();cenar();botaoGravar();}
function faixaTextos(){const t=$('textos'),bs=blocos();t.textContent='';const f=(txt,a,s)=>{if(!txt||s<=0)return;const e=cria('span','',txt);e.style.width=s*pps-2+'px';e.style.transform=`translateX(${a*pps+1}px)`;t.append(e);};
  if(bs.length)f([val('nome'),val('frase')].filter(Boolean).join(' · ')||'Nome e frase',0,Math.min(bs[0].seg,60));f([val('nome'),val('preco'),val('contato')].filter(Boolean).join(' · ')||'Nome, preço e contato',soma(bs),bs.length?FIM:0);}
// A trilha do comercial é feita a 120 batidas por minuto: o desenho marca as batidas reais, a cada meio segundo.
function onda(w,T){const c=$('onda'),r=Math.min(2,devicePixelRatio||1),h=c.clientHeight;if(c._w!==w*r){c.width=c._w=w*r;c.height=h*r;}const g=c.getContext('2d');g.setTransform(r,0,0,r,0,0);g.clearRect(0,0,w,h);g.fillStyle='#8a6a48';for(let x=0;x<T*pps;x+=4){const t=x/pps,b=t%.5,q=Math.abs(Math.sin(x*12.9898)*43758.5453)%1,a=Math.min(1,t/.4)*Math.min(1,(T-t)/1.2)*(.16+.7*Math.exp(-b*9)*(t%2<.5?1:.72)+.2*q),H=Math.max(2,a*h*.92);g.fillRect(x,(h-H)/2,2.500,H);}}
function manejar(el,k){el.addEventListener('pointerdown',e=>{if(e.button||!editando())return;const b=linha.find(l=>l.k===k);if(!b)return;e.preventDefault();el.focus({preventScroll:true});sel=k;const antes=JSON.stringify([linha.map(l=>({...l})),sugestao]);el.setPointerCapture(e.pointerId);const estica=e.target.classList.contains('alca'),x0=e.clientX,s0=b.seg,X0=el._x;let mv=false;travaPps=true;desenhar();
    const move=e=>{const d=e.clientX-x0;if(!mv&&Math.abs(d)<4)return;mv=true;sugestao=false;
      if(estica){const outros=soma(linha)-b.seg;b.seg=lim(meio(s0+d/pps),Math.max(MIN,3-outros),57-outros);const w=$('cenas').clientWidth;if(total()*pps>w)pps=w/total();desenhar();return;}
      el.classList.add('leva');el.style.transform=`translateX(${lim(X0+d,-20,$('cenas').clientWidth)}px)`;const c=(X0+d+el.offsetWidth/2)/pps;let i=0,s=0;for(const l of linha){if(l===b)continue;if(c>s+l.seg/2)i++;s+=l.seg;}const j=linha.indexOf(b);if(i!==j){linha.splice(i,0,linha.splice(j,1)[0]);const velho=new Map([...$('cenas').querySelectorAll('.bloco')].map(o=>[o,o._x]));desenhar();velho.forEach((x,o)=>{if(o!==el&&x!==o._x)anima(o,[{transform:`translateX(${x}px)`},{transform:`translateX(${o._x}px)`}],{duration:500,easing:MOLA});});}};
    const fim=()=>{el.removeEventListener('pointermove',move);el.removeEventListener('pointerup',fim);el.removeEventListener('pointercancel',fim);travaPps=false;if(el.classList.contains('leva')){el.classList.remove('leva');el._x=new DOMMatrix(getComputedStyle(el).transform).e;}if(mv){passado.push(antes);salvar();}desenhar();if(!mv&&!estica&&ativa)ir(soma(linha.slice(0,linha.indexOf(b)))+.01);};
    el.addEventListener('pointermove',move);el.addEventListener('pointerup',fim);el.addEventListener('pointercancel',fim);});
  el.addEventListener('focus',()=>{if(sel!==k&&editando()){sel=k;desenhar();}});
  el.addEventListener('keydown',e=>{if(!editando())return;const i=linha.findIndex(l=>l.k===k),b=linha[i],d={ArrowLeft:-1,ArrowRight:1}[e.key],s={'+':.5,'=':.5,'-':-.5}[e.key];if(!b)return;
    if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();return apagar(k);}if(d&&linha[i+d]){e.preventDefault();marcarPasso();sugestao=false;linha.splice(i+d,0,linha.splice(i,1)[0]);}else if(s){e.preventDefault();marcarPasso();sugestao=false;b.seg=lim(b.seg+s,MIN,57-soma(linha)+b.seg);}else return;desenhar();salvar();});}

/* ---------- agulha e transporte ---------- */
const rel=t=>`${Math.floor(t/60)}:${(t%60).toFixed(1).padStart(4,'0').replace('.',',')}`;
function agulhar(){$('agulha').style.transform=`translateX(${tempo*pps-1}px)`;$('agulha').setAttribute('aria-valuenow',tempo.toFixed(1));$('tAgora').textContent=rel(tempo);}
function cenar(){if(!ativa?.pronta)return;const c=midia.length>1&&junto&&midia.every(m=>m.pronta)?{tipo:'colecao',pecas:midia.map(m=>({id:m.id,graus:m.graus}))}:cenarioDe(ativa);const ch=JSON.stringify(c);if(ch!==cenar.ch||!previa.palco){cenar.ch=ch;previa.palco=previa.cenario(c);}previa.blocos=[...linha,{cena:'fim',seg:FIM}];}
function ir(t,quieto){tempo=lim(t,0,total());agulhar();if(est()==='pronto'){const v=$('video');if(!quieto&&v.duration)v.currentTime=Math.min(tempo,v.duration-.05);return;}
  if(est()!=='previa'||!ativa?.pronta)return;if(foto?.on)return;previa.modo='linha';previa.tempo=tempo;const a=linha[0]?.seg||0,f=soma(linha);$('palco').dataset.txt=tempo>=f?'fecha':tempo<a?'abre':'nada';
  let s=0,n='Encerramento';for(const b of linha){s+=b.seg;if(tempo<s){n=CENAS[b.cena][0];break;}}$('selo').textContent='Prévia · '+n;}
function botaoToca(){$('bToca').innerHTML=ic(tocando?'pausa':'toca');$('bToca').setAttribute('aria-label',tocando?'Pausar':'Tocar');previa.tocando=tocando;}
let ultT=0;function passoT(a){if(!tocando)return;const dt=Math.min(.1,(a-ultT)/1000);ultT=a;if(est()==='pronto')ir($('video').currentTime,true);else{ir(tempo+dt);if(tempo>=total()){tocando=false;botaoToca();return;}}requestAnimationFrame(passoT);}
function tocar(){if(est()==='pronto'){$('video').play().catch(()=>{});return;}if(!ativa?.pronta||est()!=='previa'||foto?.on)return;if(tempo>=total()-.05)tempo=0;if(tocando)return;tocando=true;botaoToca();ultT=performance.now();requestAnimationFrame(passoT);}
function parar(){if(est()==='pronto')$('video').pause();if(!tocando)return;tocando=false;botaoToca();}
const alternar=()=>tocando?parar():tocar();
$('bToca').onclick=$('video').onclick=alternar;$('bIni').onclick=()=>ir(0);$('bFim').onclick=()=>{parar();ir(total()-(est()==='pronto'?.1:.001));};
$('video').onplay=()=>{if(est()!=='pronto')return;if(!tocando){tocando=true;botaoToca();ultT=performance.now();requestAnimationFrame(passoT);}};$('video').onpause=$('video').onended=()=>{if(est()==='pronto'){tocando=false;botaoToca();}};
{const p=$('pista');let on=false;const busca=e=>ir((e.clientX-p.getBoundingClientRect().x)/pps);const ini=e=>{if(e.button||est()==='gravando')return;on=true;e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);parar();busca(e);};for(const el of[$('regua'),$('agulha'),$('onda'),$('textos')]){el.onpointerdown=ini;el.onpointermove=e=>on&&busca(e);el.onpointerup=el.onpointercancel=()=>{on=false;};}
$('agulha').onkeydown=e=>{const d={ArrowLeft:-.5,ArrowRight:.5}[e.key];if(d&&est()!=='gravando'){e.preventDefault();parar();ir(tempo+d);}};}
addEventListener('keydown',e=>{if(e.target.matches?.('input'))return;if(e.key===' '&&!e.target.closest?.('button,a')){e.preventDefault();alternar();}if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'&&editando()){e.preventDefault();$('desfaz').click();}});
{const v=$('video'),r=$('vol');let g=.3;try{const x=parseFloat(localStorage['cinema-volume']);if(x>=0&&x<=1)g=x;}catch{}let antes=g||.3;const por=x=>{v.volume=x;v.muted=!x;r.value=x;$('bMudo').innerHTML=ic(x?'som':'mudo');$('bMudo').setAttribute('aria-label',x?'Tirar o som':'Ligar o som');};por(g);const guarda=()=>{try{localStorage['cinema-volume']=v.volume;}catch{}};
r.oninput=()=>{por(+r.value);if(+r.value)antes=+r.value;guarda();};$('bMudo').onclick=()=>{if(v.volume)antes=v.volume;por(v.volume?0:antes);guarda();};}
let ultW=0;new ResizeObserver(()=>{const w=$('cenas').clientWidth;if(w&&w!==ultW){ultW=w;desenhar();}}).observe($('cenas'));

/* ---------- gravar ---------- */
// Um pedido por vídeo: peças separadas x cenas separadas.
function planejar(){const ps=midia.filter(m=>m.pronta);if(!ps.length)return[];const grupos=ps.length>1&&junto?[null]:ps,r=[];
  for(const m of grupos){let cs=linha.filter(l=>!ENCAIXE(l.cena)||m?.tipo==='montagem').map(l=>({cena:l.cena,segundos:l.seg}));if(!cs.length)cs=[{cena:'giro',segundos:5}];const lotes=separar&&cs.length>1?cs.map(c=>[{...c,segundos:Math.max(3,c.segundos)}]):[cs];
    for(const c of lotes)r.push({m,cenas:c,seg:c.reduce((a,b)=>a+b.segundos,0)+FIM});}
  return r;}
async function bater(){const c=$('claquete'),b=c.querySelector('.braco');$('clNome').textContent=val('nome');if(calmo())return;
  const D=1250;c.animate([{transform:'translate(-30%,190%) rotate(-24deg)',opacity:1,easing:'cubic-bezier(.2,.9,.3,1)'},{transform:'translate(0,-6%) rotate(4deg)',opacity:1,offset:.3},{transform:'none',opacity:1,offset:.42},{transform:'translateY(3%)',opacity:1,offset:.56},{transform:'none',opacity:1,offset:.76,easing:'cubic-bezier(.6,-.3,.8,.4)'},{transform:'translate(25%,220%) rotate(20deg)',opacity:1}],{duration:D});
  b.animate([{transform:'rotate(0)'},{transform:'rotate(0)',offset:.24,easing:SAI},{transform:'rotate(-27deg)',offset:.44},{transform:'rotate(-31deg)',offset:.5,easing:'cubic-bezier(.8,0,1,.6)'},{transform:'rotate(0)',offset:.565},{transform:'rotate(-4deg)',offset:.61},{transform:'rotate(0)',offset:.65},{transform:'rotate(0)'}],{duration:D});
  $('moldura').animate([{transform:'none'},{transform:'translateY(7px) scale(.985)',offset:.12},{transform:'translateY(-4px) scale(1.006)',offset:.4},{transform:'none'}],{duration:420,delay:D*.565,easing:'ease-out'});
  await new Promise(r=>setTimeout(r,D*.8));previa.pulso();}
const corpoBase=d=>({nome:d.nome.trim(),frase:val('frase')||'Impresso em 3D, do seu jeito',preco:(d.preco||'').trim(),contato:val('contato'),cor:cores[0],cor2:cores[1],cor3:cores[2]||cores[1],...acab,...(NA_WEB?{variacoes:cores.slice(1).map((cor,i)=>({cor,...vac[i+1]})),...(quantas(d.id?d:null)>1&&!(midia.length>1&&junto)?{copias:{n:quantas(d.id?d:null),cada:copias.cada}}:{})}:{}),tema:tema(),original:original&&!!midia.find(palDe),movimento:movAgora(),...(NA_WEB&&midia.length?{imprimir}:{}),...(NA_WEB&&somEscolhido?{musica:somEscolhido}:{})});
const corpoFonte=m=>m?{[m.tipo==='montagem'?'montagem':'modelo']:m.id,frente_graus:m.graus}:{modelos:midia.map(m=>m.id),frentes:midia.map(m=>m.graus)};
$('ficha').onsubmit=async e=>{e.preventDefault();if(foto?.on&&est()==='previa')return foto.tirar();if(!midia.some(m=>m.pronta)||enviando||est()==='gravando')return;if(est()==='pronto')voltar();avisar('');
  if(midia.some(m=>!m.pronta))return avisar('Espere todas as peças terminarem de abrir.');if(!linha.length){avisar('Escolha um modelo de gravação.');return;}
  const plano=planejar(),semNome=plano.find(p=>!(p.m?p.m.nome:proj.nome)?.trim());if(semNome){if(semNome.m)ativar(semNome.m);avisar('Dê um nome para a peça.');aba('textos');return $('nome').focus();}
  parar();const s=++sessao;enviando=true;ultimoQ=-1;tempo=0;document.activeElement?.blur();soltarAtiva();vista=plano[0].cenas.map((c,i)=>({k:'v'+i,cena:c.cena,seg:c.segundos}));estado('gravando');filme=null;placar({estado:'fila',quadros_feitos:0,quadros_total:Math.round(plano[0].seg*30),nome:plano[0].m?.nome||proj.nome});
  const fazer=async()=>{const ids=[];for(const p of plano){const d=p.m||proj,n=d.nome.trim();const corpo={...corpoBase(d),...corpoFonte(p.m),cenas:p.cenas,modo:'juntos'};if(NA_WEB&&plano.length>1)corpo.lote=plano.flatMap(x=>x.cenas.map(c=>c.cena));
      if(mov.on&&mov.tipo==='clicker')corpo.movimento=p.m?clickDe(await clickerDe(p.m)):null; // cada peça com o seu botão
      if(corpo.movimento?.tipo==='vida'&&p.m&&p.m!==ativa){const r=(p.m.solidos??2)>1?await previa.reconhecer(p.m.id,`${p.m.arq||''} ${p.m.nome||''}`).catch(()=>null):null;corpo.movimento=r?{...corpo.movimento,bicho:r.palpite?.tipo||'cobra'}:null;} // cada peça com o seu bicho
      try{const r=await mandar('/api/filmes','POST',corpo);ids.push(...(r.ids||[r.id]));}catch(e){if(!ids.length)throw e;avisar(`${n}: ${e.message}`);}}return ids;};
  try{const[ids]=await Promise.all([fazer(),bater()]);enviando=false;lote.push(...ids);if(s===sessao)acompanhar(ids[0],s);}
  catch(err){enviando=false;if(s===sessao){estado('previa');avisar(err.message);}}};

const ROT={fila:'Na fila',gravando:'Criando o vídeo',montando:'Montando o vídeo',pronto:'Pronto',erro:'Parou com erro',cancelado:'Cancelado'},ATIVO=['gravando','montando','fila'];
function placar(f){const t=f.quadros_total||330,n=f.quadros_feitos||0,s=String(n).padStart(3,'0'),el=$('gN');$('gEstado').textContent=ROT[f.estado]||f.estado;$('gNome').textContent=f.nome||'';$('gT').textContent='de '+t;if(est()==='gravando')$('gravarTxt').textContent=`Criando ${Math.floor(Math.min(1,n/t)*100)}%`;
  if(el.children.length!==s.length)el.innerHTML=[...s].map(()=>'<b>0</b>').join('');[...s].forEach((c,i)=>{const b=el.children[i];if(b.textContent!==c){b.textContent=c;anima(b,[{transform:'translateY(.45em)',opacity:0},{transform:'none',opacity:1}],{duration:520,easing:MOLA,delay:(s.length-i-1)*30});}});
  const g=Math.round(f.segundos||0),falta=porQuadro&&n<t?Math.round((t-n)*porQuadro/60):0;$('gSeg').textContent=`${Math.floor(g/60)}:${String(g%60).padStart(2,'0')} de trabalho`+(falta?`, faltam ~${falta} min`:'');$('gMsg').textContent=f.mensagem||'';
  tempo=total()*n/t;agulhar();const a=$('cenas').querySelector('.andam');if(a)a.style.transform=`scaleX(${1-Math.min(1,n/t)})`;}
function quadro(f,s){if(ultimoQ<0)feitosQ=0;const n=f.ultimo_quadro;if(n==null||n===ultimoQ||!(f.quadros_feitos>0))return;const im=new Image();im.onload=()=>{if(s!==sessao||f.quadros_feitos<feitosQ)return;feitosQ=f.quadros_feitos;const cv=$('quadros'),x=cv.getContext('2d'),prim=ultimoQ<0;
    if(prim){cv.width=im.naturalWidth;cv.height=im.naturalHeight;}x.drawImage(im,0,0,cv.width,cv.height);ultimoQ=n;cv.classList.add('on');
    if(prim){anima(cv,[{transform:'scale(1.12)'},{transform:'none'}],{duration:900,easing:MOLA});setTimeout(()=>{if(ultimoQ>=0&&est()==='gravando')previa.ativo=false;},450);}};im.src=`/api/filmes/${f.id}/quadro/${n}`;}
function verCenas(f){const c=f.cenas||f.cfg?.cenas;const l=Array.isArray(c)?c.map((x,i)=>({k:'v'+i,cena:x.cena||x,seg:x.segundos||null})):[];const T=(f.quadros_total||330)/30;const v=l.length?l:[{k:'v0',cena:'impressao',seg:null},{k:'v1',cena:'cores',seg:null}];v.forEach(x=>x.seg??=(T-FIM)/v.length);vista=v;}
async function acompanhar(id,s){clearTimeout(relogio);if(s!==sessao)return;try{itens=(await api('/api/filmes')).itens||[];if(s!==sessao)return;terminou(id);const f=itens.find(x=>x.id===id);filaTela();if(!f)throw new Error('Este vídeo não está mais na lista.');const novo=filme?.id!==f.id;filme=f;
    if(novo){verCenas(f);desenhar();}
    if(f.estado==='pronto'||f.estado==='erro'||f.estado==='cancelado'){const prox=itens.filter(x=>ATIVO.includes(x.estado)).sort((a,b)=>ATIVO.indexOf(a.estado)-ATIVO.indexOf(b.estado)||String(a.criado_em).localeCompare(b.criado_em))[0];
      if(f.estado!=='pronto'&&!/cancelado/i.test(f.mensagem||''))deuErro(f);
      if(prox){if(f.estado==='pronto')recado(`${f.nome} ficou pronto.`,'Ver agora',()=>{sessao++;clearTimeout(relogio);mostrar(f);vigiar();});ultimoQ=-1;$('quadros').classList.remove('on');previa.ativo=true;relogio=setTimeout(()=>acompanhar(prox.id,s),700);return;}
      if(f.estado==='pronto'){placar(f);estimar();mostrar(f);}else voltar();return;}
    placar(f);quadro(f,s);}catch(e){if(s!==sessao)return;avisar(e.message);if(/lista/.test(e.message))return voltar();}
  relogio=setTimeout(()=>acompanhar(id,s),700);}
function voltar(){sessao++;clearTimeout(relogio);filme=null;tocando=false;botaoToca();tempo=0;vista=null;ativa=ativa||midia.find(m=>m.pronta)||null;estado(ativa?'previa':'vazio');if(ativa)ativar(ativa);vigiar();}
$('cancelar').onclick=()=>{if(filme?.id)cancelar(filme);};$('outro').onclick=voltar;
async function cancelar(f){try{await api(`/api/filmes/${f.id}/cancelar`,{method:'POST'});if(filme?.id===f.id&&!itens.some(x=>x.id!==f.id&&ATIVO.includes(x.estado)))voltar();else vigiar();}catch(e){avisar(e.message);}}
function mostrar(f){filme=f;const v=$('video');v.poster=`/api/filmes/${f.id}/quadro/${f.ultimo_quadro??0}`;v.onerror=()=>{if(est()==='pronto')avisar('Não consegui abrir este vídeo.');};v.src=f.video_url||`/api/filmes/${f.id}/video`;$('fNome').textContent=f.nome||'';const g=Math.round(f.segundos||0);$('fSeg').textContent=g?`Gravado em ${g>=60?Math.floor(g/60)+' min ':''}${g%60} s nesta máquina.`:'';$('baixar').href=`/api/filmes/${f.id}/video?baixar=1`;
  verCenas(f);tempo=0;estado('pronto');filaTela();v.play().catch(()=>{});}

/* ---------- fila ---------- */
// o detalhe técnico não aparece para a pessoa, mas entra no relato de problema
const deuErro=f=>{const m=f.mensagem||'O vídeo parou antes de terminar.';avisar(m);if(f.detalhe)setTimeout(()=>window.cinemaAnotar?.(`${m} ${f.detalhe}`));};
const sumidos=new Set();let relFila=0;
// quem recarregou ou foi editar outra coisa fica sabendo quando a gravação termina
const andando=new Set();function terminou(menos){for(const f of itens){if(ATIVO.includes(f.estado))andando.add(f.id);else if(andando.delete(f.id)&&f.id!==menos){if(f.estado==='pronto')recado(`${f.nome} ficou pronto.`,'Ver agora',()=>{sessao++;clearTimeout(relogio);mostrar(f);vigiar();},20000);else if(!/cancelado/i.test(f.mensagem||''))deuErro(f);}}}
async function vigiar(){clearTimeout(relFila);try{itens=(await api('/api/filmes')).itens||[];}catch{relFila=setTimeout(vigiar,5000);return;}terminou();filaTela();if(est()!=='gravando'&&itens.some(f=>ATIVO.includes(f.estado)))relFila=setTimeout(vigiar,1500);}
function filaTela(){const ativos=itens.filter(f=>ATIVO.includes(f.estado)),ls=itens.filter(f=>!sumidos.has(f.id)&&(ATIVO.includes(f.estado)||lote.includes(f.id))).reverse();$('filaBox').hidden=!(ls.length>1||(ativos.length&&est()!=='gravando'));const ul=$('fila'),v=new Map([...ul.children].map(e=>[e.dataset.id,e]));
  ls.forEach((f,i)=>{let li=v.get(f.id);v.delete(f.id);if(!li){li=cria('li');li.dataset.id=f.id;li.innerHTML=`<button type="button" class="ab"><b></b><small></small></button><button type="button" class="tira">${ic('x')}</button><i></i>`;ul.insertBefore(li,ul.children[i]||null);anima(li,[{transform:'translateX(28px)',opacity:0},{transform:'none',opacity:1}],{duration:650,easing:MOLA,delay:i*50});}
    const at=ATIVO.includes(f.estado),p=f.quadros_total?f.quadros_feitos/f.quadros_total:0;li.classList.toggle('on',filme?.id===f.id);li.querySelector('b').textContent=f.nome;li.querySelector('small').textContent=(ROT[f.estado]||f.estado)+(f.estado==='gravando'?` ${Math.round(p*100)}%`:f.estado==='fila'&&f.mensagem?`. ${f.mensagem}`:'');li.querySelector('i').style.transform=`scaleX(${f.estado==='pronto'?1:p})`;
    const t=li.querySelector('.tira');t.setAttribute('aria-label',(at?'Cancelar ':'Apagar ')+f.nome);t.onclick=()=>at?cancelar(f):apagarFilme(f);li.querySelector('.ab').onclick=()=>{if(enviando)return;if(f.estado==='pronto'){sessao++;clearTimeout(relogio);mostrar(f);vigiar();}else if(at)retomar(f);else avisar(f.mensagem||'Este vídeo não ficou pronto.');};});
  v.forEach(e=>e.remove());}
const apagando=new Map();function apagarFilme(f){sumidos.add(f.id);if(filme?.id===f.id&&est()==='pronto')voltar();filaTela();const vai=()=>{clearTimeout(apagando.get(f.id));apagando.delete(f.id);fetch('/api/filmes/'+f.id,{method:'DELETE',keepalive:true}).then(r=>{if(!r.ok){sumidos.delete(f.id);filaTela();avisar('Não consegui apagar o vídeo.');}}).catch(()=>{});};apagando.set(f.id,setTimeout(vai,6000));vai.f=vai;apagarFilme.vai.set(f.id,vai);
  recado(`${f.nome} foi apagado.`,'Desfazer',()=>{clearTimeout(apagando.get(f.id));apagando.delete(f.id);sumidos.delete(f.id);filaTela();});}
apagarFilme.vai=new Map();addEventListener('pagehide',()=>{for(const id of apagando.keys())apagarFilme.vai.get(id)?.();});
function retomar(f){const s=++sessao;ultimoQ=-1;filme=null;tocando=false;botaoToca();const c=f.cfg||{};if(!midia.length){for(const k of['frase','contato'])if(c[k]!=null)$(k).value=c[k];proj.nome=c.nome||'';proj.preco=c.preco||'';porVisual(c);porTextos(true);
    if(c.modelo){const m={k:++chaveK,tipo:'peca',id:c.modelo,nome:c.nome,preco:c.preco,arq:'Peça deste vídeo',graus:norm(c.frente_graus||0),ok:true,conf:1};midia.push(m);abrirMalha(m,true).then(()=>{ativa=m;previa.soltar(m.id,m.graus,true);porTextos();listarPecas();desenharFrente();acharFrente(m);}).catch(()=>{midia=midia.filter(x=>x!==m);listarPecas();});}}
  verCenas(f);estado('gravando');placar(f);acompanhar(f.id,s);}

/* ---------- projeto entre telas ---------- */
let relS=0;function salvar(){clearTimeout(relS);relS=setTimeout(gravarSessao,250);}
let ultGrav=null;
// a sessão é desta aba; o localStorage é para quando o app fecha, e só muda quando algo mudou aqui (outra aba pode ter algo mais novo)
function gravarSessao(){if(abrindo)return;const j=projetoTexto();try{sessionStorage.cinemaProjeto=j;}catch{}
  // a limpeza de peças antigas lê o localStorage: cada aba deixa ali quais peças está usando
  try{const a=sessionStorage.cinemaAba||=Math.random().toString(36).slice(2,10),ids=[...new Set(j.match(/\bm[0-9a-f]{8,}\b/g)||[])];if(ids.length)localStorage['cinemaAba_'+a]=Date.now()+' '+ids.join(' ');else delete localStorage['cinemaAba_'+a];}catch{}
  if(j!==ultGrav)try{if(!sessionStorage.cinemaPedido)localStorage.cinemaUltimo=j;ultGrav=j;}catch{}}
function projetoTexto(){return JSON.stringify({midia:[...midia.filter(m=>m.pronta),...pendentes].map(({file,...m})=>m),ativa:ativa?.k,linha,sugestao,junto,separar,proj,chaveK,imprimir,cores,vac,copias,acab,original,mov,musica:somEscolhido,origens:Object.fromEntries(Object.entries(origens).filter(([k])=>midia.some(m=>m.origem==k))),tema:tema(),frase:val('frase'),contato:val('contato')});}
addEventListener('pagehide',gravarSessao);let abrindo=true; // enquanto reabre, o que está guardado não pode ser trocado por um projeto pela metade
async function reabrir(soTexto){let p,deAntes=false;try{const g=sessionStorage.cinemaProjeto;deAntes=!g;p=JSON.parse(g||localStorage.cinemaUltimo||'null');}catch{}if(!p)return false;$('frase').value=p.frase||'';$('contato').value=p.contato||'';porVisual({cor:p.cores[0],cor2:p.cores[1],cor3:p.cores[2],variacoes:p.vac?p.cores.slice(1).map((cor,i)=>({cor,...p.vac[i+1]})):null,copias:p.copias,...p.acab,tema:p.tema,original:p.original??true,movimento:null});if(p.mov)mov=p.mov;porSom(soTexto&&p.musica?.id==='propria'?null:p.musica);Object.assign(origens,p.origens||{});chaveK=p.chaveK||0;if(soTexto||!p.midia?.length)return false;
  ({linha,sugestao,junto,separar,proj}=p);imprimir=p.imprimir==='juntas'?'juntas':'uma';linha=(linha||[]).filter(l=>CENAS[l.cena]);midia=p.midia.map(m=>({...m,pronta:false}));const era=p.ativa;let sumiu=0;for(const m of[...midia]){try{await abrirMalha(m,true);}catch(e){midia=midia.filter(x=>x!==m);if(e.status===404)sumiu++;else pendentes.push({...m,pronta:true});}}
  if(pendentes.length)recado(pendentes.length>1?`${pendentes.length} peças não abriram. Elas continuam no projeto.`:'Uma peça não abriu. Ela continua no projeto.','Tentar de novo',()=>location.reload(),60000);else if(sumiu)avisar(sumiu>1?`${sumiu} peças deste projeto não estão mais guardadas. Adicione os arquivos de novo.`:'Uma peça deste projeto não está mais guardada. Adicione o arquivo de novo.');else if(deAntes)recado('Continuei de onde você parou.','Começar do zero',()=>{parar();foto?.sair();zerar();},12000);
  if(!midia.length){if(!pendentes.length){linha=[];sugestao=true;}desenhar();return false;}ativar(midia.find(m=>m.k===era)||midia[0],true);if(est()==='vazio')estado('previa');desenhar();return true;}
async function abrirMontagem(id){if(!/^a[0-9a-f]{8}$/.test(id))throw new Error('Esta montagem não existe.');const j=await api('/api/montagens/'+encodeURIComponent(id));
  if(j.pecas.some(p=>p.oculta)){const fica=j.pecas.map((p,i)=>p.oculta?-1:i).filter(i=>i>=0),ix=i=>fica.indexOf(i);if(!fica.length)throw new Error('Todas as peças desta montagem estão escondidas. Mostre pelo menos uma em Montar.');j.pecas=fica.map(i=>j.pecas[i]);j.conexoes=(j.conexoes||[]).filter(c=>ix(c.a)>=0&&ix(c.b)>=0).map(c=>({...c,a:ix(c.a),b:ix(c.b)}));}
  const m={k:++chaveK,tipo:'montagem',id:j.id||id,nome:(j.nome||'Montagem').slice(0,24),arq:j.nome,pecas:j.pecas,conexoes:j.conexoes||[],preco:'',info:'Abrindo as peças…',graus:norm(j.frente_graus||0),conf:1};proj.nome=m.nome;midia=[m];linha=[];sugestao=true;listarPecas();await abrirMalha(m);}
async function refazer(id){if(!/^f[0-9a-f]{8}$/.test(id))throw new Error('Este vídeo não existe mais.');const f=await api('/api/filmes/'+id),c=f.cfg||{};
  for(const k of['frase','contato'])$(k).value=c[k]||'';porVisual(c);porSom(c.musica);
  const l=(f.cenas||c.cenas||[]).filter(x=>CENAS[x.cena]&&x.segundos>=MIN).map(x=>({k:++chaveK,cena:x.cena,seg:x.segundos}));linha=l;sugestao=!l.length;junto=true;separar=false;
  const nome=c.nome||f.nome,preco=c.preco||'';if(c.montagem){const cs=linha;await abrirMontagem(c.montagem);linha=cs.length?cs:linha;sugestao=!cs.length;const m=midia[0];m.nome=nome;m.preco=preco;m.graus=norm(c.frente_graus||0);m.ok=true;proj={nome,preco};}
  else{const ids=c.modelos||[c.modelo];proj={nome,preco};midia=ids.map((x,i)=>({k:++chaveK,tipo:'peca',id:x,nome:ids.length>1?`Peça ${i+1}`:nome,arq:nome,preco,graus:norm((c.modelos?c.frentes?.[i]:c.frente_graus)||0),ok:true,conf:1,info:'Lendo a peça…'}));listarPecas();for(const m of midia)await abrirMalha(m,true);midia.forEach(acharFrente);}
  chaveP='';ativar(midia[0],true);if(est()==='vazio')estado('previa');else desenhar();salvar();recado('Projeto refeito a partir deste vídeo. O original continua na Biblioteca.');}
function soltarMalhas(){const usa=JSON.stringify([midia,pendentes]);for(const i of[...previa.malhas.keys()])if(!usa.includes(i))previa.esquecer(i);}
function zerar(){porSom(null);pendentes=[];midia=[];ativa=null;linha=[];sugestao=true;vista=null;proj={nome:'',preco:''};passado=[];for(const k of['nome','frase','preco','contato'])$(k).value='';compor();listarPecas();desenharFrente();estado('vazio');salvar();soltarMalhas();arquivos.clear();}
async function estimar(){try{porQuadro=(await api('/api/estimativa')).segundos_por_quadro||null;}catch{porQuadro=null;}botaoGravar();}

foto=criarFoto({$,cria,ic,api,mandar,avisar,recado,anima,MOLA,calmo,previa,parar,cenar,botaoGravar,est,titulo:()=>donoTexto().nome,corpo:()=>{const m=midia.length>1&&junto?null:ativa,d=m||proj;return{...corpoBase({...d,nome:d.nome?.trim()||'Foto'}),...corpoFonte(m)};},aoSair:()=>{if(ativa?.pronta&&est()==='previa'){previa.modo='livre';$('palco').dataset.txt='tudo';$('selo').textContent='Prévia';}}});
window.__cinema={get s(){return{midia,linha,ativa,origens,cores,acab,foto,corpo:()=>corpoBase(ativa||proj),tempo,tocando,itens,junto,separar,pps,plano:planejar()};},previa,ir,parar};
pintar();temar();passo('frente');listarPecas();desenharFrente();compor();botaoToca();estado('vazio');
anima($('moldura'),[{transform:'translateY(40px) scale(.93)',opacity:0},{transform:'none',opacity:1}],{duration:950,easing:MOLA});
[...$('modelos').children].forEach((c,i)=>anima(c,[{transform:'translateY(26px)',opacity:0},{transform:'none',opacity:1}],{duration:750,easing:MOLA,delay:100+i*45}));
api('/api/saude').then(j=>{$('saude').textContent=j?.blender===false?'Blender não encontrado nesta máquina':'';}).catch(e=>avisar(e.message));estimar();
(async()=>{const q=new URLSearchParams(location.search),mt=q.get('montagem'),rf=q.get('refazer'),rec=location.hash==='#receber',ft=q.get('foto')==='1',ped={nome:(q.get('nome')||'').trim().slice(0,24).trim(),preco:(q.get('preco')||'').trim().slice(0,14)},doPed=!mt&&!rf&&!rec&&!!(ped.nome||ped.preco);if(mt||rf||rec||ft||doPed)history.replaceState(null,'','/printos-cinema/');
  try{if(rf||mt){try{if(rf)await refazer(rf);else{await reabrir(true);await abrirMontagem(mt);}}catch(e){midia=[];ativa=null;linha=[];sugestao=true;chaveP='';listarPecas();const volta=await reabrir().catch(()=>false),fim=volta?'Voltei para o seu projeto anterior.':'Abri o editor vazio.';if(!volta&&!pendentes.length)zerar();recado('');avisar((e.status===404||/não existe/.test(e.message))?(rf?'Este vídeo, ou uma peça dele, não existe mais. ':'Esta montagem, ou uma peça dela, não existe mais. ')+fim:e.message);}}
    else if(rec){const v=await retirar('cinema');await reabrir(!!v);if(v)await receber(Array.isArray(v)?v:[v]);}
    else if(doPed){/* veio da tela Pedidos: vídeo novo, só esperando a peça */doPedido=true;proj={...ped};try{sessionStorage.cinemaPedido='1';/* não toma o lugar do último projeto da pessoa */}catch{}porTextos(true);}
    else await reabrir();}catch(e){avisar(e.message);}finally{abrindo=false;if(mt||rf||rec)gravarSessao();else ultGrav=projetoTexto();}
  if(ft)foto.entrar();await vigiar();const a=itens.filter(f=>ATIVO.includes(f.estado)).sort((x,y)=>ATIVO.indexOf(x.estado)-ATIVO.indexOf(y.estado))[0];if(a&&est()==='vazio'&&!ft)retomar(a);})();
