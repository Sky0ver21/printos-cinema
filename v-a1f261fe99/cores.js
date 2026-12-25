// Filamentos do PrintOS: lista, acabamentos, carretel desenhado e a paleta usada em Filmar e Montar.
// Uso simples:  import{FILAMENTOS,ACABAMENTOS,carretel,criarPaleta}from'./cores.js'
//   const p=criarPaleta(elemento,{valor:{cor,acabamento,cor_b},aoEscolher(v){...}});  p.valor({cor,acabamento,cor_b});
// soCor:true esconde o acabamento (para onde só a cor vale).
// Um valor é sempre {cor:"#RRGGBB",acabamento:"padrao"...,cor_b:"#RRGGBB"|null}, pronto para a API.
export const ACABAMENTOS=[
  {id:'padrao',nome:'Liso',dica:'O plástico comum, com brilho leve'},{id:'fosco',nome:'Fosco',dica:'Sem brilho, esconde as camadas'},
  {id:'seda',nome:'Seda',dica:'Brilho forte e macio'},{id:'metalico',nome:'Metálico',dica:'Parece metal'},{id:'cromado',nome:'Cromado',dica:'Metal polido, espelhado'},
  {id:'translucido',nome:'Transparente',dica:'A luz atravessa'},{id:'brilha',nome:'Brilha no escuro',dica:'Acende quando falta luz'},
  {id:'marmore',nome:'Mármore',dica:'Pontos de outra cor',duas:true},{id:'madeira',nome:'Madeira',dica:'Veios de madeira'},
  {id:'bicolor',nome:'Duas cores',dica:'Muda de cor conforme o lado',duas:true}];
const L=(acabamento,familia,itens)=>itens.map(([nome,cor,cor2])=>({id:(acabamento+'-'+nome).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-'),nome,cor,acabamento,familia,...(cor2?{cor2}:{})}));
export const FILAMENTOS=[
  ...L('padrao','Lisas',[['Bronze PrintOS','#C47F3A'],['Pátina','#3FB8A8'],['Areia','#EFE7DC'],['Branco','#F4F4F1'],['Cinza claro','#B4B8BA'],['Cinza','#74797D'],['Preto','#1B1B1D'],['Vermelho','#C8232C'],['Laranja','#F2701D'],['Amarelo','#F5C518'],['Verde-limão','#9BCB3C'],['Verde','#2E8B4A'],['Verde-escuro','#1E4D38'],['Azul-claro','#5BB5E8'],['Azul','#1F5FBF'],['Azul-marinho','#1C2B4F'],['Roxo','#6B3FA0'],['Lilás','#B79AD9'],['Rosa','#F08DB0'],['Pink','#E0307A'],['Pele','#E8B996'],['Marrom','#6B4430']]),
  ...L('fosco','Foscas',[['Branco giz','#E9E6DF'],['Preto carvão','#2A2A2B'],['Terracota','#B5583B'],['Argila','#C79A7B'],['Verde-sálvia','#8FA48A'],['Verde-oliva','#66703F'],['Azul-jeans','#4F6D8C'],['Vinho','#6E2436'],['Mostarda','#C9962F'],['Rosa-seco','#C98F93']]),
  ...L('seda','Seda',[['Ouro','#D9A62E'],['Prata','#C3C7CB'],['Cobre','#C2673C'],['Verde-esmeralda','#1E9E6A'],['Azul-safira','#2A63C9'],['Roxo-ametista','#8646BF'],['Vermelho-rubi','#BF1F3C'],['Pérola','#EDE3D6']]),
  ...L('metalico','Metálicas',[['Ouro','#D4A017'],['Prata','#C4C8CC'],['Cobre','#B5653A'],['Ouro rosé','#C98B7B'],['Aço','#8C9196'],['Grafite','#45484C'],['Bronze velho','#7D5A33'],['Latão','#B8963F'],['Azul-metal','#3C5878'],['Vinho-metal','#6A2B36'],['Azul elétrico','#1F5FBF'],['Vermelho-metal','#B3122A'],['Verde-metal','#1E7A4C'],['Roxo-metal','#5B2E91']]),
  ...L('cromado','Metálicas',[['Cromo','#D9DDE0'],['Cromo ouro','#E0AE2B'],['Cromo negro','#3A3D42'],['Cromo azul','#2D6FD0'],['Cromo rosa','#D0578F']]),
  ...L('translucido','Transparentes',[['Cristal','#DDE8EA'],['Âmbar','#E8962E'],['Água','#63C6D8'],['Verde-garrafa','#3E9A62'],['Vermelho-vitral','#D43A3A'],['Violeta','#9A6AD6']]),
  ...L('brilha','Especiais',[['Verde que brilha','#B9F2A1'],['Azul que brilha','#9BE3F2']]),
  ...L('marmore','Especiais',[['Mármore branco','#E9E7E2','#6E6E70'],['Granito','#8B8782','#2B2A2A'],['Mármore verde','#3C5A4C','#C9D6CC']]),
  ...L('madeira','Especiais',[['Pinho','#CDA26B'],['Nogueira','#6F4A2E']]),
  ...L('bicolor','Especiais',[['Ouro e prata','#D9A62E','#C3C7CB'],['Azul e verde','#2A63C9','#1E9E6A'],['Roxo e pink','#6B3FA0','#E0307A'],['Preto e vermelho','#222224','#BF1F3C'],['Cobre e pátina','#C2673C','#3FB8A8']])];
export const FAMILIAS=[...new Set(FILAMENTOS.map(f=>f.familia))];
const HEX=/^#[0-9a-f]{6}$/i;
/** Deixa qualquer entrada no formato {cor,acabamento,cor_b}. Aceita filamento, item da API ou só "#RRGGBB". */
export function normalizar(v){if(typeof v==='string')v={cor:v};v=v||{};const a=ACABAMENTOS.find(x=>x.id===v.acabamento)||ACABAMENTOS[0],b=v.cor_b||v.cor2;
  return{cor:(HEX.test(v.cor||'')?v.cor:'#C47F3A').toUpperCase(),acabamento:a.id,cor_b:a.duas?(HEX.test(b||'')?b:'#EFE7DC').toUpperCase():null,...(v.original===true?{original:true,cores:v.cores||[]}:{})};}
/** Cores que vieram no arquivo, prontas para usar como valor. */
export const doArquivo=cores=>({cor:cores[0],acabamento:'padrao',cor_b:null,original:true,cores});
export const igual=(a,b)=>{a=normalizar(a);b=normalizar(b);return a.cor===b.cor&&a.acabamento===b.acabamento&&a.cor_b===b.cor_b&&!a.original===!b.original;};
export const filamentoDe=v=>FILAMENTOS.find(f=>igual(f,v))||null;
/** Nome curto para mostrar na tela: "Ouro, seda" ou "Cor sua, fosco". */
export function nomeDe(v){v=normalizar(v);const f=filamentoDe(v),a=ACABAMENTOS.find(x=>x.id===v.acabamento);return(v.original?'Cores do arquivo':f?f.nome:'Cor sua')+(v.acabamento==='padrao'?'':', '+a.nome.toLowerCase());}
/** SVG do carretel (string). O fio mostra o acabamento. */
export function carretel(v){const{cor,acabamento:a,cor_b:b,original,cores:cs}=normalizar(v);let x='';
  if(original&&cs?.length>1){const n=Math.min(cs.length,8),t=119.4/n;return`<svg viewBox="0 0 60 60" fill="none" style="stroke:none" aria-hidden="true"><circle cx="30" cy="30" r="29" fill="#2E2A2D"/>${cs.slice(0,n).map((c,i)=>`<circle cx="30" cy="30" r="19" stroke="${c}" stroke-width="13" stroke-dasharray="${t} ${119.4-t}" stroke-dashoffset="${-t*i}"/>`).join('')}<circle cx="30" cy="30" r="10" fill="#A9A097"/><circle cx="30" cy="30" r="4" fill="#0B0B0C"/></svg>`;}
  if(a==='seda')x='<path d="M14 24a18 18 0 0 1 14-13M46 36a18 18 0 0 1-14 13" stroke="#fff" stroke-opacity=".75" stroke-width="5"/>';
  else if(a==='metalico'||a==='cromado')x='<path d="M13 30a17 17 0 0 1 5-12M47 30a17 17 0 0 1-5 12" stroke="#fff" stroke-opacity=".5" stroke-width="9"/><path d="M30 47a17 17 0 0 1-12-5M30 13a17 17 0 0 1 12 5" stroke="#000" stroke-opacity=".35" stroke-width="9"/>';
  else if(a==='translucido')x='<circle cx="30" cy="30" r="24" stroke="#fff" stroke-opacity=".55" stroke-width="1.500"/><path d="M13 27a18 18 0 0 1 11-13" stroke="#fff" stroke-opacity=".8" stroke-width="3"/>';
  else if(a==='brilha')x=`<circle cx="30" cy="30" r="26.500" stroke="${cor}" stroke-opacity=".55" stroke-width="3"/><circle cx="30" cy="30" r="19" stroke="#fff" stroke-opacity=".55" stroke-width="3"/>`;
  else if(a==='marmore')x=`<g stroke="${b}" stroke-width="3" stroke-linecap="round"><path d="M14 22h.1M20 14h.1M31 11h.1M42 16h.1M48 26h.1M46 38h.1M37 46h.1M25 48h.1M15 40h.1M12 31h.1M38 13h.1M20 45h.1"/></g>`;
  else if(a==='madeira')x='<g stroke="#3a2412" stroke-opacity=".5" stroke-width="1.500"><circle cx="30" cy="30" r="14.500"/><circle cx="30" cy="30" r="17.500" stroke-dasharray="20 5"/><circle cx="30" cy="30" r="21" stroke-dasharray="34 7"/><circle cx="30" cy="30" r="24" stroke-dasharray="13 4"/></g>';
  else if(a==='bicolor')x=`<path d="M30 11a19 19 0 0 1 0 38" stroke="${b}" stroke-width="13"/>`;
  if(a!=='madeira'&&a!=='fosco')x+='<g stroke="#000" stroke-opacity=".18"><circle cx="30" cy="30" r="16"/><circle cx="30" cy="30" r="22"/></g>';
  return`<svg viewBox="0 0 60 60" fill="none" stroke-width="1" style="stroke:none" aria-hidden="true"><circle cx="30" cy="30" r="29" fill="#2E2A2D"/><circle class="fio" cx="30" cy="30" r="19" stroke="${cor}" stroke-width="13"${a==='translucido'?' stroke-opacity=".6"':''}/>${x}<circle cx="30" cy="30" r="10" fill="#A9A097"/><circle cx="30" cy="30" r="4" fill="#0B0B0C"/><path d="M30 1v7M5 45l6-4M55 45l-6-4" stroke="#A9A097" stroke-width="3"/></svg>`;}
const CSS=`.pal-f{display:flex;flex-wrap:wrap;justify-content:space-between;gap:2px 0;margin:0 0 8px}.pal-f button{border:0;background:none;color:#A9A097;font:italic 600 12.5px Poppins,sans-serif;min-height:40px;padding:0 5px;border-radius:5px;white-space:nowrap;cursor:pointer}.pal-f [aria-pressed=true]{background:#3A3433;color:#fff}
.pal-g{display:grid;grid-template-columns:repeat(auto-fill,minmax(44px,1fr));gap:6px;max-height:var(--pal-alt,204px);overflow:auto;scrollbar-width:thin;scrollbar-color:#3A3433 #0000;padding:3px}.pal-g button{border:0;background:none;padding:0;aspect-ratio:1;min-height:44px;border-radius:50%;cursor:pointer;transition:transform .45s cubic-bezier(.3,1.7,.5,1)}.pal-g svg{display:block;width:100%;height:100%}.pal-g [aria-pressed=true]{box-shadow:0 0 0 2px #E3AE74}.pal-g button:active{transform:scale(.9);transition-duration:.07s}
@media(hover:hover){.pal-g button:hover{transform:rotate(24deg) scale(1.08)}}
.pal-n{color:#fff;font:italic 600 13.5px/1.3 Poppins,sans-serif;margin:8px 0;min-height:18px}
.pal-o .lb{grid-column:1/-1;justify-self:start}.pal-o{display:grid;grid-template-columns:auto 1fr;gap:8px;align-items:center}.pal-o label{position:relative;display:flex;align-items:center;gap:8px;min-height:40px;padding:0 12px 0 6px;background:#221F22;border-radius:6px;color:#fff;font:italic 600 13px Poppins,sans-serif;cursor:pointer;white-space:nowrap}.pal-o label i{width:28px;height:28px;border-radius:5px;flex:none}.pal-o input[type=color]{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer}.pal-o label:focus-within{outline:2px solid #E3AE74;outline-offset:2px}.pal-o select{min-height:40px;border:0;border-radius:6px;background:#221F22;color:#fff;font:italic 600 13px Poppins,sans-serif;padding:0 8px;min-width:0;width:100%}.pal-o [hidden]{display:none}
@media(prefers-reduced-motion:reduce){.pal-g button{transition:none}}`;
/** Paleta completa: famílias, carretéis, "Outra cor" e acabamento. aoEscolher(valor, final): final=false enquanto a pessoa arrasta no seletor de cor. */
export function criarPaleta(el,{valor,soCor=false,aoEscolher=()=>{}}={}){
  if(!document.getElementById('pal-css')){const s=document.createElement('style');s.id='pal-css';s.textContent=CSS;document.head.append(s);}
  const limpo=n=>soCor?{cor:normalizar(n).cor,acabamento:'padrao',cor_b:null}:normalizar(n);let v=limpo(valor),fam=filamentoDe(v)?.familia||FAMILIAS[0];
  el.innerHTML='<div class="pal-f" role="group" aria-label="Tipos de filamento"></div><div class="pal-g" role="group" aria-label="Filamentos"></div><p class="pal-n" aria-live="polite"></p><div class="pal-o"><label><i class="a"></i>Outra cor<input type="color" class="ca" aria-label="Outra cor"></label><select aria-label="Acabamento"></select><label class="lb" hidden><i class="b"></i>Segunda cor<input type="color" class="cb" aria-label="Segunda cor"></label></div>';
  const q=s=>el.querySelector(s),F=q('.pal-f'),G=q('.pal-g'),S=q('select');
  FAMILIAS.forEach(f=>{const b=document.createElement('button');b.type='button';b.textContent=f;b.onclick=()=>{fam=f;grade();G.scrollTop=0;};F.append(b);});
  ACABAMENTOS.forEach(a=>S.add(new Option(a.nome,a.id)));
  const mudar=(n,fim=true)=>{v=limpo(n);marcar();aoEscolher({...v},fim);};
  function grade(){[...F.children].forEach(b=>b.setAttribute('aria-pressed',b.textContent===fam));G.textContent='';for(const f of FILAMENTOS.filter(f=>f.familia===fam)){const b=document.createElement('button');b.type='button';b.title=f.nome;b._f=limpo(f);b.setAttribute('aria-label',soCor?f.nome:nomeDe(f));b.innerHTML=carretel(b._f);b._nome=f.nome;b.onclick=()=>mudar(f);G.append(b);}marcar();}
  function marcar(){[...G.children].forEach(b=>b.setAttribute('aria-pressed',igual(b._f,v)));q('.pal-n').textContent=soCor?(FILAMENTOS.find(f=>f.cor===v.cor)?.nome||'Cor sua'):nomeDe(v);S.hidden=soCor;S.value=v.acabamento;q('.a').style.background=v.cor;q('.ca').value=v.cor.toLowerCase();q('.lb').hidden=!v.cor_b;if(v.cor_b){q('.b').style.background=v.cor_b;q('.cb').value=v.cor_b.toLowerCase();}}
  for(const[c,k]of[['.ca','cor'],['.cb','cor_b']]){q(c).oninput=e=>mudar({...v,[k]:e.target.value},false);q(c).onchange=e=>mudar({...v,[k]:e.target.value});}
  S.onchange=()=>mudar({...v,acabamento:S.value});
  grade();
  return{valor(n){if(n===undefined)return{...v};v=limpo(n);const f=(soCor?FILAMENTOS.find(x=>x.cor===v.cor):filamentoDe(v))?.familia;if(f&&f!==fam){fam=f;grade();}else marcar();}};
}
