// Biblioteca do PrintOS Cinema: a parede de cartazes, o player e as montagens.
if (!window.navPrintOS) import('./nav.js').catch(() => { const n = document.getElementById('nav'); if (!n.childElementCount) n.innerHTML = '<p style="padding:14px clamp(16px,3.4vw,48px)"><a class="texto" href="/printos-cinema/">Voltar para Filmar</a></p>'; });
const $ = i => document.getElementById(i), mq = matchMedia('(prefers-reduced-motion:reduce)'), calmo = () => mq.matches;
const MOLA = getComputedStyle(document.body).getPropertyValue('--b-mola').trim() || 'ease-out', SAI = 'cubic-bezier(.2,.8,.2,1)';
const anima = (el, k, o) => calmo() ? el.animate([{ opacity: .3 }, { opacity: 1 }], { duration: 120 }) : el.animate(k, { easing: SAI, fill: 'backwards', ...o });
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const ATIVOS = ['fila', 'gravando', 'montando'], ESPERA = 6000;
const CENAS = { impressao: ['Camada por camada', '#C47F3A'], montagem: ['Montagem', '#3FB8A8'], impacto: ['Impacto', '#E0705A'], giro: ['Giro', '#EFE7DC'], detalhes: ['Detalhes', '#8FA3C8'], cores: ['Troca de cores', '#E3AE74'], fim: ['Final', '#8d827a'], surge: ['Surge', '#C47F3A'], lados: ['Quatro lados', '#EFE7DC'], zoom: ['Do detalhe ao todo', '#8FA3C8'], subida: ['Subida', '#8FA3C8'], flutua: ['Flutua', '#3FB8A8'], salto: ['Pula no ritmo', '#E0705A'], camadas: ['Some e volta', '#C47F3A'], cima: ['Vista de cima', '#EFE7DC'], luz: ['Acende a luz', '#E3AE74'], explode: ['Desmonta e monta', '#3FB8A8'] };
let filmes = [], fotos = [], montagens = [], carregou = false, filtro = 'todos', selecionando = false, aberto = null, ordemVista = '', visiveis = [], estimativa = null, relogio = 0, lendo = false;
const sumindo = new Set(), escolhidos = new Set(), pendentes = new Set(), cartazes = new Map(), faixas = new Map();

/* ---------- servidor */
async function api(u, o = {}) {
  let r, j = null;
  try { r = await fetch(u, o.json ? { method: o.method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(o.json) } : o); }
  catch { throw new Error('Sem resposta do PrintOS Cinema. Confira se o programa está aberto.'); }
  try { j = await r.json(); } catch { }
  if (!r.ok || j?.ok === false) throw Object.assign(new Error(j?.mensagem || `Algo falhou, erro ${r.status}.`), { status: r.status });
  return j;
}
const avisar = t => { if ($('aviso').textContent !== (t || '')) $('aviso').textContent = t || ''; };

/* ---------- textos */
const titulo = f => f.titulo || f.nome || 'Sem nome';
const chao = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const relog = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const duracao = f => Number(f.segundos_video) || (f.quadros_total || 0) / 30;
const durTxt = s => `${String(Math.round(s * 10) / 10).replace('.', ',')}\u202fs`;
function quando(iso) {
  const d = new Date(typeof iso === 'number' && iso < 1e12 ? iso * 1000 : iso); if (isNaN(d)) return '';
  const h = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }), dia = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const n = Math.round((dia(new Date()) - dia(d)) / 864e5);
  return n === 0 ? `Hoje, ${h}` : n === 1 ? `Ontem, ${h}` : d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', ...(d.getFullYear() !== new Date().getFullYear() && { year: 'numeric' }) }).replace('.', '');
}
/** Cenas com início e duração. Sem segundos por cena, divide como o servidor (3 s ficam para o encerramento). */
function roteiro(f) {
  const lista = f.cenas?.length ? f.cenas : f.cfg?.cenas || [], total = duracao(f); if (!lista.length || !total) return [];
  const igual = Math.max(0, total - 3) / lista.length; let t = 0;
  const r = lista.map(c => { const nome = c.cena || c, s = Number(c.segundos) || igual, x = { nome, s, t }; t += s; return x; });
  if (total - t > .2) r.push({ nome: 'fim', s: total - t, t }); return r;
}
const nomeCena = n => (CENAS[n] || [n])[0], corCena = n => (CENAS[n] || [0, '#A9A097'])[1];

/* ---------- capas: a do servidor, depois um quadro, depois o próprio vídeo, por último o nome */
function vestir(img, f) {
  const q = f.ultimo_quadro, tent = [f.capa, q != null && `/api/filmes/${f.id}/quadro/${Math.min(q, Math.round((f.quadros_total || 330) * .62))}`, q != null && `/api/filmes/${f.id}/quadro/${q}`].filter(Boolean);
  if (tent[0]) tent.splice(1, 0, tent[0] + '?r=1'); const vai = () => { const u = tent.shift(); if (u) img.src = u; else { img.removeAttribute('src'); img.hidden = true; if (img.parentNode?.matches('.q') && !img.parentNode.querySelector('.semcapa')) img.after(el('span', 'semcapa', titulo(f))); } };
  img.onerror = () => setTimeout(vai, 250); img.hidden = false; vai();
}

/* ---------- cartaz */
function novoCartaz(f) {
  const a = el('article', 'cartaz'), luz = el('i', 'luz'), q = el('button', 'q'), img = el('img'), fav = el('button', 'ico marca-fav'), cx = el('button', 'ico caixa'), p = el('div', 'placa');
  a.dataset.id = f.id; img.alt = ''; img.loading = 'lazy'; img.decoding = 'async'; q.append(img); vestir(img, f);
  fav.innerHTML = '<svg viewBox="0 0 24 34" aria-hidden="true"><path d="M3 1h18v30l-9-7-9 7z"/></svg>'; cx.innerHTML = `<span>${svg('m5 12.500 4.500 4.500L19 7.500')}</span>`; cx.setAttribute('role', 'checkbox');
  p.innerHTML = '<h3></h3><p class="d"></p><div class="fitac" aria-hidden="true"></div><p class="nomesc"></p>';
  a.append(luz, q, cx, fav, p);
  q.onclick = e => (selecionando || e.ctrlKey || e.metaKey) ? escolher(f.id) : abrir(f.id, a);
  cx.onclick = () => escolher(f.id); fav.onclick = () => favoritar(f.id);
  a.onpointerenter = e => { if (e.pointerType === 'mouse') passar(a, f.id); }; a.onpointerleave = () => parar(a);
  q.onfocus = () => { if (q.matches(':focus-visible')) { a.classList.add('acesa'); passar(a, f.id); } }; q.onblur = () => { a.classList.remove('acesa'); if (!a.matches(':hover')) parar(a); };
  cartazes.set(f.id, a); return a;
}
function pintarCartaz(a, f) {
  const k = JSON.stringify([titulo(f), f.favorito, f.cenas, f.segundos_video, f.capa, escolhidos.has(f.id), new Date().getDate()]); if (a.dataset.k === k) return; a.dataset.k = k;
  const t = titulo(f), r = roteiro(f), so = r.filter(c => c.nome !== 'fim');
  a.querySelector('.q').setAttribute('aria-label', `Abrir ${t}`); a.querySelector('h3').textContent = t;
  const d = a.querySelector('.d'); d.textContent = quando(f.criado_em); d.append(el('b', '', durTxt(duracao(f))));
  a.querySelector('.fitac').replaceChildren(...r.map(c => { const i = el('i'); i.style.cssText = `flex:${c.s};--c:${corCena(c.nome)}`; return i; })); a.querySelector('.fitac').hidden = !r.length;
  a.querySelector('.nomesc').textContent = so.map(c => nomeCena(c.nome)).join(', '); a.querySelector('.nomesc').title = so.map(c => nomeCena(c.nome)).join(', ');
  const fv = a.querySelector('.marca-fav'); fv.setAttribute('aria-pressed', !!f.favorito); fv.setAttribute('aria-label', `Favorito: ${t}`);
  const c = a.querySelector('.caixa'), s = escolhidos.has(f.id); c.setAttribute('aria-checked', s); c.setAttribute('aria-label', `Selecionar ${t}`); a.classList.toggle('sel', s);
}
// O vídeo só existe enquanto alguém olha para o cartaz.
function passar(a, id) {
  if (a._v || aberto) return; clearTimeout(a._t); a._t = setTimeout(() => {
    if (calmo() || !a.isConnected || aberto) return; for (const o of cartazes.values()) if (o !== a) parar(o); const v = el('video'); a._v = v; v.muted = true; v.loop = true; v.playsInline = true; v.tabIndex = -1; v.onplaying = () => v.classList.add('on'); v.src = `/api/filmes/${id}/video`; a.querySelector('.q').append(v); v.play().catch(() => { });
  }, 110);
}
function parar(a) { clearTimeout(a._t); const v = a._v; if (!v) return; a._v = null; v.classList.remove('on'); setTimeout(() => { v.pause(); v.removeAttribute('src'); v.load(); v.remove(); }, 280); }

/* ---------- faixa de gravação */
function novaFaixa(f) {
  const a = el('article', 'ativo'); a.dataset.id = f.id;
  a.innerHTML = '<div class="q"><img alt="" hidden></div><div><p class="st"><i></i><span></span></p><h3></h3><p class="n"><span></span> <small></small></p><div class="trilho" role="progressbar" aria-label="Progresso do vídeo" aria-valuemin="0"><i></i></div><button class="texto">Cancelar vídeo</button></div>';
  a.querySelector('.q').append(el('span', 'semcapa', titulo(f))); const b = a.querySelector('button'); let certeza = 0;
  b.onclick = async () => {
    if (!certeza) { b.textContent = falar('Cancelar mesmo? Clique de novo'); certeza = setTimeout(() => { certeza = 0; b.textContent = 'Cancelar vídeo'; }, 3500); return; }
    clearTimeout(certeza); certeza = 0; b.textContent = 'Cancelando…'; try { await api(`/api/filmes/${f.id}/cancelar`, { method: 'POST' }); } catch (e) { recado(e.message); b.textContent = 'Cancelar vídeo'; } ler();
  };
  faixas.set(f.id, a); return a;
}
function falta(f) {
  const n = f.quadros_feitos || 0, t = f.quadros_total || 0, porQ = n > 15 && f.segundos ? f.segundos / n : estimativa; if (!porQ || f.estado !== 'gravando' || n >= t) return '';
  const s = porQ * (t - n); return s < 50 ? 'menos de 1 min' : `uns ${Math.round(s / 60)} min`;
}
function pintarFaixa(a, f) {
  const n = f.quadros_feitos || 0, t = f.quadros_total || 1, fl = falta(f); a.dataset.e = f.estado;
  a.querySelector('.st span').textContent = { fila: 'Na fila, começa em seguida', gravando: fl ? `Criando, faltam ${fl}` : 'Criando', montando: 'Juntando imagem e trilha' }[f.estado];
  a.querySelector('h3').textContent = titulo(f); const s = String(n), c = a.querySelector('.n span');
  if (c.children.length !== s.length) c.replaceChildren(...[...s].map(() => el('b')));
  [...s].forEach((d, i) => { const b = c.children[i]; if (b.textContent !== d) { b.textContent = d; anima(b, [{ transform: 'translateY(.45em)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 520, easing: MOLA, delay: (s.length - i - 1) * 30 }); } });
  a.querySelector('.n small').textContent = `de ${t} quadros`; a.querySelector('.trilho i').style.transform = `scaleX(${Math.min(1, n / t)})`;
  const tr = a.querySelector('.trilho'); tr.setAttribute('aria-valuenow', n); tr.setAttribute('aria-valuemax', t);
  if (n && f.ultimo_quadro != null && a._q !== f.ultimo_quadro) { a._q = f.ultimo_quadro; const im = new Image(); im.onload = () => { const i = a.querySelector('img'); i.src = im.src; if (i.hidden) { i.hidden = false; a.querySelector('.semcapa')?.remove(); anima(i, [{ transform: 'scale(1.2)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 800, easing: MOLA }); } }; im.src = `/api/filmes/${f.id}/quadro/${f.ultimo_quadro}`; }
}

/* ---------- desenhar a parede, com cada quadro viajando do lugar antigo para o novo */
const caixas = () => new Map([...document.querySelectorAll('#ativos .ativo,#parede .cartaz')].map(a => [a.dataset.id, a.querySelector('.q').getBoundingClientRect()]));
function desenhar() {
  if (!carregou) return; const b = chao($('busca').value.trim()), vivos = filmes.filter(f => !sumindo.has(f.id)), nome = f => !b || chao(titulo(f)).includes(b) || chao(f.nome || '').includes(b);
  const ativos = vivos.filter(f => ATIVOS.includes(f.estado) && nome(f) && filtro !== 'favoritos').reverse(), prontos = vivos.filter(f => f.estado === 'pronto'), falhas = vivos.filter(f => !ATIVOS.includes(f.estado) && f.estado !== 'pronto');
  const T = f => new Date(f.criado_em).getTime() || 0, o = $('ordem').value;
  visiveis = filtro === 'gravando' ? [] : prontos.filter(f => nome(f) && (filtro !== 'favoritos' || f.favorito)).sort((x, y) => o === 'nome' ? titulo(x).localeCompare(titulo(y), 'pt-BR', { numeric: true }) : o === 'longos' ? duracao(y) - duracao(x) || T(y) - T(x) : o === 'antigos' ? T(x) - T(y) : T(y) - T(x));
  for (const id of escolhidos) if (!prontos.some(f => f.id === id)) escolhidos.delete(id);
  $('nFilmes').textContent = prontos.length || ''; barra();
  const chave = ativos.map(f => f.id) + '|' + visiveis.map(f => f.id), mudou = chave !== ordemVista;
  if (mudou) {
    const antes = caixas(), foco = document.activeElement, primeira = !ordemVista; ordemVista = chave;
    $('ativos').replaceChildren(...ativos.map(f => faixas.get(f.id) || novaFaixa(f)));
    const n = visiveis.length; $('parede').toggleAttribute('data-poucos', n < 6);
    const filhos = visiveis.map(f => cartazes.get(f.id) || novoCartaz(f)); if (n && filtro === 'todos' && !b) filhos.push(ganchoLivre()); $('parede').replaceChildren(...filhos);
    if (foco?.isConnected && foco !== document.activeElement) foco.focus({ preventScroll: true });
    let i = 0; for (const a of document.querySelectorAll('#ativos .ativo,#parede>*')) {
      const q = a.querySelector('.q'), v = antes.get(a.dataset.id), r = q.getBoundingClientRect(); if (r.top > innerHeight + 200 && !v) continue;
      if (v && v.width) { const dx = v.x + v.width / 2 - r.x - r.width / 2, dy = v.y + v.height / 2 - r.y - r.height / 2; if (!calmo() && (Math.abs(dx) + Math.abs(dy) > 1 || Math.abs(v.width - r.width) > 1)) { q.getAnimations().forEach(x => x.id === 'flip' && x.cancel()); q.animate([{ transform: `translate(${dx}px,${dy}px) scale(${v.width / r.width})` }, { transform: 'none' }], { duration: 850, easing: MOLA, delay: Math.min(i * 18, 160), fill: 'backwards', id: 'flip' }); a.querySelector('.placa')?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 350, delay: 180, fill: 'backwards' }); } }
      else { a.style.transformOrigin = '50% -24px'; anima(a, [{ transform: `translateY(${primeira ? -70 : -40}px) rotate(${i % 2 ? 5 : -5}deg)`, opacity: 0 }, { opacity: 1, offset: .25 }, { transform: 'none', opacity: 1 }], { duration: 1000, easing: MOLA, delay: Math.min(i * 55, 600) }); }
      i++;
    }
    for (const [id] of cartazes) if (!filmes.some(f => f.id === id)) cartazes.delete(id); for (const [id] of faixas) if (!ativos.some(f => f.id === id)) faixas.delete(id);
  }
  ativos.forEach(f => pintarFaixa(faixas.get(f.id), f)); visiveis.forEach(f => pintarCartaz(cartazes.get(f.id), f));
  desenharFalhas(filtro === 'todos' && !b ? falhas : []);
  vazio(!ativos.length && !visiveis.length, b, vivos.length);
}
let gancho; function ganchoLivre() { if (!gancho) { gancho = el('a', 'novo'); gancho.href = '/'; gancho.innerHTML = `<span class="q">${svg('M12 4v16M4 12h16')}<span>Criar outro</span></span>`; } return gancho; }
function vazio(sim, b, total) {
  document.body.classList.toggle('sem-nada', sim && !b && filtro === 'todos' && aba === 'filmes');
  const v = $('vazio'); if (!sim) { v.hidden = true; v.dataset.k = ''; return; }
  const k = b ? 'busca' : filtro === 'todos' ? 'nada' : filtro; const t = { nada: ['Você ainda não tem vídeos', total ? 'Nenhum vídeo ficou pronto ainda. Escolha uma peça e tente de novo.' : 'Crie um vídeo da sua peça e ele aparece aqui, pronto para postar.', 'Criar vídeo'], busca: [`Nada com “${$('busca').value.trim()}”`, 'Confira o nome ou limpe a busca.', 'Limpar busca'], favoritos: ['Nenhum favorito ainda', falar('Clique na fita no canto de um cartaz para guardar aqui.'), 'Ver todos'], gravando: ['Nenhum vídeo em andamento', 'Quando uma gravação começar, você acompanha por aqui.', 'Criar vídeo'] }[k];
  if (v.dataset.k !== k) { v.dataset.k = k; v.classList.toggle('curto', k !== 'nada'); v.innerHTML = '<div class="hastes" aria-hidden="true"><i style="--c:#94592A"></i><i style="--c:#C47F3A"></i><i style="--c:#3FB8A8"></i></div><div><h2></h2><p></p></div>'; const ir = k === 'nada' || k === 'gravando', a = el(ir ? 'a' : 'button', 'hex', t[2]); if (ir) a.href = '/'; else a.onclick = () => { $('busca').value = ''; filtrar('todos'); }; v.lastChild.append(a); [...v.lastChild.children].forEach((c, i) => anima(c, [{ transform: 'translateY(24px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 750, easing: MOLA, delay: 100 + i * 60 })); }
  v.querySelector('h2').textContent = t[0]; v.querySelector('p').textContent = t[1]; v.hidden = false;
}
let chaveF = ''; function desenharFalhas(l) {
  const k = l.map(f => f.id + titulo(f)).join(); $('falhas').hidden = !l.length; if (k === chaveF) return; chaveF = k;
  $('listaFalhas').replaceChildren(...l.map(f => {
    const li = el('li'), d = el('div'), r = el('a', 'texto', 'Tentar de novo'), b = el('button', 'texto ruim', 'Apagar'), m = f.mensagem === 'interrompido' ? 'O programa foi fechado antes de o vídeo ficar pronto.' : f.mensagem || 'A gravação parou antes de terminar.';
    d.append(el('b', '', titulo(f)), el('span', '', `${quando(f.criado_em)}. ${m}`)); r.href = `/printos-cinema/?refazer=${f.id}`; b.setAttribute('aria-label', `Apagar ${titulo(f)}`); r.setAttribute('aria-label', `Tentar de novo: ${titulo(f)}`); b.onclick = () => apagar('filmes', [f.id]); li.append(d, r, b); return li;
  }));
}

/* ---------- leitura */
async function ler() {
  if (lendo) return; lendo = true; clearTimeout(relogio);
  try {
    filmes = (await api('/api/filmes')).itens || []; carregou = true; avisar('');
    for (const id of sumindo) if (id[0] === 'f' && !filmes.some(f => f.id === id) && ![...pendentes].some(p => p.ids.includes(id))) sumindo.delete(id);
    if (filmes.some(f => ATIVOS.includes(f.estado)) && estimativa === null) { estimativa = 0; api('/api/estimativa').then(j => estimativa = j.segundos_por_quadro || 0).catch(() => { }); }
    desenhar(); if (aberto) navegar();
  } catch (e) { avisar(e.message); }
  lendo = false; if (!document.hidden) relogio = setTimeout(ler, filmes.some(f => ATIVOS.includes(f.estado)) ? 1000 : 6000);
}
document.addEventListener('visibilitychange', () => { clearTimeout(relogio); if (!document.hidden) ler(); });

/* ---------- ações */
const achar = id => filmes.find(f => f.id === id);
async function mudar(id, d) { const f = achar(id), velho = { titulo: f.titulo, favorito: f.favorito }; Object.assign(f, d); desenhar(); try { await api('/api/filmes/' + id, { method: 'PATCH', json: d }); } catch (e) { Object.assign(achar(id) || f, velho); desenhar(); throw e; } }
async function favoritar(id) {
  const f = achar(id), novo = !f.favorito, b = cartazes.get(id)?.querySelector('.marca-fav'); if (b && novo) anima(b, [{ transform: 'translateY(-34px)' }, { transform: 'none' }], { duration: 750, easing: MOLA });
  if (aberto?.id === id) { $('sFav').setAttribute('aria-pressed', novo); anima($('sFav').firstElementChild, [{ transform: 'translateY(-10px) scale(.8)' }, { transform: 'none' }], { duration: 650, easing: MOLA }); }
  try { await mudar(id, { favorito: novo }); } catch (e) { if (aberto?.id === id) { $('sFav').setAttribute('aria-pressed', !novo); dizer(e.message); } else recado(e.message); }
}
function recado(txt, acao, fn, ms = 4500, fim) {
  const r = el('div', 'recado'); r.append(el('span', '', txt)); let tempo; const barraT = el('i');
  const sai = () => { if (r._foi) return; r._foi = 1; tempo.cancel(); calmo() ? r.remove() : r.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(30px)', opacity: 0 }], { duration: 220, easing: 'ease-in', fill: 'forwards' }).onfinish = () => r.remove(); };
  if (acao) { const b = el('button', 'texto', acao); b.onclick = () => { sai(); fn(); }; r.append(b, barraT); }
  $('recados').append(r); anima(r, [{ transform: 'translateY(70px) scale(.96)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 650, easing: MOLA });
  tempo = barraT.animate([{ transform: 'none' }, { transform: 'scaleX(0)' }], { duration: ms, fill: 'forwards' }); tempo.onfinish = () => { sai(); fim?.(); };
  r.onpointerenter = () => tempo.pause(); r.onpointerleave = () => { if (!r._foi) tempo.play(); }; r.onfocusin = () => tempo.pause(); r.onfocusout = () => { if (!r._foi) tempo.play(); };
  return sai;
}
async function apagar(tipo, ids) {
  if (!ids.length) return; const nomes = ids.map(i => tipo === 'filmes' ? titulo(achar(i)) : (tipo === 'fotos' ? fotos : montagens).find(m => m.id === i)?.nome || 'Foto'), els = ids.map(i => document.querySelector(`#parede [data-id="${i}"],#bancada [data-id="${i}"],#galeria [data-id="${i}"]`)).filter(Boolean);
  const p = { tipo, ids }; pendentes.add(p); ids.forEach(i => { sumindo.add(i); escolhidos.delete(i); });
  const volta = { filmes: desenhar, fotos: desenharFotos, montagens: desenharMontagens }[tipo];
  const txt = ids.length === 1 ? `“${nomes[0]}” apagado` : `${ids.length} ${{ filmes: 'vídeos apagados', fotos: 'fotos apagadas', montagens: 'montagens apagadas' }[tipo]}`;
  recado(txt, 'Desfazer', () => { pendentes.delete(p); ids.forEach(i => sumindo.delete(i)); volta(); els[0]?.querySelector('button,a')?.focus({ preventScroll: true }); }, ESPERA, () => concluir(p));
  if (!calmo() && els.length) await Promise.all(els.slice(0, 12).map((e, i) => { e.style.transformOrigin = '0 0'; return e.animate([{ transform: 'none', opacity: 1 }, { transform: 'rotate(9deg)', opacity: 1, offset: .35, easing: 'cubic-bezier(.6,0,.9,.4)' }, { transform: 'translateY(60vh) rotate(24deg)', opacity: 0 }], { duration: 480, delay: i * 40, fill: 'backwards' }).finished.catch(() => { }); }));
  volta();
}
async function concluir(p, saindo) {
  if (!pendentes.delete(p)) return; let falhou = null;
  await Promise.all(p.ids.map(id => fetch(`/api/${p.tipo}/${id}`, { method: 'DELETE', keepalive: !!saindo }).then(async r => { if (!r.ok && r.status !== 404) throw new Error((await r.json().catch(() => 0))?.mensagem || 'Não consegui apagar. Tente de novo.'); }).catch(e => { sumindo.delete(id); falhou = e; })));
  if (saindo) return; if (falhou) recado(falhou instanceof TypeError ? 'Não consegui apagar: o programa não respondeu.' : falhou.message); p.tipo === 'filmes' ? ler().then(desenhar) : p.tipo === 'fotos' ? lerFotos().then(desenharFotos) : lerMontagens();
}
addEventListener('pagehide', () => { for (const p of [...pendentes]) concluir(p, true); });
addEventListener('pageshow', e => { if (e.persisted) { $('recados').replaceChildren(); ler(); lerFotos(); lerMontagens(); } });
async function baixar(ids) { for (const id of ids) { const a = el('a'); a.href = `/api/filmes/${id}/video?baixar=1`; a.download = ''; document.body.append(a); a.click(); a.remove(); await new Promise(r => setTimeout(r, 650)); } }

/* ---------- seleção */
function modo(v) { selecionando = v; document.body.classList.toggle('selecionando', v); $('selecionar').setAttribute('aria-pressed', v); $('selecionar').textContent = v ? 'Parar de selecionar' : 'Selecionar'; if (!v) escolhidos.clear(); desenhar(); }
function escolher(id) { escolhidos.has(id) ? escolhidos.delete(id) : escolhidos.add(id); if (!selecionando) return modo(true); desenhar(); }
function barra() { const n = escolhidos.size, on = n > 0; $('barra').classList.toggle('on', on); $('barra').inert = !on; if (on) $('bN').textContent = n === 1 ? '1 selecionado' : `${n} selecionados`; }
$('selecionar').onclick = () => modo(!selecionando); $('bSair').onclick = () => { modo(false); $('selecionar').focus({ preventScroll: true }); };
$('bBaixar').onclick = async () => { const ids = [...escolhidos]; modo(false); recado(ids.length === 1 ? 'Baixando 1 vídeo' : `Baixando ${ids.length} filmes. Se o navegador perguntar, permita vários downloads.`); await baixar(ids); };
$('bApagar').onclick = () => { const ids = [...escolhidos]; modo(false); apagar('filmes', ids); };

/* ---------- filtro, busca, abas */
const correr = (i, b) => { if (b?.offsetWidth) i.style.transform = `translateX(${b.offsetLeft}px) scaleX(${b.offsetWidth / 100})`; };
function filtrar(f) { filtro = f; $('filtro').querySelectorAll('button').forEach(b => { const s = b.dataset.f === f; b.setAttribute('aria-pressed', s); if (s) correr($('filtro').querySelector('.pino'), b); }); desenhar(); }
$('filtro').onclick = e => { const b = e.target.closest('button'); if (b) filtrar(b.dataset.f); };
$('busca').oninput = () => ({ filmes: desenhar, fotos: desenharFotos, montagens: desenharMontagens })[aba](); $('ordem').onchange = desenhar;
let aba = 'filmes'; const abas = { filmes: ['abaFilmes', 'vFilmes'], fotos: ['abaFotos', 'vFotos'], montagens: ['abaMontagens', 'vMontagens'] };
function trocar(n, quieto) {
  const mudou = aba !== n, ordemAbas = Object.keys(abas), lado = ordemAbas.indexOf(n) > ordemAbas.indexOf(aba) ? 1 : -1; if (mudou && selecionando) modo(false); aba = n;
  for (const k in abas) { const s = k === n, b = $(abas[k][0]); b.setAttribute('aria-selected', s); b.tabIndex = s ? 0 : -1; $(abas[k][1]).hidden = !s; if (s) correr(document.querySelector('.risco'), b); }
  document.querySelectorAll('.so-filmes').forEach(e => e.hidden = n !== 'filmes'); if (n === 'filmes') filtrar(filtro); else { document.body.classList.remove('sem-nada'); n === 'fotos' ? (desenharFotos(), lerFotos()) : lerMontagens(); }
  if (n !== 'fotos') document.body.classList.remove('sem-fotos');
  if (mudou && !quieto) { anima($(abas[n][1]), [{ transform: `translateX(${60 * lado}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 650 }); history.replaceState(null, '', n === 'filmes' ? location.pathname : '#' + n); }
}
$('abaFilmes').onclick = () => trocar('filmes'); $('abaFotos').onclick = () => trocar('fotos'); $('abaMontagens').onclick = () => trocar('montagens');
const abaDoEndereco = () => abas[location.hash.slice(1)] ? location.hash.slice(1) : 'filmes';
document.querySelector('.abas').onkeydown = e => { if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) { e.preventDefault(); const k = Object.keys(abas), i = k.indexOf(aba); trocar(e.key === 'Home' ? k[0] : e.key === 'End' ? k.at(-1) : k[(i + (e.key === 'ArrowRight' ? 1 : k.length - 1)) % k.length]); $(abas[aba][0]).focus(); } };
const alinhar = () => { correr(document.querySelector('.risco'), $(abas[aba][0])); correr($('filtro').querySelector('.pino'), $('filtro').querySelector('[aria-pressed=true]')); };
addEventListener('resize', alinhar); { const o = new ResizeObserver(alinhar); document.querySelectorAll('.abas button').forEach(b => o.observe(b)); } document.fonts.ready.then(alinhar); addEventListener('hashchange', () => trocar(abaDoEndereco()));

/* ---------- teclado na parede: setas andam pelos cartazes de acordo com a posição na tela */
addEventListener('keydown', e => {
  if (aberto || foto1 || e.ctrlKey || e.metaKey || e.altKey) return; const noCampo = e.target.matches?.('input,textarea,select');
  if (e.key === 'Escape') { if (e.target === $('busca') && $('busca').value) { $('busca').value = ''; $('busca').oninput(); } else if (selecionando) modo(false); return; }
  if (noCampo) return; if (e.key === '/') { e.preventDefault(); return $('busca').focus(); }
  const a = e.target.closest?.('.cartaz,.copia-i:not(.novo)'); if (!a) return; const id = a.dataset.id, ehFoto = a.matches('.copia-i');
  if (e.key === 'Delete') { const v = a.nextElementSibling || a.previousElementSibling; v?.querySelector('button')?.focus(); if (ehFoto && !fotos.some(f => f.id === id && f.estado === 'pronto')) return; return apagar(ehFoto ? 'fotos' : 'filmes', [id]); }
  if (!ehFoto && e.key === 'f') return favoritar(id); if (!ehFoto && e.key === 'x') return escolher(id);
  const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d) return; e.preventDefault();
  const c = x => { const r = x.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, [x, y] = c(a); let m = null, melhor = 1e9;
  for (const o of a.parentNode.children) { if (o === a) continue; const [p, q] = c(o), fr = (p - x) * d[0] + (q - y) * d[1], la = Math.abs((p - x) * d[1]) + Math.abs((q - y) * d[0]); if (fr > 20 && fr + la * 2.500 < melhor) { melhor = fr + la * 2.500; m = o; } }
  const alvo = m?.matches('a') ? m : m?.querySelector('.q'); if (alvo) { alvo.focus({ preventScroll: true }); alvo.scrollIntoView({ block: 'nearest', behavior: calmo() ? 'auto' : 'smooth' }); }
});

/* ---------- sessão: o cartaz cresce de onde está e volta para o mesmo gancho */
const dlg = $('sessao'), tela = $('tela'), vid = $('sVideo'), foto = $('sFoto'), ctl = document.querySelector('.controles'); let rolo = [], mudo = false, luzes, voo, raf = 0, ultimaLuz = 0;
const dizer = t => { $('sAviso').textContent = t || ''; if (t) anima($('sAviso'), [{ transform: 'translateX(-10px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 500, easing: MOLA }); };
const relacao = (de, para) => `translate(${de.x + de.width / 2 - para.x - para.width / 2}px,${de.y + de.height / 2 - para.y - para.height / 2}px) scale(${de.width / para.width})`;
function voar(k, o) { voo?.cancel(); voo = tela.animate(k, { fill: 'both', ...o }); return voo; }
function abrir(id, de) {
  const f = achar(id); if (!f || aberto || f.estado !== 'pronto') return; const q = de?.querySelector('.q'), r = q?.getBoundingClientRect(), v = de?._v;
  const agora = v && v.readyState > 1 && v.classList.contains('on') ? v : null; carregar(f, agora || q?.querySelector('img')); if (de) { parar(de); de.classList.add('fora'); }
  dlg.showModal(); document.documentElement.style.overflow = 'hidden'; $('sPlay').focus({ preventScroll: true });
  luzes = $('treva').animate([{ opacity: 0 }, { opacity: 1 }], { duration: calmo() ? 120 : 420, fill: 'both', easing: 'ease-out' });
  if (r?.width && !calmo()) { const b = tela.getBoundingClientRect(); voar([{ transform: relacao(r, b) }, { transform: 'none' }], { duration: 780, easing: 'linear(0,.012,.05 3%,.2,.43 13%,.78 25%,.93 33%,1.005 41%,1.022 48%,1.02 56%,1.006 72%,1)' }); } else voar([{ opacity: 0 }, { opacity: 1 }], { duration: 160 });
  dlg.querySelectorAll('.entra').forEach((c, i) => anima(c, [{ transform: 'translateX(46px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 750, easing: MOLA, delay: 170 + i * 55 }));
  anima($('brilho'), [{ opacity: 0 }, { opacity: .38 }], { duration: 900, delay: 250 });
}
function carregar(f, imagem) {
  aberto = f; voltaNome(); dizer(''); const t = titulo(f), c = f.cfg || {}; $('sNome').textContent = t; vestir($('sCapa'), f);
  foto.style.opacity = 0; try { if (imagem) { const w = imagem.videoWidth || imagem.naturalWidth, h = imagem.videoHeight || imagem.naturalHeight; if (w) { foto.width = 540; foto.height = Math.round(540 * h / w); foto.getContext('2d').drawImage(imagem, 0, 0, foto.width, foto.height); foto.style.transition = 'none'; foto.style.opacity = 1; foto.offsetWidth; foto.style.transition = ''; } } } catch { }
  const m = $('sMeta'); m.replaceChildren(quando(f.criado_em), el('b', '', durTxt(duracao(f)))); if (f.tamanho_mb) m.append(el('b', '', `${Number(f.tamanho_mb).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}\u202fMB`));
  $('sBaixar').href = `/api/filmes/${f.id}/video?baixar=1`; $('sRefazer').href = `/printos-cinema/?refazer=${f.id}`; $('sFav').setAttribute('aria-pressed', !!f.favorito);
  const original = [[c.nome || f.nome, c.frase], [c.preco, c.contato]].map(p => p.filter(Boolean).join('\n')).filter(Boolean).join('\n\n'), g = 'legenda:' + f.id; let salva = null; try { salva = localStorage.getItem(g); } catch { }
  const L = $('sLegenda'); L.value = salva ?? original; $('sOriginal').hidden = L.value === original; $('sCopiar').firstChild.textContent = 'Copiar legenda';
  L.oninput = () => { const dif = L.value !== original; $('sOriginal').hidden = !dif; try { dif ? localStorage.setItem(g, L.value) : localStorage.removeItem(g); } catch { } }; $('sOriginal').onclick = () => { L.value = original; L.oninput(); L.focus(); };
  const dur = duracao(f); rolo = roteiro(f); $('sPos').max = dur || 1; $('sPos').value = 0; $('sCenas').replaceChildren(...(rolo.length ? rolo : [{ nome: '', s: 1 }]).map(x => { const s = el('span', '', x.nome && nomeCena(x.nome)); s.style.cssText = `flex:${x.s} 1 0;--c:${corCena(x.nome)}`; s.title = x.nome && nomeCena(x.nome); return s; }));
  vid.classList.remove('on'); vid.onplaying = () => { vid.classList.add('on'); foto.style.opacity = 0; }; vid.onerror = () => { if (aberto && vid.getAttribute('src')) dizer('Não consegui abrir este vídeo.'); }; vid.onloadedmetadata = () => { if (isFinite(vid.duration)) $('sPos').max = vid.duration; };
  lerVolume(); vid.volume = volume; mudo = mudo || volume === 0; vid.src = `/api/filmes/${f.id}/video`; vid.muted = mudo; vid.loop = true; som(); vid.play().catch(e => { if (e.name === 'NotAllowedError') { vid.muted = true; som(); vid.play().catch(() => { }); } });
  navegar(); cancelAnimationFrame(raf); raf = requestAnimationFrame(andar);
}
// Volume: começa em 30% e o último valor vale também na tela Filmar.
let volume = .3; const lerVolume = () => { try { const s = localStorage.getItem('cinema-volume'), v = parseFloat(s); if (v >= 0 && v <= 1) volume = v; } catch { } };
$('sVol').oninput = () => { volume = +$('sVol').value; mudo = vid.muted = volume === 0; try { localStorage.setItem('cinema-volume', volume); } catch { } som(); };
const som = () => { vid.volume = volume; const v = vid.muted ? 0 : volume; $('sVol').value = v; $('sVol').style.setProperty('--v', v * 100 + '%'); $('sVol').setAttribute('aria-valuetext', Math.round(v * 100) + '%'); ctl.classList.toggle('mudo', vid.muted); $('sSom').setAttribute('aria-label', vid.muted ? 'Ligar o som' : 'Tirar o som'); };
function andar(ts) {
  if (!aberto) return; raf = requestAnimationFrame(andar); const d = +$('sPos').max || 1, t = vid.currentTime || 0; $('agulha').style.transform = `translateX(${Math.min(1, t / d) * $('lt').clientWidth}px)`;
  if (document.activeElement !== $('sPos') || !vid.paused) $('sPos').value = t; const tx = `${relog(t)} / ${relog(d)}`; if ($('sTempo').textContent !== tx) { $('sTempo').textContent = tx; $('sPos').setAttribute('aria-valuetext', tx); }
  [...$('sCenas').children].forEach((s, i) => s.classList.toggle('agora', !rolo[i] || (t >= rolo[i].t && t < rolo[i].t + rolo[i].s)));
  if (vid.readyState > 1 && ts - ultimaLuz > (calmo() ? 1e9 : 120)) { ultimaLuz = ts; try { $('brilho').getContext('2d').drawImage(vid, 0, 0, 9, 16); } catch { } }
}
vid.onplay = vid.onpause = () => { ctl.classList.toggle('tocando', !vid.paused); $('sPlay').setAttribute('aria-label', vid.paused ? 'Tocar' : 'Pausar'); };
const alternar = () => vid.paused ? vid.play().catch(() => { }) : vid.pause(); $('sPlay').onclick = tela.onclick = alternar;
$('sSom').onclick = () => { mudo = vid.muted = !vid.muted; if (!mudo && !volume) volume = .3; som(); }; $('sPos').oninput = () => { vid.currentTime = +$('sPos').value; };
function navegar() { const i = visiveis.findIndex(f => f.id === aberto.id); $('sAntes').disabled = i <= 0; $('sDepois').disabled = i < 0 || i >= visiveis.length - 1; }
function passo(n) {
  const i = visiveis.findIndex(f => f.id === aberto?.id), f = visiveis[i + n]; if (i < 0 || !f) return; cartazes.get(aberto.id)?.classList.remove('fora'); const a = cartazes.get(f.id); a?.classList.add('fora'); a?.scrollIntoView({ block: 'nearest' });
  carregar(f, null); anima(tela, [{ transform: `translateX(${n * 120}px) rotate(${n * 3}deg) scale(.94)`, opacity: 0 }, { opacity: 1, offset: .3 }, { transform: 'none', opacity: 1 }], { duration: 700, easing: MOLA });
  [$('sNome'), $('sMeta')].forEach((c, k) => anima(c, [{ transform: `translateX(${n * 34}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 650, easing: MOLA, delay: 50 + k * 50 }));
}
$('sAntes').onclick = () => passo(-1); $('sDepois').onclick = () => passo(1); $('sFechar').onclick = () => fechar(); $('treva').onclick = () => fechar(); dlg.querySelector('.sala').onclick = e => { if (e.target.matches('.sala,.projecao')) fechar(); };
let fechando = false; async function fechar(sem) {
  if (!aberto || fechando) return; fechando = true; const id = aberto.id, a = cartazes.get(id), viva = !sem && a?.isConnected && !$('vFilmes').hidden; dlg.style.pointerEvents = 'none'; dizer('');
  const deOnde = tela.getBoundingClientRect(), T = getComputedStyle($('treva')).opacity; dlg.querySelectorAll('.entra').forEach(c => { c.getAnimations().forEach(x => x.cancel()); c.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateX(24px)' }], { duration: 170, fill: 'forwards', easing: 'ease-in', id: 'sai' }); });
  $('brilho').animate([{ opacity: .38 }, { opacity: 0 }], { duration: 200, fill: 'forwards', id: 'sai' }); luzes?.cancel(); luzes = $('treva').animate([{ opacity: T }, { opacity: 0 }], { duration: calmo() ? 120 : 460, easing: 'ease-in-out', fill: 'both' });
  if (viva && !calmo()) {
    const q = a.querySelector('.q'); let r = q.getBoundingClientRect(); if (r.bottom < 60 || r.top > innerHeight - 60) { a.scrollIntoView({ block: 'center' }); r = q.getBoundingClientRect(); }
    voo?.cancel(); tela.getAnimations().forEach(x => x.cancel()); const b = tela.getBoundingClientRect(); await voar([{ transform: relacao(deOnde, b) }, { transform: relacao(r, b) }], { duration: 560, easing: 'cubic-bezier(.45,.05,.15,1)' }).finished.catch(() => { });
    a.classList.remove('fora'); await tela.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 170, fill: 'forwards', id: 'sai' }).finished.catch(() => { }); anima(a.querySelector('.placa'), [{ transform: 'translateY(-8px)' }, { transform: 'none' }], { duration: 600, easing: MOLA });
  } else await tela.animate([{ opacity: 1 }, { opacity: 0, transform: calmo() ? 'none' : 'scale(.94)' }], { duration: calmo() ? 100 : 240, fill: 'forwards', id: 'sai' }).finished.catch(() => { });
  limpar(); if (viva) a.querySelector('.q').focus({ preventScroll: true });
}
function limpar() { if (!aberto) return; cartazes.get(aberto.id)?.classList.remove('fora'); aberto = null; fechando = false; cancelAnimationFrame(raf); vid.pause(); vid.removeAttribute('src'); vid.load(); vid.classList.remove('on'); if (dlg.open) dlg.close(); dlg.style.pointerEvents = ''; document.documentElement.style.overflow = ''; voo = null; for (const x of dlg.getAnimations({ subtree: true })) x.cancel(); if (location.search) history.replaceState(null, '', location.pathname); }
dlg.addEventListener('cancel', e => { e.preventDefault(); $('fNome').hidden ? fechar() : voltaNome(true); }); dlg.addEventListener('close', limpar);
dlg.addEventListener('keydown', e => {
  if (e.key === 'Escape') { e.preventDefault(); return $('fNome').hidden ? fechar() : voltaNome(true); } if (e.target.matches('textarea,input') || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === ' ' && !e.target.matches('button,a')) { e.preventDefault(); alternar(); } else if (e.key === 'ArrowLeft') { e.preventDefault(); passo(-1); } else if (e.key === 'ArrowRight') { e.preventDefault(); passo(1); } else if (e.key === 'm') $('sSom').click(); else if (e.key === 'f') favoritar(aberto.id); else if (e.key === 'Delete') $('sApagar').click();
});
function voltaNome(foco) { $('fNome').hidden = true; $('sNome').hidden = false; if (foco) $('sRenomear').focus(); }
$('sRenomear').onclick = () => { $('sNome').hidden = true; $('fNome').hidden = false; $('iNome').value = titulo(aberto); $('iNome').focus(); $('iNome').select(); };
$('fNome').onsubmit = async e => { e.preventDefault(); const t = $('iNome').value.trim(), f = aberto; if (!t) return dizer('Escreva um nome.'); voltaNome(true); if (t === titulo(f)) return; $('sNome').textContent = t; anima($('sNome'), [{ transform: 'translateY(12px)', opacity: .2 }, { transform: 'none', opacity: 1 }], { duration: 600, easing: MOLA }); try { await mudar(f.id, { titulo: t }); if (aberto?.id === f.id) dizer('Nome trocado. O texto dentro do vídeo continua o mesmo.'); } catch (x) { if (aberto?.id === f.id) { $('sNome').textContent = titulo(achar(f.id) || f); dizer(x.message); } } };
$('sFav').onclick = () => favoritar(aberto.id);

$('sCopiar').onclick = async () => { const L = $('sLegenda'), s = $('sCopiar').firstChild; let ok = true; try { await navigator.clipboard.writeText(L.value); } catch { L.select(); ok = document.execCommand('copy'); } s.textContent = ok ? 'Legenda copiada' : 'Não copiou, use Ctrl+C'; anima(s, [{ transform: 'translateY(14px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 550, easing: MOLA }); setTimeout(() => s.textContent = 'Copiar legenda', 2200); };
$('sApagar').onclick = async () => { const id = aberto.id; await fechar(); apagar('filmes', [id]); };

/* ---------- montagens */
async function lerMontagens() { try { montagens = (await api('/api/montagens')).itens || []; for (const id of sumindo) if (id[0] === 'a' && !montagens.some(m => m.id === id) && ![...pendentes].some(p => p.ids.includes(id))) sumindo.delete(id); desenharMontagens(); if (aba === 'montagens') avisar(''); } catch (e) { if (aba === 'montagens') avisar(e.status === 404 ? 'As montagens ainda não estão disponíveis nesta versão.' : e.message); } }
const obras = new Map(); function desenharMontagens() {
  const b = chao($('busca').value.trim()), vivas = montagens.filter(m => !sumindo.has(m.id)), l = vivas.filter(m => !b || chao(m.nome || '').includes(b)); $('nMontagens').textContent = vivas.length || ''; alinhar();
  let i = 0; $('bancada').replaceChildren(...l.map(m => {
    const k = JSON.stringify(m); let li = obras.get(m.id); if (li?.dataset.k === k) return li; const novo = !li; li = el('li', 'obra'); li.dataset.id = m.id; li.dataset.k = k; obras.set(m.id, li); const ir = `/printos-cinema/montagem.html?id=${m.id}`, n = Array.isArray(m.pecas) ? m.pecas.length : m.pecas;
    const ft = el('a', 'foto'), d = el('div'), ac = el('div', 'acoes'), A = el('a', 'texto', 'Abrir'), G = el('a', 'texto', 'Gravar'), X = el('button', 'texto ruim', 'Apagar'); ft.href = A.href = ir; ft.tabIndex = -1; ft.ariaHidden = 'true'; ft.innerHTML = '<svg viewBox="0 0 68 40"><path fill="#3FB8A8" d="M17 2h36l7 10.700H10z"/><path fill="#C47F3A" d="M2.600 14.700h52.800v10.600H2.600z"/><path fill="#94592A" d="M10 27.300h50L53 38H17z"/></svg>'; G.href = `/printos-cinema/?montagem=${m.id}`;
    [A, G, X].forEach(x => x.setAttribute('aria-label', `${x.textContent} ${m.nome}`)); X.onclick = () => apagar('montagens', [m.id]); ac.append(A, G, X); d.append(el('h3', '', m.nome || 'Sem nome'), el('p', '', [n && (n === 1 ? '1 peça' : `${n} peças`), quando(m.atualizado_em)].filter(Boolean).join('. ')), ac); li.append(ft, d); olho.observe(li);
    if (novo) anima(li, [{ transform: 'translateY(34px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 750, easing: MOLA, delay: Math.min(i++ * 50, 400) }); return li;
  }));
  const v = $('vazioM'); v.hidden = !!l.length; if (!l.length) { v.className = 'vazio' + (b ? ' curto' : ''); v.innerHTML = `<div class="hastes" aria-hidden="true"><i style="--c:#94592A"></i><i style="--c:#C47F3A"></i><i style="--c:#3FB8A8"></i></div><div><h2>${b ? 'Nenhuma montagem com esse nome' : 'Nenhuma montagem guardada'}</h2><p>${b ? 'Confira o nome ou limpe a busca.' : 'Junte as peças de um projeto com cliques e grave todas se encaixando.'}</p>${b ? '' : '<a class="hex" href="/printos-cinema/montagem.html">Montar peças</a>'}</div>`; }
}
// Retrato da montagem: um desenhista simples em CPU (sem abrir um contexto 3D para cada linha).
let filaFoto = Promise.resolve(); const olho = new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) return; olho.unobserve(e.target); const li = e.target; filaFoto = filaFoto.then(() => retratar(li)).catch(() => { }); }), { rootMargin: '200px' });
async function retratar(li) {
  if (!li.isConnected) return; const c = new AbortController(), r = await fetch(`/api/montagens/${li.dataset.id}/stl`, { signal: c.signal }); if (!r.ok) return; if (+r.headers.get('Content-Length') > 60e6) return c.abort();
  const d = new DataView(await r.arrayBuffer()), n = Math.min(d.getUint32(80, true), Math.floor((d.byteLength - 84) / 50)); if (!n) return; const N = 300, p = new Float32Array(n * 9), a = -.6, ca = Math.cos(a), sa = Math.sin(a), ce = Math.cos(.42), se = Math.sin(.42); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (let t = 0, o = 0; t < n; t++) for (let k = 0; k < 3; k++, o += 3) { const q = 84 + t * 50 + 12 + k * 12, x = d.getFloat32(q, true), y = d.getFloat32(q + 4, true), z = d.getFloat32(q + 8, true), X = x * ca - y * sa, Y = x * sa + y * ca, S = z * ce + Y * se; p[o] = X; p[o + 1] = -S; p[o + 2] = Y * ce - z * se; if (X < x0) x0 = X; if (X > x1) x1 = X; if (-S < y0) y0 = -S; if (-S > y1) y1 = -S; }
  const e = (N - 16) / Math.max(x1 - x0, y1 - y0, 1e-6), ox = N / 2 - (x0 + x1) / 2 * e, oy = N - 8 - y1 * e, zb = new Float32Array(N * N).fill(1e9), cv = el('canvas'); cv.width = cv.height = N; const g = cv.getContext('2d'), im = g.createImageData(N, N), px = im.data;
  for (let o = 0; o < p.length; o += 9) {
    const ax = p[o] * e + ox, ay = p[o + 1] * e + oy, az = p[o + 2], bx = p[o + 3] * e + ox, by = p[o + 4] * e + oy, bz = p[o + 5], cx = p[o + 6] * e + ox, cy = p[o + 7] * e + oy, cz = p[o + 8], D = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay); if (Math.abs(D) < 1e-9) continue;
    let nx = (by - ay) * (cz - az) * e - (bz - az) * e * (cy - ay), ny = (bz - az) * e * (cx - ax) - (bx - ax) * (cz - az) * e, nz = D; const nl = Math.hypot(nx, ny, nz) || 1; if (nz > 0) { nx = -nx; ny = -ny; nz = -nz; } const luz = Math.max(0, (nx * -.45 + ny * -.65 + nz * -.6) / nl) * .85 + .2, br = Math.max(0, luz - .8) * 130;
    for (let y = Math.max(0, Math.ceil(Math.min(ay, by, cy) - .5)), Y = Math.min(N - 1, Math.floor(Math.max(ay, by, cy) + .5)); y <= Y; y++) for (let x = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - .5)), X = Math.min(N - 1, Math.floor(Math.max(ax, bx, cx) + .5)); x <= X; x++) {
      const u = ((x - ax) * (cy - ay) - (cx - ax) * (y - ay)) / D, v = ((bx - ax) * (y - ay) - (x - ax) * (by - ay)) / D; if (u < -.02 || v < -.02 || u + v > 1.020) continue; const z = az + u * (bz - az) + v * (cz - az), i = y * N + x; if (z < zb[i]) { zb[i] = z; px[i * 4] = Math.min(255, 214 * luz + br); px[i * 4 + 1] = Math.min(255, 142 * luz + br); px[i * 4 + 2] = Math.min(255, 70 * luz + br); px[i * 4 + 3] = 255; }
    }
  }
  g.putImageData(im, 0, 0); li.querySelector('.foto').replaceChildren(cv); anima(cv, [{ transform: 'translateY(-26px) scale(.8)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 800, easing: MOLA });
}

/* ---------- fotos */
const RAZAO = { '1:1': 1, '4:5': .8, '9:16': .5625, '16:9': 16 / 9 }, FORMATO = { '1:1': 'Quadrada', '4:5': 'Retrato', '9:16': 'Em pé', '16:9': 'Deitada' };
const formato = f => f.formato || f.cfg?.formato || f.cfg?.foto?.formato, razao = f => { const c = f.cfg?.foto || f, r = RAZAO[formato(f)] || c.largura / c.altura; return r > 0 && isFinite(r) ? r : razoes.get(f.id) || 1; };
const imagemDe = f => f.url || `/api/fotos/${f.id}/imagem`, nomeFoto = f => f.titulo || f.nome || f.cfg?.nome || 'Foto', fazendo = f => !['pronto', 'erro', 'cancelado'].includes(f.estado);
const copias = new Map(), razoes = new Map(); let leuFotos = false, lendoFotos = null, relogioF = 0, ordemF = '', vistas = [], foto1 = null, outra;
function lerFotos() { return lendoFotos ||= (async () => {
  clearTimeout(relogioF);
  try {
    fotos = (await api('/api/fotos')).itens || []; leuFotos = true; for (const id of sumindo) if (id[0] === 'p' && !fotos.some(f => f.id === id) && ![...pendentes].some(p => p.ids.includes(id))) sumindo.delete(id);
    desenharFotos(); if (foto1) vizinhas(); if (aba === 'fotos') avisar('');
  } catch (e) { if (aba === 'fotos') avisar(e.status === 404 ? 'As fotos ainda não estão disponíveis nesta versão.' : e.message); }
  lendoFotos = null; const anda = fotos.some(fazendo); if (!document.hidden && (anda || aba === 'fotos')) relogioF = setTimeout(lerFotos, anda ? 1500 : 6000);
})(); }
document.addEventListener('visibilitychange', () => { clearTimeout(relogioF); if (!document.hidden) lerFotos(); });
function novaCopia(f) {
  const a = el('article', 'copia-i'), q = el('button', 'q'), p = el('div', 'placa'); a.dataset.id = f.id; p.innerHTML = '<h3></h3><p class="d"></p>'; a.append(el('i', 'luz'), q, p);
  q.onclick = () => ampliar(f.id, a); q.onfocus = () => a.classList.toggle('acesa', q.matches(':focus-visible')); q.onblur = () => a.classList.remove('acesa'); copias.set(f.id, a); return a;
}
function pintarCopia(a, f) {
  a.style.setProperty('--r', razao(f)); const q = a.querySelector('.q'), n = nomeFoto(f), pronta = f.estado === 'pronto'; a.querySelector('h3').textContent = n; a.querySelector('h3').title = n;
  a.querySelector('.d').textContent = [quando(f.criado_em), FORMATO[formato(f)]].filter(Boolean).join(', '); q.setAttribute('aria-disabled', !pronta); q.style.cursor = pronta ? '' : 'default'; q.setAttribute('aria-label', pronta ? `Ampliar ${n}` : `${n}, foto em produção`);
  let r = q.querySelector('.revela');
  if (!pronta) { const fila = f.estado === 'fila'; if (!r) { r = el('span', 'revela'); r.append(el('span'), el('small')); q.append(r); } r.classList.toggle('espera', fila); r.firstChild.textContent = fila ? 'Na fila' : 'Fazendo a foto'; r.lastChild.textContent = fila ? f.mensagem || '' : f.segundos ? relog(f.segundos) : ''; return; }
  if (q.querySelector('img')) return; const im = el('img'); im.alt = ''; im.decoding = 'async'; im.loading = r ? 'eager' : 'lazy'; let vez = 0;
  im.onload = () => { const real = im.naturalWidth / im.naturalHeight; if (real && Math.abs(real - razao(f)) > .02 && !RAZAO[formato(f)]) { razoes.set(f.id, real); a.style.setProperty('--r', real); } const v = q.querySelector('.revela'); if (v) { anima(im, [{ transform: 'scale(1.14)' }, { transform: 'none' }], { duration: 1600 }); v.animate([{ opacity: 1 }, { opacity: 0 }], { duration: calmo() ? 120 : 1500, easing: 'ease-in-out', fill: 'forwards' }).onfinish = () => v.remove(); } };
  im.onerror = () => { if (vez++ < 2) setTimeout(() => im.src = imagemDe(f) + '?r=' + vez, 400 * vez); else { im.remove(); q.querySelector('.revela')?.remove(); if (!q.querySelector('.semcapa')) q.append(el('span', 'semcapa', n)); } }; if (!q.querySelector('.semcapa')) { im.src = imagemDe(f); q.prepend(im); }
}
function desenharFotos() {
  if (!leuFotos) return; const b = chao($('busca').value.trim()), vivas = fotos.filter(f => !sumindo.has(f.id)), T = f => new Date(f.criado_em).getTime() || 0, boas = vivas.filter(f => f.estado === 'pronto' || fazendo(f));
  const l = boas.filter(f => !b || aba !== 'fotos' || chao(nomeFoto(f)).includes(b)).sort((x, y) => fazendo(y) - fazendo(x) || T(y) - T(x)); vistas = l.filter(f => f.estado === 'pronto');
  const n = boas.filter(f => f.estado === 'pronto').length; if ($('nFotos').textContent !== String(n || '')) { $('nFotos').textContent = n || ''; alinhar(); }
  if (aba !== 'fotos') return; const chave = l.map(f => f.id).join() + !b, G = $('galeria');
  if (chave !== ordemF) {
    const antes = new Map([...G.children].map(a => [a, a.getBoundingClientRect()])), foco = document.activeElement; ordemF = chave;
    if (!outra) { outra = el('a', 'novo copia-i'); outra.href = '/printos-cinema/?foto=1'; outra.innerHTML = `<span class="q">${svg('M12 4v16M4 12h16')}<span>Fazer mais uma</span></span>`; }
    const filhos = l.map(f => copias.get(f.id) || novaCopia(f)); l.forEach((f, i) => pintarCopia(filhos[i], f)); if (l.length && !b) filhos.push(outra); G.replaceChildren(...filhos); if (foco?.isConnected && foco !== document.activeElement) foco.focus({ preventScroll: true });
    let i = 0; for (const a of filhos) { const r = a.getBoundingClientRect(), v = antes.get(a); if (r.top > innerHeight + 200 && !v) continue;
      if (v?.width) { if (!calmo() && Math.abs(v.x - r.x) + Math.abs(v.y - r.y) + Math.abs(v.width - r.width) > 1) a.animate([{ transform: `translate(${v.x + v.width / 2 - r.x - r.width / 2}px,${v.y - r.y}px)` }, { transform: 'none' }], { duration: 850, easing: MOLA, delay: Math.min(i * 18, 160), fill: 'backwards' }); }
      else { a.style.transformOrigin = '50% -20px'; anima(a, [{ transform: `translateY(-60px) rotate(${i % 2 ? 4 : -4}deg)`, opacity: 0 }, { opacity: 1, offset: .25 }, { transform: 'none', opacity: 1 }], { duration: 1000, easing: MOLA, delay: Math.min(i * 55, 600) }); } i++; }
    for (const [id] of copias) if (!fotos.some(f => f.id === id)) copias.delete(id);
  } else l.forEach(f => pintarCopia(copias.get(f.id), f));
  const ruins = b ? [] : vivas.filter(f => f.estado !== 'pronto' && !fazendo(f)), kr = ruins.map(f => f.id).join(); $('falhasP').hidden = !ruins.length;
  if ($('falhasP').dataset.k !== kr) { $('falhasP').dataset.k = kr; $('listaFalhasP').replaceChildren(...ruins.map(f => { const li = el('li'), d = el('div'), x = el('button', 'texto ruim', 'Apagar'), m = f.mensagem === 'interrompido' ? 'O programa foi fechado antes de a foto ficar pronta.' : f.mensagem || 'A foto parou antes de terminar.'; d.append(el('b', '', nomeFoto(f)), el('span', '', [quando(f.criado_em), m].filter(Boolean).join('. '))); x.setAttribute('aria-label', `Apagar ${nomeFoto(f)}`); x.onclick = () => apagar('fotos', [f.id]); li.append(d, x); return li; })); }
  const v = $('vazioP'), kv = l.length ? '' : b ? 'busca' : 'nada'; v.hidden = !kv; document.body.classList.toggle('sem-fotos', kv === 'nada');
  if (v.dataset.k !== kv) { v.dataset.k = kv; v.className = 'vazio' + (kv === 'busca' ? ' curto' : ''); v.innerHTML = kv && `<div class="hastes papel" aria-hidden="true"><i style="--r:.8;--c:#94592A"></i><i style="--r:1;--c:#C47F3A"></i><i style="--r:.5625;--c:#3FB8A8"></i></div><div><h2>${kv === 'busca' ? 'Nenhuma foto com esse nome' : 'Nenhuma foto revelada ainda'}</h2><p>${kv === 'busca' ? 'Confira o nome ou limpe a busca.' : 'Escolha a peça, o ângulo e o cenário. A foto pronta para o anúncio aparece aqui.'}</p>${kv === 'busca' ? '<button class="hex">Limpar busca</button>' : '<a class="hex" href="/printos-cinema/?foto=1">Fazer a primeira foto</a>'}</div>`; const lb = v.querySelector('button'); if (lb) lb.onclick = () => { $('busca').value = ''; desenharFotos(); $('busca').focus(); }; }
}

/* ---------- foto ampliada: a cópia sai da parede e volta para o mesmo lugar */
const dlgP = $('ampliada'), copia = $('pTela'); let trevaP, vooP, saindoP = false;
const entraP = n => dlgP.querySelectorAll('.p-nome,.p-barra .acoes>*').forEach((c, i) => anima(c, [{ transform: n ? `translateX(${n * 30}px)` : 'translateY(34px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 700, easing: MOLA, delay: (n ? 0 : 160) + i * 40 }));
function vizinhas() { const i = vistas.findIndex(f => f.id === foto1.id); $('pAntes').disabled = i <= 0; $('pDepois').disabled = i < 0 || i >= vistas.length - 1; }
function mostrarFoto(f) {
  foto1 = f; perto(false); const n = nomeFoto(f), atual = copias.get(f.id)?.querySelector('img'); $('pImg').src = atual?.currentSrc || atual?.src || imagemDe(f); $('pImg').alt = n; copia.style.setProperty('--r', razao(f)); $('pNome').textContent = n; $('pMeta').replaceChildren(...[quando(f.criado_em), FORMATO[formato(f)] && `${FORMATO[formato(f)]}, ${formato(f)}`, f.largura && f.altura && `${f.largura} x ${f.altura}`].filter(Boolean).map(t => el('span', '', t)));
  const b = $('pBaixar'); b.href = imagemDe(f); b.download = (chao(n).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'foto') + '.png'; vizinhas();
}
function ampliar(id, a) {
  const f = fotos.find(x => x.id === id); if (!f || foto1 || f.estado !== 'pronto') return; const r = a?.querySelector('.q').getBoundingClientRect(); mostrarFoto(f); a?.classList.add('fora'); dlgP.showModal(); document.documentElement.style.overflow = 'hidden'; $('pFechar').focus({ preventScroll: true });
  trevaP = $('pTreva').animate([{ opacity: 0 }, { opacity: 1 }], { duration: calmo() ? 120 : 420, fill: 'both', easing: 'ease-out' });
  vooP = r?.width && !calmo() ? copia.animate([{ transform: relacao(r, copia.getBoundingClientRect()) }, { transform: 'none' }], { duration: 780, fill: 'backwards', easing: 'linear(0,.012,.05 3%,.2,.43 13%,.78 25%,.93 33%,1.005 41%,1.022 48%,1.02 56%,1.006 72%,1)' }) : copia.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160 }); entraP(0);
}
function passoFoto(n) {
  const i = vistas.findIndex(f => f.id === foto1?.id), f = vistas[i + n]; if (saindoP || i < 0 || !f) return; copias.get(foto1.id)?.classList.remove('fora'); const a = copias.get(f.id); a?.classList.add('fora'); a?.scrollIntoView({ block: 'nearest' }); mostrarFoto(f); entraP(n);
  vooP?.cancel(); vooP = anima(copia, [{ transform: `translateX(${n * 120}px) rotate(${n * 3}deg) scale(.94)`, opacity: 0 }, { opacity: 1, offset: .3 }, { transform: 'none', opacity: 1 }], { duration: 700, easing: MOLA });
}
function perto(v, e) { copia.classList.toggle('perto', v); $('pPerto').setAttribute('aria-pressed', v); $('pPerto').textContent = v ? 'Ver inteira' : 'Ver de perto'; if (v) mirar(e); }
function mirar(e) { const r = copia.getBoundingClientRect(); $('pImg').style.transformOrigin = e ? `${(e.clientX - r.x) / r.width * 100}% ${(e.clientY - r.y) / r.height * 100}%` : '50% 45%'; }
copia.onclick = e => perto(!copia.classList.contains('perto'), e); copia.onpointermove = e => { if (copia.classList.contains('perto')) mirar(e); }; $('pPerto').onclick = () => perto(!copia.classList.contains('perto'));
async function fecharFoto() {
  if (!foto1 || saindoP) return; saindoP = true; dlgP.style.pointerEvents = 'none'; const a = copias.get(foto1.id), viva = a?.isConnected, de = copia.getBoundingClientRect(), T = getComputedStyle($('pTreva')).opacity; perto(false);
  const some = [...dlgP.querySelectorAll('.p-barra,.p-fecha')].map(c => c.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'forwards' })); trevaP?.cancel(); trevaP = $('pTreva').animate([{ opacity: T }, { opacity: 0 }], { duration: calmo() ? 120 : 460, easing: 'ease-in-out', fill: 'both' }); vooP?.cancel();
  if (viva && !calmo()) { const q = a.querySelector('.q'); let r = q.getBoundingClientRect(); if (r.bottom < 60 || r.top > innerHeight - 60) { a.scrollIntoView({ block: 'center' }); r = q.getBoundingClientRect(); } const b = copia.getBoundingClientRect(); vooP = copia.animate([{ transform: relacao(de, b) }, { transform: relacao(r, b) }], { duration: 540, easing: 'cubic-bezier(.45,.05,.15,1)', fill: 'both' }); }
  else vooP = copia.animate([{ opacity: 1 }, { opacity: 0 }], { duration: calmo() ? 100 : 220, fill: 'both' });
  await vooP.finished.catch(() => { }); limparFoto(); some.forEach(x => x.cancel()); if (viva) a.querySelector('.q').focus({ preventScroll: true });
}
function limparFoto() { if (!foto1) return; copias.get(foto1.id)?.classList.remove('fora'); foto1 = null; saindoP = false; if (dlgP.open) dlgP.close(); dlgP.style.pointerEvents = ''; document.documentElement.style.overflow = ''; vooP?.cancel(); trevaP?.cancel(); $('pImg').removeAttribute('src'); }
$('pAntes').onclick = () => passoFoto(-1); $('pDepois').onclick = () => passoFoto(1); $('pFechar').onclick = $('pTreva').onclick = fecharFoto; $('pMesa').onclick = e => { if (e.target === $('pMesa')) fecharFoto(); };
$('pApagar').onclick = async () => { const id = foto1.id; await fecharFoto(); apagar('fotos', [id]); };
dlgP.addEventListener('cancel', e => { e.preventDefault(); fecharFoto(); }); dlgP.addEventListener('close', limparFoto);
dlgP.addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey) return; const f = { Escape: fecharFoto, ArrowLeft: () => passoFoto(-1), ArrowRight: () => passoFoto(1), Delete: () => $('pApagar').click(), z: () => $('pPerto').click() }[e.key]; if (f) { e.preventDefault(); f(); } });

/* ---------- começo */
trocar(abaDoEndereco(), true);
ler().then(() => { const id = new URLSearchParams(location.search).get('filme'); if (id && achar(id)) { const a = cartazes.get(id); a?.scrollIntoView({ block: 'nearest' }); abrir(id, a); } });
if (aba !== 'montagens') lerMontagens(); if (aba !== 'fotos') lerFotos();
