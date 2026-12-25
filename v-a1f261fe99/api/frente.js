// Descobre a frente da peça, portado de frente.py: o giro em Z que a faz olhar para -Y. Script clássico: cria self.CinemaFrente.
(raiz => {
'use strict';
const PASSO = 10, NG = 36, PONTOS = 160000, TELA = 72, ALT = TELA * 2 / 3 - 1, PI = Math.PI;
const PESOS = [0, 0, 1, .4, .4, .4, 0, 0, 0, .3], PESO_COSTAS = .5, ZERO = .8;
const sorteio = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const dif = (a, b) => { const d = ((a - b + 180) % 360 + 360) % 360; return Math.abs(d - 180); };

function nuvem(tri) {
  const n = tri.length / 9, ac = new Float64Array(n); let s = 0;
  for (let i = 0; i < n; i++) { const p = i * 9, a = tri[p + 3] - tri[p], b = tri[p + 4] - tri[p + 1], c = tri[p + 5] - tri[p + 2], d = tri[p + 6] - tri[p], e = tri[p + 7] - tri[p + 1], f = tri[p + 8] - tri[p + 2], q = Math.hypot(b * f - c * e, c * d - a * f, a * e - b * d); if (q === q) s += q; ac[i] = s; }
  if (!(s > 0) || !isFinite(s)) return null;
  const P = new Float32Array(PONTOS * 3), N = new Float32Array(PONTOS * 3), r = sorteio(7), a = [1 / 0, 1 / 0, 1 / 0], z = [-1 / 0, -1 / 0, -1 / 0]; let t = 0;
  for (let i = 0; i < PONTOS; i++) { const alvo = (i + r()) / PONTOS * s; while (t < n - 1 && ac[t] < alvo) t++; let u = r(), v = r(); if (u + v > 1) { u = 1 - u; v = 1 - v; } const p = t * 9, x = [0, 1, 2].map(j => tri[p + 3 + j] - tri[p + j]), y = [0, 1, 2].map(j => tri[p + 6 + j] - tri[p + j]);
    const m = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]], l = Math.hypot(...m) || 1; for (let j = 0; j < 3; j++) { const c = tri[p + j] + x[j] * u + y[j] * v; P[i * 3 + j] = c; N[i * 3 + j] = m[j] / l; if (c < a[j]) a[j] = c; if (c > z[j]) z[j] = c; } }
  const o = [(a[0] + z[0]) / 2, (a[1] + z[1]) / 2, a[2]], e = Math.max(z[0] - a[0], z[1] - a[1], z[2] - a[2], 1e-9); for (let i = 0; i < P.length; i++) P[i] = (P[i] - o[i % 3]) / e; return [P, N];
}
function detalhe(P, N, lado) {
  const k = new Int32Array(PONTOS), m = new Map(); for (let i = 0; i < PONTOS; i++) { const c = (Math.floor(P[i * 3] / lado) + 64) * 65536 + (Math.floor(P[i * 3 + 1] / lado) + 64) * 256 + Math.floor(P[i * 3 + 2] / lado) + 2; let j = m.get(c); if (j === undefined) m.set(c, j = m.size); k[i] = j; }
  const S = new Float64Array(m.size * 4); for (let i = 0; i < PONTOS; i++) { const j = k[i] * 4; S[j]++; S[j + 1] += N[i * 3]; S[j + 2] += N[i * 3 + 1]; S[j + 3] += N[i * 3 + 2]; }
  const D = new Float32Array(PONTOS); for (let i = 0; i < PONTOS; i++) { const j = k[i] * 4, q = S[j]; D[i] = q < 4 ? 0 : Math.max(0, Math.min(.5, 1 - Math.hypot(S[j + 1], S[j + 2], S[j + 3]) / q)); } return D;
}
async function medidas(tri) {
  const nv = nuvem(tri); if (!nv) return null; const [P, N] = nv, det = detalhe(P, N, .022), T2 = TELA * TELA; let alto = 0; for (let i = 2; i < P.length; i += 3) alto = Math.max(alto, P[i]);
  const linhas = [], prof = new Float32Array(T2), k = new Int32Array(PONTOS), Y = new Float32Array(PONTOS);
  for (let g = 0; g < NG; g++) {
    const c = Math.cos(g * PASSO * PI / 180), s = Math.sin(g * PASSO * PI / 180); prof.fill(1 / 0);
    for (let i = 0; i < PONTOS; i++) { const p = i * 3, x = c * P[p] - s * P[p + 1], y = Y[i] = s * P[p] + c * P[p + 1], j = Math.min(TELA - 1, Math.max(0, Math.trunc(P[p + 2] * ALT))) * TELA + Math.min(TELA - 1, Math.max(0, Math.trunc((x + .75) / 1.5 * TELA))); k[i] = j; if (y < prof[j]) prof[j] = y; }
    const q = new Float64Array(T2), NY = new Float64Array(T2), D = new Float64Array(T2);
    for (let i = 0; i < PONTOS; i++) { const j = k[i], p = i * 3, ny = s * N[p] + c * N[p + 1]; if (Y[i] < prof[j] + .03 && ny < .1) { q[j]++; NY[j] += ny; D[j] += det[i]; } }
    let scab = 0, scor = 0, M = 0, a = 0, b = 0, tudo = 0; const col = new Float64Array(TELA), DF = new Float64Array(T2);
    for (let j = 0; j < T2; j++) { if (prof[j] === 1 / 0) continue; M++; const w = Math.max(q[j], 1), v = DF[j] = D[j] / w * Math.max(0, Math.min(1, -NY[j] / w)); tudo += v; if (Math.floor(j / TELA) / ALT > alto * .5) { scab++; a += v; col[j % TELA]++; } else { scor++; b += v; } }
    // eixo da cabeça: o centro da silhueta de cima (o espelho completo do original tem peso zero na nota)
    let ex = TELA / 2; if (scab >= 20) { ex = eixoDeSimetria(N, P, c, s, prof, k, Y, alto, col, scab); }
    let pn = 0, pd = 0, an = 0, ad = 0; for (let j = 0; j < T2; j++) { if (prof[j] === 1 / 0 || !(Math.floor(j / TELA) / ALT > alto * .5)) continue; const d = j % TELA - ex, w = Math.exp(-((d / (TELA * .09)) ** 2)); pn += DF[j] * w; pd += w; an += DF[j] * d; ad += DF[j]; }
    linhas.push([0, 0, a / Math.max(scab, 1), pn / Math.max(pd, 1), b / Math.max(scor, 1), tudo, M, 0, 0, -Math.abs(an / Math.max(ad, 1e-6))]);
    if (g % 6 === 5) await new Promise(r => setTimeout(r));
  }
  return linhas;
}
function eixoDeSimetria(N, P, c, s, prof, k, Y, alto, col, soma) {
  const T2 = TELA * TELA, q = new Float64Array(T2), X = new Float64Array(T2), W = new Float64Array(T2), Z = new Float64Array(T2), L = [], ex = prof;
  for (let i = 0; i < PONTOS; i++) { const j = k[i], p = i * 3, ny = s * N[p] + c * N[p + 1]; if (Y[i] < prof[j] + .03 && ny < .1) { q[j]++; X[j] += c * N[p] - s * N[p + 1]; W[j] += ny; Z[j] += N[p + 2]; } }
  const R = new Uint8Array(T2); for (let j = 0; j < T2; j++) { const w = Math.max(q[j], 1); X[j] /= w; W[j] /= w; Z[j] /= w; if (ex[j] !== 1 / 0 && Math.floor(j / TELA) / ALT > alto * .5) { R[j] = 1; L.push(j); } }
  let meio = 0; for (let i = 0; i < TELA; i++) meio += col[i] * i / soma; let melhor = -9, eixo = meio;
  for (let e2 = Math.trunc(2 * meio) - 7; e2 < Math.trunc(2 * meio) + 8; e2++) { let A = 0, ig = 0, dp = 0, U = L.length; for (const j of L) { const x = j % TELA, m = e2 - x; if (m < 0 || m >= TELA) continue; const o = j - x + m; if (!R[o]) { U++; continue; } A++; ig += -X[j] * X[o] + W[j] * W[o] + Z[j] * Z[o]; dp += Math.abs(ex[j] - ex[o]); } if (!A) continue; const n = (ig - 2 * dp) / U; if (n > melhor) { melhor = n; eixo = e2 / 2; } }
  return eixo;
}
const neutro = () => ({ graus: 0, confianca: .05, candidatas: [[0, 1], [90, .5], [-90, .5], [180, .5]].map(([graus, nota]) => ({ graus, nota })) }), r2 = x => Math.round(x * 100) / 100;
/** @param {Float32Array} tri 9 números por triângulo */
async function detectar(tri) {
  const m = tri.length ? await medidas(tri) : null; if (!m || !m.every(l => l.every(Number.isFinite))) return neutro();
  const est = j => { const v = m.map(l => l[j]), me = v.reduce((a, b) => a + b, 0) / NG; return [me, Math.sqrt(v.reduce((a, b) => a + (b - me) ** 2, 0) / NG)]; }, E = PESOS.map((_, j) => est(j));
  if (Math.max(...m.map(l => l[5])) < 1e-3 || Math.max(...[2, 3, 4, 5].map(j => E[j][1])) < 1e-6) return neutro();
  const z = m.map(l => l.map((x, j) => (x - E[j][0]) / (E[j][1] + .06 * Math.abs(E[j][0]) + 1e-9))), sp = PESOS.reduce((a, b) => a + b, 0) + PESO_COSTAS;
  const nota = z.map((l, g) => (l.reduce((a, x, j) => a + x * PESOS[j], 0) + PESO_COSTAS * (l[5] - z[(g + NG / 2) % NG][5])) / sp + ZERO * Math.exp(-((dif(g * PASSO, 0) / 25) ** 2)));
  const a = [1 / 0, 1 / 0, 1 / 0], b = [-1 / 0, -1 / 0, -1 / 0]; for (let i = 0; i < tri.length; i++) { const j = i % 3; if (tri[i] < a[j]) a[j] = tri[i]; if (tri[i] > b[j]) b[j] = tri[i]; } const lado = b.map((x, j) => x - a[j]), deitada = lado[2] < .8 * Math.max(lado[0], lado[1]);
  let par = 0, reto = 0; for (let i = 0, n = tri.length / 9, p = Math.max(1, Math.floor(n / 2e5)); i < n; i += p) { const o = i * 9, x = [0, 1, 2].map(j => tri[o + 3 + j] - tri[o + j]), y = [0, 1, 2].map(j => tri[o + 6 + j] - tri[o + j]), n0 = x[1] * y[2] - x[2] * y[1], n1 = x[2] * y[0] - x[0] * y[2], n2 = x[0] * y[1] - x[1] * y[0], A = Math.hypot(n0, n1, n2); if (Math.abs(n2) < .3 * A) { par += A; if (Math.max(Math.abs(n0), Math.abs(n1)) > .97 * A) reto += A; } }
  const livre = nota.map((_, g) => !(par > 0 && reto > .7 * par) || g % 9 === 0), picos = []; while (picos.length < 4 && livre.some(Boolean)) { let i = -1; nota.forEach((x, g) => { if (livre[g] && (i < 0 || x > nota[i])) i = g; }); picos.push(i); nota.forEach((_, g) => { if (dif(g * PASSO, i * PASSO) < 45) livre[g] = false; }); }
  let conf = 1 / (1 + Math.exp(-((nota[picos[0]] - nota[picos[1]]) - .75) / .25)); if (deitada) conf *= .5; const mn = Math.min(...nota), fx = Math.max(Math.max(...nota) - mn, 1e-9), gr = picos.map(i => i * PASSO <= 180 ? i * PASSO : i * PASSO - 360);
  return { graus: gr[0], confianca: r2(Math.max(.05, Math.min(.95, conf))), candidatas: picos.map((i, j) => ({ graus: gr[j], nota: r2((nota[i] - mn) / fx) })) };
}
raiz.CinemaFrente = { detectar };
})(self);
