// Modo Foto da tela Filmar: escolher o ângulo no palco, ver um rascunho e tirar a foto.
const FORM={'9:16':['Story',9/16],'4:5':['Feed',4/5],'1:1':['Quadrada',1],'16:9':['Deitada',16/9]};
const ANG=[['De frente',0,10],['Três quartos',-35,18],['De lado',90,10],['De baixo',-25,-4],['De cima',-30,60]];
export function criarFoto(x){const{$,cria,api,mandar,avisar,recado,anima,MOLA,previa}=x,A=previa.ang;let formato='4:5',textos=true,on=false,ocupada=false,vez=0,relogio=0,mostrando=false,atual=null,ini=0,tique=0;
  // Tempo costumeiro de cada tipo, aprendido nesta máquina, para a barra andar no ritmo certo.
  const costume=r=>+localStorage['cinema-foto-'+(r?'r':'f')]||(r?10:40);
  try{const g=JSON.parse(sessionStorage.cinemaFoto||'{}');if(FORM[g.formato])formato=g.formato;if(g.textos===false)textos=false;if(isFinite(g.az))Object.assign(A,{az:g.az,el:g.el,zoom:g.zoom});}catch{}
  const guardar=()=>{try{sessionStorage.cinemaFoto=JSON.stringify({formato,textos,...A});}catch{}};
  for(const[n,az,el]of ANG){const b=cria('button','',n);b.type='button';b._a=[az,el];b.onclick=()=>{A.az=az;A.el=el;mudou();};$('fAng').append(b);}
  for(const[f,[n,r]]of Object.entries(FORM)){const b=cria('button');b.type='button';b.dataset.f=f;b.innerHTML=`<i style="width:${r>1?22:22*r}px;height:${r>1?22/r:22}px"></i>`;b.append(n);b.setAttribute('aria-label',`${n}, ${f}`);b.onclick=()=>{formato=f;mudou();molde(true);};$('fForm').append(b);}
  $('fZoom').oninput=e=>{A.zoom=+e.target.value;mudou();};$('fTxt').onclick=()=>{textos=!textos;mudou();};$('fVer').onclick=()=>pedir(true);$('fAjusta').onclick=()=>esconder();$('fCancela').onclick=()=>{esconder();recado('Foto cancelada.');};
  previa.girou=()=>mudou();
  document.querySelectorAll('[data-saida]').forEach(b=>{if(b!==document.body)b.onclick=()=>b.dataset.saida==='foto'?entrar():sair();});
  function pinta(){[...$('fAng').children].forEach(b=>b.setAttribute('aria-pressed',Math.abs(b._a[0]-A.az)<2&&Math.abs(b._a[1]-A.el)<2));[...$('fForm').children].forEach(b=>b.setAttribute('aria-pressed',b.dataset.f===formato));$('fZoom').value=A.zoom;$('fTxt').setAttribute('aria-checked',textos);
    document.querySelectorAll('.saida button').forEach(b=>b.setAttribute('aria-checked',(b.dataset.saida==='foto')===on));
    $('fVer').disabled=ocupada||x.est()!=='previa';$('fAjusta').hidden=!mostrando;$('fCancela').hidden=$('fBarra').hidden=!ocupada;$('fDica').hidden=mostrando||ocupada;}
  function palco(){if(!on)return;$('palco').dataset.txt=textos?'tudo':'nada';$('selo').textContent='Prévia da foto';}
  function molde(anda){const r=on?FORM[formato][1]:9/16,m=$('moldura');m.style.setProperty('--ar',r);$('palco').style.setProperty('--e',on?(r>1?.42:r===1?.72:r>.6?.84:1):1);if(anda)anima(m,[{transform:'scale(.95)'},{transform:'none'}],{duration:700,easing:MOLA});}
  function mudou(){if(!on)return;if(mostrando||ocupada)esconder();palco();pinta();guardar();}
  function andar(r){const s=ini?(Date.now()-ini)/1000:0,m=costume(r);$('fBarra').firstChild.style.transform=`scaleX(${s<m?.92*s/m:1-.08*Math.exp((m-s)/m)})`;$('fEst').textContent=ini?`${r?'Preparando o rascunho':'Tirando a foto'}: ${Math.round(s)} s de uns ${Math.round(m)} s`:'Esperando a vez…';}
  function esconder(){vez++;clearTimeout(relogio);clearInterval(tique);if(atual){mandar(`/api/fotos/${atual}/cancelar`,'POST',{}).catch(()=>{});atual=null;}if(ocupada){ocupada=false;x.botaoGravar();}mostrando=false;$('fotoImg').classList.remove('on');$('fPronta').hidden=true;$('fEst').textContent='';palco();pinta();}
  function entrar(){if(on||x.est()==='gravando')return;if(x.est()==='pronto')$('outro').click();x.parar();on=true;previa.fotoOn=true;x.cenar();document.body.dataset.modo='foto';previa.az=A.az-25;molde(true);palco();pinta();x.botaoGravar();
    [...$('fotoBar').children].forEach((c,i)=>anima(c,[{transform:'translateY(18px)',opacity:0},{transform:'none',opacity:1}],{duration:600,easing:MOLA,delay:i*45}));}
  function sair(){if(!on)return;esconder();on=false;previa.fotoOn=false;delete document.body.dataset.modo;molde(true);pinta();x.aoSair();x.botaoGravar();dispatchEvent(new Event('resize'));}
  async function pedir(rascunho){if(ocupada||x.est()!=='previa')return;esconder();const v=++vez;ocupada=true;x.botaoGravar();pinta();if(scrollY>40)scrollTo({top:0,behavior:x.calmo()?'auto':'smooth'});ini=0;andar(rascunho);tique=setInterval(()=>andar(rascunho),200);
    if(!rascunho&&!x.calmo())$('clarao').animate([{opacity:0},{opacity:.9,offset:.12},{opacity:0}],{duration:520,easing:'ease-out'});
    try{const r=await mandar('/api/fotos','POST',{...x.corpo(),angulo:{az:Math.round(A.az*10)/10,el:Math.round(A.el*10)/10,zoom:Math.round(A.zoom*100)/100},formato,textos,rascunho});if(v!==vez){mandar(`/api/fotos/${r.id}/cancelar`,'POST',{}).catch(()=>{});return;}atual=r.id;olhar(r.id,v,rascunho);}
    catch(e){if(v!==vez)return;esconder();avisar(e.message);}}
  async function olhar(id,v,rascunho){if(v!==vez)return;let f;try{f=await api('/api/fotos/'+id);}catch(e){if(v!==vez)return;esconder();return avisar(e.message);}if(v!==vez)return;
    if(f.estado==='erro'||f.estado==='cancelado')atual=null;if(f.estado==='erro'||f.estado==='cancelado'){esconder();return avisar(f.mensagem||'A foto não saiu. Tente de novo.');}
    if(f.estado!=='pronto'&&f.estado!=='pronta'){if(f.estado!=='fila'&&!ini)ini=Date.now();relogio=setTimeout(()=>olhar(id,v,rascunho),600);return;}
    clearInterval(tique);atual=null;if(ini)localStorage['cinema-foto-'+(rascunho?'r':'f')]=Math.max(2,Math.round((Date.now()-ini)/1000));const u=f.url||`/api/fotos/${id}/imagem`,im=$('fotoImg');im.onload=()=>{if(v!==vez)return;ocupada=false;mostrando=true;im.classList.add('on');anima(im,[{transform:'scale(1.06)'},{transform:'none'}],{duration:800,easing:MOLA});$('selo').textContent=rascunho?'Rascunho':'Foto pronta';$('fEst').textContent=rascunho?falar('Assim vai ficar. Se gostou, clique em Tirar foto.'):'Foto pronta!';$('fPronta').hidden=rascunho;if(!rascunho&&matchMedia('(max-width:820px),(max-width:1000px) and (orientation:portrait)').matches)recado('Foto pronta!','Baixar PNG',()=>$('fBaixar').click(),20000);
        if(!rascunho){$('fBaixar').href=u;$('fBaixar').download=(x.titulo()||'foto').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^A-Za-z0-9]+/g,'-').toLowerCase()+'.png';}pinta();x.botaoGravar();};
    im.onerror=()=>{if(v!==vez)return;esconder();avisar('A foto ficou pronta, mas não consegui abrir a imagem.');};im.src=u;}
  molde();pinta();
  return{get on(){return on;},get ocupada(){return ocupada;},entrar,sair,mudou,palco,pinta,tirar:()=>pedir(false),estado:()=>({formato,textos,mostrando,...A})};}
