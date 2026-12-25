// Só na versão web. Liga o service worker (que responde /api/*), segura a tela até ele assumir e grava a fila com o motor.
// Entra no <head>, depois de api/banco.js, antes dos scripts da tela.
(() => {
'use strict';
window.CINEMA_WEB = true;
const MEU = document.currentScript.src, RAIZ = new URL('../', MEU), sw = navigator.serviceWorker, B = CinemaBanco.banco();
const ehApi = u => { try { const x = new URL(u instanceof Request ? u.url : u, location.href); return x.origin === location.origin && x.pathname.startsWith('/api/'); } catch { return false; } };
const el = (t, p = {}) => Object.assign(document.createElement(t), p), noCorpo = f => document.body ? f() : addEventListener('DOMContentLoaded', f, { once: true });

/* ---------- aparência do que só existe na web */
const css = `#cwEspera{position:fixed;inset:0;z-index:9999;display:grid;place-content:center;justify-items:center;gap:16px;padding:24px;text-align:center;background:#0B0B0C;color:#F2EFE9;font:600 17px/1.45 Poppins,system-ui,sans-serif;transition:opacity .3s}#cwEspera p{margin:0;max-width:34ch}#cwEspera i{width:44px;height:4px;border-radius:2px;background:#FF6A1A;animation:cwVai .9s ease-in-out infinite alternate}@keyframes cwVai{from{transform:translateX(-26px)}to{transform:translateX(26px)}}
#cwEspera button{font:inherit;color:#0B0B0C;background:#FF6A1A;border:0;border-radius:8px;padding:12px 20px;min-height:44px;cursor:pointer}
#cwNota{position:fixed;left:50%;bottom:calc(14px + env(safe-area-inset-bottom));translate:-50% 0;z-index:900;box-sizing:border-box;width:max-content;max-width:calc(100vw - 24px);margin:0;padding:10px 16px;border-radius:10px;background:#F2EFE9;color:#0B0B0C;font:600 14px/1.4 Poppins,system-ui,sans-serif;text-align:center;pointer-events:none}#cwNota[hidden]{display:none}
#cwExemplo,#cwCaixa{position:absolute!important;inset:auto auto 18px 50%!important;width:max-content!important;height:auto!important;translate:-50% 0;z-index:4;display:none;min-height:44px;padding:10px 18px;border:1.5px solid currentColor;border-radius:10px;background:#0B0B0C;color:#F2EFE9;font:600 14px/1.2 Poppins,system-ui,sans-serif;white-space:nowrap;cursor:pointer}#cwExemplo:hover,#cwCaixa:hover{background:#F2EFE9;color:#0B0B0C}#cwExemplo:focus-visible,#cwCaixa:focus-visible{outline:3px solid #3FB8A8;outline-offset:2px}#cwExemplo[disabled],#cwCaixa[disabled]{opacity:.7;cursor:progress}
#cwInstalar{position:absolute!important;inset:auto auto 68px 50%!important;width:max-content!important;height:auto!important;translate:-50% 0;z-index:4;display:none;min-height:44px;padding:8px 16px;border:0;background:none;color:#E3AE74;font:600 14px/1.2 Poppins,system-ui,sans-serif;text-decoration:underline;text-underline-offset:4px;white-space:nowrap;cursor:pointer}#cwInstalar:focus-visible{outline:3px solid #3FB8A8}
body[data-estado=vazio] #cwExemplo,body[data-estado=vazio] #cwCaixa,.vazia #cwExemplo,.vazia #cwCaixa,body[data-estado=vazio] #cwInstalar:not([hidden]),.vazia #cwInstalar:not([hidden]){display:block}@media (prefers-reduced-motion:reduce){#cwEspera,#cwEspera i{animation:none;transition:none}}.cw2 #cwExemplo{translate:calc(-100% - 5px) 0}.cw2 #cwCaixa{translate:5px 0}@media(max-width:480px){.cw2 #cwExemplo{translate:-50% 0}.cw2 #cwCaixa{translate:-50% -54px}.cw2 #cwInstalar{translate:-50% -56px}}`;
document.head.append(el('style', { textContent: css }));
let espera = null;
function cobrir(texto, botao) { if (!espera) { espera = el('div', { id: 'cwEspera' }); espera.setAttribute('role', 'status'); document.documentElement.append(espera); } espera.replaceChildren(...(botao ? [] : [el('i')]), el('p', { textContent: texto })); if (botao) { const b = el('button', { type: 'button', textContent: 'Recarregar' }); b.onclick = () => location.reload(); espera.append(b); } }
function descobrir() { const e = espera; espera = null; if (e) { e.style.opacity = 0; setTimeout(() => e.remove(), 320); } }

/* ---------- service worker */
const pronto = (async () => {
  if (!sw || !self.isSecureContext || !self.indexedDB) { cobrir('Este navegador não consegue guardar as peças aqui. Abra em uma janela normal, sem modo anônimo, com o Chrome, o Edge ou o Safari atualizado.'); return new Promise(() => { }); }
  const mostra = setTimeout(() => cobrir('Preparando o estúdio neste aparelho. Só na primeira vez.'), sw.controller ? 6000 : 200), demora = setTimeout(() => cobrir('Está demorando mais que o normal. Confira a internet e recarregue.', true), 30000);
  const reg = sw.register(new URL('sw.js', RAIZ), { scope: RAIZ.pathname, updateViaCache: 'none' });
  try {
    if (!sw.controller) { await reg; const r = await sw.ready; if (!sw.controller) await new Promise(ok => { const olha = () => { if (sw.controller) { clearInterval(t); ok(); } else (r.active || {}).postMessage?.('assumir'); }; sw.addEventListener('controllerchange', olha); const t = setInterval(olha, 300); olha(); }); } else reg.catch(() => { });
    descobrir();
  } catch (e) { console.warn(e); clearTimeout(demora); cobrir('Não consegui preparar o estúdio. Confira a internet e recarregue. Se você bloqueou os cookies deste site, libere.', true); return new Promise(() => { }); }
  finally { clearTimeout(mostra); clearTimeout(demora); }
})();
window.CINEMA_RAIZ = RAIZ.href; window.cinemaNota = nota;
const buscar = window.fetch.bind(window); window.fetch = (u, o) => ehApi(u) ? pronto.then(() => CinemaPlanos.portao(u, o, buscar)) : buscar(u, o);

/* ---------- baixar: o navegador não passa <a download> pelo service worker */
async function baixar(a) {
  try { const r = await fetch(a.href); if (!r.ok) throw new Error((await r.json().catch(() => ({}))).mensagem || 'Não consegui baixar. Tente de novo.'); const nome = a.download || /filename="([^"]+)"/.exec(r.headers.get('content-disposition') || '')?.[1] || 'printos-cinema', u = URL.createObjectURL(await r.blob()), b = el('a', { href: u, download: nome }); clicar.call(b); setTimeout(() => URL.revokeObjectURL(u), 60000); } catch (e) { nota(e.message, 7000); }
}
const clicar = HTMLAnchorElement.prototype.click, deApi = a => a?.hasAttribute('download') && a.getAttribute('href') && ehApi(a.href);
HTMLAnchorElement.prototype.click = function () { deApi(this) ? baixar(this) : clicar.call(this); };
document.addEventListener('click', e => { const a = e.target.closest?.('a'); if (e.isTrusted && deApi(a)) { e.preventDefault(); baixar(a); } }, true);

/** Leva a montagem para o PrintOS online, que mora no mesmo endereço e lê a caixa de entrada 'printos'. */
window.cinemaFatiar = async id => {
  try {
    const r = await fetch(`/api/montagens/${id}/stl?baixar=1`); if (!r.ok) throw new Error((await r.json()).mensagem); const f = new File([await r.blob()], /filename="([^"]+)"/.exec(r.headers.get('content-disposition'))?.[1] || 'montagem.stl', { type: 'model/stl' });
    await new Promise((ok, no) => { const q = indexedDB.open('printos', 1); q.onupgradeneeded = () => q.result.createObjectStore('pend'); q.onerror = () => no(q.error); q.onsuccess = () => { const t = q.result.transaction('pend', 'readwrite'); t.objectStore('pend').put(f, 'file'); t.oncomplete = () => { q.result.close(); ok(); }; t.onabort = () => no(t.error); }; });
    location.href = '/printos-web/app.html#receber';
  } catch (e) { nota(e.message || 'Não consegui levar a montagem para o fatiador. Baixe o STL e abra lá.', 7000); }
};

/* ---------- avisos */
let relogio = 0; const caixa = () => document.getElementById('cwNota') || (() => { const n = el('p', { id: 'cwNota', hidden: true }); n.setAttribute('role', 'status'); document.body.append(n); return n; })();
function nota(texto, ms) { noCorpo(() => { const n = caixa(); clearTimeout(relogio); n.textContent = texto || ''; n.hidden = !texto; if (texto && ms) relogio = setTimeout(() => { n.hidden = true; }, ms); }); }
const GRAVANDO = 'Mantenha esta aba aberta. Se trocar de tela, o vídeo recomeça do zero.';
function gravando(sim) { noCorpo(() => { const p = document.getElementById('pGrava'); let a = document.getElementById('cwGrava'); if (p) { if (!a) { a = el('p', { id: 'cwGrava' }); (document.getElementById('gMsg') || p.lastElementChild).before(a); } a.textContent = sim ? GRAVANDO : ''; } else nota(sim ? GRAVANDO : ''); }); }

/* ---------- fila: um trabalho por vez, em uma aba só */
const canal = new BroadcastChannel('printos-cinema'); let acordar = () => { }, atual = null, dentro = false, tela = null, turno = 0, ouvi = 0; const perdidos = new Set();
canal.onmessage = ({ data }) => { if (data.t === 'fila') acordar(); if (data.t === 'cancelar' && atual?.id === data.id) atual.sinal.abort(); if (data.t === 'vivo?' && turno > 0) canal.postMessage({ t: 'vivo' }); if (data.t === 'vivo') ouvi = Date.now(); };
const agora = () => Date.now() / 1000, MB = b => Math.round(b.size / 1e4) / 100, num = n => String(n).padStart(4, '0');
/** O aparelho cheio recusa até anotações pequenas. Tenta de novo, com um aviso, em vez de deixar o trabalho preso em "gravando". */
async function insistir(f) { for (let i = 0; ; i++) try { const r = await f(); if (i > 2) nota(''); return r; } catch (e) { console.warn(e); if (e.codigo !== 'sem_espaco' && i > 30) throw e; if (i === 2) nota('O aparelho está sem espaço. Apague vídeos antigos na Biblioteca para continuar.'); await new Promise(r => setTimeout(r, Math.min(3000, 400 * (i + 1)))); } }
async function gravar(t) {
  const foto = t.tipo === 'foto', aborto = new AbortController(), vez = Math.random().toString(36).slice(2), so = f => x => x && x.estado === 'gravando' && x.vez === vez ? f(x) : undefined; atual = { id: t.id, sinal: aborto, foto, vez };
  const comecou = await B.mudar('trabalhos', t.id, x => x?.estado === 'fila' ? { ...x, estado: 'gravando', vez, inicio: agora(), fim: null, tentativas: (x.tentativas || 0) + 1, ...(foto ? {} : { feitos: 0, ultimo: null }) } : undefined); if (comecou?.vez !== vez) { atual = null; return; }
  if (!foto) { gravando(true); try { tela = await navigator.wakeLock?.request('screen'); } catch { } }
  const meu = async () => (await B.pegar('trabalhos', t.id))?.vez === vez; // outra aba pode ter assumido enquanto esta dormia
  let feitos = 0, passou = 0, escrita = Promise.resolve(), aviso = ''; const depois = f => { escrita = escrita.then(f).catch(e => { if (e.codigo === 'sem_espaco') { aviso = e.message; aborto.abort(); } }); };
  try {
    if (comecou.tentativas > 8) throw Object.assign(new Error('A gravação parou no meio várias vezes neste aparelho. Feche outras abas e tente de novo.'), { codigo: 'desistiu' });
    if (!foto) await B.apagarPrefixo('arquivos', t.id + '/');
    const motor = await import(new URL('motor/index.js', MEU).href), lerModelo = async id => { const m = await B.pegar('modelos', id); if (!m) throw new Error('Uma peça deste vídeo não está mais guardada.'); return m.stl; };
    const blob = await motor[foto ? 'tirarFoto' : 'gravarFilme'](comecou.motor, { lerModelo, sinal: aborto.signal, avisar: x => nota(x, 9000),
      progresso: n => { feitos = Math.max(feitos, n); if (foto || performance.now() - passou < 300) return; passou = performance.now(); depois(() => B.mudar('trabalhos', t.id, so(x => ({ ...x, feitos })))); },
      quadro: (n, b) => { if (!foto) depois(async () => { if (!await meu()) return; await B.por('arquivos', { id: `${t.id}/quadro/${num(n)}`, blob: b }); await B.mudar('trabalhos', t.id, so(x => ({ ...x, ultimo: Math.max(x.ultimo ?? 0, n), feitos: Math.max(x.feitos, n) }))); }); } });
    await escrita; if (aborto.signal.aborted) throw new DOMException('', 'AbortError');
    if (!await meu()) throw new DOMException('', 'AbortError'); await B.por('arquivos', { id: `${t.id}/${foto ? 'foto' : 'video'}`, blob });
    if (!foto) { const ks = await B.chaves('arquivos', t.id + '/quadro/'), alvo = Math.max(0, t.total - 98), capa = ks.reduce((m, k) => Math.abs(+k.slice(-4) - alvo) < Math.abs(+m.slice(-4) - alvo) ? k : m, ks[0]); await B.apagarPrefixo('arquivos', t.id + '/quadro/', [capa, ks.at(-1)]); }
    const f = await B.mudar('trabalhos', t.id, so(x => ({ ...x, estado: 'pronto', fim: agora(), tamanho_mb: MB(blob), vez: null, ...(foto ? {} : { feitos: x.total }) }))); if (!f || f.estado !== 'pronto') await B.apagarPrefixo('arquivos', t.id + '/');
  } catch (e) {
    await escrita; const parou = e.name === 'AbortError' && !aviso; if (!parou) console.warn(e);
    // Cancelado: a rota já marcou. Qualquer outra falha vira texto na tela.
    // Primeiro libera o espaço do que ficou pela metade; só depois anota o erro, insistindo até o aparelho aceitar.
    const dono = await B.pegar('trabalhos', t.id).catch(() => null); if (!perdidos.has(vez) && (!dono || dono.vez === vez)) await B.apagarPrefixo('arquivos', t.id + '/').catch(e => console.warn(e));
    const f = await insistir(() => perdidos.has(vez) ? null : B.mudar('trabalhos', t.id, so(x => ({ ...x, estado: 'erro', fim: agora(), vez: null, mensagem: aviso || (parou ? 'Cancelado por você.' : e.codigo ? e.message : 'Não consegui gravar neste aparelho. Feche outras abas e tente de novo.') })))); if (perdidos.has(vez)) return; if (!foto) CinemaPlanos.devolver(t.id); // outra aba assumiu este trabalho: os arquivos agora são dela
  } finally { atual = null; if (!foto) gravando(false); tela?.release?.().catch(() => { }); tela = null; }
}
/** Rascunhos de foto com mais de uma hora e peças que nada mais usa: as que o Montar largou, já; as outras, depois de uma semana. */
async function faxina() {
  for (const k of Object.keys(localStorage)) if (k.startsWith('cinemaAba_') && !(parseInt(localStorage[k]) > Date.now() - 14 * 864e5)) localStorage.removeItem(k);
  const extras = Object.keys(localStorage).filter(k => /^mont_a[\da-f]{8}$/.test(k)), ts = await B.todos('trabalhos'), ms = await B.todos('montagens'), guardadas = new Set(ms.map(m => 'mont_' + m.id));
  for (const k of extras) if (!guardadas.has(k)) localStorage.removeItem(k); // sobra de montagem apagada
  const largadas = localStorage.montagemLargadas || '', abas = () => Object.keys(localStorage).filter(k => k !== 'montagemLargadas').map(k => localStorage[k]).join(' '), uso = JSON.stringify([ts, ms]) + abas();
  for (const t of ts) if (t.rascunho && t.criado < Date.now() - 3600e3) { await B.apagar('trabalhos', t.id); await B.apagarPrefixo('arquivos', t.id + '/'); }
  const tem = await B.chaves('modelos', 'm'), fora = new Set(); for (const id of tem) if (!uso.includes(id)) { const m = await B.pegar('modelos', id); if (m && (largadas.includes(id) || (m.criado || Date.now()) < Date.now() - 7 * 864e5)) { if (await B.apagarSolto(id, () => !abas().includes(id))) fora.add(id); } }
  const restam = (localStorage.montagemLargadas || '').split(' ').filter(i => i && !fora.has(i) && (tem.includes(i) || !largadas.includes(i))).join(' '); if (restam) localStorage.montagemLargadas = restam; else localStorage.removeItem('montagemLargadas');
}
/** Dona da vez: grava o que estiver na fila. Aba escondida e sem trabalho devolve a vez (no celular ela adormece e travaria as outras). */
async function atender() {
  turno = 1;
  faxina().catch(() => { });
  while (turno > 0) {
    const novo = new Promise(ok => { acordar = ok; setTimeout(ok, 5000); }); let ts = await B.todos('trabalhos');
    // Só uma aba chega aqui, e sem nada gravando. O que está "gravando" era de uma página que fechou, adormeceu ou falhou: volta para a fila.
    const soltos = ts.filter(t => ['gravando', 'montando'].includes(t.estado)); if (soltos.length) { let saiu; try { saiu = localStorage.cinemaSaiu; delete localStorage.cinemaSaiu; } catch { } /* recarregar por vontade própria não conta como falha do aparelho */ for (const t of soltos) await insistir(() => B.mudar('trabalhos', t.id, x => x && ['gravando', 'montando'].includes(x.estado) ? { ...x, estado: 'fila', vez: null, tentativas: x.tentativas - (x.id + '/' + x.vez === saiu ? 1 : 0) } : undefined)); ts = await B.todos('trabalhos'); }
    const f = ts.filter(t => t.estado === 'fila').sort((a, b) => (b.tipo === 'foto') - (a.tipo === 'foto') || a.criado - b.criado)[0];
    if (!f) { if (document.hidden) break; await novo; continue; } if (f.tipo !== 'foto') navigator.storage?.persist?.().catch(() => { }); try { await gravar(f); } catch (e) { atual = null; console.warn(e); if (e.codigo === 'sem_espaco') nota(e.message, 9000); await new Promise(r => setTimeout(r, 1500)); }
  }
  turno = 0;
}
const dorme = ms => new Promise(r => setTimeout(r, ms)), visivel = () => document.hidden ? new Promise(ok => document.addEventListener('visibilitychange', ok, { once: true })).then(visivel) : null;
document.addEventListener('visibilitychange', () => acordar());
async function plantao(assumir) {
  const larga = new AbortController(); let peguei = false;
  const vez = navigator.locks.request('printos-cinema-fila', assumir ? { steal: true } : { signal: larga.signal }, () => { peguei = true; return atender(); }).catch(e => {
    if (peguei) { turno = 0; if (atual) { perdidos.add(atual.vez); atual.sinal.abort(); } } else if (e.name !== 'AbortError') console.warn(e); });
  let fim = false, mudas = 0; vez.then(() => { fim = true; });
  while (!fim) {
    await Promise.race([vez, dorme(3000)]); if (fim || peguei) { await vez; break; }
    // Esperando a vez com trabalho parado: pergunta se a outra aba está acordada. Três silêncios seguidos e esta assume.
    if (document.hidden || !(await B.todos('trabalhos')).some(t => ['fila', 'gravando', 'montando'].includes(t.estado))) { mudas = 0; continue; }
    const antes = Date.now(); canal.postMessage({ t: 'vivo?' }); await dorme(1200); mudas = ouvi >= antes ? 0 : mudas + 1;
    if (mudas >= 3 && !peguei) { larga.abort(); await vez; return true; }
  }
  return false;
}
pronto.then(async () => { for (let assumir = false; ;) { await visivel(); assumir = await plantao(assumir); await dorme(50); } }).catch(e => console.warn(e));

// sair ou recarregar por vontade própria recomeça a gravação, mas não conta como falha do aparelho
addEventListener('pagehide', () => { if (atual && !atual.foto) try { localStorage.cinemaSaiu = atual.id + '/' + atual.vez; } catch { } });

/* ---------- fechar a aba no meio da gravação pede confirmação; trocar de tela do app, não */
window.navigation?.addEventListener('navigate', e => { dentro = new URL(e.destination.url).pathname.startsWith(RAIZ.pathname) && !e.downloadRequest; });
document.addEventListener('click', e => { const a = e.target.closest?.('a[href]'); if (a) dentro = a.origin === location.origin && a.pathname.startsWith(RAIZ.pathname); });
addEventListener('beforeunload', e => { if (atual && !atual.foto && !dentro) { e.preventDefault(); e.returnValue = ''; } dentro = false; });

/* ---------- app instalado (tablet, celular e computador) */
const IOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), INSTALADO = matchMedia('(display-mode:standalone)').matches || navigator.standalone === true;
let convite = null; const botaoInstalar = () => { const b = document.getElementById('cwInstalar'); if (b) b.hidden = INSTALADO || !(convite || IOS); };
addEventListener('beforeinstallprompt', e => { e.preventDefault(); convite = e; botaoInstalar(); }); addEventListener('appinstalled', () => { convite = null; botaoInstalar(); nota('Pronto! O PrintOS Cinema já está entre os seus apps.', 6000); });
noCorpo(() => { const c = document.getElementById('convite'); if (!c) return; const b = el('button', { id: 'cwInstalar', type: 'button', textContent: 'Instalar como app', hidden: true }); c.after(b); botaoInstalar();
  b.onclick = async () => { if (!convite) return nota('Toque em Compartilhar e depois em "Adicionar à Tela de Início".', 9000); convite.prompt(); await convite.userChoice.catch(() => { }); convite = null; botaoInstalar(); }; });

/* ---------- peça de exemplo */
noCorpo(() => {
  const c = document.getElementById('convite'); if (!c) return; const b = el('button', { id: 'cwExemplo', type: 'button', textContent: 'Experimentar com o foguete' }); c.after(b);
  // em Montar, a caixa vem com as duas peças soltas: é o treino para encaixar
  const k = document.getElementById('conectar') && el('button', { id: 'cwCaixa', type: 'button', textContent: 'Treinar com a caixa' }); if (k) { b.after(k); document.documentElement.classList.add('cw2'); }
  const abre = (b, qual, rotulo) => async () => { b.disabled = true; b.textContent = 'Abrindo…'; try {
    const m = await (await fetch(new URL('exemplo/' + qual, RAIZ))).json(), pecas = []; for (const p of m.pecas) { const s = await fetch(new URL('exemplo/' + p.stl, RAIZ)); if (!s.ok) throw 0; /* /api/modelo guarda a peça como veio; /api/pecas centraliza e tiraria cada uma do lugar */ const r = await fetch('/api/modelo?nome=' + encodeURIComponent(p.nome + '.stl'), { method: 'POST', body: await s.blob() }), j = await r.json(); if (!r.ok) throw 0; pecas.push({ ...p, stl: undefined, modelo: j.id }); }
    const r = await fetch('/api/montagens', { treino: true, method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ nome: m.nome, pecas, conexoes: m.conexoes, imas: m.imas }) }), j = await r.json(); if (!r.ok) throw 0;
    location.href = document.getElementById('gravar') && document.getElementById('conectar') ? new URL('montagem.html?id=' + j.id, RAIZ) : new URL('?montagem=' + j.id, RAIZ);
  } catch { b.disabled = false; b.textContent = rotulo; nota('Não consegui abrir o exemplo. Confira a internet e tente de novo.', 6000); } };
  b.onclick = abre(b, 'montagem.json', b.textContent); if (k) k.onclick = abre(k, 'caixa.json', k.textContent);
});
})();
