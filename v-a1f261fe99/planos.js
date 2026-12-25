// Só na versão web: o que cada plano deixa fazer no Filmar e no Montar. Conta e pagamento são SIMULADOS (localStorage do fatiador, mesma origem).
// Os números precisam bater com PLANS do fatiador (testes/test_planos.mjs confere).
(raiz => {
'use strict';
const DIA = 864e5, PLANOS = {
  free: { nome: 'Grátis', maxMB: 50, videos: 1, videoDias: 7, videoSeg: 30, montagens: 1, montagemDias: 7, montagemPecas: 10 },
  pro: { nome: 'Pro', maxMB: 300, videos: 10, videoDias: 30, videoSeg: 60, montagens: 30, montagemDias: 30, montagemPecas: 30 },
  premium: { nome: 'Premium', maxMB: Infinity, videos: 30, videoDias: 30, videoSeg: 60, montagens: Infinity, montagemDias: 30, montagemPecas: 80, animacoes: true },
}, ANIMA_PRO = { clicker: 'Clicker', vida: 'Ganha vida' }, EXCLUSIVAS = { levitar: 'Levitar', gelatina: 'Gelatina', torcao: 'Torção', batida: 'Batida' }, CENAS_PRO = { zoom: 'Do detalhe ao todo', subida: 'Subida', flutua: 'Flutua', salto: 'Pula no ritmo' }, CENAS_PREMIUM = { camadas: 'Some e volta', cima: 'Vista de cima', luz: 'Acende a luz', explode: 'Desmonta e monta' }, MUSICAS_GRATIS = ['padrao', 'lofi', 'eletronica', 'nenhuma'], FIM = 3, PESADO = 60;
const periodo = d => d === 7 ? 'por semana' : 'por mês', plural = (n, a, b) => n === 1 ? `1 ${a}` : `${n} ${b}`;
/** Usos que ainda contam. Cada uso vence sozinho depois do período, contado do dia em que aconteceu. */
const valendo = (l, dias, agora) => (l || []).filter(x => agora - x.t < dias * DIA);
const volta = (l, dias, limite) => new Date([...l].sort((a, b) => a.t - b.t)[l.length - limite].t + dias * DIA).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' });
/** Quanto dura cada vídeo e quantos saem deste pedido. Mesmas formas que a rota aceita: cenas com segundos, ou só os nomes e o total. */
function medir(d) {
  const cs = Array.isArray(d.cenas) && d.cenas.length ? d.cenas : ['impressao', 'cores'], separados = d.modo === 'separados', n = separados ? cs.length : 1;
  if (typeof cs[0] !== 'object') return { n, seg: d.segundos === undefined ? 11 : +d.segundos || 0 };
  const s = cs.map(c => +c?.segundos || 0); return { n, seg: (separados ? Math.max(...s) : s.reduce((a, b) => a + b, 0)) + FIM };
}
/** Devolve null se pode, ou { motivo, texto }. uso = { videos:[{t,id}], montagens:[{t,id}] } */
function filme(plano, uso, d, agora = Date.now()) {
  const p = PLANOS[plano], { n, seg } = medir(d), l = valendo(uso.videos, p.videoDias, agora);
  if (seg > p.videoSeg + .01) return { motivo: 'duracao', texto: `O plano ${p.nome} grava vídeos de até ${p.videoSeg} segundos e este tem ${Math.round(seg)}. Diminua a duração ou mude de plano.` };
  if (l.length >= p.videos) return { motivo: 'videos', texto: `O plano ${p.nome} dá direito a ${plural(p.videos, 'vídeo', 'vídeos')} ${periodo(p.videoDias)}. O próximo libera em ${volta(l, p.videoDias, p.videos)}.` };
  if (l.length + n > p.videos) return { motivo: 'videos', texto: `Este pedido grava ${n} vídeos e, no plano ${p.nome}, ${p.videos - l.length === 1 ? 'resta 1' : `restam ${p.videos - l.length}`} ${periodo(p.videoDias) === 'por semana' ? 'nesta semana' : 'neste mês'}. Junte as cenas em um vídeo só ou mude de plano.` };
  const cs = (Array.isArray(d.cenas) ? d.cenas : []).map(c => c?.cena || c), trava = cs.find(c => plano !== 'premium' && CENAS_PREMIUM[c]) || cs.find(c => plano === 'free' && CENAS_PRO[c]);
  if (trava) return { motivo: 'cena', texto: `A cena ${CENAS_PREMIUM[trava] || CENAS_PRO[trava]} faz parte do plano ${CENAS_PREMIUM[trava] ? 'Premium' : 'Pro'}. Troque por outra cena ou mude de plano.` };
  const mu = d.musica?.id; if (mu === 'propria' && plano === 'free') return { motivo: 'musica', texto: 'Usar a sua própria música faz parte do plano Pro. Escolha outra música ou mude de plano.' };
  if (mu && mu !== 'propria' && !MUSICAS_GRATIS.includes(mu) && plano !== 'premium') return { motivo: 'musica', texto: 'Esta música faz parte da biblioteca do Premium. Você pode ouvir à vontade; para usar no vídeo, assine ou escolha uma das gratuitas.' };
  if (d.movimento && ANIMA_PRO[d.movimento.tipo] && plano === 'free') return { motivo: 'animacao', de: 'Pro', texto: `A animação ${ANIMA_PRO[d.movimento.tipo]} faz parte do plano Pro. Assine para gravar com ela, ou grave o mesmo vídeo sem a animação.` };
  if (d.movimento && EXCLUSIVAS[d.movimento.tipo] && !p.animacoes) return { motivo: 'animacao', de: 'Premium', texto: `A animação ${EXCLUSIVAS[d.movimento.tipo]} faz parte do Premium. Assine para gravar com ela, ou grave o mesmo vídeo sem a animação.` };
  return null;
}
/** Montar e salvar é sempre livre: ninguém perde trabalho. A cota conta ao usar a montagem (filmar, fatiar ou baixar), e usar de novo a mesma não gasta outra. */
function montagem(plano, uso, d, id, agora = Date.now()) {
  const p = PLANOS[plano], n = (d.pecas || []).length, l = valendo(uso.montagens, p.montagemDias, agora);
  if (n < 2 || l.some(x => x.id === id)) return null;
  if (n > p.montagemPecas) return { motivo: 'pecas', texto: `O plano ${p.nome} usa montagens de até ${p.montagemPecas} peças e esta tem ${n}. Ela continua salva: diminua as peças ou mude de plano.` };
  if (l.length >= p.montagens) return { motivo: 'montagens', texto: `O plano ${p.nome} dá direito a ${plural(p.montagens, 'montagem', 'montagens')} ${periodo(p.montagemDias)}. Esta continua salva e a próxima libera em ${volta(l, p.montagemDias, p.montagens)}.` };
  return null;
}
function arquivo(plano, mb) { const p = PLANOS[plano]; return mb > p.maxMB ? { motivo: 'arquivo', texto: `Este arquivo tem ${Math.round(mb)} MB e o plano ${p.nome} abre até ${p.maxMB} MB.` } : null; }
/** Anota o uso de uma montagem. Com `videos`, fica presa a eles (cancelou todos, volta); sem, é definitivo: a pessoa já levou a montagem. */
function anotar(uso, id, videos, dias, agora = Date.now()) {
  let x = valendo(uso.montagens, dias, agora).find(m => m.id === id); if (!x) { x = { t: agora, id, por: [] }; uso.montagens.push(x); }
  if (!videos) x.por = null; else if (x.por) x.por = [].concat(x.por, videos); return uso;
}
/** Vídeo cancelado ou com erro não conta. A montagem só volta se nada mais a usou. */
function estornar(uso, video) {
  uso.videos = uso.videos.filter(x => x.id !== video);
  uso.montagens = uso.montagens.filter(x => { if (!x.por) return true; const l = [].concat(x.por); if (!l.includes(video)) return true; x.por = l.filter(v => v !== video); return x.por.length > 0; }); return uso;
}
raiz.CinemaPlanos = { CENAS_PRO, CENAS_PREMIUM, MUSICAS_GRATIS, ANIMA_PRO, medir, anotar, estornar, PLANOS, EXCLUSIVAS, PESADO, filme, montagem, arquivo, valendo };
if (typeof document === 'undefined') return;

const guardado = (k, v) => { try { return JSON.parse(localStorage.getItem(k)) || v; } catch { return v; } };
const conta = () => { const e = localStorage.getItem('printos_session'), u = e && guardado('printos_users', {})[e]; return u ? { quem: e, plano: PLANOS[u.plan] ? u.plan : 'free' } : { quem: 'visitante', plano: 'free' }; };
const usos = () => ({ videos: [], montagens: [], ...guardado('printos_uso', {})[conta().quem] });
const gravaUsos = u => { const t = guardado('printos_uso', {}); t[conta().quem] = u; try { localStorage.setItem('printos_uso', JSON.stringify(t)); } catch (e) { console.warn(e); } /* aparelho cheio: o vídeo já está na fila, não vira erro */ };
const pronto = f => document.body ? f() : addEventListener('DOMContentLoaded', f, { once: true });
const resposta = texto => new Response(JSON.stringify({ ok: false, erro: 'plano', mensagem: texto }), { status: 402, headers: { 'Content-Type': 'application/json' } });
const FATIADOR = () => new URL('../printos-web/app.html#planos', new URL('./', raiz.CINEMA_RAIZ)).href;

let aberta = null;
/** Janela com o motivo e as saídas. Resolve com 'sem' (gravar sem a animação) ou 'fechar'. */
function janela(titulo, texto, semAnimacao) {
  aberta?.close(); return new Promise(ok => {
    const d = document.createElement('dialog'); aberta = d; d.id = 'cwPlano'; d.setAttribute('aria-labelledby', 'cwPlanoT'); let r = 'fechar';
    d.innerHTML = '<h2 id="cwPlanoT"></h2><p></p><div></div><small>Demonstração: conta e pagamento são simulados, nada é cobrado.</small>'; d.querySelector('h2').textContent = titulo; d.querySelector('p').textContent = texto;
    const bt = (t, c, f) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.className = c; b.onclick = f; d.querySelector('div').append(b); };
    bt(semAnimacao ? `Quero o ${semAnimacao}` : 'Ver planos', 'cheio', () => { location.href = FATIADOR(); }); if (semAnimacao) bt('Criar sem a animação', '', () => { r = 'sem'; d.close(); }); bt('Voltar', '', () => d.close());
    d.onclose = () => { d.remove(); if (aberta === d) aberta = null; ok(r); }; document.body.append(d); d.showModal();
  });
}
const lerMontagem = async (id, passar) => { if (guardado('cinemaTreino', []).includes(id)) return null; const z = await passar('/api/montagens/' + id); return z.ok ? z.json() : null; };
async function podeMontagem(id, plano, passar) { const d = await lerMontagem(id, passar), n = d && montagem(plano, usos(), d, id); if (n) janela(n.motivo === 'pecas' ? 'Muitas peças para este plano' : 'Você já usou as montagens deste período', n.texto); return n?.texto; }
async function contaMontagem(id, videos, passar) { const d = await lerMontagem(id, passar); if (d?.pecas.length > 1) gravaUsos(anotar(usos(), id, videos, PLANOS[conta().plano].montagemDias)); }
/** Conferir a cota e anotar o uso é uma coisa só, mesmo com o app aberto em duas abas. */
const emOrdem = f => navigator.locks ? navigator.locks.request('printos-cinema-cota', f) : f();
/** Fica na frente do fetch das telas. passar(u, o) faz o pedido de verdade. */
async function portao(u, o, passar) {
  const x = new URL(u instanceof Request ? u.url : u, location.href), r = x.pathname, met = (o?.method || 'GET').toUpperCase(), plano = conta().plano; let m;
  if (met === 'POST' && ['/api/pecas', '/api/modelo'].includes(r) && o.body?.size) {
    const mb = o.body.size / 1e6, n = arquivo(plano, mb); if (n) { janela('Arquivo grande para este plano', n.texto); return resposta(n.texto); }
    if (mb > PESADO) raiz.cinemaNota?.(`Arquivo pesado (${Math.round(mb)} MB): vai demorar mais para abrir, fatiar e gravar, e pode faltar memória no aparelho.`, 9000);
  }
  if (met === 'POST' && r === '/api/filmes') {
    let d = JSON.parse(o.body), n = filme(plano, usos(), d);
    // vários vídeos de uma vez: uma cena de outro plano para tudo antes do primeiro, sem gastar o limite pela metade
    if (d.lote) { const { lote, ...resto } = d, ruim = [].concat(lote).map(c => filme(plano, { videos: [], montagens: [] }, { cenas: [{ cena: c, segundos: 3 }] })).find(x => x?.motivo === 'cena'); d = resto; o = { ...o, body: JSON.stringify(d) }; n = ruim || n; if (ruim) { janela('Cena de outro plano', ruim.texto); return resposta(ruim.texto); } }
    if (n?.motivo === 'animacao') { if (await janela('Gostou desta animação?', n.texto, n.de) !== 'sem') return resposta(`Nada foi gravado. Escolha outra animação ou assine o ${n.de} para usar esta.`); d = { ...d, movimento: null }; o = { ...o, body: JSON.stringify(d) }; n = null; }
    return emOrdem(async () => { n = filme(plano, usos(), d);
    if (n) { janela(n.motivo === 'cena' ? 'Cena de outro plano' : n.motivo === 'musica' ? 'Música de outro plano' : n.motivo === 'duracao' ? 'Vídeo longo para este plano' : 'Você já usou os vídeos deste período', n.texto); return resposta(n.texto); }
    if (d.montagem) { const t = await podeMontagem(d.montagem, plano, passar); if (t) return resposta(t); }
    const z = await passar(u, o); if (z.ok) { const j = await z.clone().json(), us = usos(), ids = j.ids || [j.id]; for (const id of ids) us.videos.push({ t: Date.now(), id }); gravaUsos(us); if (d.montagem) await contaMontagem(d.montagem, ids, passar); cota(); } return z; });
  }
  if (met === 'POST' && (m = /^\/api\/filmes\/(f[\da-f]{8})\/cancelar$/.exec(r))) { const z = await passar(u, o); if (z.ok) devolver(m[1]); return z; }
  if (met === 'POST' && r === '/api/montagens' && o.treino) { const z = await passar(u, o); if (z.ok) localStorage.cinemaTreino = JSON.stringify([...guardado('cinemaTreino', []), (await z.clone().json()).id].slice(-20)); return z; }
  if (met === 'GET' && x.searchParams.has('baixar') && (m = /^\/api\/montagens\/(a[\da-f]{8})\/stl$/.exec(r))) return emOrdem(async () => { const n = await podeMontagem(m[1], plano, passar); if (n) return resposta(n); const z = await passar(u, o); if (z.ok) await contaMontagem(m[1], null, passar); return z; });
  return passar(u, o);
}
/** Gravação cancelada ou que deu erro não gasta o vídeo da pessoa. */
const devolver = id => emOrdem(() => { gravaUsos(estornar(usos(), id)); cota(); });
/** Quanto ainda resta, sempre à vista perto do botão de gravar. */
function cota() {
  const e = document.getElementById('estima'); if (!e) return; let c = document.getElementById('cwCota'); if (!c) { c = document.createElement('p'); c.id = 'cwCota'; e.after(c); }
  const p = PLANOS[conta().plano], l = valendo(usos().videos, p.videoDias, Date.now()), n = Math.max(0, p.videos - l.length), q = p.videoDias === 7 ? 'nesta semana' : 'neste mês';
  c.textContent = n ? `Plano ${p.nome}: ${n === 1 ? 'resta 1 vídeo' : `restam ${n} vídeos`} ${q}` : `Plano ${p.nome}: próximo vídeo em ${volta(l, p.videoDias, p.videos)}`;
}
Object.assign(raiz.CinemaPlanos, { portao, devolver, conta, usos });

document.head.append(Object.assign(document.createElement('style'), { textContent: `#cwPlano{margin:auto;border:0;border-radius:16px;padding:24px;box-sizing:border-box;width:min(420px,calc(100vw - 32px));background:#1A1A1C;color:#F2EFE9;font:500 15px/1.5 Poppins,system-ui,sans-serif}#cwPlano::backdrop{background:#000A}#cwPlano h2{margin:0 0 8px;font-size:20px;line-height:1.25}#cwPlano p{margin:0 0 18px}#cwPlano div{display:grid;gap:8px}#cwPlano button{font:600 15px Poppins,system-ui,sans-serif;min-height:46px;border-radius:10px;border:0;background:#2C2C30;color:#F2EFE9;cursor:pointer}#cwPlano .cheio{background:#FF6A1A;color:#0B0B0C}#cwPlano small{display:block;margin-top:14px;font-size:12px;color:#B5B0A8}
#movT button.cwP::after,#movT button.cwR::after{content:'Premium';margin-left:7px;padding:2px 6px;border-radius:6px;background:#FF6A1A;color:#0B0B0C;font-size:10px;font-weight:700}#movT button.cwR::after{content:'Pro'}.mod .tela>.cwS{inset:auto auto 5px 5px;width:auto;height:auto;padding:2px 7px;border-radius:6px;background:#0B0B0CD9;color:#fff;font:600 11px/1.5 Poppins,system-ui,sans-serif}#cwCota{margin:4px 0 0;font-size:12px;color:var(--mut,#B5B0A8)}` }));
addEventListener('DOMContentLoaded', () => {
  cota(); const marca = () => document.querySelectorAll('#movT button').forEach(b => { if (EXCLUSIVAS[b.dataset.v]) b.classList.add('cwP'); else if (ANIMA_PRO[b.dataset.v]) b.classList.add('cwR'); }), selo = () => document.querySelectorAll('.mod').forEach(b => { const c = b.dataset.m, s = CENAS_PREMIUM[c] ? 'Premium' : CENAS_PRO[c] ? 'Pro' : ''; if (s && !b.querySelector('.cwS')) b.querySelector('.tela').append(Object.assign(document.createElement('span'), { className: 'cwS', textContent: s })); }), t = document.getElementById('movT'); const mo = document.getElementById('modelos'); if (mo) { selo(); new MutationObserver(selo).observe(mo, { childList: true }); } if (!t) return; marca(); new MutationObserver(marca).observe(t, { childList: true });
});
})(typeof self !== 'undefined' ? self : globalThis);
