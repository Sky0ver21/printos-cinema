// Dez trilhas comerciais, uma por clima. Compostas e tocadas por este código: sem gravação, sem amostra e sem melodia de ninguém.
// Mesma grade de estilos.js: 16 passos de 1/8 s por compasso (120 BPM). S.nivel vai de 0 (respiro) a 3 (tudo tocando) e S.vira marca o fim de frase.

/** Instrumentos a mais, feitos com as ferramentas de estilos.js. */
export function instrumentos({ R, gera, memo, ruido, hz, I }) {
  const PI2 = 2 * Math.PI, VOGAL = { a: [800, 1200, 2800], o: [450, 850, 2700], u: [330, 750, 2500], e: [480, 1850, 2600], i: [300, 2250, 3000] };
  const serra = (f, fase) => { let p = fase % 1; const d = f / R; return (k = 1) => { const q = d * k; p += q; if (p >= 1) p -= 1; let y = 2 * p - 1; if (p < q) { const t = p / q; y -= t + t - t * t - 1; } else if (p > 1 - q) { const t = (p - 1) / q; y -= t * t + t + t + 1; } return y; }; };
  return {
    // serras largas de pop e eletrônica: cinco vozes desafinadas com filtro que fecha
    serras: (m, d, { corte = 4000, env = .8, dec = 2, at = .005, abre = .009 } = {}) => memo(['ss', m, d, corte, env, dec, at, abre].join(), () => { const v = [-2, -1, 0, 1, 2].map(k => serra(hz(m) * (1 + abre * k * .5), .37 * (k + 3))); let a = 0, b = 0; return gera(d, t => { let x = 0; for (const o of v) x += o(); const g = 1 - Math.exp(-PI2 * Math.min(R * .2, corte * (1 + env * Math.exp(-t * 7))) / R); a += (x * .22 - a) * g; b += (a - b) * g; return b * Math.exp(-t * dec) * Math.min(1, t / at); }); }),
    // baixo com peso: quadrada suave mais o fundo limpo
    baixo: (m, d, sujo = 1.5, corte = 700) => memo(['bx', m, d, sujo, corte].join(), () => { const f = hz(m), o = serra(f, .2); let a = 0, b = 0; return gera(d, t => { const g = 1 - Math.exp(-PI2 * corte * (1 + 1.6 * Math.exp(-t * 14)) / R); a += (o() - a) * g; b += (a - b) * g; return (Math.tanh(b * sujo) * .55 + .6 * Math.sin(PI2 * f * t)) * Math.min(1, t * 400) * Math.min(1, (d - t) * 60) * Math.exp(-t * 1.2); }); }),
    // voz cantando uma vogal: serra passando por três ressonâncias da boca
    voz: (m, d, vog = 'a', coro = 1) => memo(['vz', m, d, vog, coro].join(), () => { const s = Array.from({ length: coro }, (_, k) => serra(hz(m) * (1 + .007 * (k - (coro - 1) / 2)), .29 * k)), F = VOGAL[vog].map((f, i) => { const r = Math.exp(-Math.PI * [90, 120, 190][i] / R); return { c: 2 * r * Math.cos(PI2 * f / R), r: r * r, g: (1 - r) * [1, .75, .35][i] * 6, a: 0, b: 0 }; }); return gera(d, t => { const vib = 1 + .006 * Math.sin(PI2 * 5.4 * t) * Math.min(1, t * 3) - .03 * Math.exp(-t * 40); let x = 0, y = 0; for (const o of s) x += o(vib); x /= Math.sqrt(coro); for (const q of F) { const z = q.g * x + q.c * q.a - q.r * q.b; q.b = q.a; q.a = z; y += z; } return Math.tanh(y * .8) * .7 * Math.min(1, t / .018) * Math.min(1, (d - t) / Math.min(.12, d * .4)); }); }),
    // naipe de metais: brilho que abre junto com o sopro
    metal: (m, d, forte = 1) => memo(['mt', m, d, forte].join(), () => { const s = [-.4, .1, .5].map((k, i) => serra(hz(m) * (1 + .006 * k), .31 * i)); let a = 0, b = 0; return gera(d, t => { const sopro = Math.min(1, t / .045), g = 1 - Math.exp(-PI2 * (500 + 3400 * forte * sopro * Math.exp(-t * 1.3)) / R); let x = 0; for (const o of s) x += o(1 - .025 * Math.exp(-t * 45)); a += (x * .33 - a) * g; b += (a - b) * g; return Math.tanh(b * 1.7) * .75 * sopro * Math.min(1, (d - t) / .07) * Math.exp(-t * .5); }); }),
    // cordas curtas (arco seco) e longas
    arco: (m, d, longa = 0) => memo(['ar', m, d, longa].join(), () => { const s = [-1, -.3, .4, 1].map((k, i) => serra(hz(m) * (1 + .005 * k), .23 * i)); let a = 0, b = 0; const c = longa ? 2300 : 3600, g = 1 - Math.exp(-PI2 * c / R); return gera(d, t => { let x = 0; for (const o of s) x += o(1 + .003 * Math.sin(PI2 * 5.2 * t)); a += (x * .25 - a) * g; b += (a - b) * g; return b * (longa ? Math.min(1, t / .18) * Math.min(1, (d - t) / .22) : Math.min(1, t / .008) * Math.exp(-t * 11)); }); }),
    // barras de madeira e de metal
    marimba: (m, d = .7) => memo(['mb', m, d].join(), () => { const f = hz(m); return gera(d, t => (Math.sin(PI2 * f * t) * Math.exp(-t * 6.5) + .32 * Math.sin(PI2 * f * 3.93 * t) * Math.exp(-t * 24) + .1 * Math.sin(PI2 * f * 9.2 * t) * Math.exp(-t * 60)) * Math.min(1, t * 900)); }),
    xilo: (m, d = .4) => memo(['xl', m, d].join(), () => { const f = hz(m); return gera(d, t => (Math.sin(PI2 * f * t) * Math.exp(-t * 11) + .45 * Math.sin(PI2 * f * 3 * t) * Math.exp(-t * 26) + .16 * Math.sin(PI2 * f * 6.1 * t) * Math.exp(-t * 55)) * Math.min(1, t * 1500)); }),
    caixinha: (m, d = 1.8) => memo(['cx', m, d].join(), () => { const f = hz(m); return gera(d, t => (Math.sin(PI2 * f * t) * Math.exp(-t * 2.6) + .28 * Math.sin(PI2 * f * 2.01 * t) * Math.exp(-t * 4.5) + .2 * Math.sin(PI2 * f * 5.4 * t) * Math.exp(-t * 16)) * .8 * Math.min(1, t * 700)); }),
    // sopro: flauta e assobio
    flauta: (m, d, ar = .1) => memo(['fl', m, d, ar].join(), () => { const f = hz(m), r = ruido(d, 0, .6, .4, .02); let p = 0; return gera(d, (t, i) => { p += PI2 * f * (1 + .006 * Math.sin(PI2 * 5.3 * t) * Math.min(1, t * 4) - .02 * Math.exp(-t * 30)) / R; return (Math.sin(p) + .22 * Math.sin(2 * p) + .07 * Math.sin(3 * p) + r[i] * ar * 2) * .75 * Math.min(1, t / .035) * Math.min(1, (d - t) / .06); }); }),
    // percussão
    tambor: (p = 58, d = .9) => memo(['tb', p, d].join(), () => { const r = ruido(.09, 50, .3, .35); return gera(d, (t, i) => Math.tanh(1.8 * (Math.sin(PI2 * (p * t + 1.5 * (1 - Math.exp(-t * 26)))) * Math.exp(-t * 5) + .35 * Math.sin(PI2 * p * 1.59 * t) * Math.exp(-t * 12) + (i < r.length ? r[i] * .9 : 0)))); }),
    soco: () => memo('so', () => gera(.36, t => Math.tanh(2.6 * Math.sin(PI2 * (49 * t + 3.4 * (1 - Math.exp(-t * 42)) + .7 * (1 - Math.exp(-t * 260)))) * Math.exp(-t * 7.5)))),
    estalo: () => memo('es', () => { const r = ruido(.12, 55, .75, .8); return gera(.12, (t, i) => r[i] * 1.5 + .4 * Math.sin(PI2 * 2100 * t) * Math.exp(-t * 90)); }),
    palmas: () => memo('pm', () => { const a = I.palma(), r = ruido(.42, 13, .45, .6); return gera(.42, (t, i) => (i < a.length ? a[i] : 0) + r[i] * .55); }),
    madeira: f => memo('md' + f, () => gera(.09, t => (Math.sin(PI2 * f * t) + .5 * Math.sin(PI2 * f * 1.52 * t)) * Math.exp(-t * 55))),
    conga: (f, ab = 0) => memo(['cg', f, ab].join(), () => gera(.3, t => Math.sin(PI2 * (f * t + .5 * (1 - Math.exp(-t * 50)))) * Math.exp(-t * (ab ? 30 : 13)) + (t < .006 ? .4 * (1 - t / .006) * Math.min(1, t * 900) : 0))),
    guizo: () => memo('gz', () => { const r = ruido(.14, 26, .92, 1, .003); return gera(.14, (t, i) => r[i] + .12 * Math.sin(PI2 * 6100 * t) * Math.exp(-t * 30)); }),
    estouro: () => memo('et', () => ruido(1.9, 2.4, .75, .9)),
    // sobe antes da virada: chiado que abre e nota que escorrega
    subida: d => memo('sb' + d, () => { const r = ruido(d, 0, .7, .8, .01); return gera(d, (t, i) => { const k = t / d; return r[i] * k ** 2.2 + .22 * Math.sin(PI2 * (220 * t + 330 * t * t / d)) * k ** 2; }); }),
    escorrega: (de, ate, d) => memo(['eg', de, ate, d].join(), () => { let p = 0; return gera(d, t => { const k = t / d; p += PI2 * hz(de + (ate - de) * k * k * (3 - 2 * k)) / R; return (Math.sin(p) + .15 * Math.sin(2 * p)) * .7 * Math.min(1, t * 50) * Math.min(1, (d - t) * 25); }); }),
  };
}

const P = .125;
/** Toca uma melodia: [passo, nota, duração em passos, força]. */
const canta = (nota, t, l, som, g, pan = 0, eco = 0) => { for (const [i, m, d = 2, v = 1] of l) { nota(som(m, d * P), t + i * P, g * v, pan); if (eco) { nota(som(m, d * P), t + (i + 3) * P, g * v * eco, .55); nota(som(m, d * P), t + (i + 6) * P, g * v * eco * .5, -.55); } } };
const acorde = (nota, t, ms, som, g, larg = .7, corre = 0) => ms.forEach((m, k) => nota(som(m), t + k * corre, g, (k / (ms.length - 1 || 1) - .5) * larg));
const fecha = (S, t, ms, som, g, corre = 0) => ms.forEach((m, k) => S.poe(som(m), t + k * corre, g, (k / (ms.length - 1 || 1) - .5) * .8));

export const COMERCIAIS = {
  aventura: { efeito: 1.1, sala: [1.15, .3], toca({ I, nivel: n, vira }, b, t, nota, bat) {
    const k = b % 4, r = [38, 34, 41, 36][k], c = [[62, 65, 69], [58, 62, 65], [60, 65, 69], [60, 64, 67]][k];
    for (let i = 0; i < 16; i++) { const forte = [0, 3, 6, 8, 11, 14].includes(i); nota(I.arco(forte ? r + 24 : c[i % 3], .3), t + i * P, (forte ? .5 : .24) * (n ? 1 : .7), i % 2 ? .35 : -.35); }
    acorde(nota, t, [r, r + 12, ...c], m => I.arco(m, 2.05, 1), n > 1 ? .26 : .17);
    if (n) { bat(n > 1 ? 'x..x..x.x..x..x.' : 'x.......x.......', I.tambor(52), .85, -.1); bat(vira ? '........o.o.xxxx' : '....o.....o...o.', I.tambor(88, .5), .5, .3); }
    if (n > 1) { bat('x.oox.oox.oox.oo', I.caixa(210, 30), .16, .15); nota(I.baixo(r, .7, 1.2, 400), t, .5); nota(I.baixo(r, .6, 1.2, 400), t + 1, .45); }
    const m = [[[0, 62, 3], [3, 69, 3], [6, 74, 6, 1.1], [12, 72, 2], [14, 69, 2]], [[0, 70, 6], [6, 74, 3], [9, 77, 3], [12, 74, 4]], [[0, 72, 3], [3, 77, 3], [6, 81, 6, 1.1], [12, 79, 2], [14, 77, 2]], [[0, 76, 8], [8, 72, 4], [12, 74, 4]]][k];
    canta(nota, t, m, (x, d) => I.metal(x, d + .06), n > 1 ? .4 : .27, -.12); if (n > 2) canta(nota, t, m, (x, d) => I.metal(x - 12, d + .06, .7), .3, .25); },
  final(S, t) { S.poe(S.I.tambor(46, 1.3), t, 1.2); S.poe(S.I.estouro(), t, .3); fecha(S, t, [26, 38, 50, 57, 62, 66, 69, 74], m => S.I.metal(m, .74), .3); fecha(S, t, [38, 57, 66], m => S.I.arco(m, 1.3, 1), .3); } },

  girly: { pulsa: .5, sala: [.7, .16], toca({ I, nivel: n, vira }, b, t, nota, bat) {
    const k = b % 4, r = [34, 36, 33, 38][k], c = [[62, 65, 70, 72], [60, 64, 67, 74], [60, 64, 67, 69], [62, 65, 69, 72]][k];
    for (const i of n ? [0, 3, 6, 8, 11, 14] : [0, 8]) acorde(nota, t + i * P, c, m => I.serras(m, n ? .3 : .9, { corte: n > 1 ? 5200 : 2600, dec: 4 }), n > 1 ? .21 : .16, 1.1);
    if (n) { bat('x...x...x...x...', I.soco(), .85); bat(vira ? '....x.......x.xx' : '....x.......x...', I.palmas(), .5); bat('..x...x...x...x.', I.prato(.12, 28), .22, .2); bat('o-o-o-o-o-o-o-o-', I.chocalho(), .16, -.35); }
    if (n > 1) for (const [i, d] of [[0, 2], [3, 2], [6, 2], [8, 2], [11, 2], [14, 1.6]]) nota(I.baixo(r, d * P, 1.6, 900), t + i * P, .5);
    const m = [[[0, 77, 2], [2, 77, 1], [3, 79, 2], [6, 81, 3], [10, 79, 2], [12, 77, 3]], [[0, 76, 2], [3, 79, 2], [6, 84, 4, 1.1], [12, 81, 2], [14, 79, 2]], [[0, 76, 2], [2, 76, 1], [3, 76, 2], [6, 79, 3], [10, 76, 2], [12, 72, 3]], [[0, 74, 2], [3, 77, 2], [6, 81, 6, 1.1], [13, 79, 1], [14, 81, 2]]][k];
    canta(nota, t, m, (x, d) => I.voz(x, d, ['a', 'e', 'o', 'a'][k], 2), n > 1 ? .34 : .28, 0, .28); if (n > 2) canta(nota, t, m, x => I.sino(x + 12, .7), .13, .4);
    if (k === 3 && n) [84, 86, 89, 93].forEach((x, i) => nota(I.sino(x, .6), t + 1.5 + i * P, .1, .5 - i * .3)); },
  troca(S, t) { [89, 93, 96].forEach((m, i) => S.poe(S.I.sino(m, .7), t + i * .05, .12, .4 - i * .4)); },
  final(S, t) { S.poe(S.I.soco(), t, 1); S.poe(S.I.palmas(), t, .5); S.poe(S.I.estouro(), t, .16); fecha(S, t, [41, 53, 60, 65, 69, 76], m => S.I.serras(m, 1.2, { dec: 4 }), .28); S.poe(S.I.voz(77, .7, 'a', 2), t, .3); } },

  fofa: { efeito: .4, sala: [.5, .14], toca({ I, nivel: n, vira }, b, t, nota, bat) {
    const k = b % 4, r = [48, 45, 53, 43][k], c = [[67, 72, 76, 72], [69, 72, 76, 72], [69, 72, 77, 72], [67, 71, 74, 71]][k];
    for (const [i, g, cima] of [[0, .3, 0], [4, .24, 0], [6, .17, 1], [10, .2, 1], [12, .26, 0], [14, .16, 1]]) (cima ? [...c].reverse() : c).forEach((m, q) => nota(I.corda(m, .55, .75, .985), t + i * P + q * .011, g, -.3 + q * .05));
    nota(I.corda(r - 12, .7, .3), t, .55); nota(I.corda(r - 5, .6, .3), t + 1, .45);
    if (n) { bat('x.......x.......', I.bumbo(62, 14, .25), .5); bat(vira ? '....x.....x.x.x.' : '....x.......x...', I.palma(), .3, .15); bat('x.o.x.o.x.o.x.o.', I.chocalho(), .13, .4); }
    if (n > 1) bat('..x..x....x..x..', I.madeira(1050), .13, -.45);
    const m = [[[0, 79, 1], [2, 76, 1], [3, 79, 1], [6, 84, 3], [10, 83, 1], [12, 79, 3]], [[0, 81, 1], [2, 79, 1], [3, 76, 1], [6, 72, 3], [10, 74, 1], [12, 76, 3]], [[0, 77, 1], [2, 77, 1], [3, 81, 1], [6, 84, 3], [10, 81, 1], [12, 77, 3]], [[0, 79, 1], [2, 81, 1], [3, 83, 1], [6, 86, 3], [10, 83, 1], [12, 79, 1], [14, 83, 1]]][k];
    canta(nota, t, m, x => I.xilo(x + 12, .5), .2, .3); if (n !== 1) canta(nota, t, m, (x, d) => I.flauta(x + 12, d * 1.15, .16), n > 1 ? .2 : .14, -.15); },
  final(S, t) { fecha(S, t, [48, 55, 60, 64, 67, 72], m => S.I.corda(m, 1.4, .6), .32, .02); S.poe(S.I.xilo(96, .6), t + .12, .22, .3); S.poe(S.I.palma(), t, .3); } },

  baby: { efeito: .2, sala: [1.3, .38], toca({ I, nivel: n }, b, t, nota) {
    // doze por oito, balanço de berço: doze partes por compasso no lugar de dezesseis
    const k = b % 4, u = 2 / 12, r = [53, 50, 46, 48][k], c = [[60, 65, 69], [57, 62, 65], [58, 62, 65], [55, 60, 64]][k];
    acorde(nota, Math.max(0, t - .1), [r, ...c], m => I.cama(m, 2.5), .2); [0, 1, 2, 1, 2, 1].forEach((q, i) => nota(I.caixinha([c[0], c[1], c[2]][q] + 12, 1.1), t + i * 2 * u + .006 * (i % 3), .13, i % 2 ? .35 : -.35));
    const m = [[[0, 81], [2, 79], [3, 77, .8], [6, 84], [9, 81]], [[0, 77], [2, 81], [3, 79, .8], [6, 77], [9, 74]], [[0, 74], [2, 77], [3, 82], [6, 81], [8, 79], [9, 77]], [[0, 79], [2, 77], [3, 76, .8], [6, 79], [9, 84]]][k];
    for (const [i, x, v = 1] of m) { nota(I.caixinha(x + 12, 2), t + i * u, .26 * v, .12); nota(I.caixinha(x + 12, 2), t + i * u + .5, .05 * v, -.6); if (n > 1) nota(I.flauta(x, .42, .2), t + i * u, .08, -.25); }
    nota(I.surdo(58, .4), t, .28); nota(I.surdo(58, .4), t + 6 * u, .2); if (n > 1) for (const i of [2, 5, 8, 11]) nota(I.chocalho(), t + i * u, .06, .45); },
  troca(S, t) { [89, 93].forEach((m, i) => S.poe(S.I.caixinha(m, 1.2), t + i * .08, .1)); },
  final(S, t) { fecha(S, t, [53, 60, 65, 69, 77, 84, 89], m => S.I.caixinha(m, 1.9), .2, .07); fecha(S, t - .1, [53, 60, 69], m => S.I.cama(m, 1.8), .2); } },

  treino: { pulsa: .75, efeito: 1.2, sala: [.45, .08], toca({ I, nivel: n, vira }, b, t, nota, bat) {
    const k = b % 4, r = [40, 40, 36, 38][k];
    if (n) { bat(vira ? 'x...x...x.x.xxxx' : 'x...x...x...x...', I.soco(), 1); bat('..x...x...x...x.', I.prato(.14, 22), .3, .15); bat('....x.......x...', I.palmas(), .5); }
    if (n !== 1) bat('xoxoxoxoxoxoxoxo', I.prato(.03, 120), .13, -.3); if (vira) nota(I.subida(1), t + 1, .3);
    for (let i = 0; i < 16; i++) if (i % 4) nota(I.baixo(r - 12 + (i % 8 === 7 ? 12 : 0), .115, 4, n > 1 ? 1500 : 600), t + i * P, .55);
    const m = [[76, 76, 79, 76, 74, 76, 71, 74, 76], [76, 76, 79, 76, 74, 76, 79, 81, 83], [72, 72, 76, 72, 71, 72, 67, 71, 72], [74, 74, 78, 74, 72, 74, 74, 78, 81]][k].map((x, q) => [[0, 2, 3, 5, 6, 8, 10, 11, 13][q], x, q === 8 ? 2 : 1]);
    canta(nota, t, m, (x, d) => I.serras(x, d * P / P * 1.1, { corte: n > 2 ? 7000 : 3000, env: 1, dec: 5, abre: .016 }), n > 1 ? .5 : .34); if (n > 2) canta(nota, t, m, (x, d) => I.serras(x - 12, d * 1.1, { corte: 2600, dec: 5, abre: .012 }), .3);
    if (n > 1) for (const i of [6, 14]) nota(I.voz([64, 64, 60, 62][k], .16, 'e', 4), t + i * P, .3, i > 8 ? .3 : -.3); if (!n) acorde(nota, t, [r + 12, r + 19, r + 24], m => I.serras(m, 2, { corte: 1200, dec: .3, at: .3 }), .26); },
  final(S, t) { S.poe(S.I.soco(), t, 1.2); S.poe(S.I.estouro(), t, .3); fecha(S, t, [28, 40, 52, 59, 64, 71], m => S.I.serras(m, 1.4, { corte: 5000, dec: 2, abre: .014 }), .38); } },

  verao: { pulsa: .45, sala: [.7, .18], toca({ I, nivel: n, vira }, b, t, nota, bat) {
    const k = b % 4, r = [43, 38, 40, 36][k], c = [[62, 67, 71], [62, 66, 69], [59, 64, 67], [60, 64, 67]][k];
    for (const [i, q] of [[0, 0], [2, 1], [3, 2], [6, 1], [8, 2], [10, 0], [11, 1], [14, 2]]) { nota(I.marimba(c[q] + 12, .7), t + i * P, .3, (q - 1) * .4); nota(I.marimba(c[(q + 1) % 3], .7), t + i * P, .17, -(q - 1) * .4); }
    if (n) { bat('x...x...x...x...', I.bumbo(52, 9), .8); bat('....x.......x...', I.estalo(), .4, .1); bat('x-oxx-oxx-oxx-ox', I.chocalho(), .15, .35); bat(vira ? '..x..x..xx.xx.xx' : '..x..x....x..x..', I.conga(215), .28, -.35); bat('.......x.......x', I.conga(160), .32, -.2); }
    if (n > 1) { for (const [i, d] of [[0, 3], [3, 2], [6, 2], [10, 2], [12, 3]]) nota(I.baixo(r - (r > 40 ? 12 : 0), d * P, 1.1, 480), t + i * P, .5); for (const i of [2, 6, 10, 14]) acorde(nota, t + i * P, c, m => I.serras(m, .22, { corte: 2400, dec: 7 }), .13, 1); }
    const m = [[[0, 79, 3], [3, 83, 3], [6, 86, 4], [11, 83, 1], [12, 81, 4]], [[0, 78, 3], [3, 81, 3], [6, 86, 6], [13, 81, 1], [14, 83, 2]], [[0, 83, 3], [3, 79, 3], [6, 76, 4], [11, 78, 1], [12, 79, 4]], [[0, 76, 3], [3, 79, 3], [6, 84, 5], [12, 83, 2], [14, 81, 2]]][k];
    canta(nota, t, m, (x, d) => I.flauta(x, d, .12), n > 1 ? .3 : .2, .1, .25); },
  final(S, t) { S.poe(S.I.bumbo(52, 7), t, .9); fecha(S, t, [31, 43, 55, 62, 67, 71, 78], m => S.I.marimba(m, 1.3), .4, .02); fecha(S, t, [55, 62, 71], m => S.I.serras(m, 1.3, { corte: 1800, dec: 2 }), .2); } },

  torcida: { efeito: 1, sala: [.95, .22], toca({ I, nivel: n, vira }, b, t, nota, bat) {
    const k = b % 4, r = [45, 41, 48, 43][k], c = [[57, 60, 64], [57, 60, 65], [55, 60, 64], [55, 59, 62]][k];
    bat('x..x....x.x.....', I.tambor(56), .95); bat('....x.......x...', I.palmas(), .75, -.2); bat('....x.......x...', I.palmas(), .5, .35); if (vira) bat('..........x.x.xx', I.palmas(), .45, .2);
    if (n) { bat('o.xo.xo.o.xo.xo.', I.caixa(240, 26), .24, .2); acorde(nota, t, [r - 12, ...c], m => I.arco(m, 2.05, 1), .2); }
    if (n > 1) { for (const p of [-.7, .7]) { nota(I.guitarra([45, 41, 36, 43][k], .7, 0), t, .22, p); for (const i of [6, 8, 10, 11, 14]) nota(I.guitarra([45, 41, 36, 43][k], .15, 1), t + i * P, .26, p); } nota(I.baixo(r - 12, .8, 2, 600), t, .5); nota(I.baixo(r - 12, .7, 2, 600), t + 1, .45); }
    const m = [[[0, 69, 4], [4, 72, 2], [6, 76, 6]], [[0, 77, 4], [4, 76, 2], [6, 72, 6]], [[0, 76, 4], [4, 79, 2], [6, 76, 4], [11, 74, 1], [12, 72, 3]], [[0, 74, 6], [6, 71, 2], [8, 74, 7]]][k];
    for (const [q, g, p] of [[-12, .3, -.4], [0, .3, .3]]) canta(nota, t, m, (x, d) => I.voz(x + q, d, 'o', 5), n ? g : g * .7, p); if (n > 2) canta(nota, t, m, (x, d) => I.metal(x, d), .27); },
  final(S, t) { S.poe(S.I.tambor(48, 1.2), t, 1.2); S.poe(S.I.palmas(), t, .7); S.poe(S.I.estouro(), t, .22); fecha(S, t, [45, 57, 64, 69, 73, 76], m => S.I.voz(m, .72, 'o', 5), .3); for (const p of [-.7, .7]) S.poe(S.I.guitarra(45, 1.2, 0), t, .25, p); } },

  luxo: { pulsa: .35, efeito: .55, sala: [.9, .24], toca({ I, nivel: n, vira }, b, t, nota, bat) {
    const k = b % 4, r = [41, 46, 39, 44][k], c = [[60, 63, 67, 68], [61, 65, 68, 72], [58, 62, 65, 67], [60, 63, 67, 70]][k];
    for (const [i, d, g] of [[0, .5, .17], [3, .9, .2], [10, .6, .17]]) acorde(nota, t + i * P, c, m => I.eletrico(m, d), g, .9, .006);
    if (n) { bat('x...x...x...x...', I.bumbo(49, 8), .8); bat('..x...x...x...x.', I.prato(.11, 26), .24, .15); bat(vira ? '....x.......x..x' : '....x.......x...', I.estalo(), .42, -.1); bat('-o-x-o-x-o-x-o-x', I.prato(.025, 140), .12, .4); }
    for (const [i, x, d] of [[0, 0, 2.5], [3, 0, 1], [6, 7, 2], [10, 12, 1], [11, 10, 1], [14, 7, 1.6]]) if (n || i === 0) nota(I.baixo(r - 12 + x, d * P, .9, 380), t + i * P, .58);
    if (n > 1) acorde(nota, t, c.slice(1), m => I.cama(m + 12, 2.4), .08);
    const m = [[[6, 75, 1], [7, 77, 1], [8, 79, 4]], [[4, 80, 2], [6, 77, 2], [10, 75, 4]], [[6, 74, 1], [7, 75, 1], [8, 77, 3], [12, 74, 3]], [[2, 79, 2], [4, 75, 2], [8, 72, 4]]][k];
    if (n !== 1) canta(nota, t, m, (x, d) => I.metal(x, d, .3), .22, .2, .35); else canta(nota, t, m, x => I.eletrico(x + 12, .8), .13, .2, .35); },
  final(S, t) { S.poe(S.I.bumbo(49, 6), t, .9); fecha(S, t, [29, 41, 56, 60, 63, 67, 70], m => S.I.eletrico(m, 1.7), .22, .025); S.poe(S.I.estalo(), t, .35); } },

  tecnologia: { pulsa: .4, efeito: .7, sala: [.8, .2], toca({ I, nivel: n, vira }, b, t, nota, bat) {
    const k = b % 4, r = [35, 43, 38, 45][k], c = [[59, 62, 66, 73], [59, 62, 67, 74], [57, 62, 66, 69], [57, 61, 64, 71]][k], o = [0, 2, 1, 3, 2, 1, 3, 2, 0, 3, 1, 2, 3, 1, 2, 3];
    for (let i = 0; i < 16; i++) { if (!n && i % 2) continue; const x = c[o[i]] + 12, g = i % 4 ? .15 : .22; nota(I.onda(x, .16, { q: 1, corte: 1500 + 400 * n, env: 1.6, dec: 13 }), t + i * P, g, i % 2 ? .5 : -.5); if (i % 3 === 0) nota(I.onda(x, .16, { q: 1, corte: 1200, dec: 13 }), t + (i + 3) * P, g * .3, i % 2 ? -.7 : .7); }
    acorde(nota, t, c.slice(0, 3), m => I.cama(m, 2.4), .15);
    if (n) { bat('x......x..x.....', I.bumbo(47, 9), .85); bat('....x.......x...', I.caixa(200, 30), .32); bat(vira ? 'o.-.o-..o-o-oxox' : 'o.-.o-..o.-.o--.', I.aro(), .16, .5); bat('..x.-.x...x.-.xo', I.prato(.03, 110), .2, -.35); }
    if (n > 1) for (const i of [0, 2, 3, 6, 7, 10, 12, 14]) nota(I.baixo(r - (r > 40 ? 12 : 0), .14, 1.3, 600), t + i * P, .5);
    const m = [[[0, 78, 6], [8, 81, 3], [12, 85, 4]], [[0, 83, 6], [8, 79, 3], [12, 78, 4]], [[0, 81, 6], [8, 78, 3], [12, 74, 4]], [[0, 76, 6], [8, 81, 3], [12, 80, 4]]][k];
    if (n !== 1) canta(nota, t, m, (x, d) => I.serras(x, d * 1.1, { corte: 2600, env: .3, dec: 1.4, at: .03 }), .19, 0, .3); },
  final(S, t) { S.poe(S.I.bumbo(47, 6), t, 1); fecha(S, t, [35, 47, 59, 62, 66, 73], m => S.I.serras(m, 1.5, { corte: 2600, dec: 1.7 }), .24); [85, 90].forEach((m, i) => S.poe(S.I.sino(m, 1.2), t + .125 * i, .1, .5 - i)); } },

  brincadeira: { efeito: .6, sala: [.4, .1], toca({ I, nivel: n, vira }, b, t, nota, bat) {
    const k = b % 4, r = [48, 45, 50, 43][k], c = [[64, 67, 72], [64, 69, 73], [65, 69, 74], [65, 71, 74]][k];
    for (const i of [0, 8]) { nota(I.metal(r - 12 + (i ? 7 : 0) - (i && k === 3 ? 12 : 0), .2, .35), t + i * P, .55, -.15); } for (const i of [4, 12]) c.forEach((m, q) => nota(I.corda(m, .2, .5, .95), t + i * P + q * .004, .42, (q - 1) * .4));
    if (n) { bat('x.......x.......', I.bumbo(66, 16, .2), .55); bat('....x.......x...', I.caixa(260, 34), .2, .1); bat('..x...x...x.x...', I.madeira(880), .22, .4); bat('......x.......x.', I.madeira(660), .22, -.4); }
    if (n > 1) bat('o-o-o-o-o-o-o-o-', I.guizo(), .12, .3);
    const m = [[[0, 72], [1, 76], [2, 79], [4, 84], [6, 79], [8, 81], [9, 80], [10, 81], [12, 79]], [[0, 73], [1, 76], [2, 81], [4, 85], [6, 81], [8, 79], [10, 76], [12, 73]], [[0, 74], [1, 77], [2, 81], [4, 86], [6, 81], [8, 84], [9, 83], [10, 84], [12, 81]], [[0, 83], [2, 79], [4, 77], [6, 74], [8, 71], [10, 74], [12, 79]]][k];
    canta(nota, t, m, x => I.xilo(x, .4), .38, .2); if (n > 1) canta(nota, t, m, x => I.corda(x - 12, .2, .6, .96), .3, -.3);
    if (vira) nota(I.escorrega(67, 91, .45), t + 1.5, .2, .25); },
  troca(S, t) { S.poe(S.I.escorrega(72, 88, .22), t, .14); },
  final(S, t) { S.poe(S.I.bumbo(66, 12, .3), t, .8); S.poe(S.I.caixa(260, 24), t, .3); fecha(S, t, [36, 48, 60, 64, 67, 72], m => S.I.corda(m, 1.2, .5), .42); fecha(S, t, [84, 88, 91], m => S.I.xilo(m, .7), .25, .04); } },
};
