// Só na versão web. Recebe peças pelo Compartilhar do celular e avisa quando o aparelho fecha o navegador no meio da escolha do arquivo.
// O sw.js guarda o que chegou em "recebidos-cinema" e abre a página com ?recebido=1. Entra no <head>, depois de fila.js.
(() => {
'use strict';
const CAIXA = 'recebidos-cinema', q = new URLSearchParams(location.search), veio = q.get('recebido'), ESCOLHA = 'cinemaEscolhendo';
const guarda = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { } }, le = k => { try { return localStorage.getItem(k); } catch { return null; } };
if (veio) { q.delete('recebido'); history.replaceState(null, '', location.pathname + (q.size ? '?' + q : '')); }
const quando = f => document.readyState === 'complete' ? f() : addEventListener('load', f, { once: true });
function recado(texto) { const a = document.createElement('div'), b = document.createElement('button'); a.id = 'cwRecebe'; a.setAttribute('role', 'alert'); a.style.cssText = 'position:fixed;left:12px;right:12px;bottom:calc(14px + env(safe-area-inset-bottom));z-index:950;max-width:520px;margin:auto;padding:14px 16px;border-radius:10px;background:#F2EFE9;color:#0B0B0C;font:500 15px/1.45 Poppins,system-ui,sans-serif;display:flex;gap:12px;align-items:center';
  const t = document.createElement('span'); t.textContent = texto; b.type = 'button'; b.textContent = 'Entendi'; b.style.cssText = 'font:600 15px Poppins,system-ui,sans-serif;min-height:44px;padding:8px 14px;border:0;border-radius:8px;background:#0B0B0C;color:#F2EFE9;flex:none'; b.onclick = () => a.remove(); a.append(t, b); document.getElementById('cwRecebe')?.remove(); document.body.append(a); }

async function entregar() {
  const c = await caches.open(CAIXA), chaves = (await c.keys()).filter(k => k.url.includes(`/recebido/${veio}/`)), arqs = [];
  for (const k of chaves) { const r = await c.match(k); if (r) arqs.push(new File([await r.blob()], decodeURIComponent(r.headers.get('X-Nome') || 'peca'))); }
  if (!arqs.length) return veio === 'erro' ? recado('Não consegui receber o arquivo. Veja se há espaço livre no aparelho e compartilhe de novo.') : undefined;
  const campo = document.getElementById('arquivo'); if (!campo) return;
  const d = new DataTransfer(); for (const a of arqs) d.items.add(a);
  campo.files = d.files; campo.dispatchEvent(new Event('change', { bubbles: true }));
  await Promise.all(chaves.map(k => c.delete(k))); // só depois de entregar: se a página cair antes, a peça continua guardada
}
quando(async () => {
  const campo = document.getElementById('arquivo'); if (!campo) return;
  // No Android com pouca memória, abrir a janela de arquivos pode encerrar o navegador, e a escolha se perde.
  const antes = +le(ESCOLHA); guarda(ESCOLHA, null);
  campo.addEventListener('click', () => guarda(ESCOLHA, Date.now()));
  for (const e of ['change', 'cancel']) campo.addEventListener(e, () => guarda(ESCOLHA, null));
  const celular = /Android/i.test(navigator.userAgent);
  if (!veio && celular && antes && Date.now() - antes < 6e5) recado('O aparelho ficou sem memória e perdeu o arquivo escolhido. Feche outros aplicativos e tente de novo. Com o PrintOS Cinema instalado, também dá para tocar no arquivo e usar Compartilhar.');
  if (veio && 'caches' in window) { await navigator.serviceWorker?.ready; await entregar().catch(() => recado('Não consegui abrir o arquivo compartilhado. Tente compartilhar de novo.')); }
});
})();
