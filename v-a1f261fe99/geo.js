// PrintOS Cinema: geometria das peças. Módulo ES puro, sem DOM (roda no Node).
// mm, Z para cima. Matrizes 4x4 em lista de 16, por linhas.

// ---------- matrizes ----------
export const IDENTIDADE = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

export function mult(a, b) {
  const r = new Array(16);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++)
    r[i * 4 + j] = a[i * 4] * b[j] + a[i * 4 + 1] * b[4 + j] + a[i * 4 + 2] * b[8 + j] + a[i * 4 + 3] * b[12 + j];
  return r;
}

export function inversa(m) {
  const [a, b, c, x, d, e, f, y, g, h, i, z] = m;
  const A = e * i - f * h, B = f * g - d * i, C = d * h - e * g, det = a * A + b * B + c * C;
  if (!det) throw new Error('Matriz sem inversa');
  const k = 1 / det;
  const r = [A * k, (c * h - b * i) * k, (b * f - c * e) * k, 0, B * k, (a * i - c * g) * k, (c * d - a * f) * k, 0,
    C * k, (b * g - a * h) * k, (a * e - b * d) * k, 0, 0, 0, 0, 1];
  for (let l = 0; l < 3; l++) r[l * 4 + 3] = -(r[l * 4] * x + r[l * 4 + 1] * y + r[l * 4 + 2] * z);
  return r;
}

export const aplicar = (m, p) => [
  m[0] * p[0] + m[1] * p[1] + m[2] * p[2] + m[3],
  m[4] * p[0] + m[5] * p[1] + m[6] * p[2] + m[7],
  m[8] * p[0] + m[9] * p[1] + m[10] * p[2] + m[11]];

/** Gira uma direção (sem translação) e normaliza. */
export const girar = (m, n) => unit([
  m[0] * n[0] + m[1] * n[1] + m[2] * n[2],
  m[4] * n[0] + m[5] * n[1] + m[6] * n[2],
  m[8] * n[0] + m[9] * n[1] + m[10] * n[2]]);

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const mais = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
function unit(v) { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }

/** Base (u, v) do plano de normal n, com u x v = n. */
function base(n) {
  const a = Math.abs(n[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
  const u = unit(mais(a, n, -dot(a, n)));
  return [u, cruz(n, u)];
}

// ---------- leitura ----------
export function lerSTL(buf) {
  if (ArrayBuffer.isView(buf)) buf = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  const dv = new DataView(buf);
  const n = buf.byteLength >= 84 ? dv.getUint32(80, true) : 0;
  const inicio = new TextDecoder().decode(new Uint8Array(buf, 0, Math.min(400, buf.byteLength)));
  const ascii = /^\s*solid/.test(inicio) && /facet/.test(inicio) && 84 + n * 50 !== buf.byteLength;
  if (!ascii) {
    const q = Math.min(n, Math.max(0, Math.floor((buf.byteLength - 84) / 50)));
    if (!q) throw new Error('STL vazio ou danificado');
    const out = new Float32Array(q * 9);
    for (let i = 0, o = 96, k = 0; i < q; i++, o += 14)
      for (let j = 0; j < 9; j++, o += 4) out[k++] = dv.getFloat32(o, true);
    return out;
  }
  const nums = [], re = /vertex\s+(\S+)\s+(\S+)\s+(\S+)/g, txt = new TextDecoder().decode(buf);
  for (let m; (m = re.exec(txt));) nums.push(+m[1], +m[2], +m[3]);
  if (nums.length < 9) throw new Error('STL vazio ou danificado');
  return new Float32Array(nums.slice(0, nums.length - nums.length % 9));
}

// Cores que vieram no arquivo: paleta no cabeçalho do STL e índice (0 = nenhuma) no fim de cada triângulo.
export function lerCores(buf) {
  if (ArrayBuffer.isView(buf)) buf = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  const dv = new DataView(buf);
  if (buf.byteLength < 84 || dv.getUint8(14) !== 0 || dv.getUint8(15) !== 67) return null;
  const k = Math.min(21, dv.getUint8(16)), pal = [], n = Math.min(dv.getUint32(80, true), Math.floor((buf.byteLength - 84) / 50)), ci = new Uint8Array(n);
  for (let i = 0; i < k; i++) pal.push('#' + [0, 1, 2].map((j) => dv.getUint8(17 + i * 3 + j).toString(16).padStart(2, '0')).join('').toUpperCase());
  for (let i = 0, o = 132; i < n; i++, o += 50) { const c = dv.getUint16(o, true); ci[i] = c <= k ? c : 0; }
  return pal.length ? { pal, ci } : null;
}

// ---------- preparo ----------
const CELA = 1e-3, TOL_SOLDA = 1e-4;

function soldar(tris) {
  const nc = tris.length / 3;
  let cap = 1; while (cap < nc * 2) cap <<= 1;
  const tab = new Int32Array(cap).fill(-1), masc = cap - 1;
  const v = new Float32Array(tris.length), t = new Uint32Array(nc);
  let nv = 0;
  const hash = (x, y, z) => { let h = Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); return (h ^ (h >>> 13)) & masc; };
  const buscar = (cx, cy, cz, x, y, z) => {
    for (let h = hash(cx, cy, cz); tab[h] !== -1; h = (h + 1) & masc) {
      const o = tab[h] * 3;
      if (Math.abs(v[o] - x) <= TOL_SOLDA && Math.abs(v[o + 1] - y) <= TOL_SOLDA && Math.abs(v[o + 2] - z) <= TOL_SOLDA) return tab[h];
    }
    return -1;
  };
  const viz = (f) => (f < 0.1 ? -1 : f > 0.9 ? 1 : 0);
  for (let i = 0; i < nc; i++) {
    const x = tris[i * 3], y = tris[i * 3 + 1], z = tris[i * 3 + 2];
    const gx = x / CELA, gy = y / CELA, gz = z / CELA;
    const cx = Math.floor(gx), cy = Math.floor(gy), cz = Math.floor(gz);
    let id = buscar(cx, cy, cz, x, y, z);
    if (id < 0) {
      // perto da borda da cela, o par pode estar na cela ao lado
      const dx = viz(gx - cx), dy = viz(gy - cy), dz = viz(gz - cz);
      for (let k = 1; k < 8 && id < 0; k++) {
        if (((k & 1) && !dx) || ((k & 2) && !dy) || ((k & 4) && !dz)) continue;
        id = buscar(cx + (k & 1 ? dx : 0), cy + (k & 2 ? dy : 0), cz + (k & 4 ? dz : 0), x, y, z);
      }
    }
    if (id < 0) {
      id = nv++;
      v[id * 3] = x; v[id * 3 + 1] = y; v[id * 3 + 2] = z;
      let h = hash(cx, cy, cz); while (tab[h] !== -1) h = (h + 1) & masc;
      tab[h] = id;
    }
    t[i] = id;
  }
  return { v: v.slice(0, nv * 3), t };
}

function vizinhos(t, nv) {
  const nt = t.length / 3, viz = new Int32Array(t.length).fill(-1);
  let cap = 1; while (cap < t.length * 2) cap <<= 1;
  const masc = cap - 1;
  const passo = (dirigido) => {
    const chave = new Float64Array(cap).fill(-1), dono = new Int32Array(cap);
    const h0 = (a, b) => { let h = Math.imul(a, 0x9e3779b1) ^ Math.imul(b, 0x85ebca6b); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); return (h ^ (h >>> 14)) & masc; };
    for (let i = 0; i < nt; i++) {
      const o = i * 3;
      if (t[o] === t[o + 1] || t[o + 1] === t[o + 2] || t[o] === t[o + 2]) continue;
      for (let e = 0; e < 3; e++) {
        if (viz[o + e] >= 0) continue;
        let a = t[o + e], b = t[o + (e + 1) % 3];
        let pa = b, pb = a; // procura a aresta oposta
        if (!dirigido) { if (a > b) { const k = a; a = b; b = k; } pa = a; pb = b; }
        const k = pa * nv + pb;
        let h = h0(pa, pb), achou = false;
        for (; chave[h] !== -1; h = (h + 1) & masc)
          if (chave[h] === k && dono[h] >= 0) {
            const d = dono[h], td = (d / 3) | 0;
            if (td === i) continue;
            viz[o + e] = td; viz[d] = i; dono[h] = -1; achou = true; break;
          }
        if (achou) continue;
        const kk = a * nv + b;
        h = h0(a, b); while (chave[h] !== -1) h = (h + 1) & masc;
        chave[h] = kk; dono[h] = o + e;
      }
    }
  };
  passo(true);
  let soltas = 0; for (let i = 0; i < viz.length; i++) if (viz[i] < 0) soltas++;
  if (soltas) passo(false); // peças com triângulos virados ao contrário
  return viz;
}

function montarBVH(v, t) {
  const nt = t.length / 3, idx = new Uint32Array(nt), c = new Float32Array(nt * 3);
  const bb = new Float32Array(nt * 6);
  for (let i = 0; i < nt; i++) {
    idx[i] = i;
    for (let k = 0; k < 3; k++) {
      const a = v[t[i * 3] * 3 + k], b = v[t[i * 3 + 1] * 3 + k], d = v[t[i * 3 + 2] * 3 + k];
      const lo = Math.min(a, b, d), hi = Math.max(a, b, d);
      bb[i * 6 + k] = lo; bb[i * 6 + 3 + k] = hi; c[i * 3 + k] = (lo + hi) / 2;
    }
  }
  const max = Math.max(1, Math.ceil(nt / 2) * 2 + 1);
  const cx = new Float32Array(max * 6), ini = new Uint32Array(max), qtd = new Uint32Array(max), dir = new Uint32Array(max);
  let nn = 1; const pilha = [0, 0, nt];
  while (pilha.length) {
    const fim = pilha.pop(), de = pilha.pop(), no = pilha.pop();
    let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
    let a0 = Infinity, b0 = Infinity, c0 = Infinity, a1 = -Infinity, b1 = -Infinity, c1 = -Infinity;
    for (let i = de; i < fim; i++) {
      const o = idx[i] * 6, q = idx[i] * 3;
      if (bb[o] < x0) x0 = bb[o]; if (bb[o + 1] < y0) y0 = bb[o + 1]; if (bb[o + 2] < z0) z0 = bb[o + 2];
      if (bb[o + 3] > x1) x1 = bb[o + 3]; if (bb[o + 4] > y1) y1 = bb[o + 4]; if (bb[o + 5] > z1) z1 = bb[o + 5];
      const px = c[q], py = c[q + 1], pz = c[q + 2];
      if (px < a0) a0 = px; if (px > a1) a1 = px; if (py < b0) b0 = py; if (py > b1) b1 = py; if (pz < c0) c0 = pz; if (pz > c1) c1 = pz;
    }
    const n6 = no * 6; cx[n6] = x0; cx[n6 + 1] = y0; cx[n6 + 2] = z0; cx[n6 + 3] = x1; cx[n6 + 4] = y1; cx[n6 + 5] = z1;
    const q = fim - de, ex = a1 - a0, ey = b1 - b0, ez = c1 - c0;
    ini[no] = de;
    if (q <= 6) { qtd[no] = q; continue; }
    const k = ex >= ey && ex >= ez ? 0 : ey >= ez ? 1 : 2;
    const meio = k === 0 ? (a0 + a1) / 2 : k === 1 ? (b0 + b1) / 2 : (c0 + c1) / 2;
    let i = de, j = fim - 1;
    while (i <= j) {
      if (c[idx[i] * 3 + k] < meio) i++; else { const x = idx[i]; idx[i] = idx[j]; idx[j] = x; j--; }
    }
    // divisão muito torta deixa a árvore funda; cai para metade por contagem
    if (i - de < q * 0.02 || fim - i < q * 0.02) {
      const s = idx.subarray(de, fim); if (q < 4096) s.sort((a, b) => c[a * 3 + k] - c[b * 3 + k]);
      if (q < 4096 || i === de || i === fim) i = de + (q >> 1);
    }
    const e = nn; nn += 2; dir[no] = e;
    pilha.push(e, de, i, e + 1, i, fim);
  }
  return { idx, cx, ini, qtd, dir };
}

/** Prepara a malha para clique, faces e conectores. */
export function preparar(tris) {
  if (!tris || tris.length < 9) throw new Error('Peça sem triângulos');
  const { v, t } = soldar(tris), nt = t.length / 3;
  const n = new Float32Array(nt * 3), area = new Float32Array(nt), fino = new Uint8Array(nt);
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < v.length; i++) { const k = i % 3; if (v[i] < min[k]) min[k] = v[i]; if (v[i] > max[k]) max[k] = v[i]; }
  for (let i = 0; i < nt; i++) {
    const a = t[i * 3] * 3, b = t[i * 3 + 1] * 3, c = t[i * 3 + 2] * 3;
    const ux = v[b] - v[a], uy = v[b + 1] - v[a + 1], uz = v[b + 2] - v[a + 2];
    const wx = v[c] - v[a], wy = v[c + 1] - v[a + 1], wz = v[c + 2] - v[a + 2];
    const x = uy * wz - uz * wy, y = uz * wx - ux * wz, z = ux * wy - uy * wx, l = Math.sqrt(x * x + y * y + z * z);
    const m = Math.sqrt(Math.max(ux * ux + uy * uy + uz * uz, wx * wx + wy * wy + wz * wz, (ux - wx) ** 2 + (uy - wy) ** 2 + (uz - wz) ** 2));
    area[i] = l / 2;
    if (l > 0) { n[i * 3] = x / l; n[i * 3 + 1] = y / l; n[i * 3 + 2] = z / l; }
    if (l <= 0 || l / m < 1e-3) fino[i] = 1; // agulha: a normal não é confiável
  }
  const malha = { v, t, n, viz: vizinhos(t, v.length / 3), caixa: { min, max }, area, fino, tol: Math.max(0.01, Math.hypot(max[0] - min[0], max[1] - min[1], max[2] - min[2]) * 2e-5) };
  malha.bvh = montarBVH(v, t);
  malha.marca = new Int32Array(nt); malha.vez = 0;
  return malha;
}

/** Raio contra a malha, no espaço da peça. */
export function clicar(malha, origem, direcao) {
  const { v, t, n, bvh } = malha, [ox, oy, oz] = origem, d = unit(direcao), [dx, dy, dz] = d;
  const ix = 1 / (dx || 1e-30), iy = 1 / (dy || 1e-30), iz = 1 / (dz || 1e-30), b = bvh.cx;
  let melhor = Infinity, tri = -1; const pilha = [0];
  const entra = (no) => {
    const o = no * 6;
    const a1 = (b[o] - ox) * ix, a2 = (b[o + 3] - ox) * ix, b1 = (b[o + 1] - oy) * iy, b2 = (b[o + 4] - oy) * iy, c1 = (b[o + 2] - oz) * iz, c2 = (b[o + 5] - oz) * iz;
    const e = Math.max(Math.min(a1, a2), Math.min(b1, b2), Math.min(c1, c2)), s = Math.min(Math.max(a1, a2), Math.max(b1, b2), Math.max(c1, c2));
    return s < 0 || e > s + 1e-6 ? Infinity : e;
  };
  while (pilha.length) {
    const no = pilha.pop();
    if (entra(no) > melhor || entra(no) === Infinity) continue;
    if (!bvh.qtd[no]) {
      const e = bvh.dir[no], ea = entra(e), eb = entra(e + 1);
      if (ea < eb) pilha.push(e + 1, e); else pilha.push(e, e + 1);
      continue;
    }
    for (let i = bvh.ini[no], f = i + bvh.qtd[no]; i < f; i++) {
      const q = bvh.idx[i], A = t[q * 3] * 3, B = t[q * 3 + 1] * 3, C = t[q * 3 + 2] * 3;
      const e1x = v[B] - v[A], e1y = v[B + 1] - v[A + 1], e1z = v[B + 2] - v[A + 2], e2x = v[C] - v[A], e2y = v[C + 1] - v[A + 1], e2z = v[C + 2] - v[A + 2];
      const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz;
      if (Math.abs(det) < 1e-12) continue;
      const k = 1 / det, sx = ox - v[A], sy = oy - v[A + 1], sz = oz - v[A + 2], u = (sx * px + sy * py + sz * pz) * k;
      if (u < -1e-7 || u > 1 + 1e-7) continue;
      const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x, w = (dx * qx + dy * qy + dz * qz) * k;
      if (w < -1e-7 || u + w > 1 + 1e-7) continue;
      const dist = (e2x * qx + e2y * qy + e2z * qz) * k;
      if (dist > 1e-6 && dist < melhor) { melhor = dist; tri = q; }
    }
  }
  if (tri < 0) return null;
  return { tri, ponto: mais(origem, d, melhor), normal: [n[tri * 3], n[tri * 3 + 1], n[tri * 3 + 2]], dist: melhor };
}

// ---------- peças se atravessando ----------
const SEIS = [[1, .013, .021], [-1, -.013, -.021], [.017, 1, .011], [-.017, -1, -.011], [.019, .015, 1], [-.019, -.015, -1]];
/** Quanto o ponto está enterrado na malha, em mm (0 = fora). Só vale se todas as direções saem por dentro da casca. */
const ESFERA = Array.from({ length: 48 }, (_, i) => { const z = 1 - (2 * i + 1) / 48, r = Math.sqrt(1 - z * z), a = i * 2.399963; return [r * Math.cos(a), r * Math.sin(a), z]; });
export function fundura(malha, p, direcoes = SEIS) {
  const { min, max } = malha.caixa; let f = Infinity; for (let k = 0; k < 3; k++) if (p[k] <= min[k] || p[k] >= max[k]) return 0;
  for (const r of direcoes) { const h = clicar(malha, p, r); if (!h || h.normal[0] * r[0] + h.normal[1] * r[1] + h.normal[2] * r[2] <= 0) return 0; if (h.dist < f) f = h.dist; }
  return f;
}
/** Duas peças ocupando o mesmo lugar: null ou {fundo, ponto} (mundo). folga: quanto pode encostar sem ser colisão (encaixe justo). */
export function atravessa(malhaA, matA, malhaB, matB, { folga = .35, pontos = 500 } = {}) {
  let pior = null;
  for (const [X, mx, Y, my] of [[malhaA, matA, malhaB, matB], [malhaB, matB, malhaA, matA]]) {
    const m = mult(inversa(my), mx), { min, max } = Y.caixa, { v, t, area } = X, n = area.length; let total = 0, dentro = [];
    // só os triângulos que chegam na caixa da outra peça; os pontos se espalham pela área deles
    const V = new Float32Array(v.length); for (let i = 0; i < v.length; i += 3) { V[i] = m[0] * v[i] + m[1] * v[i + 1] + m[2] * v[i + 2] + m[3]; V[i + 1] = m[4] * v[i] + m[5] * v[i + 1] + m[6] * v[i + 2] + m[7]; V[i + 2] = m[8] * v[i] + m[9] * v[i + 1] + m[10] * v[i + 2] + m[11]; }
    for (let i = 0; i < n; i++) { const a = t[i * 3] * 3, b = t[i * 3 + 1] * 3, c = t[i * 3 + 2] * 3; let fora = false; for (let k = 0; k < 3 && !fora; k++) fora = Math.max(V[a + k], V[b + k], V[c + k]) < min[k] || Math.min(V[a + k], V[b + k], V[c + k]) > max[k]; if (!fora) { total += area[i]; dentro.push(i); } }
    if (!total) continue;
    let s = 12345, soma = 0, feitos = 0, achei = 0, aqui = []; const sorte = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff, alvo = pontos * 6;
    for (const i of dentro) {
      soma += area[i] / total * alvo; const a = t[i * 3] * 3, b = t[i * 3 + 1] * 3, c = t[i * 3 + 2] * 3;
      while (feitos < soma) {
        feitos++; let u = sorte(), w = sorte(); if (u + w > 1) { u = 1 - u; w = 1 - w; } const p = [0, 1, 2].map(k => V[a + k] + (V[b + k] - V[a + k]) * u + (V[c + k] - V[a + k]) * w);
        const f = fundura(Y, p); if (f > folga) { achei++; aqui.push([f, p]); }
      }
    }
    if (achei < 3) continue;
    // seis direções exageram na diagonal: os piores pontos são medidos de novo em 48
    for (const [, p] of aqui.sort((a, b) => b[0] - a[0]).slice(0, 24)) { const f = fundura(Y, p, ESFERA); if (f > folga && (!pior || f > pior.fundo)) pior = { fundo: f, ponto: aplicar(my, p) }; }
  }
  return pior;
}

// ---------- regiões planas ----------
const COS_PLANO = Math.cos(2 * Math.PI / 180);
const vert = (m, i) => [m.v[i * 3], m.v[i * 3 + 1], m.v[i * 3 + 2]];
const normalTri = (m, i) => [m.n[i * 3], m.n[i * 3 + 1], m.n[i * 3 + 2]];

function crescerDe(m, semente, limite = Infinity) {
  const { v, t, n, viz, marca, fino, area, tol } = m, vez = ++m.vez;
  const nx = n[semente * 3], ny = n[semente * 3 + 1], nz = n[semente * 3 + 2], s = t[semente * 3] * 3;
  const d0 = nx * v[s] + ny * v[s + 1] + nz * v[s + 2];
  const lista = [semente]; marca[semente] = vez;
  let sx = 0, sy = 0, sz = 0, sa = 0, cx = 0, cy = 0, cz = 0;
  for (let i = 0; i < lista.length && i < limite; i++) {
    const q = lista[i], ar = area[q], a = t[q * 3] * 3, b = t[q * 3 + 1] * 3, c = t[q * 3 + 2] * 3;
    if (!fino[q]) { sx += n[q * 3] * ar; sy += n[q * 3 + 1] * ar; sz += n[q * 3 + 2] * ar; }
    sa += ar; cx += ar * (v[a] + v[b] + v[c]) / 3; cy += ar * (v[a + 1] + v[b + 1] + v[c + 1]) / 3; cz += ar * (v[a + 2] + v[b + 2] + v[c + 2]) / 3;
    for (let e = 0; e < 3; e++) {
      const w = viz[q * 3 + e];
      if (w < 0 || marca[w] === vez) continue;
      if (!fino[w] && nx * n[w * 3] + ny * n[w * 3 + 1] + nz * n[w * 3 + 2] < COS_PLANO) continue;
      let ok = true;
      for (let k = 0; k < 3 && ok; k++) { const o = t[w * 3 + k] * 3; ok = Math.abs(nx * v[o] + ny * v[o + 1] + nz * v[o + 2] - d0) < tol; }
      if (!ok) continue;
      marca[w] = vez; lista.push(w);
    }
  }
  const nn = sa > 0 && (sx || sy || sz) ? unit([sx, sy, sz]) : [nx, ny, nz];
  const centro = sa > 0 ? [cx / sa, cy / sa, cz / sa] : vert(m, t[semente * 3]);
  return { tris: lista, n: nn, area: sa, centro, vez };
}

/** Região plana que contém o triângulo; recomeça do maior triângulo para o plano ficar firme. */
function regiaoPlana(m, tri) {
  if (m.fino[tri]) for (let e = 0; e < 3; e++) { const w = m.viz[tri * 3 + e]; if (w >= 0 && !m.fino[w]) { tri = w; break; } }
  const r = crescerDe(m, tri);
  let g = tri; for (const q of r.tris) if (m.area[q] > m.area[g] && !m.fino[q]) g = q;
  if (g === tri) return r;
  const r2 = crescerDe(m, g);
  return r2.tris.length >= r.tris.length ? r2 : crescerDe(m, tri);
}

/** Laços da borda da região (r.vez ainda marcado em m.marca). Cada laço é lista de vértices. */
function lacos(m, r) {
  const { t, viz, marca } = m, prox = new Map();
  for (const q of r.tris) for (let e = 0; e < 3; e++) {
    const w = viz[q * 3 + e]; if (w >= 0 && marca[w] === r.vez) continue;
    const a = t[q * 3 + e], b = t[q * 3 + (e + 1) % 3]; if (a === b) continue;
    const l = prox.get(a); if (l) l.push(b); else prox.set(a, [b]);
  }
  const [u, w] = base(r.n), out = [];
  const p2 = (i) => { const p = vert(m, i); return [dot(p, u), dot(p, w)]; };
  for (const [ini, l0] of prox) while (l0.length) {
    const laco = [ini]; let ant = ini, at = l0.pop(), n = 0;
    while (at !== ini && n++ < 1e6) {
      laco.push(at); const l = prox.get(at); if (!l || !l.length) break;
      let k = l.length - 1;
      if (l.length > 1) { // vértice compartilhado por dois laços: vira o mais à direita
        const A = p2(ant), B = p2(at), a0 = Math.atan2(B[1] - A[1], B[0] - A[0]); let melhor = Infinity;
        l.forEach((x, i) => { const X = p2(x); let g = Math.atan2(X[1] - B[1], X[0] - B[0]) - a0; while (g <= -Math.PI) g += 2 * Math.PI; while (g > Math.PI) g -= 2 * Math.PI; if (g < melhor) { melhor = g; k = i; } });
      }
      ant = at; at = l.splice(k, 1)[0];
    }
    if (laco.length < 3) continue;
    const pts = laco.map(p2); out.push({ verts: laco, pts, area: areaPoli(pts), fechado: at === ini });
  }
  out.sort((a, b) => b.area - a.area); // o de fora é anti-horário, área positiva
  return { fora: out[0] || null, dentro: out.slice(1).filter((l) => l.area < 0 && l.fechado), u, w, k: dot(r.centro, r.n) };
}

function areaPoli(p) { let s = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) s += (p[j][0] - p[0][0]) * (p[i][1] - p[0][1]) - (p[i][0] - p[0][0]) * (p[j][1] - p[0][1]); return s / 2; }
function centroPoli(p) {
  let s = 0, x = 0, y = 0; const [ox, oy] = p[0];
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const ax = p[j][0] - ox, ay = p[j][1] - oy, bx = p[i][0] - ox, by = p[i][1] - oy, k = ax * by - bx * ay;
    s += k; x += (ax + bx) * k; y += (ay + by) * k;
  }
  return Math.abs(s) < 1e-12 ? [ox, oy] : [ox + x / (3 * s), oy + y / (3 * s)];
}

function casco(pts) {
  const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]), h = [];
  const vira = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  for (const meia of [p, p.slice().reverse()]) {
    const base0 = h.length;
    for (const q of meia) { while (h.length >= base0 + 2 && vira(h[h.length - 2], h[h.length - 1], q) <= 0) h.pop(); h.push(q); }
    h.pop();
  }
  // tira pontos repetidos e os que estão no meio de uma reta
  for (let mudou = true; mudou && h.length > 3;) {
    mudou = false;
    for (let i = 0; i < h.length && h.length > 3; i++) {
      const a = h[(i + h.length - 1) % h.length], b = h[i], c = h[(i + 1) % h.length], l = Math.hypot(c[0] - a[0], c[1] - a[1]);
      if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 2e-3 || Math.abs(vira(a, b, c)) / (l || 1) < 3e-4) { h.splice(i--, 1); mudou = true; }
    }
  }
  return h;
}

function circulo(p) {
  let mx = 0, my = 0; for (const q of p) { mx += q[0]; my += q[1]; } mx /= p.length; my /= p.length;
  let uu = 0, uv = 0, vv = 0, uz = 0, vz = 0, zz = 0;
  for (const q of p) { const a = q[0] - mx, b = q[1] - my, z = a * a + b * b; uu += a * a; uv += a * b; vv += b * b; uz += a * z; vz += b * z; zz += z; }
  const det = uu * vv - uv * uv; if (Math.abs(det) < 1e-12) return null;
  const a = (uz * vv - vz * uv) / det / 2, b = (vz * uu - uz * uv) / det / 2, r = Math.sqrt(a * a + b * b + zz / p.length);
  let erro = 0; const ang = [];
  for (const q of p) { const dx = q[0] - mx - a, dy = q[1] - my - b; erro = Math.max(erro, Math.abs(Math.hypot(dx, dy) - r)); ang.push(Math.atan2(dy, dx)); }
  ang.sort((x, y) => x - y); let vao = ang[0] + 2 * Math.PI - ang[ang.length - 1];
  for (let i = 1; i < ang.length; i++) vao = Math.max(vao, ang[i] - ang[i - 1]);
  return { c: [mx + a, my + b], r, erro, vao };
}

function retangulo(h) {
  let m = null;
  for (let i = 0; i < h.length; i++) {
    const a = h[i], b = h[(i + 1) % h.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1e-6) continue;
    const x = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const q of h) { const s = q[0] * x[0] + q[1] * x[1], r = -q[0] * x[1] + q[1] * x[0]; x0 = Math.min(x0, s); x1 = Math.max(x1, s); y0 = Math.min(y0, r); y1 = Math.max(y1, r); }
    const w = x1 - x0, z = y1 - y0; if (m && w * z >= m.area - 1e-9) continue;
    const s = (x0 + x1) / 2, r = (y0 + y1) / 2, c = [s * x[0] - r * x[1], s * x[1] + r * x[0]];
    m = w >= z ? { area: w * z, c, comp: w, larg: z, dir: x } : { area: w * z, c, comp: z, larg: w, dir: [-x[1], x[0]] };
  }
  return m;
}

function incidentes(m) {
  if (m.inc) return m.inc;
  const nv = m.v.length / 3, ini = new Uint32Array(nv + 1), { t } = m;
  for (let i = 0; i < t.length; i++) ini[t[i] + 1]++;
  for (let i = 0; i < nv; i++) ini[i + 1] += ini[i];
  const pos = ini.slice(), l = new Uint32Array(t.length);
  for (let i = 0; i < t.length; i++) l[pos[t[i]]++] = (i / 3) | 0;
  return (m.inc = { ini, l });
}

const RETA = 0.27; // parede com até 15 graus de saída ainda é parede reta

function conectorDoLaco(m, r, L, laco) {
  const h0 = casco(laco.pts); if (h0.length < 3) return null;
  const cheio = Math.abs(laco.area) / (areaPoli(h0) || 1); if (cheio < 0.8) return null; // letras, logotipos
  const c0 = centroPoli(h0); let R = 0; for (const p of h0) R = Math.max(R, Math.hypot(p[0] - c0[0], p[1] - c0[1]));
  if (R < 0.4) return null;
  const { v, t, n, viz } = m, inc = incidentes(m), N = r.n, lim = R * 1.02 + 0.02, visto = new Set(), fila = [];
  const alt = (i) => v[i * 3] * N[0] + v[i * 3 + 1] * N[1] + v[i * 3 + 2] * N[2] - L.k;
  const p2 = (i) => [v[i * 3] * L.u[0] + v[i * 3 + 1] * L.u[1] + v[i * 3 + 2] * L.u[2], v[i * 3] * L.w[0] + v[i * 3 + 1] * L.w[1] + v[i * 3 + 2] * L.w[2]];
  // a parede tem de ficar na sombra do laço; senão entra parede de furo vizinho que cruza este
  const lados = h0.map((a, i) => { const b = h0[(i + 1) % h0.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / l, (a[0] - b[0]) / l, (a[0] * (b[1] - a[1]) + a[1] * (a[0] - b[0])) / l + 0.05]; });
  let justo = true;
  const dentro = (q) => {
    for (let k = 0; k < 3; k++) {
      const p = p2(t[q * 3 + k]); if (Math.hypot(p[0] - c0[0], p[1] - c0[1]) > lim) return false;
      if (justo) for (const e of lados) if (p[0] * e[0] + p[1] * e[1] > e[2]) return false;
    }
    return true;
  };
  const por = (q, x, y, z) => {
    if (q < 0 || visto.has(q) || m.marca[q] === r.vez) return; visto.add(q);
    const a = n[q * 3], b = n[q * 3 + 1], c = n[q * 3 + 2];
    // fundo, topo ou degrau encontram a parede em quina; boca arredondada continua lisa
    if (!m.fino[q] && Math.abs(a * N[0] + b * N[1] + c * N[2]) > 0.95 && a * x + b * y + c * z < 0.85) return;
    if (dentro(q)) fila.push(q);
  };
  const semear = () => { visto.clear(); for (const a of laco.verts) for (let i = inc.ini[a]; i < inc.ini[a + 1]; i++) por(inc.l[i], N[0], N[1], N[2]); };
  semear(); if (!fila.length) { justo = false; semear(); } // parede que abre para dentro (rabo de andorinha)
  if (!fila.length) return null;
  // o primeiro anel diz se a parede sobe (pino) ou desce (furo)
  let soma = 0; for (const q of fila) for (let k = 0; k < 3; k++) soma += alt(t[q * 3 + k]);
  const sobe = soma > 0, reta = new Set(), toda = new Set();
  for (let i = 0; i < fila.length && i < 200000; i++) {
    const q = fila[i], lado = Math.abs(n[q * 3] * N[0] + n[q * 3 + 1] * N[1] + n[q * 3 + 2] * N[2]) < RETA && !m.fino[q];
    let ok = true; for (let k = 0; k < 3; k++) { const a = alt(t[q * 3 + k]); if (sobe ? a < -0.05 : a > 0.05) ok = false; }
    if (!ok) continue;
    for (let k = 0; k < 3; k++) { toda.add(t[q * 3 + k]); if (lado) reta.add(t[q * 3 + k]); }
    const g = m.fino[q] ? 0 : 1; for (let e = 0; e < 3; e++) por(viz[q * 3 + e], n[q * 3] * g, n[q * 3 + 1] * g, n[q * 3 + 2] * g);
  }
  const usa = reta.size >= 6 ? reta : toda; let h = 0; for (const i of usa) h = Math.max(h, Math.abs(alt(i)));
  if (h < 0.2) return null; // só um relevo raso
  const corpo = casco([...usa].map(p2)); if (corpo.length < 3) return null;
  const c = circulo(corpo), ret = retangulo(corpo), ar = areaPoli(corpo);
  let id = Infinity; for (const a of laco.verts) if (a < id) id = a;
  const no3 = (p) => { const k = L.k; return [0, 1, 2].map((i) => p[0] * L.u[i] + p[1] * L.w[i] + k * N[i]); };
  const out = { id: 'c' + id, forma: '', p: null, n: N.slice(), d: 0, h, passante: false, regular: false };
  const oblongo = ret.area - (1 - Math.PI / 4) * ret.larg * ret.larg;
  if (c && c.erro < c.r * 0.03 + 0.01 && corpo.length >= 6 && c.vao < 1.2) {
    out.forma = sobe ? 'pino' : 'furo'; out.p = no3(c.c); out.d = 2 * c.r;
    out.regular = corpo.length >= 8 && reta.size >= 6; if (corpo.length === 6) { out.lados = 6; }
  } else if (ar / ret.area > 0.9 || (ret.comp > ret.larg * 1.05 && Math.abs(ar / oblongo - 1) < 0.04)) {
    out.forma = sobe ? 'lingueta' : 'rasgo'; out.p = no3(ret.c); out.larg = ret.larg; out.comp = ret.comp; out.d = ret.larg;
    out.eixo = unit([0, 1, 2].map((i) => ret.dir[0] * L.u[i] + ret.dir[1] * L.w[i])); out.regular = reta.size >= 6;
  } else {
    out.forma = sobe ? 'pino' : 'furo'; out.p = no3(centroPoli(corpo)); out.d = 2 * Math.sqrt(ar / Math.PI);
  }
  if (!sobe) { const b = clicar(m, mais(out.p, N, 1e-3), N.map((x) => -x)); out.passante = !b || b.dist > h * 1.6 + 0.6; }
  out._paredes = visto; out._eixo = no3(c0); out._lim = lim;
  return out;
}

const publico = (c) => { const { _paredes, _eixo, _lim, ...r } = c; return r; };

function conectoresDaRegiao(m, r, L) {
  const out = [];
  for (const l of L.dentro) { const c = conectorDoLaco(m, r, L, l); if (c) out.push(c); }
  return out;
}

/** Varre a peça uma vez: furos, pinos, rasgos e linguetas em faces planas. */
function varrer(m) {
  if (m._con) return m._con;
  const nt = m.t.length / 3, feito = new Uint8Array(nt), baldes = Array.from({ length: 24 }, () => []);
  for (let i = 0; i < nt; i++) if (!m.fino[i]) baldes[Math.max(0, Math.min(23, 11 - Math.round(Math.log2(m.area[i] + 1e-9))))].push(i);
  const lista = [];
  for (const b of baldes) for (const q of b) {
    if (feito[q]) continue;
    const r = crescerDe(m, q); let novos = 0;
    for (const x of r.tris) if (!feito[x]) { feito[x] = 1; novos++; }
    if (r.area < 1.5 || r.tris.length < 6 || novos < r.tris.length * 0.5) continue;
    const L = lacos(m, r); if (!L.dentro.length) continue;
    for (const c of conectoresDaRegiao(m, r, L)) if (!lista.some((o) => o.id === c.id && o.forma === c.forma && dot(o.n, c.n) > 0.9)) { c._tri = r.tris[0]; c._areaMae = r.area; lista.push(c); }
  }
  return (m._con = lista);
}

export function conectores(malha) { return varrer(malha).map(({ _tri, _areaMae, ...c }) => publico(c)); }

/** Largura de uma região medida para longe de uma aresta. */
function larguraAlem(m, r, a, dir) {
  let mx = 0; for (const q of r.tris) for (let k = 0; k < 3; k++) mx = Math.max(mx, Math.abs(dot(mais(vert(m, m.t[q * 3 + k]), a, -1), dir)));
  return mx;
}

/** Curva = quase toda a borda continua lisa em facetas de tamanho parecido. */
function ehCurva(m, r) {
  const { t, viz, marca } = m, borda = []; let total = 0;
  for (const q of r.tris) for (let e = 0; e < 3; e++) {
    const w = viz[q * 3 + e]; if (w >= 0 && marca[w] === r.vez) continue;
    const a = vert(m, t[q * 3 + e]), b = vert(m, t[q * 3 + (e + 1) % 3]), l = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    total += l; if (w >= 0 && !m.fino[w] && dot(normalTri(m, w), r.n) > 0.85) borda.push({ w, a, b, l });
  }
  if (!total) return false;
  let liso = 0; for (const x of borda) liso += x.l; if (liso / total < 0.3) return false;
  borda.sort((x, y) => y.l - x.l); let visto = 0, curvo = 0; const cache = new Map();
  for (const x of borda.slice(0, 60)) {
    let g = cache.get(x.w); if (!g) { g = crescerDe(m, x.w, 4000); for (const q of g.tris) cache.set(q, g); }
    const ar = unit(mais(x.b, x.a, -1)), propria = larguraAlem(m, r, x.a, cruz(r.n, ar)), outra = larguraAlem(m, g, x.a, cruz(g.n, ar));
    visto += x.l; if (outra > propria * 0.35) curvo += x.l;
  }
  return (curvo / visto) * (liso / total) > 0.3;
}

/** Face clicada. `ponto` (opcional) é onde o clique bateu. */
export function face(malha, tri, ponto) {
  const m = malha, r = regiaoPlana(m, tri), L = lacos(m, r);
  const con = conectoresDaRegiao(m, r, L);
  const meio = [0, 1, 2].map((k) => (m.v[m.t[tri * 3] * 3 + k] + m.v[m.t[tri * 3 + 1] * 3 + k] + m.v[m.t[tri * 3 + 2] * 3 + k]) / 3);
  const curva = ehCurva(m, r), out = { tris: Uint32Array.from(r.tris), centro: ponto || meio, normal: r.n, area: r.area, raio: 0, plana: !curva, conectores: [], ponto: ponto || meio, tri };
  if (!curva) {
    const c = L.fora && L.fora.fechado ? centroPoli(L.fora.pts) : null;
    out.centro = c ? [0, 1, 2].map((i) => c[0] * L.u[i] + c[1] * L.w[i] + L.k * r.n[i]) : r.centro;
    out.conectores = con.map(publico);
    if (L.fora) {
      out.contorno = L.fora.verts.map((i) => vert(m, i));
      const h = casco(L.fora.pts), k = h.length >= 8 ? circulo(h) : null;
      if (k && k.erro < k.r * 0.03 + 0.01 && k.vao < 1.2 && Math.abs(L.fora.area) / areaPoli(h) > 0.97) out.redonda = 2 * k.r;
    }
  }
  for (const q of r.tris) for (let k = 0; k < 3; k++) { const p = vert(m, m.t[q * 3 + k]); out.raio = Math.max(out.raio, Math.hypot(p[0] - out.centro[0], p[1] - out.centro[1], p[2] - out.centro[2])); }
  return out;
}

/** Se o clique caiu dentro de um furo ou em cima de um pino, devolve esse conector e um triângulo da face em volta. */
export function conectorEm(malha, tri) {
  const lista = varrer(malha), r = regiaoPlana(malha, tri); let melhor = null;
  for (const c of lista) {
    // a face clicada precisa caber inteira na sombra do conector (topo do pino, fundo ou parede do furo)
    const cabe = () => r.tris.every((q) => [0, 1, 2].every((k) => { const d = mais(vert(malha, malha.t[q * 3 + k]), c._eixo, -1); return Math.hypot(...mais(d, c.n, -dot(d, c.n))) <= c._lim; }));
    const bate = (c._paredes.has(tri) || r.tris.some((q) => c._paredes.has(q))) && cabe();
    if (bate && malha.marca[c._tri] !== malha.vez && (!melhor || c.d < melhor.d)) melhor = c;
  }
  if (!melhor) return null;
  const { _tri, _areaMae, ...c } = melhor; return { conector: publico(c), tri: _tri };
}

// ---------- superfícies lisas e paredes ----------
/** Separa a peça em superfícies lisas (dá para apoiar, em qualquer direção) e paredes (curvas, laterais e bordas finas).
 *  Devolve {tipo: 1 lisa | 2 parede por triângulo, grupo: número do grupo por triângulo, grupos: [{tipo, area, tris}]}. */
export function superficies(m) {
  if (m._sup) return m._sup;
  const { t, viz, n, area, fino, marca, caixa: { min, max } } = m, nt = t.length / 3, tipo = new Uint8Array(nt), grupo = new Int32Array(nt).fill(-1), grupos = [];
  const diag = Math.hypot(max[0] - min[0], max[1] - min[1], max[2] - min[2]), minA = Math.max(4, diag * diag * .0015), minL = Math.max(.8, Math.min(3, diag * .025));
  const baldes = Array.from({ length: 24 }, () => []), visto = new Uint8Array(nt);
  for (let i = 0; i < nt; i++) if (!fino[i]) baldes[Math.max(0, Math.min(23, 11 - Math.round(Math.log2(area[i] + 1e-9))))].push(i);
  for (const b of baldes) for (const q of b) {
    if (visto[q]) continue;
    const r = crescerDe(m, q); let novos = 0; for (const x of r.tris) if (!visto[x]) { visto[x] = 1; novos++; }
    if (r.area < minA || novos < r.tris.length * .5) continue;
    let per = 0; for (const x of r.tris) for (let e = 0; e < 3; e++) { const w = viz[x * 3 + e]; if (w >= 0 && marca[w] === r.vez) continue; const a = vert(m, t[x * 3 + e]), c = vert(m, t[x * 3 + (e + 1) % 3]); per += Math.hypot(a[0] - c[0], a[1] - c[1], a[2] - c[2]); }
    if (2 * r.area / per < minL || ehCurva(m, r)) continue; // tira fina ou faceta de uma curva: é parede
    const g = grupos.push({ tipo: 1, area: 0, tris: [] }) - 1; for (const x of r.tris) if (!tipo[x]) { tipo[x] = 1; grupo[x] = g; grupos[g].tris.push(x); grupos[g].area += area[x]; }
  }
  const COS = Math.cos(35 * Math.PI / 180);
  for (let i = 0; i < nt; i++) {
    if (tipo[i]) continue;
    const g = grupos.push({ tipo: 2, area: 0, tris: [i] }) - 1, l = grupos[g].tris; tipo[i] = 2; grupo[i] = g;
    for (let k = 0; k < l.length; k++) { const q = l[k]; grupos[g].area += area[q]; for (let e = 0; e < 3; e++) { const w = viz[q * 3 + e]; if (w < 0 || tipo[w]) continue; if (!fino[w] && !fino[q] && n[q * 3] * n[w * 3] + n[q * 3 + 1] * n[w * 3 + 1] + n[q * 3 + 2] * n[w * 3 + 2] < COS) continue; tipo[w] = 2; grupo[w] = g; l.push(w); } }
  }
  return (m._sup = { tipo, grupo, grupos });
}

/** Face para encostar no ponto tocado de uma parede: vale o lugar exato do toque, com a direção média em volta dele. */
export function facePonto(m, tri, ponto) {
  const s = superficies(m), g = s.grupos[s.grupo[tri]], f = face(m, tri, ponto); if (s.tipo[tri] === 1 || f.plana && f.area > g.area * .6) return f;
  const base0 = normalTri(m, tri), R = 2.5, N = [0, 0, 0], perto = [];
  for (const q of g.tris) { let d = Infinity; for (let k = 0; k < 3; k++) { const p = vert(m, m.t[q * 3 + k]); d = Math.min(d, Math.hypot(p[0] - ponto[0], p[1] - ponto[1], p[2] - ponto[2])); } if (q !== tri && d > R) continue; const c = normalTri(m, q); if (dot(c, base0) < .5) continue; perto.push(q); for (let k = 0; k < 3; k++) N[k] += c[k] * m.area[q]; }
  const l = Math.hypot(...N); return { ...f, tris: Uint32Array.from(g.tris), centro: ponto, ponto, normal: l > 0 && !f.plana ? f.normal : l > 0 ? N.map((x) => x / l) : base0, plana: false, conectores: [], area: g.area, raio: Math.min(f.raio || R, 12), parede: true, contorno: undefined, redonda: undefined };
}

// ---------- palpite ----------
const IMAS = [3, 4, 5, 6, 8, 10, 12, 15, 20], PARAFUSOS = [[2, 2.6, 'M2'], [2.6, 2.95, 'M2,5'], [3.05, 3.6, 'M3'], [4.05, 4.7, 'M4'], [5.05, 5.8, 'M5'], [6.05, 6.8, 'M6'], [8.05, 9, 'M8']];
const br = (x) => String(Math.round(x * 10) / 10).replace('.', ',');

export function palpite(c) {
  const redondo = (c.forma === 'furo' || c.forma === 'pino') && c.regular !== false;
  if (c.forma === 'furo' && redondo && !c.passante && c.h >= 0.95 && c.h <= 5.55) {
    const d = IMAS.find((x) => c.d >= x - 0.02 && c.d <= x + 0.52);
    if (d && c.h <= d * 1.2) return { tipo: 'ima', porque: `Furo raso de ${br(c.d)} mm: cabe um ímã de ${d} mm`, d, h: Math.max(1, Math.floor(c.h * 2 + 0.1) / 2) };
  }
  if (c.forma === 'furo' && c.lados === 6) return { tipo: 'parafuso', porque: `Furo sextavado de ${br(c.d)} mm: lugar de porca` };
  if (c.forma === 'furo' && redondo && (c.passante || c.h > c.d * 1.5)) {
    const p = PARAFUSOS.find(([a, b]) => c.d >= a && c.d <= b);
    if (p) return { tipo: 'parafuso', porque: `Furo ${c.passante ? 'que atravessa a peça' : 'fundo'}, de ${br(c.d)} mm: parafuso ${p[2]}` };
  }
  const nome = { furo: 'Furo', pino: 'Pino', rasgo: 'Rasgo', lingueta: 'Lingueta' }[c.forma];
  return { tipo: 'encaixe', porque: c.larg ? `${nome} de ${br(c.larg)} x ${br(c.comp)} mm` : `${nome} de ${br(c.d)} mm` };
}

// ---------- encaixar ----------
const OPOSTO = { furo: 'pino', pino: 'furo', rasgo: 'lingueta', lingueta: 'rasgo' };

/** Peso do par: 0 não combina; macho e fêmea valem mais que furo com furo (ímã ou parafuso). */
function combina(a, b) {
  const med = (c) => (c.larg ? [c.larg, c.comp] : [c.d]);
  const A = med(a), B = med(b); if (A.length !== B.length) return 0;
  if (OPOSTO[a.forma] === b.forma) {
    const femea = a.forma === 'furo' || a.forma === 'rasgo' ? A : B, macho = femea === A ? B : A;
    return femea.every((f, i) => f - macho[i] > -0.12 && f - macho[i] < Math.max(0.8, f * 0.12)) ? 3 : 0;
  }
  if (a.forma === b.forma && (a.forma === 'furo' || a.forma === 'rasgo')) return A.every((x, i) => Math.abs(x - B[i]) < 0.35) ? 1 : 0;
  return 0;
}

const volta = (a) => { a %= 2 * Math.PI; return a > Math.PI ? a - 2 * Math.PI : a <= -Math.PI ? a + 2 * Math.PI : a; };
const gira2 = (p, a) => { const c = Math.cos(a), s = Math.sin(a); return [p[0] * c - p[1] * s, p[0] * s + p[1] * c]; };

function reamostrar(p, n) {
  const ac = [0]; for (let i = 0; i < p.length; i++) { const b = p[(i + 1) % p.length]; ac.push(ac[i] + Math.hypot(b[0] - p[i][0], b[1] - p[i][1])); }
  const out = []; for (let k = 0, i = 0; k < n; k++) { const s = ac[p.length] * k / n; while (ac[i + 1] < s) i++; const f = (s - ac[i]) / (ac[i + 1] - ac[i] || 1), b = p[(i + 1) % p.length]; out.push([p[i][0] + (b[0] - p[i][0]) * f, p[i][1] + (b[1] - p[i][1]) * f]); }
  return out;
}
const perimetro = (p) => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + Math.hypot(a[0] - b[0], a[1] - b[1]); }, 0);
function distPoli(q, p) {
  let m = Infinity;
  for (let i = 0; i < p.length; i++) {
    const a = p[i], b = p[(i + 1) % p.length], x = b[0] - a[0], y = b[1] - a[1], l = x * x + y * y, k = l ? Math.max(0, Math.min(1, ((q[0] - a[0]) * x + (q[1] - a[1]) * y) / l)) : 0;
    m = Math.min(m, (q[0] - a[0] - k * x) ** 2 + (q[1] - a[1] - k * y) ** 2);
  }
  return Math.sqrt(m);
}
/** Direção dominante das arestas retas, módulo 90 graus. null se for redonda. */
function direcaoReta(p) {
  let x = 0, y = 0, s = 0; for (let i = 0; i < p.length; i++) { const b = p[(i + 1) % p.length], dx = b[0] - p[i][0], dy = b[1] - p[i][1], l = Math.hypot(dx, dy), a = Math.atan2(dy, dx) * 4; x += l * Math.cos(a); y += l * Math.sin(a); s += l; }
  return Math.hypot(x, y) / (s || 1) > 0.35 ? Math.atan2(y, x) / 4 : null;
}

/**
 * Põe a faceB contra a faceA. matB (opcional) é a posição atual de B: entre giros
 * equivalentes, fica o mais perto de como a peça já está.
 */
export function encaixar({ malhaA, matA = IDENTIDADE, faceA, malhaB, matB = IDENTIDADE, faceB, giro = 0, folga = 0 }) {
  // clique em cima do pino ou no fundo do furo vale como clique na face em volta
  const direto = faceA.conectores.some((a) => faceB.conectores.some((b) => combina(a, b) === 3));
  const dono = (m, f) => { const e = m && !direto && f.tri !== undefined ? conectorEm(m, f.tri) : null; return e && e.conector.regular ? e : null; };
  const eA = dono(malhaA, faceA), eB = dono(malhaB, faceB), serve = (e, l) => e && l.some((c) => combina(c, e.conector) === 3);
  const juntos = eA && eB && combina(eA.conector, eB.conector) === 3;
  const fA = juntos || serve(eA, faceB.conectores) ? face(malhaA, eA.tri) : faceA, fB = juntos || serve(eB, faceA.conectores) ? face(malhaB, eB.tri) : faceB;

  const nA = girar(matA, fA.normal), cA = aplicar(matA, fA.centro), [ua, va] = base(nA);
  const nB = unit(fB.normal), cB = fB.centro, [ub, vb] = base(nB);
  const em2A = (p) => { const q = mais(aplicar(matA, p), cA, -1); return [dot(q, ua), dot(q, va)]; };
  const em2B = (p) => { const q = mais(p, cB, -1); return [dot(q, ub), -dot(q, vb)]; }; // espelhado: as faces se olham
  const P = girar(matB, ub), Q = girar(matB, vb), px = dot(P, ua) - dot(Q, va), py = dot(P, va) + dot(Q, ua);
  const atual = Math.hypot(px, py) < 1e-6 ? 0 : Math.atan2(py, px);

  const A = fA.conectores.map((c) => ({ c, p: em2A(c.p), e: c.eixo ? (() => { const g = girar(matA, c.eixo); return Math.atan2(dot(g, va), dot(g, ua)); })() : null }));
  const B = fB.conectores.map((c) => ({ c, p: em2B(c.p), e: c.eixo ? Math.atan2(-dot(c.eixo, vb), dot(c.eixo, ub)) : null }));
  const pares = []; for (let i = 0; i < A.length; i++) for (let j = 0; j < B.length; j++) { const w = combina(A[i].c, B[j].c); if (w) pares.push({ i, j, w }); }
  const TOL = 0.35;
  const avaliar = (ang, tr) => {
    const usaA = new Set(), usaB = new Set(), ok = []; let nota = 0, erro = 0;
    const cand = [];
    for (const r of pares) {
      const q = gira2(B[r.j].p, ang), d = Math.hypot(q[0] + tr[0] - A[r.i].p[0], q[1] + tr[1] - A[r.i].p[1]);
      if (d > TOL) continue;
      if (A[r.i].e !== null && B[r.j].e !== null && A[r.i].c.comp > A[r.i].c.larg * 1.02 && Math.abs(Math.sin(B[r.j].e + ang - A[r.i].e)) > 0.03) continue;
      cand.push({ ...r, d });
    }
    cand.sort((x, y) => y.w - x.w || x.d - y.d);
    for (const r of cand) { if (usaA.has(r.i) || usaB.has(r.j)) continue; usaA.add(r.i); usaB.add(r.j); ok.push(r); nota += r.w; erro += r.d; }
    // pino que bate em face lisa: não encosta de verdade
    const macho = (c) => c.forma === 'pino' || c.forma === 'lingueta';
    A.forEach((x, i) => { if (macho(x.c) && !usaA.has(i)) nota -= 1; }); B.forEach((x, j) => { if (macho(x.c) && !usaB.has(j)) nota -= 1; });
    return { ang, tr, ok, nota, erro };
  };
  const ajustar = (s) => { // mínimos quadrados sobre os pares casados
    if (!s.ok.length) return s;
    // macho e fêmea mandam; furo com furo só ajuda quando eles não bastam
    const firmes = s.ok.filter((r) => r.w === 3), guia = firmes.find((r) => A[r.i].e !== null && A[r.i].c.comp > A[r.i].c.larg * 1.02);
    const usa = firmes.length > 1 || guia ? firmes : s.ok, k = usa.length;
    let ax = 0, ay = 0, bx = 0, by = 0;
    for (const r of usa) { ax += A[r.i].p[0] / k; ay += A[r.i].p[1] / k; bx += B[r.j].p[0] / k; by += B[r.j].p[1] / k; }
    let ang = s.ang;
    if (k > 1) { let c = 0, z = 0; for (const r of usa) { const x = B[r.j].p[0] - bx, y = B[r.j].p[1] - by, X = A[r.i].p[0] - ax, Y = A[r.i].p[1] - ay; c += x * X + y * Y; z += x * Y - y * X; } if (Math.hypot(c, z) > 1e-6) ang = Math.atan2(z, c); }
    else if (guia) { const d = A[guia.i].e - B[guia.j].e; ang = d + Math.PI * Math.round((s.ang - d) / Math.PI); }
    const q = gira2([bx, by], ang); return avaliar(ang, [ax - q[0], ay - q[1]]);
  };

  const cA2 = fA.contorno ? fA.contorno.map(em2A) : null, cB2 = fB.contorno ? fB.contorno.map(em2B) : null;
  let giros = [atual]; // giros naturais quando os conectores não decidem
  let contornoIgual = false;
  if (cA2 && cB2) {
    const la = perimetro(cA2), lb = perimetro(cB2);
    if (Math.abs(la - lb) < 0.03 * la) { // mesmo contorno (peça cortada em duas): casa o desenho
      const a = reamostrar(cA2, 96), b = reamostrar(cB2, 96), notas = [];
      const custo = (g, pts) => { let s = 0; for (const q of pts) s += distPoli(gira2(q, g), a); return s / pts.length; };
      const b32 = b.filter((_, i) => i % 3 === 0);
      for (let i = 0; i < 180; i++) { const g = i * Math.PI / 90; notas.push([custo(g, b32), g]); }
      const topo = [];
      for (let i = 0; i < 180; i++) if (notas[i][0] <= notas[(i + 1) % 180][0] && notas[i][0] <= notas[(i + 179) % 180][0]) {
        let g = notas[i][1], passo = Math.PI / 180, f = custo2(g);
        while (passo > 1e-7) { const e = custo2(g - passo), d = custo2(g + passo); if (e < f) { g -= passo; f = e; } else if (d < f) { g += passo; f = d; } else passo /= 2; }
        topo.push([f, g]);
        if (topo.length > 24) break;
      }
      function custo2(g) { let s = 0; for (const q of b32) s += distPoli(gira2(q, g), cA2); return s / b32.length; }
      const min = Math.min(...topo.map((x) => x[0]));
      if (topo.length && min < 0.015 * la / Math.PI && !(faceA.redonda && faceB.redonda)) { giros = topo.filter((x) => x[0] < min + 0.002 * la / Math.PI).map((x) => x[1]); contornoIgual = true; }
    }
    if (!contornoIgual) { const a = direcaoReta(cA2), b = direcaoReta(cB2); if (a !== null && b !== null) giros = [0, 1, 2, 3].map((k) => a - b + k * Math.PI / 2); }
  }

  let melhor = null; const boas = [];
  const montar = (ang, tr, alt) => {
    const c = Math.cos(ang), s = Math.sin(ang), Ru = [0, 1, 2].map((i) => c * ua[i] + s * va[i]), Rv = [0, 1, 2].map((i) => s * ua[i] - c * va[i]);
    const R = [0, 1, 2].map((i) => [0, 1, 2].map((j) => Ru[i] * ub[j] + Rv[i] * vb[j] - nA[i] * nB[j]));
    const alvo = mais(mais(mais(cA, ua, tr[0]), va, tr[1]), nA, alt), T = [0, 1, 2].map((i) => alvo[i] - dot(R[i], cB));
    return [...R[0], T[0], ...R[1], T[1], ...R[2], T[2], 0, 0, 0, 1];
  };
  /** Pontos de B que entram no plástico de A abaixo da face: separa giros que só parecem iguais. */
  const batidas = (s) => {
    const M = montar(s.ang, s.tr, 0), I = mult(inversa(matA), M), { t, n, area } = malhaB, nt = t.length / 3, nL = fA.normal, dir = unit([0.123, 0.456, 0.879]);
    const pts = [];
    for (let i = 0; i < nt; i++) {
      if (area[i] < 1e-4) continue;
      const c = [0, 1, 2].map((e) => vert(malhaB, t[i * 3 + e]));
      // triângulo de CAD é comprido: olha o centro, perto das pontas e o meio das arestas
      for (const w of [[1 / 3, 1 / 3, 1 / 3], [0.94, 0.03, 0.03], [0.03, 0.94, 0.03], [0.03, 0.03, 0.94], [0.48, 0.48, 0.04], [0.04, 0.48, 0.48], [0.48, 0.04, 0.48]]) {
        const p = aplicar(I, [0, 1, 2].map((k) => c[0][k] * w[0] + c[1][k] * w[1] + c[2][k] * w[2] - n[i * 3 + k] * 0.03));
        if (dot(mais(p, fA.centro, -1), nL) < -0.05) pts.push(p);
      }
    }
    const passo = Math.max(1, pts.length / 1500); let q = 0;
    for (let k = 0; k < pts.length; k += passo) {
      let o = pts[Math.floor(k)], x = 0;
      for (let g = 0; g < 40; g++) { const h = clicar(malhaA, o, dir); if (!h) break; x ^= 1; o = mais(h.ponto, dir, 1e-4); }
      q += x;
    }
    return q;
  };
  const longe = (s) => Math.abs(volta(s.ang - atual));
  const propor = (ang, tr) => {
    let s = avaliar(ang, tr); if (!s.ok.length) return; s = ajustar(s); if (!s.ok.length) return;
    if (!boas.some((o) => Math.abs(volta(o.ang - s.ang)) < 1e-3 && Math.hypot(o.tr[0] - s.tr[0], o.tr[1] - s.tr[1]) < 0.02)) boas.push(s);
  };
  const base2 = pares.slice().sort((x, y) => y.w - x.w).slice(0, 400);
  let testes = 0;
  for (let x = 0; x < base2.length && testes < 6000; x++) for (let y = 0; y < base2.length && testes < 6000; y++) {
    const r = base2[x], s = base2[y]; if (r.i >= s.i || r.j === s.j) continue;
    const ax = A[s.i].p[0] - A[r.i].p[0], ay = A[s.i].p[1] - A[r.i].p[1], bx = B[s.j].p[0] - B[r.j].p[0], by = B[s.j].p[1] - B[r.j].p[1], da = Math.hypot(ax, ay), db = Math.hypot(bx, by);
    if (da < 0.5 || Math.abs(da - db) > TOL * 2) continue;
    testes++; const ang = Math.atan2(ay, ax) - Math.atan2(by, bx), q = gira2(B[r.j].p, ang); propor(ang, [A[r.i].p[0] - q[0], A[r.i].p[1] - q[1]]);
  }
  for (const r of base2.slice(0, 60)) { // um conector só: o giro vem do rasgo ou do contorno
    const gs = A[r.i].e !== null && B[r.j].e !== null ? [0, 1, 2, 3].map((k) => A[r.i].e - B[r.j].e + k * Math.PI / 2) : giros;
    for (const g of gs) { const q = gira2(B[r.j].p, g); propor(g, [A[r.i].p[0] - q[0], A[r.i].p[1] - q[1]]); }
  }
  const desloc = (s) => Math.hypot(s.tr[0], s.tr[1]);
  boas.sort((a, b) => b.nota - a.nota || b.ok.length - a.ok.length || (Math.abs(a.erro - b.erro) > 0.02 * a.ok.length ? a.erro - b.erro : 0) || (Math.abs(desloc(a) - desloc(b)) > 0.05 && a.ok.length < 2 ? desloc(a) - desloc(b) : longe(a) - longe(b)));
  if (boas.length && boas[0].nota > 0) {
    melhor = boas[0];
    const iguais = boas.filter((s) => s.nota === melhor.nota && s.ok.length === melhor.ok.length).slice(0, 6);
    if (iguais.length > 1 && malhaA && malhaB) { // empate: fica o giro que não bate, e entre esses o mais perto do atual
      let menor = Infinity; for (const s of iguais) { const b = batidas(s); if (b < menor) { menor = b; melhor = s; } }
    }
  }

  // pino solto (cavilha): a ponta redonda entra no furo clicado
  let fundo = 0, casados = [], qualidade = 0, alternativas = [];
  if (!melhor && fB.redonda && !B.length) {
    const alvo = em2A(fA.ponto || fA.centro), furos = A.filter((x) => x.c.forma === 'furo' && x.c.regular && x.c.d - fB.redonda > -0.12 && x.c.d - fB.redonda < Math.max(0.8, x.c.d * 0.12));
    furos.sort((x, y) => Math.hypot(x.p[0] - alvo[0], x.p[1] - alvo[1]) - Math.hypot(y.p[0] - alvo[0], y.p[1] - alvo[1]));
    if (furos[0]) { melhor = { ang: atual, tr: furos[0].p, ok: [], nota: 1 }; fundo = -furos[0].c.h; casados = [[furos[0].c.id, null]]; qualidade = 0.8; }
  }
  if (melhor && melhor.ok.length) {
    casados = melhor.ok.map((r) => [A[r.i].c.id, B[r.j].c.id]);
    qualidade = Math.min(1, melhor.ok.length / Math.max(1, Math.min(A.length, B.length))) * Math.max(0.3, 1 - melhor.erro / melhor.ok.length / TOL);
    // pino mais comprido que o furo cego: a face não chega a encostar
    for (const r of melhor.ok) { const a = A[r.i].c, b = B[r.j].c; if (r.w === 3) { const [f, p] = a.forma === 'furo' || a.forma === 'rasgo' ? [a, b] : [b, a]; if (!f.passante) fundo = Math.max(fundo, p.h - f.h); } }
    alternativas = boas.filter((s) => s.nota === melhor.nota && s.ok.length === melhor.ok.length).map((s) => Math.round(volta(s.ang - melhor.ang) * 18000 / Math.PI) / 100).filter((g) => Math.abs(g) > 0.05);
  } else if (!melhor) {
    const g = giros.slice().sort((a, b) => Math.abs(volta(a - atual)) - Math.abs(volta(b - atual)))[0];
    melhor = { ang: g, tr: [0, 0] }; qualidade = contornoIgual ? 0.6 : 0.3;
  }

  // giro extra em torno do centro dos conectores casados (ou do centro da face)
  let pivo = [melhor.tr[0], melhor.tr[1]];
  if (melhor.ok && melhor.ok.length) { pivo = [0, 0]; for (const r of melhor.ok) { pivo[0] += A[r.i].p[0] / melhor.ok.length; pivo[1] += A[r.i].p[1] / melhor.ok.length; } }
  const extra = giro * Math.PI / 180, ang = melhor.ang + extra, dt = gira2([melhor.tr[0] - pivo[0], melhor.tr[1] - pivo[1]], extra), tr = [pivo[0] + dt[0], pivo[1] + dt[1]];
  return { matriz: montar(ang, tr, folga + fundo), eixo: nA, casados, qualidade, afastado: fundo > 0.01 ? fundo : 0, alternativas };
}

// ---------- superfície redonda ----------
/** Autovetores de matriz simétrica 3x3 (Jacobi), do menor para o maior. */
function autovetores(a) {
  const m = a.map((l) => l.slice()), v = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  for (let r = 0; r < 24; r++) {
    let p = 0, q = 1; for (const [i, j] of [[0, 2], [1, 2]]) if (Math.abs(m[i][j]) > Math.abs(m[p][q])) { p = i; q = j; }
    if (Math.abs(m[p][q]) < 1e-14) break;
    const g = 0.5 * Math.atan2(2 * m[p][q], m[q][q] - m[p][p]), c = Math.cos(g), s = Math.sin(g);
    for (let k = 0; k < 3; k++) { const x = m[k][p], y = m[k][q]; m[k][p] = c * x - s * y; m[k][q] = s * x + c * y; }
    for (let k = 0; k < 3; k++) { const x = m[p][k], y = m[q][k]; m[p][k] = c * x - s * y; m[q][k] = s * x + c * y; }
    for (let k = 0; k < 3; k++) { const x = v[k][p], y = v[k][q]; v[k][p] = c * x - s * y; v[k][q] = s * x + c * y; }
  }
  return [0, 1, 2].map((i) => ({ x: m[i][i], v: unit([v[0][i], v[1][i], v[2][i]]) })).sort((x, y) => x.x - y.x);
}
function circuloMinimos(P) { // ajuste algébrico, com origem no centro de massa
  let mx = 0, my = 0; for (const p of P) { mx += p[0] / P.length; my += p[1] / P.length; }
  let uu = 0, vv = 0, uv = 0, a = 0, b = 0;
  for (const p of P) { const x = p[0] - mx, y = p[1] - my, z = x * x + y * y; uu += x * x; vv += y * y; uv += x * y; a += x * z; b += y * z; }
  const d = uu * vv - uv * uv; if (Math.abs(d) < 1e-9 * (uu + vv) ** 2) return null;
  const cx = (a * vv - b * uv) / (2 * d), cy = (b * uu - a * uv) / (2 * d);
  return { c: [cx + mx, cy + my], r: Math.sqrt(cx * cx + cy * cy + (uu + vv) / P.length) };
}

/**
 * Mede a superfície redonda clicada. Devolve null se não for parecida com um cilindro.
 * {eixo, centro (ponto do eixo na altura do clique), raio, fora (true = lado de fora), volta (graus cobertos), de, ate (extensão no eixo a partir do centro), aprox, tris}
 */
export function cilindro(malha, tri, ponto) {
  const m = malha, { t, n, viz, area, fino, caixa } = m, nT = (q) => normalTri(m, q);
  const P = ponto || [0, 1, 2].map((k) => (vert(m, t[tri * 3])[k] + vert(m, t[tri * 3 + 1])[k] + vert(m, t[tri * 3 + 2])[k]) / 3);
  const maior = Math.hypot(caixa.max[0] - caixa.min[0], caixa.max[1] - caixa.min[1], caixa.max[2] - caixa.min[2]);
  // vizinhança lisa, em ordem de proximidade; a normal não pode dobrar mais que 40 graus de um triângulo ao outro
  const ordem = [tri], visto = new Set(ordem);
  for (let i = 0; i < ordem.length && ordem.length < 3000; i++) for (let e = 0; e < 3; e++) {
    const w = viz[ordem[i] * 3 + e]; if (w < 0 || visto.has(w) || !fino[w] && !fino[ordem[i]] && dot(nT(w), nT(ordem[i])) < 0.766) continue;
    visto.add(w); ordem.push(w);
  }
  let melhor = null;
  for (const folga of [0.012, 0.09]) { // primeiro exato; depois aceita vaso levemente cônico ou barrigudo
    for (const k of [4, 8, 16, 40, 120, 400, 1500, 3000]) {
      const usa = ordem.slice(0, k).filter((q) => !fino[q]); if (usa.length < 3) continue;
      const C = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]; for (const q of usa) { const a = nT(q); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) C[i][j] += a[i] * a[j] * area[q]; }
      const av = autovetores(C), soma = av[0].x + av[1].x + av[2].x; if (av[1].x < soma * 1e-4 || av[0].x > av[1].x * 0.5) continue;
      const e = av[0].v, [u, w] = base(e), p2 = (p) => [dot(p, u), dot(p, w)];
      const vs = new Set(); for (const q of usa) if (Math.abs(dot(nT(q), e)) < 0.35) for (let i = 0; i < 3; i++) vs.add(t[q * 3 + i]);
      if (vs.size < 5) continue;
      const c = circuloMinimos([...vs].map((i) => p2(vert(m, i)))); if (!c || c.r > maior * 4 || c.r < 0.3) continue;
      // cresce só pelo que está mesmo nesse cilindro
      const tol = Math.max(0.03, c.r * folga), no = (i) => { const a = p2(vert(m, i)); return Math.abs(Math.hypot(a[0] - c.c[0], a[1] - c.c[1]) - c.r) < tol; };
      // a normal aponta para o eixo em toda a faceta; senão é uma face reta que só encosta no círculo pelas pontas
      const radial = (q) => { const a = p2(nT(q)); return [0, 1, 2].every((i) => { const p = p2(vert(m, t[q * 3 + i])), x = p[0] - c.c[0], y = p[1] - c.c[1]; return Math.abs(x * a[0] + y * a[1]) > 0.93 * Math.hypot(x, y) * Math.hypot(a[0], a[1]); }); };
      const bate = (q) => no(t[q * 3]) && no(t[q * 3 + 1]) && no(t[q * 3 + 2]) && (fino[q] || Math.abs(dot(nT(q), e)) < 0.35 && radial(q)); if (!bate(tri)) continue;
      const lista = [tri], ja = new Set(lista); let ar = 0;
      for (let i = 0; i < lista.length && i < 60000; i++) { ar += area[lista[i]]; for (let j = 0; j < 3; j++) { const x = viz[lista[i] * 3 + j]; if (x >= 0 && !ja.has(x) && bate(x)) { ja.add(x); lista.push(x); } } }
      if (melhor && ar <= melhor.ar * 1.02) continue;
      melhor = { ar, lista, e, u, w, p2, aprox: folga > 0.05 };
    }
    if (melhor) break;
  }
  if (!melhor) return null;
  { // bola ou vaso: a superfície continua lisa e inclinada para cima ou para baixo do anel medido
    const ja = new Set(melhor.lista); let foge = 0; for (const q of melhor.lista) for (let j = 0; j < 3; j++) { const x = viz[q * 3 + j]; if (x >= 0 && !ja.has(x) && !fino[x] && dot(nT(x), nT(q)) > 0.9 && Math.abs(dot(nT(x), melhor.e)) > 0.03) { foge++; break; } }
    if (foge > melhor.lista.length * 0.25) melhor.aprox = true;
  }
  const { lista, e, u, w, p2 } = melhor, vs = new Set(); for (const q of lista) for (let i = 0; i < 3; i++) vs.add(t[q * 3 + i]);
  const pts = [...vs].map((i) => vert(m, i)), c = circuloMinimos(pts.map(p2)); if (!c || c.r > maior * 4) return null;
  // chapa com chanfro: quase toda a área olha para um lado só
  const lados = new Map(); let soma = 0; for (const q of lista) { const a = nT(q), g = Math.round(Math.atan2(dot(a, w), dot(a, u)) * 60); soma += area[q]; lados.set(g, (lados.get(g) || 0) + area[q]); }
  if (Math.max(...lados.values()) > soma * 0.6) return null;
  const ang = lista.filter((q) => !fino[q]).map((q) => { const a = nT(q); return Math.atan2(dot(a, w), dot(a, u)); }).sort((x, y) => x - y);
  let vao = ang.length ? ang[0] + 2 * Math.PI - ang[ang.length - 1] : 7, passo = 0; for (let i = 1; i < ang.length; i++) { const d = ang[i] - ang[i - 1]; if (d > vao) { passo = vao; vao = d; } else if (d > passo) passo = d; }
  const volta = Math.min(360, (2 * Math.PI - vao + passo) * 180 / Math.PI); if (volta < 12) return null;
  const k = dot(P, e), centro = [0, 1, 2].map((i) => c.c[0] * u[i] + c.c[1] * w[i] + k * e[i]);
  let de = Infinity, ate = -Infinity; for (const p of pts) { const h = dot(p, e) - k; de = Math.min(de, h); ate = Math.max(ate, h); }
  const rad = mais(P, centro, -1), nc = nT(tri); return { eixo: e, centro, raio: c.r, fora: dot(rad, nc) > 0, volta, de, ate, aprox: melhor.aprox, tris: Uint32Array.from(lista) };
}

/**
 * Enrola uma peça reta em volta de um cilindro (prévia no navegador; o servidor faz igual).
 * `p` fica parado. lado "fora": a face de contato abraça o cilindro por fora; "dentro": encosta por dentro dele.
 */
export function curvar(tris, { eixo, p, n, raio, lado = 'fora', passo = 5 }) {
  const N = unit(n), e = unit(mais(eixo, N, -dot(eixo, N))), tg = cruz(e, N), lim = raio * passo * Math.PI / 180, fora = lado !== 'dentro', out = [];
  const pilha = []; for (let i = 0; i < tris.length; i += 9) pilha.push([[tris[i], tris[i + 1], tris[i + 2]], [tris[i + 3], tris[i + 4], tris[i + 5]], [tris[i + 6], tris[i + 7], tris[i + 8]]]);
  const s = (a) => (a[0] - p[0]) * tg[0] + (a[1] - p[1]) * tg[1] + (a[2] - p[2]) * tg[2];
  while (pilha.length && out.length < 9e6) {
    const T = pilha.pop(), l = [0, 1, 2].map((i) => Math.abs(s(T[i]) - s(T[(i + 1) % 3]))), i = l.indexOf(Math.max(...l));
    if (l[i] > lim) { const a = T[i], b = T[(i + 1) % 3], c = T[(i + 2) % 3], h = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]; pilha.push([a, h, c], [h, b, c]); continue; }
    for (const a of T) {
      const q = mais(a, p, -1), z = dot(q, e), g = dot(q, tg) / raio, alt = -dot(q, N), R = fora ? raio + alt : raio - alt, k = fora ? 1 : -1;
      for (let j = 0; j < 3; j++) out.push(p[j] + N[j] * raio * k + R * (-k * N[j] * Math.cos(g) + tg[j] * Math.sin(g)) + e[j] * z);
    }
  }
  return new Float32Array(out);
}
