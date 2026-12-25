// Service worker do PrintOS Cinema na web: faz o papel do server.py (/api/*) e guarda o site para abrir sem internet.
// VERSAO, PASTA e ARQUIVOS são preenchidos por montar.mjs.
'use strict';
const VERSAO = 'a1f261fe99', PASTA = 'v-a1f261fe99', ARQUIVOS = ["/printos-cinema/","/printos-cinema/v-a1f261fe99/aparencia.js","/printos-cinema/v-a1f261fe99/app.js","/printos-cinema/v-a1f261fe99/biblioteca.css","/printos-cinema/biblioteca.html","/printos-cinema/v-a1f261fe99/biblioteca.js","/printos-cinema/v-a1f261fe99/cenas.js","/printos-cinema/v-a1f261fe99/clicker-trabalho.js","/printos-cinema/v-a1f261fe99/clicker.js","/printos-cinema/v-a1f261fe99/cores.js","/printos-cinema/v-a1f261fe99/escolha.js","/printos-cinema/v-a1f261fe99/estilo.css","/printos-cinema/v-a1f261fe99/fonts/Archivo.woff2","/printos-cinema/v-a1f261fe99/fonts/Barlow-500.woff2","/printos-cinema/v-a1f261fe99/fonts/Barlow-700.woff2","/printos-cinema/v-a1f261fe99/fonts/JetBrainsMono-400.woff2","/printos-cinema/v-a1f261fe99/fonts/JetBrainsMono-600.woff2","/printos-cinema/v-a1f261fe99/fonts/Manrope.woff2","/printos-cinema/v-a1f261fe99/fonts/Poppins-500i.woff2","/printos-cinema/v-a1f261fe99/fonts/Poppins-600i.woff2","/printos-cinema/v-a1f261fe99/fonts/Poppins-800i.woff2","/printos-cinema/v-a1f261fe99/fonts/Poppins-900i.woff2","/printos-cinema/v-a1f261fe99/foto.js","/printos-cinema/v-a1f261fe99/geo.js","/printos-cinema/index.html","/printos-cinema/v-a1f261fe99/montagem.css","/printos-cinema/montagem.html","/printos-cinema/v-a1f261fe99/montagem.js","/printos-cinema/v-a1f261fe99/musica.js","/printos-cinema/v-a1f261fe99/nav.css","/printos-cinema/v-a1f261fe99/nav.js","/printos-cinema/v-a1f261fe99/pedidos-dados.js","/printos-cinema/v-a1f261fe99/pedidos.css","/printos-cinema/pedidos.html","/printos-cinema/v-a1f261fe99/pedidos.js","/printos-cinema/v-a1f261fe99/previa.js","/printos-cinema/v-a1f261fe99/raiox.js","/printos-cinema/v-a1f261fe99/vida-trabalho.js","/printos-cinema/v-a1f261fe99/vida.js","/printos-cinema/v-a1f261fe99/visor.js","/printos-cinema/v-a1f261fe99/visuais.css","/printos-cinema/v-a1f261fe99/api/banco.js","/printos-cinema/v-a1f261fe99/api/frente.js","/printos-cinema/v-a1f261fe99/api/malha.js","/printos-cinema/v-a1f261fe99/api/rotas.js","/printos-cinema/v-a1f261fe99/planos.js","/printos-cinema/v-a1f261fe99/fila.js","/printos-cinema/v-a1f261fe99/receber.js","/printos-cinema/v-a1f261fe99/motor/cena.js","/printos-cinema/v-a1f261fe99/motor/cenarios.js","/printos-cinema/v-a1f261fe99/motor/comerciais.js","/printos-cinema/v-a1f261fe99/motor/estilos.js","/printos-cinema/v-a1f261fe99/motor/fontes/Poppins-600i.woff2","/printos-cinema/v-a1f261fe99/motor/fontes/Poppins-900i.woff2","/printos-cinema/v-a1f261fe99/motor/index.js","/printos-cinema/v-a1f261fe99/motor/malha.js","/printos-cinema/v-a1f261fe99/motor/mp4.js","/printos-cinema/v-a1f261fe99/motor/musicas.js","/printos-cinema/v-a1f261fe99/motor/nucleo.js","/printos-cinema/v-a1f261fe99/motor/previa-som.js","/printos-cinema/v-a1f261fe99/motor/roteiro.js","/printos-cinema/v-a1f261fe99/motor/trabalho.js","/printos-cinema/v-a1f261fe99/motor/trilha.js","/printos-cinema/icone/180.png","/printos-cinema/icone/192.png","/printos-cinema/icone/512.png","/printos-cinema/icone/512m.png","/printos-cinema/app.webmanifest"];
importScripts(...['banco', 'malha', 'frente', 'rotas'].map(n => `${PASTA}/api/${n}.js`));
const CASCA = 'cinema-' + VERSAO, MIDIA = 'cinema-midia-409361af3b', BASE = new URL('./', self.location).pathname;
const canal = new BroadcastChannel('printos-cinema'), responder = CinemaRotas(CinemaBanco.banco(), { avisar: (t, id) => canal.postMessage({ t, id }) });

self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CASCA).then(c => c.addAll(ARQUIVOS.map(u => new Request(u, { cache: 'reload' }))))); });
self.addEventListener('activate', e => e.waitUntil((async () => {
  // Fica a versão nova e a anterior: uma aba ainda aberta na antiga continua achando os arquivos dela.
  const nomes = (await caches.keys()).filter(n => n.startsWith('cinema-')), velhas = nomes.filter(n => !n.startsWith('cinema-midia-') && n !== CASCA);
  await Promise.all([...velhas.slice(0, -1), ...nomes.filter(n => n.startsWith('cinema-midia-') && n !== MIDIA)].map(n => caches.delete(n)));
  await self.clients.claim();
})()));
self.addEventListener('message', e => { if (e.data === 'assumir') e.waitUntil(self.clients.claim()); });

async function pagina(req, url) {
  const nome = url.pathname.slice(BASE.length) || 'index.html', guardada = async () => { const c = await caches.open(CASCA); return await c.match(BASE + nome) || await c.match(BASE + nome + '.html'); };
  // As páginas também vêm do aparelho: abrem na hora. Versão nova entra pelo próprio service worker, na visita seguinte.
  const ja = await guardada(); if (ja) return ja;
  const rede = fetch(url.href, { cache: 'no-cache', redirect: 'manual' }); rede.catch(() => { });
  try { const r = await Promise.race([rede, new Promise((_, no) => setTimeout(no, 4000, new Error('lenta')))]); if (r.ok || r.type === 'opaqueredirect') return r; return await guardada() || r; }
  catch { return await guardada() || rede.catch(() => caches.match(BASE + 'index.html')); }
}
async function arquivo(req, url) {
  const chave = url.origin + url.pathname; let r = await (await caches.open(CASCA)).match(chave) || await caches.match(chave); // a versão nova primeiro; a anterior só para o que não existe mais
  if (!r) { r = await fetch(chave); if (r.status === 200 && /^(amostras|exemplo)\//.test(url.pathname.slice(BASE.length))) { const c = r.clone(); caches.open(MIDIA).then(m => m.put(chave, c)).catch(() => { }); } }
  const faixa = req.headers.get('range'); return faixa && r.status === 200 ? responder.faixa(await r.blob(), faixa) : r;
}
/** Peças vindas do Compartilhar do celular: guarda no aparelho, um lote por vez que se compartilha, e abre Filmar, que recolhe só o lote dela (receber.js). */
async function receber(req) {
  let lote = 'erro';
  try {
    const fs = (await req.formData()).getAll('pecas').filter(f => f instanceof File && f.size), c = await caches.open('recebidos-cinema'), novo = Date.now() + '-' + Math.random().toString(36).slice(2, 8);
    for (const k of await c.keys()) if (Date.now() - parseInt(k.url.split('/recebido/')[1]) > 864e5) await c.delete(k); // sobras de mais de um dia
    for (const [i, f] of fs.entries()) await c.put(`${BASE}recebido/${novo}/${i}`, new Response(f, { headers: { 'X-Nome': encodeURIComponent(f.name || 'Peça') } }));
    if (fs.length) lote = novo;
  } catch (e) { console.warn(e); }
  return Response.redirect(`${BASE}?recebido=${lote}`, 303);
}
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url); if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return e.respondWith(responder(req));
  if (req.method === 'POST' && url.pathname === BASE + 'receber') return e.respondWith(receber(req));
  if (req.method !== 'GET' || !url.pathname.startsWith(BASE)) return;
  e.respondWith(req.mode === 'navigate' ? pagina(req, url) : arquivo(req, url));
});
