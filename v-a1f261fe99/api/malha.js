// Lê STL, 3MF e ZIP e separa as peças, igual ao malha.py do servidor. Script clássico: cria self.CinemaMalha.
// Uma malha solta é um Float32Array com 9 números por triângulo; se o arquivo traz cores, tri.cor tem uma por triângulo (0xRRGGBB + 1, 0 = nenhuma). Matriz do 3MF: 12 números, vetor-linha (p' = p*M + t).
(raiz => {
'use strict';
const MAX_TRI = 4e6, MAX_TOTAL = 16e6, MAX_PECAS = 200, MAX_XML = 1200 * 1048576;
const UNIDADE = { micron: .001, millimeter: 1, centimeter: 10, inch: 25.4, foot: 304.8, meter: 1000 }, CONFIG = 'Metadata/model_settings.config', PROJETO = 'Metadata/project_settings.config', PALETA = 21;
const FORA = new Set(['modifier_part', 'negative_part', 'support_blocker', 'support_enforcer']), IDENT = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];
const DEMAIS = 'O modelo tem triângulos demais. Simplifique a malha.', ILEGIVEL = 'Não consegui ler este arquivo. Exporte de novo como STL ou 3MF.';
const PESADO = 'Este G-code é grande demais para virar vídeo. Use o STL ou o 3MF da peça.';
class MalhaInvalida extends Error { constructor(m, conjunto) { super(m); this.conjunto = !!conjunto; } }
const respiro = () => new Promise(r => setTimeout(r));

/* ---------- ZIP */
async function abrirZip(blob) {
  const n = blob.size, fim = new Uint8Array(await blob.slice(Math.max(0, n - 65558)).arrayBuffer()), base = Math.max(0, n - 65558);
  let i = fim.length - 22; const v = new DataView(fim.buffer);
  while (i >= 0 && v.getUint32(i, true) !== 0x06054b50) i--;
  if (i < 0) throw new MalhaInvalida(ILEGIVEL);
  let tam = v.getUint32(i + 12, true), ini = v.getUint32(i + 16, true), qtd = v.getUint16(i + 10, true);
  if ((ini === 0xffffffff || tam === 0xffffffff || qtd === 0xffff) && i >= 20 && v.getUint32(i - 20, true) === 0x07064b50) {
    const p = Number(v.getBigUint64(i - 12, true)), z = new DataView(await blob.slice(p, p + 56).arrayBuffer()); tam = Number(z.getBigUint64(40, true)); ini = Number(z.getBigUint64(48, true));
  }
  if (ini + tam > base + i || tam > 64e6) throw new MalhaInvalida(ILEGIVEL);
  const d = new DataView(await blob.slice(ini, ini + tam).arrayBuffer()), itens = [], txt = new TextDecoder(), velho = new TextDecoder('latin1');
  for (let p = 0; p + 46 <= tam && d.getUint32(p, true) === 0x02014b50;) {
    const flags = d.getUint16(p + 8, true), ln = d.getUint16(p + 28, true), le = d.getUint16(p + 30, true), lc = d.getUint16(p + 32, true);
    const e = { flags, metodo: d.getUint16(p + 10, true), comp: d.getUint32(p + 20, true), tam: d.getUint32(p + 24, true), off: d.getUint32(p + 42, true) };
    const nome = new Uint8Array(d.buffer, p + 46, ln); try { e.nome = new TextDecoder('utf-8', { fatal: true }).decode(nome); } catch { e.nome = (flags & 2048 ? txt : velho).decode(nome); }
    for (let x = p + 46 + ln, f = x + le; x + 4 <= f;) { const id = d.getUint16(x, true), t = d.getUint16(x + 2, true); if (id === 1) { let y = x + 4; for (const k of ['tam', 'comp', 'off']) if (e[k] === 0xffffffff && y + 8 <= x + 4 + t) { e[k] = Number(d.getBigUint64(y, true)); y += 8; } } x += 4 + t; }
    itens.push(e); p += 46 + ln + le + lc;
  }
  return { blob, itens };
}
async function fluxo(z, e) {
  const c = new DataView(await z.blob.slice(e.off, e.off + 30).arrayBuffer());
  if (c.getUint32(0, true) !== 0x04034b50 || e.flags & 1 || ![0, 8].includes(e.metodo)) throw new MalhaInvalida(ILEGIVEL);
  const p = e.off + 30 + c.getUint16(26, true) + c.getUint16(28, true), s = z.blob.slice(p, p + e.comp).stream();
  if (!e.metodo) return s;
  if (typeof DecompressionStream === 'undefined') throw new MalhaInvalida('Este navegador é antigo e não abre 3MF nem ZIP. Atualize o navegador ou use STL.');
  return s.pipeThrough(new DecompressionStream('deflate-raw'));
}
/** Os pedaços descompactados, sem passar do tamanho declarado (que já foi conferido contra o limite). */
async function* pedacos(z, e) {
  const r = (await fluxo(z, e)).getReader(); let total = 0;
  try { for (;;) { const { done, value } = await r.read(); if (done) break; total += value.length; if (total > e.tam) throw new MalhaInvalida(ILEGIVEL); yield value; } } finally { r.cancel().catch(() => { }); }
}
/** Em partes de 4 MB: o navegador pode guardar em disco, em vez de encher a memória do celular. */
async function emBlob(z, e) { const partes = []; let l = [], n = 0; for await (const x of pedacos(z, e)) { l.push(x); if ((n += x.length) > 4e6) { partes.push(new Blob(l)); l = []; n = 0; } } return new Blob([...partes, ...l]); }
async function inteiro(z, e) { const b = new Uint8Array(e.tam); let p = 0; for await (const x of pedacos(z, e)) { b.set(x, p); p += x.length; } return b.subarray(0, p); }

/* ---------- XML em fluxo */
class Cresce { constructor(T, n) { this.a = new T(n); this.n = 0; } tres(x, y, z) { if (this.n + 3 > this.a.length) { const b = new this.a.constructor(this.a.length * 2); b.set(this.a); this.a = b; } const a = this.a, n = this.n; a[n] = x; a[n + 1] = y; a[n + 2] = z; this.n = n + 3; } fim() { return this.a.slice(0, this.n); } }
const DEZ = Array.from({ length: 23 }, (_, i) => 10 ** i);
let fimNum = 0;
/** Número a partir de b[i]; deixa em fimNum o primeiro byte depois dele. NaN se não houver número. */
function num(b, i, semExp) {
  let s = 1, m = 0, e = 0, d = 0, c = b[i];
  if (c === 45) { s = -1; c = b[++i]; } else if (c === 43) c = b[++i];
  while (c >= 48 && c <= 57) { if (m < 9e14) m = m * 10 + c - 48; else e++; d++; c = b[++i]; }
  if (c === 46) { c = b[++i]; while (c >= 48 && c <= 57) { if (m < 9e14) { m = m * 10 + c - 48; e--; } d++; c = b[++i]; } }
  if (d && !semExp && (c === 101 || c === 69)) { let j = i + 1, t = 1, x = 0, k = 0; if (b[j] === 45) { t = -1; j++; } else if (b[j] === 43) j++; while (b[j] >= 48 && b[j] <= 57) { x = x * 10 + b[j++] - 48; k++; } if (k) { e += t * x; i = j; } }
  fimNum = i; if (!d) return NaN;
  return s * (e === 0 ? m : e < 0 ? (e >= -22 ? m / DEZ[-e] : m * 10 ** e) : m * 10 ** e);
}
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }, semEnt = s => s.includes('&') ? s.replace(/&(#x?[\da-f]+|\w+);/gi, (t, e) => { if (e[0] !== '#') return ENT[e] ?? t; const c = /x/i.test(e[1]) ? parseInt(e.slice(2), 16) : +e.slice(1); return c > 0 && c < 0x110000 ? String.fromCodePoint(c) : ''; }) : s;
const texto = new TextDecoder();
/** Lê XML aos pedaços. abre(nome local, atributos), fecha(nome). Com `malha`, <vertex> e <triangle> vão direto para ela, sem criar texto. */
class Leitor {
  constructor(abre, fecha, malha) { this.abre = abre; this.fecha = fecha; this.malha = malha; this.resto = null; this.come = null; }
  por(b) {
    if (this.resto?.length) { const j = new Uint8Array(this.resto.length + b.length); j.set(this.resto); j.set(b, this.resto.length); b = j; }
    const n = b.length; let i = 0; const M = this.malha;
    for (;;) {
      if (this.come) { const f = this.come, p = f.charCodeAt(0); let k = i, achou = -1; while ((k = b.indexOf(p, k)) >= 0 && k + f.length <= n) { let q = 1; while (q < f.length && b[k + q] === f.charCodeAt(q)) q++; if (q === f.length) { achou = k; break; } k++; } if (achou < 0) { i = Math.max(i, n - f.length + 1); break; } i = achou + f.length; this.come = null; }
      i = b.indexOf(60, i); if (i < 0) { i = n; break; }
      const c = b[i + 1];
      if (M && c === 118 && b[i + 7] === 32) { // "<vertex "
        const f = b.indexOf(62, i + 8); if (f < 0) break;
        let x = NaN, y = NaN, z = NaN, p = i + 8; while (p < f) { const a = b[p]; if (a >= 120 && a <= 122 && b[p + 1] === 61) { const v = num(b, p + 3); if (a === 120) x = v; else if (a === 121) y = v; else z = v; p = fimNum + 1; } else p++; }
        if (!(isFinite(x) && isFinite(y) && isFinite(z))) throw new MalhaInvalida(ILEGIVEL); M.v.tres(x, y, z); i = f + 1; continue;
      }
      if (M && c === 116 && b[i + 9] === 32) { // "<triangle "
        const f = b.indexOf(62, i + 10); if (f < 0) break;
        let x = -1, y = -1, z = -1, p = i + 10; while (p < f && (x < 0 || y < 0 || z < 0)) { if (b[p] === 118 && b[p + 2] === 61 && b[p - 1] === 32) { const a = b[p + 1], v = num(b, p + 4); if (a === 49) x = v; else if (a === 50) y = v; else if (a === 51) z = v; p = fimNum + 1; } else p++; }
        if (!(x >= 0 && y >= 0 && z >= 0)) throw new MalhaInvalida(ILEGIVEL); M.t.tres(x, y, z); if (b[i + 10] !== 118) M.mais(texto.decode(b.subarray(i + 9, f))); else if (f - p > 6) M.mais(texto.decode(b.subarray(p, f))); if (M.t.n > 3 * MAX_TRI) throw new MalhaInvalida(DEMAIS); i = f + 1; continue;
      }
      if (c === undefined || (c === 33 && i + 9 > n)) break;
      if (c === 33) { this.come = b[i + 2] === 45 ? '-->' : b[i + 2] === 91 ? ']]>' : '>'; i += 2; continue; }
      if (c === 63) { this.come = '?>'; i += 2; continue; }
      let f = i + 1, asp = 0; while (f < n && (asp || b[f] !== 62)) { if (asp) { if (b[f] === asp) asp = 0; } else if (b[f] === 34 || b[f] === 39) asp = b[f]; f++; }
      if (f >= n) { if (n - i > 4e6) throw new MalhaInvalida(ILEGIVEL); break; }
      const s = texto.decode(b.subarray(i + 1, f)); i = f + 1;
      if (s[0] === '/') { this.fecha?.(s.slice(1).trim().split(':').pop()); continue; }
      const nome = s.match(/^[^\s/>]+/)?.[0].split(':').pop() || '', at = {}; for (const m of s.matchAll(/([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) { const k = m[1].split(':'); at[k.length > 1 && k[1] !== 'path' ? m[1] : k.pop()] = semEnt(m[2] ?? m[3]); }
      if (M && nome === 'vertex') M.v.tres(+at.x, +at.y, +at.z); else if (M && nome === 'triangle') { M.t.tres(+at.v1, +at.v2, +at.v3); M.mais(s); } else { this.abre(nome, at); if (s.endsWith('/')) this.fecha?.(nome); }
    }
    this.resto = i < n ? b.slice(i) : null;
  }
}

/* ---------- cores */
const hex = c => { const m = /^#?([\da-f]{6})/i.exec(c || ''); return m ? parseInt(m[1], 16) + 1 : 0; };
/** Decifra a pintura à mão dos fatiadores: uma árvore em hexadecimal, lida de trás para a frente, que divide o triângulo em 1 a 4 partes. [{t: cantos baricêntricos, e: filamento}] */
function folhas(codigo) {
  let pos = codigo.length; const saida = [], ler = () => { const x = pos > 0 ? parseInt(codigo[--pos], 16) : NaN; if (x !== x) throw new RangeError('pintura'); return x; }, meio = (a, b) => a.map((x, i) => (x + b[i]) / 2);
  const no = (t, nivel) => { const c = ler(), lados = c & 3; let e = c >> 2; if (nivel > 40) throw new RangeError('pintura');
    if (!lados) { if (e === 3) { let x = ler(); while (x === 15) { e += 15; x = ler(); } e += x; } saida.push({ t, e }); return; }
    const v = [0, 1, 2].map(k => t[(e + k) % 3]), f = []; if (lados === 1) { const m = meio(v[1], v[2]); f.push([v[0], v[1], m], [m, v[2], v[0]]); }
    else if (lados === 2) { const m = meio(v[0], v[1]), n = meio(v[2], v[0]); f.push([v[0], m, n], [m, v[1], n], [v[1], v[2], n]); }
    else { const m = meio(v[0], v[1]), n = meio(v[1], v[2]), o = meio(v[2], v[0]); f.push([v[0], m, o], [m, v[1], n], [n, v[2], o], [m, n, o]); }
    for (const x of f.reverse()) no(x, nivel + 1); };
  const tudo = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]; no(tudo, 0); return saida.every(f => f.e === saida[0].e) ? [{ t: tudo, e: saida[0].e }] : saida;
}
/** Grava as cores no STL: paleta no cabeçalho e índice no fim de cada triângulo. Devolve ["#RRGGBB"], da mais usada para a menos usada. */
function colorir(buf, cor) {
  if (!cor) return []; const q = new Map(); for (const c of cor) q.set(c, (q.get(c) || 0) + 1); q.delete(0); const ordem = [...q].sort((a, b) => b[1] - a[1] || a[0] - b[0]).map(x => x[0]); if (!ordem.length) return [];
  const ficam = ordem.slice(0, PALETA), rgb = c => [c - 1 >> 16 & 255, c - 1 >> 8 & 255, c - 1 & 255], ix = new Map([[0, 0]]), longe = (a, b) => rgb(a).reduce((s, x, i) => s + (x - rgb(b)[i]) ** 2, 0);
  for (const c of ordem) { let k = ficam.indexOf(c); if (k < 0) k = ficam.reduce((m, f, i) => longe(f, c) < longe(ficam[m], c) ? i : m, 0); ix.set(c, k + 1); }
  const b = new Uint8Array(buf, 0, 80), d = new DataView(buf); b.fill(0, 14); b[15] = 67; b[16] = ficam.length; ficam.forEach((c, i) => b.set(rgb(c), 17 + i * 3)); for (let i = 0, p = 132; i < cor.length; i++, p += 50) d.setUint16(p, ix.get(cor[i]), true);
  return ficam.map(c => '#' + (c - 1).toString(16).padStart(6, '0').toUpperCase());
}
const mesmasCores = (a, b) => { a = a.cor; b = b.cor; if (!a || !b) return !a && !b; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; };

/* ---------- 3MF */
const mat = s => { const v = s ? s.trim().split(/\s+/).map(Number) : IDENT; if (v.length !== 12 || !v.every(Number.isFinite)) throw new MalhaInvalida(ILEGIVEL); return v; };
const det = m => m[0] * (m[4] * m[8] - m[5] * m[7]) - m[1] * (m[3] * m[8] - m[5] * m[6]) + m[2] * (m[3] * m[7] - m[4] * m[6]);
const mult = (a, b) => { const r = Array(12); for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) r[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j] + (i === 3 ? b[9 + j] : 0); return r; };
class Pacote {
  static async abrir(blob) {
    const p = new Pacote(); p.z = await abrirZip(blob); if (p.z.itens.reduce((s, i) => s + i.tam, 0) > MAX_XML) throw new MalhaInvalida('Este 3MF é grande demais depois de descompactado.');
    p.porNome = new Map(p.z.itens.map(i => [i.nome.replace(/^\//, ''), i])); p.raiz = p.porNome.has('3D/3dmodel.model') ? '3D/3dmodel.model' : null;
    if (!p.raiz) { const r = p.porNome.get('_rels/.rels'), alvo = r && /Target=["']\/?([^"']+\.model)["']/.exec(texto.decode(await inteiro(p.z, r)))?.[1]; p.raiz = p.porNome.has(alvo) ? alvo : [...p.porNome.keys()].find(n => /\.model$/i.test(n)); }
    if (!p.raiz) throw new MalhaInvalida(ILEGIVEL);
    Object.assign(p, { partes: new Map(), itens: [], escala: 1, nomes: {}, mesas: {}, fora: new Set(), extrusor: {}, filamentos: [], materiais: new Map() }); if (p.porNome.has(CONFIG)) await p.config();
    if (p.porNome.has(PROJETO)) try { p.filamentos = JSON.parse(texto.decode(await inteiro(p.z, p.porNome.get(PROJETO)))).filament_colour.map(hex); } catch { p.filamentos = []; } await p.parte(p.raiz); return p;
  }
  async config() {
    const pilha = []; let ob = null, parte = null, mesa = null, inst = null, k = 0; const pares = [];
    const l = new Leitor((n, a) => { pilha.push(n); if (n === 'object') ob = a.id; else if (n === 'part') { parte = a.id; if (FORA.has(a.subtype)) this.fora.add(ob + '|' + a.id); } else if (n === 'plate') { mesa = ++k; pares.push([mesa, [], null]); } else if (n === 'model_instance') { inst = {}; pares.at(-1)?.[1].push(inst); }
      else if (n === 'metadata') { const pai = pilha.at(-2); if (a.key === 'extruder' && /^\d+$/.test(a.value) && +a.value) { if (pai === 'object') this.extrusor[ob + '|'] ??= +a.value; else if (pai === 'part') this.extrusor[ob + '|' + parte] ??= +a.value; } else if (pai === 'object' && a.key === 'name') this.nomes[ob] ??= a.value; else if (pai === 'plate' && a.key === 'plater_id') pares.at(-1)[2] = a.value; else if (pai === 'model_instance' && inst) inst[a.key] = a.value; } }, () => pilha.pop());
    try { for await (const b of pedacos(this.z, this.porNome.get(CONFIG))) l.por(b); } catch { this.nomes = {}; this.extrusor = {}; this.fora.clear(); return; }
    for (const [ordem, is, num] of pares) for (const i of is) this.mesas[i.object_id + '|' + (i.instance_id || '0')] = /^\d+$/.test(num || '') ? +num : ordem;
  }
  async parte(nome) {
    if (this.partes.has(nome)) return this.partes.get(nome);
    const e = this.porNome.get(nome); if (!e) throw new MalhaInvalida(ILEGIVEL);
    const objs = new Map(), M = { pint: [], mats: [] }; let ob = null, viu = false, grupo = null;
    M.mais = s => { const k = M.t.n / 3 - 1, c = /(?:paint_color|mmu_segmentation)\s*=\s*"([^"]+)"/.exec(s), p = /\bpid\s*=\s*"([^"]+)"/.exec(s); if (c) M.pint.push([k, c[1]]); if (p) M.mats.push([k, p[1], +(/\bp1\s*=\s*"(\d+)"/.exec(s)?.[1] || 0)]); };
    const l = new Leitor((n, a) => {
      if (n === 'model') { viu = true; if (nome === this.raiz) this.escala = UNIDADE[a.unit || 'millimeter'] || 1; }
      else if (n === 'object') { ob = { id: a.id, nome: a.name, comps: [], parte: nome, proprio: a.pid ? [a.pid, +a.pindex || 0] : null }; M.pint = []; M.mats = []; M.v = new Cresce(Float64Array, 3072); M.t = new Cresce(Uint32Array, 3072); }
      else if (n === 'component' && ob) ob.comps.push([a.path ? a.path.replace(/^\//, '') : nome, a.objectid, mat(a.transform)]);
      else if (n === 'basematerials' || n === 'colorgroup') this.materiais.set(nome + '|' + a.id, grupo = []); else if ((n === 'base' || n === 'color') && grupo) grupo.push(hex(a.displaycolor || a.color));
      else if (n === 'item' && nome === this.raiz) this.itens.push([a.objectid, mat(a.transform)]);
    }, n => { if (n === 'object' && ob) { ob.v = M.v.fim(); ob.t = M.t.fim(); ob.pint = M.pint; ob.mats = M.mats; const q = ob.v.length / 3; for (const i of ob.t) if (i >= q) throw new MalhaInvalida(ILEGIVEL); objs.set(ob.id, ob); ob = null; } }, M);
    M.v = new Cresce(Float64Array, 3); M.t = new Cresce(Uint32Array, 3);
    for await (const b of pedacos(this.z, e)) l.por(b);
    if (!viu || ob) throw new MalhaInvalida(ILEGIVEL);
    this.partes.set(nome, objs); return objs;
  }
  /** Vértices, triângulos e cor de cada um. Pintura à mão divide o triângulo em pedaços de uma cor só. */
  pintar(o, extrusor, total) {
    const pronto = (o.tintas ??= new Map()).get(extrusor); if (pronto) return pronto;
    const filamento = n => n > 0 && this.filamentos[n - 1] || 0, material = (g, i) => this.materiais.get(o.parte + '|' + g)?.[i] || 0, n = o.t.length / 3, cor = new Int32Array(n), base = filamento(extrusor) || (o.proprio ? material(...o.proprio) : 0);
    cor.fill(base); for (const [i, g, k] of o.mats) cor[i] = material(g, k) || cor[i]; let r = { v: o.v, t: o.t, cor };
    if (o.pint.length && this.filamentos.length) {
      const codigos = new Map(); for (const [i, c] of o.pint) { let l = codigos.get(c); if (!l) codigos.set(c, l = []); l.push(i); } const novos = [], some = new Uint8Array(n); let extra = 0, saem = 0;
      for (const [c, quais] of codigos) { let fs; try { fs = folhas(c); } catch { continue; } // código que não conheço: fica a cor base neste ponto
        if (fs.length > 1 && total + n + extra + quais.length * fs.length > MAX_TRI) { const soma = new Map(), a = f => { const [x, y, z] = f.t; return Math.abs(x[0] * (y[1] * z[2] - y[2] * z[1]) - x[1] * (y[0] * z[2] - y[2] * z[0]) + x[2] * (y[0] * z[1] - y[1] * z[0])); }; for (const f of fs) soma.set(f.e, (soma.get(f.e) || 0) + a(f)); fs = [{ e: [...soma].sort((x, y) => y[1] - x[1])[0][0] }]; }
        if (fs.length === 1) { const x = filamento(fs[0].e) || base; for (const i of quais) cor[i] = x; continue; } extra += quais.length * fs.length; novos.push([quais, fs]); for (const i of quais) { some[i] = 1; saem++; } }
      if (novos.length) { const t = new Uint32Array((n - saem + extra) * 3), k = new Int32Array(n - saem + extra), v = new Float64Array(o.v.length + extra * 9); v.set(o.v); let q = 0, p = o.v.length; for (let i = 0; i < n; i++) if (!some[i]) { t.set(o.t.subarray(i * 3, i * 3 + 3), q * 3); k[q++] = cor[i]; }
        for (const [quais, fs] of novos) { const tons = fs.map(f => filamento(f.e) || base); for (const i of quais) { const a = o.t[i * 3] * 3, b = o.t[i * 3 + 1] * 3, c = o.t[i * 3 + 2] * 3; fs.forEach((f, w) => { for (let e = 0; e < 3; e++) { const [x, y, z] = f.t[e]; t[q * 3 + e] = p / 3; for (let j = 0; j < 3; j++) v[p++] = o.v[a + j] * x + o.v[b + j] * y + o.v[c + j] * z; } k[q++] = tons[w]; }); } }
        r = { v, t, cor: k }; }
    }
    o.tintas.set(extrusor, r); return r;
  }
  async malha(oid) {
    const usos = []; let total = 0;
    const juntar = async (parte, id, m, nivel, extrusor) => { if (nivel > 16) throw new MalhaInvalida('Este 3MF tem peças aninhadas demais.'); const o = (await this.parte(parte)).get(id); if (!o) throw new MalhaInvalida(ILEGIVEL); if (total + o.t.length / 3 > MAX_TRI || usos.length > 20000) throw new MalhaInvalida(DEMAIS);
      if (o.t.length) { const q = this.pintar(o, extrusor, total); total += q.t.length / 3; usos.push([q, m]); } for (const [p, f, c] of o.comps) if (nivel || !this.fora.has(oid + '|' + f)) await juntar(p, f, mult(c, m), nivel + 1, nivel ? extrusor : this.extrusor[oid + '|' + f] ?? extrusor); };
    await juntar(this.raiz, oid, IDENT, 0, this.extrusor[oid + '|'] ?? 1); const s = new Float32Array(total * 9), cor = new Int32Array(total); let k = 0, q = 0;
    for (const [o, m] of usos) { const { v, t } = o, vira = det(m) < 0; cor.set(o.cor, q); q += o.cor.length; for (let i = 0; i < t.length; i += 3) for (let c = 0; c < 3; c++) { const p = t[i + (vira ? 2 - c : c)] * 3, x = v[p], y = v[p + 1], z = v[p + 2]; s[k++] = x * m[0] + y * m[3] + z * m[6] + m[9]; s[k++] = x * m[1] + y * m[4] + z * m[7] + m[10]; s[k++] = x * m[2] + y * m[5] + z * m[8] + m[11]; } }
    if (cor.some(c => c)) s.cor = cor; return s;
  }
  lista() {
    const usos = {}, objs = this.partes.get(this.raiz); let itens = this.itens;
    if (!itens.length) { const filhos = new Set([...objs.values()].flatMap(o => o.comps.filter(c => c[0] === this.raiz).map(c => c[1]))); itens = [...objs.keys()].filter(o => !filhos.has(o)).map(o => [o, IDENT]); }
    return itens.map(([o, m]) => { const k = usos[o] = (usos[o] ?? -1) + 1; return [o, m, this.mesas[o + '|' + k] ?? this.mesas[o + '|0'] ?? null]; });
  }
}

/* ---------- STL */
function lerSTL(ab) {
  const n = ab.byteLength, b = new Uint8Array(ab), d = new DataView(ab), solido = n > 5 && texto.decode(b.subarray(0, 5)).toLowerCase() === 'solid';
  if (n >= 84) { const q = d.getUint32(80, true); if (q && 84 + q * 50 <= n && (84 + q * 50 === n || !solido)) { if (q > MAX_TRI) throw new MalhaInvalida(DEMAIS); const s = new Float32Array(q * 9); for (let i = 0, p = 96, k = 0; i < q; i++, p += 50) for (let j = 0; j < 36; j += 4) s[k++] = d.getFloat32(p + j, true);
    if (b[14] === 0 && b[15] === 67) { const np = Math.min(PALETA, b[16]), pal = [0]; for (let i = 0; i < np; i++) pal.push((b[17 + i * 3] << 16 | b[18 + i * 3] << 8 | b[19 + i * 3]) + 1); s.cor = new Int32Array(q); for (let i = 0, p = 132; i < q; i++, p += 50) s.cor[i] = pal[d.getUint16(p, true)] || 0; } return s; } }
  const V = new Cresce(Float32Array, 9216); // texto: procura "vertex" e lê três números
  for (let i = 0; (i = b.indexOf(118, i)) >= 0;) { if (b[i + 1] !== 101 || b[i + 2] !== 114 || b[i + 3] !== 116 || b[i + 4] !== 101 || b[i + 5] !== 120 || b[i + 6] > 32) { i++; continue; } let p = i + 6; const r = [0, 0, 0]; for (let j = 0; j < 3; j++) { while (b[p] <= 32) p++; r[j] = num(b, p); p = fimNum; if (r[j] !== r[j] || b[p] > 32) throw new MalhaInvalida(ILEGIVEL); } V.tres(...r); if (V.n > 9 * MAX_TRI) throw new MalhaInvalida(DEMAIS); i = p; }
  if (V.n % 9) throw new MalhaInvalida(ILEGIVEL);
  return V.fim();
}
const PIOLHO = new TextEncoder().encode('PrintOS Cinema'.padEnd(80));
/** STL binário de uma malha, com matriz de 12 (vetor-linha), escala e deslocamento opcionais. */
function escrever(tri, buf, pos, f) {
  const n = tri.length / 9, d = buf ? new DataView(buf) : new DataView(buf = new ArrayBuffer(84 + n * 50)); if (pos === undefined) { new Uint8Array(buf).set(PIOLHO); d.setUint32(80, n, true); pos = 84; }
  const r = [0, 0, 0]; for (let i = 0; i < n; i++, pos += 50) for (let c = 0; c < 3; c++) { const k = i * 9 + (f?.vira ? 2 - c : c) * 3; if (f) f(tri[k], tri[k + 1], tri[k + 2], r); else { r[0] = tri[k]; r[1] = tri[k + 1]; r[2] = tri[k + 2]; } const p = pos + 12 + c * 12; d.setFloat32(p, r[0], true); d.setFloat32(p + 4, r[1], true); d.setFloat32(p + 8, r[2], true); }
  return buf;
}
const cabeca = n => { const b = new ArrayBuffer(84 + n * 50); new Uint8Array(b).set(PIOLHO); new DataView(b).setUint32(80, n, true); return b; };
function mapa(m, e = 1, o = [0, 0, 0]) { const f = (x, y, z, r) => { r[0] = (x * m[0] + y * m[3] + z * m[6] + m[9]) * e - o[0]; r[1] = (x * m[1] + y * m[4] + z * m[7] + m[10]) * e - o[1]; r[2] = (x * m[2] + y * m[5] + z * m[8] + m[11]) * e - o[2]; }; f.vira = det(m) < 0; return f; }
function conferir(tri, f) {
  if (!tri.length) throw new MalhaInvalida('Não encontrei nenhuma peça neste arquivo.');
  const a = [Infinity, Infinity, Infinity], b = [-Infinity, -Infinity, -Infinity], r = [0, 0, 0]; let ruim = false;
  for (let i = 0; i < tri.length; i += 3) { if (f) f(tri[i], tri[i + 1], tri[i + 2], r); else { r[0] = tri[i]; r[1] = tri[i + 1]; r[2] = tri[i + 2]; } for (let j = 0; j < 3; j++) { const x = r[j]; if (x < a[j]) a[j] = x; if (x > b[j]) b[j] = x; if (x !== x) ruim = true; } }
  const m = b.map((x, j) => x - a[j]);
  if (ruim || !m.every(Number.isFinite) || Math.max(...a.map(Math.abs), ...b.map(Math.abs)) > 1e6 || [...m].sort((x, y) => x - y)[1] <= 0) throw new MalhaInvalida('A malha deste arquivo está vazia ou danificada.');
  return { baixo: a, alto: b, medidas: m.map(x => Math.round(x * 100) / 100) };
}

/* ---------- sólidos soltos */
function dentro(px, py, pz, t, ini, fim) {
  const X = .5773, Y = .2113, Z = .7887; let k = 0;
  for (let i = ini; i < fim; i++) { const p = i * 9, ax = t[p], ay = t[p + 1], az = t[p + 2], ux = t[p + 3] - ax, uy = t[p + 4] - ay, uz = t[p + 5] - az, vx = t[p + 6] - ax, vy = t[p + 7] - ay, vz = t[p + 8] - az, hx = Y * vz - Z * vy, hy = Z * vx - X * vz, hz = X * vy - Y * vx, D = ux * hx + uy * hy + uz * hz; if (Math.abs(D) < 1e-14) continue;
    const sx = px - ax, sy = py - ay, sz = pz - az, u = (sx * hx + sy * hy + sz * hz) / D; if (u < 0 || u > 1) continue; const qx = sy * uz - sz * uy, qy = sz * ux - sx * uz, qz = sx * uy - sy * ux, w = (qx * X + qy * Y + qz * Z) / D; if (w < 0 || u + w > 1) continue; if ((vx * qx + vy * qy + vz * qz) / D > 1e-9) k++; }
  return k % 2 === 1;
}
/** Do maior para o menor. Migalhas (menos de 1 mm) saem; casca dentro de outra fica junto. */
function solidos(tri) {
  const n = tri.length / 9, nv = n * 3, bits = new Int32Array(tri.buffer, tri.byteOffset, tri.length); let cap = 1024; while (cap < nv * 1.6) cap *= 2;
  const tab = new Int32Array(cap).fill(-1), pai = new Int32Array(nv), id = new Int32Array(nv);
  const raizDe = x => { while (pai[x] !== x) { pai[x] = pai[pai[x]]; x = pai[x]; } return x; };
  for (let i = 0; i < nv; i++) { pai[i] = i; const a = bits[i * 3] === -2147483648 ? 0 : bits[i * 3], b = bits[i * 3 + 1] === -2147483648 ? 0 : bits[i * 3 + 1], c = bits[i * 3 + 2] === -2147483648 ? 0 : bits[i * 3 + 2]; let h = Math.imul(a, 0x9E3779B1) ^ Math.imul(b, 0x85EBCA77) ^ Math.imul(c, 0xC2B2AE3D); h = (h ^ h >>> 15) & cap - 1;
    for (;;) { const j = tab[h]; if (j < 0) { tab[h] = i; id[i] = i; break; } if (tri[j * 3] === tri[i * 3] && tri[j * 3 + 1] === tri[i * 3 + 1] && tri[j * 3 + 2] === tri[i * 3 + 2]) { id[i] = j; break; } h = h + 1 & cap - 1; } }
  for (let i = 0; i < nv; i += 3) { const a = raizDe(id[i]), b = raizDe(id[i + 1]); if (a !== b) pai[Math.max(a, b)] = Math.min(a, b); const c = raizDe(id[i + 2]), d = raizDe(id[i]); if (c !== d) pai[Math.max(c, d)] = Math.min(c, d); }
  const rot = new Map(), de = new Int32Array(n); for (let i = 0; i < n; i++) { const r = raizDe(id[i * 3]); let k = rot.get(r); if (k === undefined) rot.set(r, k = rot.size); de[i] = k; }
  const q = rot.size; if (q === 1) return [tri];
  const ini = new Int32Array(q + 1); for (const k of de) ini[k + 1]++; for (let k = 0; k < q; k++) ini[k + 1] += ini[k];
  const t = new Float32Array(tri.length), tc = tri.cor && new Int32Array(n), pos = ini.slice(); for (let i = 0; i < n; i++) { const p = pos[de[i]]++; t.set(tri.subarray(i * 9, i * 9 + 9), p * 9); if (tc) tc[p] = tri.cor[i]; }
  const cx = []; for (let k = 0; k < q; k++) { const a = [1 / 0, 1 / 0, 1 / 0], b = [-1 / 0, -1 / 0, -1 / 0]; for (let p = ini[k] * 9; p < ini[k + 1] * 9; p++) { const j = p % 3, x = t[p]; if (x < a[j]) a[j] = x; if (x > b[j]) b[j] = x; } cx.push({ k, a, b, d: Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) }); }
  const vale = cx.filter(c => c.d >= 1 && ini[c.k + 1] - ini[c.k] >= 4).sort((x, y) => y.d - x.d); if (!vale.length) return [tri];
  const grupos = []; let orc = 4e7;
  novo: for (const c of vale) { for (const g of grupos) { const o = g[0]; if (orc > 0 && c.a.every((x, j) => x >= o.a[j] - 1e-3) && c.b.every((x, j) => x <= o.b[j] + 1e-3)) { const m = ini[c.k + 1] - ini[c.k]; orc -= 3 * (ini[o.k + 1] - ini[o.k]); let v = 0; for (const i of [0, Math.floor(m / 3), Math.floor(2 * m / 3)]) { const p = (ini[c.k] + i) * 9; v += dentro(t[p], t[p + 1], t[p + 2], t, ini[o.k], ini[o.k + 1]); } if (v >= 2) { g.push(c); continue novo; } } } grupos.push([c]); }
  return grupos.map(g => { const s = new Float32Array(g.reduce((x, c) => x + ini[c.k + 1] - ini[c.k], 0) * 9); if (tc) s.cor = new Int32Array(s.length / 9); let p = 0; for (const c of g) { s.set(t.subarray(ini[c.k] * 9, ini[c.k + 1] * 9), p); if (tc) s.cor.set(tc.subarray(ini[c.k], ini[c.k + 1]), p / 9); p += (ini[c.k + 1] - ini[c.k]) * 9; } return s; });
}

/* ---------- G-code: cada filete visível vira um tubo de quatro lados. O mesmo cálculo, na mesma ordem, está em gcode.py */
const MAX_PONTOS = 4e6, LIMITE = 600000, ETAPAS = [[.02, 1], [.05, 1], [.1, 1], [.15, 2], [.2, 3], [.3, 4], [.4, 6], [.5, 10], [.7, 16]];
/** 0 = não é a peça, 1 = por dentro, 2 = parede à vista, 3 = tampa à vista */
const classe = t => /support|skirt|brim|tower|custom|purge|prime|wipe|travel|none/i.test(t) ? 0 : /top|bottom/i.test(t) ? 3 : /internal|inner|sparse|^fill|solid infill|^infill|gap|shell/i.test(t) ? 1 : /skin|iron|bridge/i.test(t) ? 3 : 2;
const TIPO_G = /^;\s*(?:TYPE|FEATURE)\s*[: ]\s*(.+)/i, MEDIDA_G = /^;\s*(?:(LINE_WIDTH|WIDTH)|(?:LAYER_)?HEIGHT)\s*:\s*([\d.]+)/i, CORES_G = /^;\s*(filament_colour|extruder_colour)\s*=\s*(.+)/i;
const OBJETO_G = /^(?:;\s*printing object\s+|;\s*start printing object, unique label id:\s*|;\s*OBJECT_ID:\s*|;MESH:|M486 S|EXCLUDE_OBJECT_START NAME=)(.+)/i;
/** Centro do arco dado pelo raio (R), como faz a impressora: positivo é o caminho curto, negativo o longo. Raio menor que a metade da distância vira meia volta. */
function centroDoRaio(x, y, nx, ny, r, horario) { const dx = nx - x, dy = ny - y, d = Math.hypot(dx, dy), h = Math.sqrt(Math.max(0, (r - d / 2) * (r + d / 2))) * (horario !== r < 0 ? -1 : 1); return [x + dx / 2 - dy / d * h, y + dy / 2 + dx / d * h]; }
/** Recebe o arquivo aos pedaços. [[nome do objeto ou '', triângulos com .cor]] */
async function lerGcode(partes) {
  let P = new Cresce(Float64Array, 3 << 14), T = [], x = 0, y = 0, z = 0, e = 0, rel = false, erel = false, bico = 0, cl = 1, tipado = false, larg = 0, alt = 0, zc = 0, hc = .2, obj = 0, aberta = false, resto = null, voltas = 0, uni = 1; // uni: G20 = polegadas
  const objs = new Map([['', 0]]), cores = {}, latin = new TextDecoder('latin1');
  const risco = (nx, ny, nz, de) => {
    if (!aberta) { if (Math.abs(nz - zc) > 1e-4) { if (nz - zc > 0 && nz - zc < 1.2) hc = nz - zc; zc = nz; } const h = alt || hc, w = larg || Math.min(1.2, Math.max(.2, de * 2.405 / Math.max(Math.hypot(nx - x, ny - y) * h, 1e-9))); T.push([P.n / 3, obj, bico, cl, w, h]); P.tres(x, y, z); aberta = true; }
    P.tres(nx, ny, nz); if (P.n > 3 * MAX_PONTOS) throw new MalhaInvalida(PESADO);
  };
  const linha = (b, i, f) => {
    while (i < f && b[i] <= 32) i++; if (i >= f) return; const c = b[i];
    if (c === 71 || c === 103) { // G
      const g = num(b, i + 1, true); let p = fimNum; if (!Number.isInteger(g)) return;
      if (g <= 3 || g === 92) {
        let X = NaN, Y = NaN, Z = NaN, E = NaN, I = NaN, J = NaN, R = NaN;
        while (p < f && b[p] !== 59) { const k = b[p] & 223; if (k === 88 || k === 89 || k === 90 || k === 69 || k === 73 || k === 74 || k === 82) { p++; while (b[p] === 32) p++; const v = num(b, p, true) * uni; p = Math.max(p, fimNum); if (v === v) { if (k === 88) X = v; else if (k === 89) Y = v; else if (k === 90) Z = v; else if (k === 69) E = v; else if (k === 73) I = v; else if (k === 74) J = v; else R = v; } } else p++; }
        if (g === 92) { if (E === E) e = E; if (X === X) x = X; if (Y === Y) y = Y; if (Z === Z) z = Z; return; }
        const nx = X === X ? rel ? x + X : X : x, ny = Y === Y ? rel ? y + Y : Y : y, nz = Z === Z ? rel ? z + Z : Z : z; let de = 0; if (E === E) { de = erel ? E : E - e; e = erel ? e + E : E; }
        const longe = Math.abs(nx - x) + Math.abs(ny - y) > 1e-6, raio = g > 1 && longe && R === R && R !== 0, curva = raio || g > 1 && (I === I || J === J), anda = longe || curva;
        if (de > 1e-7 && anda && cl) {
          if (curva) { const [cx, cy] = raio ? centroDoRaio(x, y, nx, ny, R, g === 2) : [x + (I || 0), y + (J || 0)], r = Math.hypot(x - cx, y - cy), a0 = Math.atan2(y - cy, x - cx), z0 = z; let arco = Math.atan2(ny - cy, nx - cx) - a0; if (!raio || R < 0 || Math.abs(arco) > 1e-6) { const lim = longe && !raio ? 0 : 1e-6; if (g === 2 && arco > -lim) arco -= 2 * Math.PI; if (g === 3 && arco < lim) arco += 2 * Math.PI; } // raio enorme: o arco é quase reta, não uma volta
            const n = Math.max(1, Math.min(180, Math.ceil(Math.abs(arco) / Math.max(2 * Math.acos(Math.max(0, 1 - .02 / Math.max(r, .021))), .035)))); for (let k = 1; k <= n; k++) { const q = k / n, qx = k === n ? nx : cx + r * Math.cos(a0 + arco * q), qy = k === n ? ny : cy + r * Math.sin(a0 + arco * q), qz = k === n ? nz : z0 + (nz - z0) * q; risco(qx, qy, qz, de / n); x = qx; y = qy; z = qz; } }
          else risco(nx, ny, nz, de);
        } else if (anda || Math.abs(nz - z) > 1e-6) aberta = false;
        x = nx; y = ny; z = nz;
      } else if (g === 20 || g === 21) uni = g === 20 ? 25.4 : 1; else if (g === 90) rel = erel = false; else if (g === 91) rel = erel = true; else if (g === 28) aberta = false;
      return;
    }
    if (c !== 59 && c !== 84 && c !== 116 && c !== 77 && c !== 109 && c !== 69) return;
    const s = latin.decode(b.subarray(i, Math.min(f, i + 2000))).trim(); let m;
    if (c === 59) {
      if (m = TIPO_G.exec(s)) { if (!tipado) { tipado = true; P = new Cresce(Float64Array, 3 << 14); T = []; } cl = classe(m[1]); aberta = false; if (cl === 1) cl = 0; return; } // o que veio antes do primeiro tipo é a purga do começo
      if (m = MEDIDA_G.exec(s)) { const v = +m[2]; if (m[1]) { if (v > .05 && v < 5) larg = v; } else if (v > .01 && v < 3) { aberta = aberta && v === alt; alt = v; } return; }
      if (m = CORES_G.exec(s)) { cores[m[1].toLowerCase()] = m[2].split(';').map(h => { h = h.replace(/^[ "]+/, '').slice(0, 7); return /^#[\da-f]{6}$/i.test(h) ? hex(h) : 0; }); return; }
    } else if (c === 84 || c === 116) { m = /^T(\d+)/i.exec(s); if (m && +m[1] < 64) { bico = +m[1]; aberta = false; } return; }
    else if (/^M82(?!\d)/i.test(s)) erel = false; else if (/^M83(?!\d)/i.test(s)) erel = true;
    if (m = OBJETO_G.exec(s)) { const n = m[1].trim(); if (n !== '-1' && n !== 'NONMESH') { if (!objs.has(n)) objs.set(n, objs.size); obj = objs.get(n); aberta = false; } }
  };
  for await (let b of partes) {
    if (resto?.length) { const j = new Uint8Array(resto.length + b.length); j.set(resto); j.set(b, resto.length); b = j; }
    let i = 0; for (;;) { const f = b.indexOf(10, i); if (f < 0) break; linha(b, i, f); i = f + 1; }
    resto = b.slice(i); if (resto.length > 4e6) throw new MalhaInvalida(ILEGIVEL); if (++voltas % 64 === 0) await respiro();
  }
  if (resto?.length) { const j = new Uint8Array(resto.length + 1); j.set(resto); linha(j, 0, resto.length); }
  if (!T.length) throw new MalhaInvalida('Este G-code não tem nenhuma peça para mostrar.');
  return tubos(P.a.subarray(0, P.n), T, [...objs.keys()], cores.filament_colour || cores.extruder_colour || []);
}
/** Tira pontos que quase não mudam o traço. Pontas ficam sempre. */
function alisar(p, dono, n, tol) {
  const sai = new Uint8Array(n);
  for (let volta = 0; volta < 8 && n > 2; volta++) {
    let tirou = 0; sai[0] = 0; sai[n - 1] = 0;
    for (let i = 1; i < n - 1; i++) { sai[i] = 0; if (sai[i - 1] || dono[i - 1] !== dono[i] || dono[i + 1] !== dono[i]) continue; const a = i * 3 - 3, dx = p[a + 6] - p[a], dy = p[a + 7] - p[a + 1], vx = p[a + 3] - p[a], vy = p[a + 4] - p[a + 1], c = Math.sqrt(dx * dx + dy * dy), anda = vx * dx + vy * dy; if (c > 1e-9 && anda > 0 && anda < c * c && Math.abs(dx * vy - dy * vx) <= tol / 2 * c) { sai[i] = 1; tirou++; } }
    if (!tirou) break; let k = 0; for (let i = 0; i < n; i++) if (!sai[i]) { if (k !== i) { p[k * 3] = p[i * 3]; p[k * 3 + 1] = p[i * 3 + 1]; p[k * 3 + 2] = p[i * 3 + 2]; dono[k] = dono[i]; } k++; } n = k;
  }
  return n;
}
function tubos(pts, T, objs, cores) {
  const total = pts.length / 3, nz = T.map(t => Math.round(pts[t[0] * 3 + 2] * 1000)), zs = [...new Set(nz)].sort((a, b) => b - a), nivel = new Map(zs.map((q, i) => [q, i])); let p, dono, n, junta, tol, cabe = false;
  for ([tol, junta] of ETAPAS) { // a camada 0 é a de cima
    p = new Float64Array(pts.length); dono = new Uint32Array(total); n = 0; let trilhas = 0;
    for (let t = 0; t < T.length; t++) { if (T[t][3] !== 3 && nivel.get(nz[t]) % junta) continue; trilhas++; const a = T[t][0], b = t + 1 < T.length ? T[t + 1][0] : total; p.set(pts.subarray(a * 3, b * 3), n * 3); dono.fill(t, n, n + b - a); n += b - a; }
    n = alisar(p, dono, n, tol); if ((n - trilhas) * 8 + trilhas * 4 <= LIMITE) { cabe = true; break; }
  }
  if (!cabe) throw new MalhaInvalida(PESADO);
  const quem = new Map(); for (let i = 0; i < n; i++) { const t = dono[i], o = T[t][1]; quem.set(o, (quem.get(o) || 0) + (i && dono[i - 1] === t ? 8 : 4)); }
  const um = quem.size > MAX_PECAS, saida = new Map(), novo = (o, q) => { const s = new Float32Array(q * 9); s.cor = new Int32Array(q); saida.set(o, { s, k: 0 }); };
  if (um) novo(0, [...quem.values()].reduce((a, b) => a + b, 0)); else for (const [o, q] of [...quem].sort((a, b) => a[0] - b[0])) novo(o, q);
  let ca = new Float64Array(12), cb = new Float64Array(12);
  const dir = (i, r) => { const dx = p[i * 3 + 3] - p[i * 3], dy = p[i * 3 + 4] - p[i * 3 + 1], l = Math.max(Math.hypot(dx, dy), 1e-9); r[0] = dx / l; r[1] = dy / l; }, V = [0, 0], S = [0, 0];
  const canto = (i, t, prim, ult, c) => {
    if (!ult) dir(i, S); if (prim) { V[0] = S[0]; V[1] = S[1]; } if (ult) { S[0] = V[0]; S[1] = V[1]; }
    let mx = V[0] + S[0], my = V[1] + S[1]; const tam = Math.hypot(mx, my); if (tam > 1e-6) { mx /= tam; my /= tam; } else { mx = S[0]; my = S[1]; } const l = t[4] / 2 / Math.max(tam / 2, .5), lx = -my * l, ly = mx * l, x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2], b = Math.max(z - t[5] * (t[3] === 3 ? 1 : junta), Math.min(0, z - t[5]));
    c[0] = x - lx; c[1] = y - ly; c[2] = b; c[3] = x + lx; c[4] = y + ly; c[5] = b; c[6] = x + lx; c[7] = y + ly; c[8] = z; c[9] = x - lx; c[10] = y - ly; c[11] = z; V[0] = S[0]; V[1] = S[1];
  };
  const face = (o, cor, A, a, B, b, C, c) => { const s = o.s, k = o.k * 9; for (let j = 0; j < 3; j++) { s[k + j] = A[a * 3 + j]; s[k + 3 + j] = B[b * 3 + j]; s[k + 6 + j] = C[c * 3 + j]; } s.cor[o.k++] = cor; };
  for (let i = 0; i < n; i++) {
    const t = T[dono[i]], prim = !i || dono[i - 1] !== dono[i], ult = i === n - 1 || dono[i + 1] !== dono[i], o = saida.get(um ? 0 : t[1]), cor = cores[t[2]] || 0; canto(i, t, prim, ult, cb);
    if (prim) { face(o, cor, cb, 0, cb, 2, cb, 1); face(o, cor, cb, 0, cb, 3, cb, 2); } else for (let a = 0; a < 4; a++) { const b = (a + 1) % 4; face(o, cor, ca, a, ca, b, cb, b); face(o, cor, ca, a, cb, b, cb, a); }
    if (ult) { face(o, cor, cb, 0, cb, 1, cb, 2); face(o, cor, cb, 0, cb, 2, cb, 3); } [ca, cb] = [cb, ca];
  }
  return [...saida].map(([o, { s }]) => { if (!s.cor.some(c => c)) delete s.cor; return [um ? '' : objs[o], s]; });
}

/* ---------- que arquivo é este? */
const NOME_3D = /(\.(stl|3mf|gcode|gco|g|bgcode|zip))+$/i, GCODE_3MF = /^\/?Metadata\/[^/]*?(\d*)\.gcode$/i, extDe = n => (/[^.](\.[^.]+)$/.exec(n)?.[1] || '').toLowerCase();
const OUTROS = [['Rar!', 'Este arquivo é um RAR. Extraia e envie os arquivos de dentro, ou compacte como ZIP.'], ['7z\xbc\xaf', 'Este arquivo é um 7z. Extraia e envie os arquivos de dentro, ou compacte como ZIP.'], ['GCDE', 'Este é um G-code binário da Prusa. No fatiador, desligue o G-code binário e exporte de novo.'], ['ISO-10303', 'Este é um arquivo STEP. Abra no programa de desenho e exporte como STL ou 3MF.'], ...['<!doctype html', '<html'].map(m => [m, 'Isto é uma página da internet, não a peça. Baixe o arquivo de novo pelo botão de download do site.'])];
/** .stl, .3mf, .gcode ou .zip pelo conteúdo: o nome engana (o celular salva 3MF como .zip, ou sem nada). */
async function tipoDe(blob, ext = '', ate = 200000) {
  ext = ext.toLowerCase(); const b = new Uint8Array(await blob.slice(0, ate).arrayBuffer());
  if (b[0] === 80 && b[1] === 75) { let z; try { z = await abrirZip(blob); } catch { return ['.3mf', '.zip'].includes(ext) ? ext : '.zip'; } const pacote = z.itens.some(i => /^\/?(\[content_types\]\.xml|_rels\/\.rels)$/i.test(i.nome)); return z.itens.some(i => (pacote ? /\.model$/i : /^\/?3d\/.*\.model$/i).test(i.nome) || GCODE_3MF.test(i.nome)) ? '.3mf' : '.zip'; }
  if (b.length >= 84) { const n = new DataView(b.buffer).getUint32(80, true); if (n && blob.size === 84 + 50 * n) return '.stl'; }
  const t = Array.from({ length: Math.ceil(b.length / 8192) }, (_, i) => String.fromCharCode(...b.subarray(i * 8192, i * 8192 + 8192))).join(''), comeco = t.slice(0, 4096).replace(/^[\xef\xbb\xbf \r\n\t]+/, '');
  for (const [m, aviso] of OUTROS) if (comeco.slice(0, m.length).toLowerCase() === m.toLowerCase()) throw new MalhaInvalida(aviso);
  if (/^solid/i.test(comeco) && /\bfacet\b|\bendsolid\b/i.test(t)) return '.stl';
  if (!t.includes('\0') && (/^\s*(G0*[0-3]\s*[XYZEF]|G28|G9[0-2]\b|M10[49]\b|M8[23]\b|M140\b|M190\b)/im.test(t) || /^;\s*(HEADER_BLOCK_START|generated (by|with)|FLAVOR:|thumbnail begin|TYPE:|LAYER)/im.test(t))) return '.gcode';
  if (ate < 4e6 && blob.size > ate && !t.includes('\0')) return tipoDe(blob, ext, 4e6); // comentário comprido no começo não esconde os comandos
  return ext === '.gco' || ext === '.g' ? '.gcode' : ext;
}
async function* emPedacos(blob) { const r = blob.stream().getReader(); try { for (;;) { const { done, value } = await r.read(); if (done) return; yield value; } } finally { r.cancel().catch(() => { }); } }
/** 3MF já fatiado: a malha não vem, só o G-code de cada mesa. [[mesa, pedaços]] */
async function gcodesDo3mf(blob) { const z = await abrirZip(blob), l = z.itens.filter(i => GCODE_3MF.test(i.nome)).map(i => [+GCODE_3MF.exec(i.nome)[1] || 1, i]).sort((a, b) => a[0] - b[0]); if (l.reduce((s, x) => s + x[1].tam, 0) > MAX_XML) throw new MalhaInvalida('Este 3MF é grande demais depois de descompactado.'); return l.map(([mesa, i]) => [mesa, () => pedacos(z, i)]); }
/** Os arquivos 3D de um ZIP, também os de ZIP dentro de ZIP: [nome, caminho, blob ou null]. */
async function* doZip(blob, dentro = '', nivel = 0, conta = { n: 0, tam: 0 }) {
  const z = await abrirZip(blob), bons = []; for (const i of z.itens) { const p = i.nome.split(/[\\/]+/).filter(x => !['', '.', '..'].includes(x)), u = p.at(-1); if (!u || /[\\/]$/.test(i.nome) || p.includes('__MACOSX') || u[0] === '.' || !(NOME_3D.test(u) || !u.includes('.'))) continue; bons.push([u, limpar(dentro + p.join('/'), 200), i]); }
  conta.n += bons.length; conta.tam += bons.reduce((s, b) => s + b[2].tam, 0);
  if (conta.n > MAX_PECAS) throw new MalhaInvalida(`Este ZIP tem mais de ${MAX_PECAS} arquivos 3D. Divida em arquivos menores.`, true);
  if (bons.some(b => b[2].flags & 1)) throw new MalhaInvalida('Este ZIP tem senha. Extraia os arquivos e envie sem senha.', true); if (conta.tam > MAX_XML) throw new MalhaInvalida('Este ZIP é grande demais depois de descompactado.', true);
  for (const [nome, caminho, i] of bons) { let b, outro = false; try { b = await emBlob(z, i); } catch (e) { if (e instanceof RangeError) throw e; yield [nome, caminho, null]; continue; }
    try { outro = await tipoDe(b, extDe(nome)) === '.zip'; } catch { } if (!outro) yield [nome, caminho, b]; else if (nivel < 3) try { yield* doZip(b, caminho + '/', nivel + 1, conta); } catch (e) { if (e.conjunto || e instanceof RangeError) throw e; yield [nome, caminho, null]; } }
}

/* ---------- peças */
function mesma(a, ma, b, mb) {
  if (a.length !== b.length) return false; const D = det(ma), [m0, m1, m2, m3, m4, m5, m6, m7, m8] = ma, I = [m4 * m8 - m5 * m7, m2 * m7 - m1 * m8, m1 * m5 - m2 * m4, m5 * m6 - m3 * m8, m0 * m8 - m2 * m6, m2 * m3 - m0 * m5, m3 * m7 - m4 * m6, m1 * m6 - m0 * m7, m0 * m4 - m1 * m3].map(x => x / D);
  const R = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) R.push(I[i * 3] * mb[j] + I[i * 3 + 1] * mb[3 + j] + I[i * 3 + 2] * mb[6 + j]);
  if (det(R) < 0) return false; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) if (Math.abs(R[i * 3] * R[j * 3] + R[i * 3 + 1] * R[j * 3 + 1] + R[i * 3 + 2] * R[j * 3 + 2] - (i === j)) > 1e-3) return false;
  if (a === b) return true; const x = [1 / 0, 1 / 0, 1 / 0], y = [1 / 0, 1 / 0, 1 / 0]; for (let i = 0; i < a.length; i++) { const j = i % 3; if (a[i] < x[j]) x[j] = a[i]; if (b[i] < y[j]) y[j] = b[i]; }
  for (let i = 0; i < a.length; i++) { const j = i % 3; if (!(Math.abs(a[i] - x[j] - b[i] + y[j]) < 2e-3)) return false; } return true;
}
const limpar = (s, n = 80) => s.replace(/[\x00-\x1f\x7f]/g, '').trim().slice(0, n), tirar = (s, re) => s.replace(re, '');
async function juntarArquivo(blob, ext, nome, caminho, soltos, todos, conta) {
  const base = tirar(nome, NOME_3D) || 'Peça'; let itens, escala = 1, z = null, fatiado = ext === '.gcode' ? [[1, () => emPedacos(blob)]] : []; const malhas = new Map(), nomes = new Map();
  if (ext === '.3mf') { fatiado = await gcodesDo3mf(blob); try { z = await Pacote.abrir(blob); itens = z.lista(); escala = z.escala; if (fatiado.length) { let tem = false; for (const [o] of itens) { if (!malhas.has(o)) malhas.set(o, await z.malha(o)); tem ||= malhas.get(o).length > 0; } if (!tem) throw new MalhaInvalida(ILEGIVEL); } fatiado = []; } catch (e) { if (!fatiado.length || e instanceof RangeError) throw e; } }
  const feito = fatiado.length > 0; // veio de G-code: são milhares de filetes, não peças soltas
  if (feito) { z = null; itens = []; escala = 1; malhas.clear(); for (const [mesa, abrir] of fatiado) { const os = await lerGcode(abrir()); for (const [rot, tri] of os) { const k = String(malhas.size), r = rot.replace(/\s+id:\d+(\s+copy \d+)?$/, ''); malhas.set(k, tri); nomes.set(k, /^\d+$/.test(r) || (os.length === 1 && fatiado.length === 1) ? '' : r); itens.push([k, IDENT, mesa]); } } }
  else if (ext === '.stl') { itens = [['1', IDENT, 1]]; malhas.set('1', lerSTL(await blob.arrayBuffer())); } else if (ext !== '.3mf') throw new MalhaInvalida('Este tipo de arquivo não abre aqui. Use STL, 3MF, G-code ou ZIP.');
  const grupos = [], cascas = new Map(), objs = z?.partes.get(z.raiz);
  for (const [oid, m, mesa] of itens) {
    if (!malhas.has(oid)) malhas.set(oid, await z.malha(oid)); const inteira = malhas.get(oid); if (!inteira.length) continue; if (Math.abs(det(m)) < 1e-12) throw new MalhaInvalida(ILEGIVEL);
    const rot = limpar(tirar(nomes.get(oid) || z?.nomes[oid] || objs?.get(oid)?.nome || '', /\.(stl|3mf|step|stp|obj)$/i)); if (!cascas.has(oid)) cascas.set(oid, soltos ? solidos(inteira) : [inteira]); const partes = cascas.get(oid);
    for (let k = 0; k < Math.min(partes.length, MAX_PECAS); k++) { const tri = partes[k], ig = grupos.find(g => g.tri.length === tri.length && (g.tri === tri || mesmasCores(g.tri, tri)) && mesma(g.tri, g.m, tri, m)); if (ig) { ig.qtd++; ig.mesa = Math.min(ig.mesa, mesa || 1); continue; }
      conta.n += tri.length / 9; if (conta.n > MAX_TOTAL) throw new MalhaInvalida(DEMAIS, true); if (todos.length + grupos.length >= MAX_PECAS) { if (soltos) break; throw new MalhaInvalida(`Este arquivo tem mais de ${MAX_PECAS} peças diferentes. Divida em arquivos menores.`, true); }
      grupos.push({ nome: rot, k: partes.length > 1 ? k + 1 : 0, mesa: mesa || 1, qtd: 1, tri, m }); }
    await respiro();
  }
  if (z) { z.partes.clear(); } if (!grupos.length) throw new MalhaInvalida('Não encontrei nenhuma peça neste arquivo.');
  const saida = [];
  for (const [i, g] of grupos.entries()) { let c; try { c = conferir(g.tri, mapa(g.m, escala)); } catch (e) { if (soltos && grupos.length > 1) continue; throw e; }
    const o = [(c.baixo[0] + c.alto[0]) / 2, (c.baixo[1] + c.alto[1]) / 2, c.baixo[2]], f = mapa(g.m, escala, o), rot = g.nome || (grupos.length === 1 || g.k ? base : `Peça ${i + 1}`), n = g.tri.length / 9, stl = escrever(g.tri, cabeca(n), 84, f), cores = colorir(stl, g.tri.cor);
    saida.push({ nome: g.k ? `${rot} ${g.k}` : rot, arquivo: caminho, mesa: g.mesa, qtd: g.qtd, solidos: soltos || feito ? 1 : solidos(g.tri).length, posicao: o.map(x => Math.round(x * 1e4) / 1e4), stl, cores, triangulos: n, medidas_mm: c.medidas }); g.tri = null; await respiro(); }
  if (!saida.length) throw new MalhaInvalida('A malha deste arquivo está vazia ou danificada.'); todos.push(...saida);
}
const seguro = f => async (...a) => { try { return await f(...a); } catch (e) { if (e instanceof MalhaInvalida) throw e; if (e instanceof RangeError) throw new MalhaInvalida('Este arquivo é pesado demais para a memória do navegador. Use o app do computador ou uma malha mais leve.'); throw new MalhaInvalida(ILEGIVEL); } };

/** Igual a separar() do malha.py: {pecas, ignorados}. */
const separar = seguro(async (blob, ext, nome, soltos = false) => {
  const todos = [], ignorados = [], conta = { n: 0 };
  ext = await tipoDe(blob, ext); let motivo = '';
  if (ext !== '.zip') await juntarArquivo(blob, ext, nome, nome, soltos, todos, conta);
  else {
    for await (const [n, c, b] of doZip(blob)) try { if (!b) throw new MalhaInvalida(ILEGIVEL); await juntarArquivo(b, await tipoDe(b, extDe(n)), n, c, soltos, todos, conta); } catch (e) { if (e.conjunto || e instanceof RangeError) throw e; if (n.includes('.')) { ignorados.push(c); motivo = e instanceof MalhaInvalida ? e.message : ''; } } // sem extensão e ilegível: era outra coisa (LICENSE, README)
    if (!todos.length) throw new MalhaInvalida(motivo && ignorados.length === 1 ? motivo : ignorados.length ? 'Não consegui ler nenhuma peça deste ZIP.' : 'Este ZIP não tem nenhum arquivo STL, 3MF ou G-code.');
  }
  const ordem = new Map(); for (const p of todos) if (!ordem.has(p.arquivo)) ordem.set(p.arquivo, ordem.size);
  return { pecas: todos.map((p, i) => [p, i]).sort((a, b) => ordem.get(a[0].arquivo) - ordem.get(b[0].arquivo) || a[0].mesa - b[0].mesa || a[1] - b[1]).map(x => x[0]), ignorados };
});
/** Tudo em uma malha (no 3MF, só a primeira mesa). */
const converter = seguro(async (blob, ext) => {
  let tri; ext = await tipoDe(blob, ext);
  if (ext === '.gcode' || ext === '.zip' || (ext === '.3mf' && (await gcodesDo3mf(blob)).length)) { let { pecas: l } = await separar(blob, ext, ''); l = l.filter(p => p.arquivo === l[0].arquivo && p.mesa === l[0].mesa); const n = l.reduce((s, p) => s + p.triangulos, 0); if (n > MAX_TRI) throw new MalhaInvalida(DEMAIS);
    tri = new Float32Array(n * 9); let p = 0; for (const q of l) { const t = lerSTL(q.stl); if (t.cor) (tri.cor ??= new Int32Array(n)).set(t.cor, p / 9); for (let i = 0; i < t.length; i++) tri[p++] = t[i] + q.posicao[i % 3]; } }
  else if (ext === '.3mf') { const z = await Pacote.abrir(blob); let l = z.lista(); const um = l.filter(i => i[2] === 1); if (um.length) l = um; const c = new Map(); let n = 0; for (const [o] of l) { if (!c.has(o)) c.set(o, await z.malha(o)); n += c.get(o).length; if (n > 9 * MAX_TRI) throw new MalhaInvalida(DEMAIS); }
    tri = new Float32Array(n); if ([...c.values()].some(t => t.cor)) tri.cor = new Int32Array(n / 9); let p = 0; const r = [0, 0, 0]; for (const [o, m] of l) { const t = c.get(o), f = mapa(m, z.escala); if (t.cor) tri.cor.set(t.cor, p / 9); for (let i = 0; i < t.length; i += 9) for (let k = 0; k < 3; k++) { const j = i + (f.vira ? 2 - k : k) * 3; f(t[j], t[j + 1], t[j + 2], r); tri[p++] = r[0]; tri[p++] = r[1]; tri[p++] = r[2]; } } } else tri = lerSTL(await blob.arrayBuffer());
  const { medidas } = conferir(tri); const stl = escrever(tri), cores = colorir(stl, tri.cor); return { stl, cores, triangulos: tri.length / 9, medidas_mm: medidas };
});
/** Une peças já em STL: [{stl: ArrayBuffer, matriz: 16 por linhas}]. */
function unir(ps) {
  const DEMAIS_JUNTAS = 'Esta montagem tem triângulos demais para um arquivo só.', abertas = new Map(), abrir = s => { if (!abertas.has(s)) abertas.set(s, lerSTL(s)); return abertas.get(s); };
  // Conta pelos cabeçalhos antes de abrir qualquer malha; só o STL em texto precisa ser aberto para contar.
  const quantos = s => { const l = s.byteLength; if (l >= 84) { const q = new DataView(s).getUint32(80, true); if (q && 84 + q * 50 <= l && (84 + q * 50 === l || texto.decode(new Uint8Array(s, 0, 5)).toLowerCase() !== 'solid')) return q; } return null; };
  const qs = ps.map(p => quantos(p.stl)); let n = qs.reduce((s, q) => s + (q || 0), 0); if (n > MAX_TOTAL) throw new MalhaInvalida(DEMAIS_JUNTAS);
  qs.forEach((q, i) => { if (q === null) { n += abrir(ps[i].stl).length / 9; if (n > MAX_TOTAL) throw new MalhaInvalida(DEMAIS_JUNTAS); } });
  const b = cabeca(n); let pos = 84; ps.forEach((p, i) => { const t = abrir(p.stl), q = ps[i].matriz; escrever(t, b, pos, mapa([q[0], q[4], q[8], q[1], q[5], q[9], q[2], q[6], q[10], q[3], q[7], q[11]])); pos += t.length / 9 * 50; }); return b;
}
raiz.CinemaMalha = { separar, converter, unir, lerSTL, MalhaInvalida };
})(self);
