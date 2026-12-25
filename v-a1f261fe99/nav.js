// Navegação comum do app. Uso: <div id="nav"></div>. Também aceita window.navPrintOS(elemento).
(()=>{
// Celular em pe usa a tela simples (uma etapa por vez); quem preferir volta para tudo em uma pagina.
try{document.documentElement.classList.toggle('leve',localStorage.telaCompleta!=='1');}catch{document.documentElement.classList.add('leve');}
window.telaLeve=()=>document.documentElement.classList.contains('leve')&&matchMedia('(max-width:599px) and (orientation:portrait)').matches;
const TELAS=[
  ['Fatiar','https://sky0ver21.github.io/printos-web/app.html','<path d="M12 3 21 7.5 12 12 3 7.5Z"/><path d="m3 12 9 4.5 9-4.5M3 16.5 12 21l9-4.5"/>',p=>false],
  ['Montar','/printos-cinema/montagem.html','<path d="M4 9h5V7.500a2.500 2.500 0 0 1 5 0V9h5v11H4Z"/><path d="M4 14.500h4M15 14.500h4"/>',p=>p.startsWith('/printos-cinema/montagem')],
  ['Filmar','/printos-cinema/','<rect x="3" y="6" width="12" height="12" rx="2"/><path d="m15 11 6-3.500v9L15 13Z"/>',p=>p==='/printos-cinema/'||p.startsWith('/printos-cinema/index')],
  ['Biblioteca','/printos-cinema/biblioteca.html','<path d="M4 4h4v16H4ZM10 4h4v16h-4ZM16.500 5l3.500-1 1 15.500-3.500.5Z"/>',p=>p.startsWith('/printos-cinema/biblioteca')],
  ['Pedidos','/printos-cinema/pedidos.html','<path d="M6 3h12v18l-3-2-3 2-3-2-3 2ZM9 8h6M9 12h6"/>',p=>p.startsWith('/printos-cinema/pedidos')]];
// No toque ninguém clica nem solta arquivo: os mesmos textos, na fala de quem usa o dedo.
const DEDO=matchMedia('(pointer:coarse)').matches,TOQUE=[[/Solte (sua peça|suas peças|as peças|os arquivos) aqui/,'Escolha $1'],['Solte um arquivo e','Escolha um arquivo e'],['Solte uma peça e','Ponha uma peça e'],['Clique ou arraste para','Toque para levar até'],['Alt + clique copia a cor.',''],[/\bClique (?=(em|na|no|de|onde|para)\b)/g,'Toque '],[/\bclique (?=(em|na|no)\b)/g,'toque '],[/\bclicar (?=(em|na|no)\b)/g,'tocar ']];
window.falar=s=>DEDO&&s?TOQUE.reduce((t,[a,b])=>t.replace(a,b),s):s;
if(DEDO)addEventListener('DOMContentLoaded',()=>{const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);for(let t;t=w.nextNode();)if(/[Cc]li[qc]|Solte/.test(t.data)&&!/SCRIPT|STYLE/.test(t.parentNode.tagName))t.data=falar(t.data);});
const calmo=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
// Mola amostrada, para o indicador ter peso.
const mola=(()=>{const z=.62,w=13,wd=w*Math.sqrt(1-z*z),n=36,T=.8;return'linear('+Array.from({length:n+1},(_,i)=>{const t=i/n*T;return i===n?1:(1-Math.exp(-z*w*t)*(Math.cos(wd*t)+z*w/wd*Math.sin(wd*t))).toFixed(4);}).join()+')';})();
function montar(el){
  if(!el||el.dataset.pronto)return;el.dataset.pronto=1;
  const n=document.createElement('nav');n.className='nv';n.setAttribute('aria-label','Telas do PrintOS');const ind=document.createElement('i');n.append(ind);
  for(const[t,h,d,eh]of TELAS){const a=document.createElement('a');a.href=h;a.innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg><span>${t}</span>`;if(eh(location.pathname))a.setAttribute('aria-current','page');n.append(a);}
  el.append(n);const bt=document.createElement('button');bt.type='button';bt.className='nvB';bt.title=falar('Versão de teste. Clique para relatar um problema');bt.setAttribute('aria-label','Versão Beta: relatar um problema');bt.innerHTML='<span>Beta</span>';bt.onclick=relatar;el.append(bt);const as=[...n.querySelectorAll('a')];let vivo=null;
  const caixa=a=>({x:a.offsetLeft,w:a.offsetWidth});
  const por=c=>{ind.style.width=c.w+'px';ind.style.transform=`translateX(${c.x}px)`;};
  const atual=()=>n.querySelector('[aria-current]');
  function deslizar(a,de){const p=caixa(a);vivo?.cancel();por(p);if(calmo()||!de||!de.w||!p.w)return;
    vivo=ind.animate([{transform:`translateX(${de.x}px) scaleX(${de.w/p.w})`},{transform:`translateX(${p.x}px)`}],{duration:800,easing:mola});}
  function medir(){const a=atual();ind.style.visibility=a?'':'hidden';if(a)por(caixa(a));}
  const chegar=()=>requestAnimationFrame(()=>{medir();const a=atual();let v=-1;try{v=+(sessionStorage.navDe??-1);sessionStorage.removeItem('navDe');}catch{}if(a&&as[v]&&as[v]!==a)deslizar(a,caixa(as[v]));});
  if(document.querySelector('link[href*="nav.css"]'))chegar();
  else{const l=document.createElement('link');l.rel='stylesheet';l.href='/printos-cinema/v-a1f261fe99/nav.css';l.onload=chegar;document.head.append(l);}
  document.fonts?.ready.then(medir);new ResizeObserver(medir).observe(n);
  // Ao chegar em outra tela, o indicador parte de onde estava.
  as.forEach(a=>a.addEventListener('click',e=>{if(e.ctrlKey||e.metaKey||e.shiftKey||e.button)return;const de=atual();if(de===a){e.preventDefault();return;}
    try{sessionStorage.navDe=as.indexOf(de);}catch{}}));
}
// Com o app parado, deixa os arquivos das outras telas guardados: a troca vira instantânea. Na web quem guarda é o service worker.
const vistos=new Set();
async function adiantar(u){u=new URL(u,location.href).href;if(vistos.has(u))return;vistos.add(u);
  try{const r=await fetch(u,{priority:'low'}),t=r.headers.get('content-type')||'';if(!r.ok||!/html|javascript/.test(t))return void await r.arrayBuffer();const s=await r.text(),re=/html/.test(t)?/<(?:script|link)\b[^>]*?\b(?:src|href)="([^"#:]+\.(?:js|css))"/g:s.length<4e5?/(?:from|import)\s*\(?\s*['"](\.?\/[\w./-]+\.js)['"]/g:null;if(re)for(const m of s.matchAll(re))if(!/\/musica\.js$/.test(m[1]))await adiantar(new URL(m[1],u));}catch{}}
const parado=f=>window.requestIdleCallback?requestIdleCallback(f,{timeout:4000}):setTimeout(f,1200);
addEventListener('load',()=>setTimeout(()=>parado(async()=>{if(window.CINEMA_WEB||navigator.connection?.saveData)return;for(const[,h,,eh]of TELAS)if(!eh(location.pathname))await adiantar(h);}),900));
// ---------- Beta: relatar um problema. Só monta um texto para a pessoa copiar: nada sai daqui sozinho.
const VERSAO='Beta 1 (23/12/2026)';
// O relato não leva nome de arquivo nem de peça.
const nomes=()=>[...document.querySelectorAll('#nome,.item b,.pc b,.peca b,#pecas b,.salva b,.esc li b,[data-id] h3,[data-id] b,.esc header p')].map(e=>(e.value||e.textContent||'').trim()).filter(x=>x.length>1).sort((a,b)=>b.length-a.length);
const limpar=t=>nomes().reduce((s,n)=>s.split(n).join('[nome]'),String(t||'')).replace(/[^\n]*\.(stl|3mf|zip|gcode|gco|g|bgcode)\b/gi,'arquivo .$1').replace(/^[^\n]{1,300}?: (?=[A-ZÀ-Ú])/,'peça: ').replace(/[A-Z]:[\\/][^\n"']*[\\/]/g,'').replace(/[?#][^\s)]*/g,'').slice(0,600);
const anotar=window.cinemaAnotar=(t,aviso='')=>{t=limpar(t).trim();if(t)t=aviso+t;if(t)try{sessionStorage.cinemaErro=JSON.stringify({t,q:new Date().toLocaleString('pt-BR'),p:location.pathname});}catch{}};
addEventListener('error',e=>{if(e.message)anotar(e.error?.stack||e.message);});
addEventListener('unhandledrejection',e=>{const r=e.reason;if(r?.name!=='AbortError')anotar(r?.stack||r?.message||r);});
const olharAviso=()=>{const a=document.getElementById('aviso');if(a)new MutationObserver(()=>{const t=a.firstChild?.textContent;if(t)anotar(t,'Aviso: ');}).observe(a,{childList:true,characterData:true,subtree:true});};
async function ficha(){let ult=null;try{ult=JSON.parse(sessionStorage.cinemaErro||'null');}catch{}
  const w=[...document.scripts].map(s=>/\/v-([0-9a-f]+)\//.exec(s.src)?.[1]).find(Boolean),l=[`PrintOS Cinema ${VERSAO}, ${window.CINEMA_WEB?'versão web '+(w||''):'app do computador'}`,`Tela: ${location.pathname.split('/').pop()||'filmar'}, ${innerWidth} x ${innerHeight}, zoom ${Math.round(devicePixelRatio*100)/100}`,`Aparelho: ${navigator.userAgent}`,`Núcleos: ${navigator.hardwareConcurrency||'?'}, memória: ${navigator.deviceMemory?navigator.deviceMemory+' GB ou mais':'não informada'}`];
  try{const g=document.createElement('canvas').getContext('webgl2'),x=g?.getExtension('WEBGL_debug_renderer_info');l.push('Placa de vídeo: '+(g?g.getParameter(x?x.UNMASKED_RENDERER_WEBGL:g.RENDERER):'sem WebGL2'));g?.getExtension('WEBGL_lose_context')?.loseContext();}catch{}
  l.push(`Grava vídeo no navegador: ${window.VideoEncoder?'sim':'não'}, internet: ${navigator.onLine?'sim':'não'}`);
  try{const e=await navigator.storage.estimate();l.push(`Espaço usado: ${Math.round(e.usage/1e6)} MB de ${Math.round(e.quota/1e6)} MB`);}catch{}
  l.push(ult?`Último erro (${ult.q}, ${ult.p}):\n${ult.t}`:'Último erro: nenhum anotado');return l.join('\n');}
async function relatar(){const d=document.createElement('dialog');d.className='nvR';d.setAttribute('aria-labelledby','nvRT');
  d.innerHTML='<h2 id="nvRT">Relatar um problema</h2><p>Nada é enviado sozinho. Escreva o que aconteceu, copie o texto e mande para quem passou o app para você. Seus arquivos não vão junto.</p><label>O que aconteceu?<textarea rows="3" class="nvQ" placeholder="Eu cliquei em… e apareceu…"></textarea></label><label>Vai junto no texto (pode apagar o que quiser)<textarea rows="7" class="nvF"></textarea></label><div><button type="button" class="nvV">Copiar texto</button><button type="button" class="nvN">Fechar</button></div>';
  if(window.abrirAparencia){const b=document.createElement('button');b.type='button';b.className='nvA';b.textContent='Mudar a aparência ou ligar o modo leve';b.style.cssText='all:unset;cursor:pointer;min-height:44px;display:flex;align-items:center;text-decoration:underline;text-underline-offset:4px';b.onclick=()=>{d.close();abrirAparencia();};d.querySelector('p').after(b);}
  if(!/pedidos/.test(location.pathname)){const a=document.createElement('a');a.href=TELAS[4][1];a.textContent='Abrir Pedidos';a.style.cssText='color:inherit;min-height:44px;display:flex;align-items:center;text-underline-offset:4px';d.querySelector('p').after(a);}
  const q=d.querySelector(".nvQ"),f=d.querySelector(".nvF"),v=d.querySelector(".nvV");d.addEventListener('keydown',e=>e.stopPropagation());d.onclose=()=>d.remove();d.querySelector(".nvN").onclick=()=>d.close();
  v.onclick=async()=>{const t=`O que aconteceu: ${q.value.trim()||'(não escrito)'}\n\n${f.value}`;let ok=true;try{await navigator.clipboard.writeText(t);}catch{const a=document.createElement('textarea');a.value=t;d.append(a);a.select();ok=document.execCommand('copy');a.remove();}v.textContent=ok?'Copiado. Agora é só colar na mensagem':'Não consegui copiar. Selecione o texto acima';clearTimeout(v._t);v._t=setTimeout(()=>{v.textContent='Copiar texto';},5000);};
  document.body.append(d);d.showModal();q.focus();f.value=await ficha();}
// A troca animada de tela pode ser interrompida (janela escondida, clique rápido). Não é erro.
for(const n of['pageswap','pagereveal'])addEventListener(n,e=>{const t=e.viewTransition;for(const k of['ready','finished','updateCallbackDone'])t?.[k]?.catch(()=>{});});
window.navPrintOS=montar;window.relatarPrintOS=relatar;
const ir=()=>{montar(document.getElementById('nav'));olharAviso();};
document.readyState==='loading'?document.addEventListener('DOMContentLoaded',ir):ir();
})();
