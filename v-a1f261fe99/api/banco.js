// Guarda tudo no IndexedDB do visitante. O mesmo arquivo serve ao service worker e às páginas. Script clássico: cria self.CinemaBanco.
(raiz => {
'use strict';
const LOJAS = ['modelos', 'montagens', 'trabalhos', 'arquivos'];
class Erro extends Error { constructor(status, codigo, mensagem) { super(mensagem); this.status = status; this.codigo = codigo; } }
const cheio = e => /quota/i.test(e?.name + ' ' + e?.message) ? new Erro(507, 'sem_espaco', 'O navegador ficou sem espaço. Apague vídeos antigos na Biblioteca e tente de novo.') : e;

function banco(nome = 'printos-cinema', prazo = 8000) {
  let aberto = null;
  const abrir = () => aberto ??= new Promise((ok, no) => {
    const q = indexedDB.open(nome, 1); let tarde = false;
    // outra aba pode segurar o banco (apagando os dados ou com uma versão antiga aberta): sem prazo, todo pedido ficaria esperando para sempre
    const relogio = setTimeout(() => { tarde = true; aberto = null; no(new Erro(503, 'banco_ocupado', 'Outra aba está usando os arquivos do PrintOS Cinema. Feche as outras abas e tente de novo.')); }, prazo);
    q.onupgradeneeded = () => { for (const l of LOJAS) if (!q.result.objectStoreNames.contains(l)) q.result.createObjectStore(l, { keyPath: 'id' }); };
    q.onsuccess = () => { clearTimeout(relogio); const d = q.result; if (tarde) return d.close(); d.onclose = () => { aberto = null; }; d.onversionchange = () => { d.close(); aberto = null; }; ok(d); };
    q.onerror = () => { clearTimeout(relogio); if (tarde) return; aberto = null; no(new Erro(500, 'sem_banco', 'Este navegador não deixou guardar os arquivos. Saia da janela anônima ou libere o armazenamento do site.')); };
  });
  /** Roda f(loja) numa transação e devolve o resultado do pedido que f devolver, depois de gravado. */
  async function em(loja, modo, f, vez = 0) {
    const d = await abrir(); let t;
    try { t = d.transaction(loja, modo); } catch (e) { aberto = null; if (vez) throw e; return em(loja, modo, f, 1); }
    return new Promise((ok, no) => { let r; t.oncomplete = () => ok(r?.valor !== undefined ? r.valor : r?.result); t.onabort = t.onerror = () => no(cheio(t.error)); try { r = f(t.objectStore(loja)); } catch (e) { no(cheio(e)); try { t.abort(); } catch { } } });
  }
  return {
    pegar: (l, id) => em(l, 'readonly', s => s.get(id)),
    todos: l => em(l, 'readonly', s => s.getAll()),
    por: (l, v) => em(l, 'readwrite', s => s.put(v)),
    apagar: (l, id) => em(l, 'readwrite', s => s.delete(id)),
    /** Apaga tudo o que começa com o prefixo, menos as chaves em `menos`. */
    apagarPrefixo: (l, p, menos = []) => em(l, 'readwrite', s => { const q = s.openKeyCursor(IDBKeyRange.bound(p, p + '\uffff')); q.onsuccess = () => { const c = q.result; if (!c) return; if (!menos.includes(c.primaryKey)) s.delete(c.primaryKey); c.continue(); }; return {}; }),
    /** Apaga a peça só se nenhuma montagem, gravação ou `livre()` ainda a citar, olhando e apagando na mesma transação: outra aba pode ter acabado de usá-la. */
    apagarSolto: async (id, livre = () => true) => { const d = await abrir(); return new Promise((ok, no) => { const t = d.transaction(['modelos', 'montagens', 'trabalhos'], 'readwrite'); let foi = false; t.oncomplete = () => ok(foi); t.onabort = t.onerror = () => no(cheio(t.error));
      const a = t.objectStore('montagens').getAll(), b = t.objectStore('trabalhos').getAll(); b.onsuccess = () => { if (JSON.stringify([a.result, b.result]).includes(id) || !livre()) return; t.objectStore('modelos').delete(id); foi = true; }; }); },
    chaves: (l, p) => em(l, 'readonly', s => s.getAllKeys(IDBKeyRange.bound(p, p + '\uffff'))),
    /** Lê, muda e grava sem ninguém no meio. f devolve o novo valor, ou undefined para não gravar. Devolve o que ficou. */
    mudar: (l, id, f) => em(l, 'readwrite', s => { const r = {}, q = s.get(id); q.onsuccess = () => { let v; try { v = f(q.result); } catch (e) { r.valor = { _erro: e }; return; } r.valor = v ?? q.result ?? null; if (v !== undefined) s.put(v); }; return r; }).then(v => { if (v?._erro) throw v._erro; return v; }),
  };
}

/** Mesma interface, em memória, para testes no Node. */
function memoria() {
  const d = Object.fromEntries(LOJAS.map(l => [l, new Map()])), c = v => v === undefined ? v : structuredClone(v);
  const guarda = v => v && (v.blob || v.stl) ? { ...v } : c(v);
  return {
    pegar: async (l, id) => guarda(d[l].get(id)), todos: async l => [...d[l].keys()].sort().map(k => guarda(d[l].get(k))), por: async (l, v) => void d[l].set(v.id, guarda(v)), apagar: async (l, id) => void d[l].delete(id),
    apagarPrefixo: async (l, p, menos = []) => { for (const k of [...d[l].keys()]) if (k.startsWith(p) && !menos.includes(k)) d[l].delete(k); }, chaves: async (l, p) => [...d[l].keys()].filter(k => k.startsWith(p)).sort(),
    apagarSolto: async (id, livre = () => true) => !JSON.stringify([[...d.montagens.values()], [...d.trabalhos.values()]]).includes(id) && livre() && d.modelos.delete(id),
    mudar: async (l, id, f) => { const v = f(guarda(d[l].get(id))); if (v !== undefined) d[l].set(id, guarda(v)); return v ?? guarda(d[l].get(id)) ?? null; },
  };
}
raiz.CinemaBanco = { banco, memoria, Erro };
})(self);
