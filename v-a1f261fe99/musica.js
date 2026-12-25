// Música do vídeo (só na versão web): biblioteca própria, arquivo da pessoa ou sem som. A escolha viaja no pedido como cfg.musica.
const cria=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e;},LIMITE=30e6;
export async function musica({escolha,trocou,cenas,avisar}){
  const{MUSICAS}=await import('./motor/musicas.js');let atual={id:'padrao',...(escolha||{})},ctx=null,fonte=null,tocando=null,vez=0,carga=0,obra=null,dlg=null;const prontas=new Map();
  const nome=()=>atual.id==='nenhuma'?'Sem música':atual.id==='propria'?atual.nome||'Minha música':MUSICAS.find(m=>m.id===atual.id)?.nome||'Padrão';
  const parar=()=>{vez++;obra?.terminate();obra=null;try{fonte?.stop();}catch{}fonte=null;tocando=null;pinta();};
  const som=()=>ctx??=new(window.AudioContext||webkitAudioContext)();
  async function ouvir(id){if(tocando===id)return parar();parar();const minha=++vez;tocando=id;pinta();const c=som();c.resume();
    try{let b,de=0;if(id==='propria'){b=await c.decodeAudioData(await(await pegar(atual.arquivo)).arrayBuffer());de=atual.inicio||0;}
      else{const cs=cenas(),ch=id+JSON.stringify(cs);b=prontas.get(ch);if(!b){const p=await new Promise((ok,no)=>{const w=new Worker(new URL('./motor/previa-som.js',import.meta.url).href,{type:'module'});obra=w;w.onmessage=e=>{w.terminate();ok(e.data);};w.onerror=e=>{w.terminate();no(e);};w.postMessage({id,cenas:cs});});b=c.createBuffer(2,p.N,p.R);b.copyToChannel(p.e,0);b.copyToChannel(p.d,1);if(prontas.size>5)prontas.delete(prontas.keys().next().value);prontas.set(ch,b);}}
      if(minha!==vez)return;fonte=c.createBufferSource();fonte.buffer=b;const g=c.createGain();g.gain.value=.7;fonte.connect(g).connect(c.destination);fonte.onended=()=>{if(minha===vez){tocando=null;pinta();}};fonte.start(0,Math.min(de,Math.max(0,b.duration-1)),20);}
    catch(e){console.warn(e);if(minha===vez){parar();avisar('Não consegui tocar esta música.');}}}
  const pegar=async id=>{const r=await fetch('/api/musica/'+id);if(!r.ok)throw new Error('sumiu');return r.blob();};
  const mudar=m=>{carga++;atual=m;trocou(m.id==='padrao'?null:m);pinta();};
  async function subir(f){const aviso=dlg.querySelector('.muA');aviso.textContent='';if(!f)return;if(f.size>LIMITE)return aviso.textContent='O arquivo passa de 30 MB. Use uma música menor.';
    aviso.textContent='Abrindo a música…';const minha=++carga,velha=()=>minha!==carga&&(aviso.textContent==='Abrindo a música…'&&(aviso.textContent=''),true);
    // o tamanho em disco engana: uma hora de MP3 leve ocuparia mais de 1 GB aberta
    const dura=await new Promise(ok=>{const a=new Audio(),u=URL.createObjectURL(f),fim=v=>{clearTimeout(t);URL.revokeObjectURL(u);a.removeAttribute('src');ok(v);},t=setTimeout(fim,4000,0);a.preload='metadata';a.onloadedmetadata=()=>fim(a.duration);a.onerror=()=>fim(0);a.src=u;});
    if(velha())return;if(dura>420)return aviso.textContent='A música passa de 7 minutos. Corte um trecho menor e tente de novo.';let b;try{b=await som().decodeAudioData(await f.arrayBuffer());}catch{if(velha())return;return aviso.textContent='Não consegui abrir este arquivo. Use MP3, M4A, WAV ou OGG.';}
    if(velha())return;if(b.duration<3)return aviso.textContent='A música precisa ter pelo menos 3 segundos.';
    const r=await fetch('/api/musica',{method:'POST',body:f}).catch(()=>null);if(!r?.ok){const j=await r?.json().catch(()=>null);return aviso.textContent=j?.mensagem||'Não consegui guardar a música neste aparelho.';}
    const guardada=(await r.json()).id;if(velha())return;aviso.textContent='';if(!dlg.open)avisar('Sua música está pronta para usar.');parar();mudar({id:'propria',arquivo:guardada,nome:f.name.replace(/\.[^.]+$/,'').slice(0,40)||'Minha música',inicio:0,dura:Math.floor(b.duration)});}
  function pinta(){for(const e of document.querySelectorAll('.muNome'))e.textContent=nome();if(!dlg)return;
    for(const l of dlg.querySelectorAll('.muL')){const id=l.dataset.id,on=id===atual.id;l.querySelector('.muE').setAttribute('aria-checked',on);const o=l.querySelector('.muO');if(o){o.textContent=tocando===id?'■':'▶';o.setAttribute('aria-label',(tocando===id?'Parar ':'Ouvir ')+l.dataset.nome);o.hidden=id==='propria'&&!atual.arquivo;}}
    const p=dlg.querySelector('.muP'),tem=atual.id==='propria';p.hidden=!tem;if(tem){p.querySelector('b').textContent=atual.nome;const r=p.querySelector('input');r.max=Math.max(0,(atual.dura||3)-3);r.value=atual.inicio||0;p.querySelector('output').textContent=rel(atual.inicio||0);}}
  const rel=s=>`${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,'0')}`;
  function abrir(){if(!dlg){dlg=cria('dialog','mu');dlg.setAttribute('aria-labelledby','muT');dlg.innerHTML='<header><h2 id="muT">Música do vídeo</h2><button type="button" class="muX" aria-label="Fechar">×</button></header><div class="muR" role="radiogroup" aria-labelledby="muT"></div><div class="muP" hidden><p>Tocando de <b></b></p><label>Começar em <output></output><input type="range" min="0" step="1"></label></div><p class="muA" role="status"></p><p class="muD">Quer um som em alta do TikTok ou do Instagram? Escolha “Sem música” e coloque o som lá dentro, na hora de postar. No seu arquivo, use só música que você pode usar em propaganda.</p><button type="button" class="muS">Pronto</button><input type="file" accept="audio/*,.mp3,.m4a,.wav,.ogg" hidden>';
      const li=(id,n,d,plano,ouve=true)=>{const l=cria('div','muL');l.dataset.id=id;l.dataset.nome=n;if(ouve){const o=cria('button','muO');o.type='button';o.onclick=()=>ouvir(id);l.append(o);}else l.append(cria('span','muV'));const b=cria('button','muE');b.type='button';b.setAttribute('role','radio');b.append(cria('b','',n),cria('small','',d));if(plano)b.append(cria('i','',plano));
        b.onclick=()=>{if(id==='propria'){dlg.querySelector('input[type=file]').click();return;}if(id!==atual.id){parar();mudar({id});}};l.append(b);dlg.querySelector('.muR').append(l);};
      li('nenhuma','Sem música','Para usar um som em alta na hora de postar',null,false);li('propria','Usar minha música','MP3, M4A ou WAV do seu aparelho','Pro');for(const m of MUSICAS)li(m.id,m.nome,m.clima,m.premium?'Premium':null);
      dlg.querySelector('input[type=file]').onchange=e=>{subir(e.target.files[0]);e.target.value='';};dlg.querySelector('.muP input').oninput=e=>{mudar({...atual,inicio:+e.target.value});if(tocando)parar();};
      dlg.querySelector('.muX').onclick=dlg.querySelector('.muS').onclick=()=>dlg.close();dlg.onclose=parar;dlg.onclick=e=>{if(e.target===dlg)dlg.close();};document.body.append(dlg);}
    pinta();dlg.showModal();dlg.querySelector('[aria-checked=true]')?.scrollIntoView({block:'nearest'});}
  pinta();return{abrir,parar,pegar:()=>atual.id==='padrao'?null:{...atual},definir:m=>{carga++;atual={id:'padrao',...(m||{})};pinta();}};
}
