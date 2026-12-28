// Rotina v10 — ilustrações próprias, geradas por código (nada de imagem de terceiros: o repo é público).
//
//   1. figura(id) — a pessoa fazendo o movimento, ANIMADA de verdade: as articulações são interpoladas
//      quadro a quadro (não é mais um fade entre 2 fotos), no ritmo da repetição (`ciclo`).
//   2. figuraCompleta(id) — a figura + as fases ("desce 2 s", "sobe 1 s") que acendem junto + "Ver o erro".
//   3. mapa({prim, sec}) — corpo de frente e de costas com os músculos separados.
//
// Estilo ANATÔMICO (escolhido por ele em 28/12/2026 no protótipo tools/figuras/prototipo-v10.html):
// silhueta com contorno único, barrigas de músculo ovais, principal = --fig-p*, ajuda = --fig-s*.
//
// Regras aprendidas com ele (não regredir):
// - Cotovelo e joelho só dobram para o lado de verdade (`ikAnat`). Ele pegou um cotovelo dobrando
//   para cima na elevação pélvica. O teste varre o ciclo inteiro de toda pose atrás disso.
// - Braço de perto na FRENTE do corpo. No supino, o braço atrás do tronco parecia "deitado com um braço
//   pra baixo". Movimento que vai "para dentro da tela" usa escorço (sb/sa), não esconde o braço.
// - Com barra/2 halteres, o braço de longe aparece deslocado (`profBraco`), senão parece um braço só.

const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const mul = (a, k) => [a[0] * k, a[1] * k];
const len = (a) => Math.hypot(a[0], a[1]);
const unit = (a) => mul(a, 1 / (len(a) || 1));
const nrm = (u) => [-u[1], u[0]];
const rad = (g) => (g * Math.PI) / 180;
const deg = (r) => (r * 180) / Math.PI;
const dir = (g, l = 1) => [Math.cos(rad(g)) * l, Math.sin(rad(g)) * l];
const ang = (v) => deg(Math.atan2(v[1], v[0]));
const f1 = (x) => Math.round(x * 10) / 10;
const pt = (p) => `${f1(p[0])} ${f1(p[1])}`;
const lerp = (a, b, u) => a + (b - a) * u;
const mid = (a, b) => mul(add(a, b), 0.5);

// cores vêm das variáveis CSS (mudam com o tema)
const V = {
  pele: 'var(--fig-pele, #2e3b5c)', peleL: 'var(--fig-pele-longe, #1f2841)', musc: 'var(--fig-musc, #566ea3)',
  muscL: 'var(--fig-musc-longe, #2d3a5c)', linha: 'var(--fig-linha, #0b1220)', eq: 'var(--fig-equip, #2c3a5a)',
  eq2: 'var(--fig-equip-2, #3d4f78)', amb: 'var(--ambar, #fbbf24)', txt2: 'var(--texto-2, #8fa0bd)',
};
let uid = 0;

// ================= esqueleto =================
export const L = { tronco: 74, coxa: 60, canela: 56, braco: 37, antebraco: 33, pe: 20 };

function ik(A, T, l1, l2, dobra) {
  const v = sub(T, A);
  const d = Math.min(Math.max(len(v), Math.abs(l1 - l2) + 0.01), l1 + l2 - 0.01);
  const al = deg(Math.acos((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)));
  const M = add(A, dir(ang(v) + dobra * al, l1));
  return [M, add(M, mul(unit(sub(T, M)), l2))];
}
// Regra anatômica: nos membros, n = normal à esquerda de raiz→meio (= girar +90° no SVG). O joelho dobra com
// a canela indo para +n (lado da panturrilha); o cotovelo, com o antebraço indo para −n (lado do bíceps).
export const flexaoOk = (A, M, B, flexLado) => { const n = nrm(unit(sub(M, A))), f = unit(sub(B, M)); return flexLado * (f[0] * n[0] + f[1] * n[1]) >= -0.02; };
function ikAnat(A, T, l1, l2, flexLado) {
  const s1 = ik(A, T, l1, l2, 1);
  return flexaoOk(A, s1[0], s1[1], flexLado) ? s1 : ik(A, T, l1, l2, -1);
}

// pose → articulações (vista de LADO, olhando para a direita; graus no SVG: 0 = direita, 90 = baixo)
// raiz: q (quadril) ou o (ombro) + t (tronco, quadril→ombro); cab (cabeça, relativo ao tronco)
// pernas: tz [alvo do tornozelo] (IK) ou c/k (ângulos); p = pé; longe: tzL | dz (desloca o tz) | cL/kL/pL
// braços: tm [alvo] | tmQ (relativo ao quadril) | tmO (relativo ao ombro) | b/a; sb/sa = escorço; longe: bL/aL
export function fk(P, ex = {}) {
  const J = {}, K = {};
  if (P.o) { J.ombro = P.o; J.quadril = sub(P.o, dir(P.t, L.tronco)); } else { J.quadril = P.q; J.ombro = add(P.q, dir(P.t, L.tronco)); }
  J.cabeca = add(J.ombro, dir(P.t + (P.cab || 0), 31));
  const perna = (Q, alvo, c, k, p) => {
    let joelho, tornozelo;
    if (alvo) [joelho, tornozelo] = ikAnat(Q, alvo, L.coxa, L.canela, 1);
    else { joelho = add(Q, dir(c, L.coxa)); tornozelo = add(joelho, dir(k, L.canela)); }
    return { quadril: Q, joelho, tornozelo, ponta: add(tornozelo, dir(p ?? 0, L.pe)), pAng: p ?? 0 };
  };
  const braco = (O, alvo, b, a) => {
    const l1 = L.braco * (P.sb ?? 1), l2 = L.antebraco * (P.sa ?? 1);
    let cotovelo, punho;
    if (alvo) [cotovelo, punho] = ikAnat(O, alvo, l1, l2, -1);
    else { cotovelo = add(O, dir(b, l1)); punho = add(cotovelo, dir(a, l2)); }
    return { ombro: O, cotovelo, punho };
  };
  const tm = P.tmQ ? add(J.quadril, P.tmQ) : P.tmO ? add(J.ombro, P.tmO) : P.tm;
  const pJ = perna(J.quadril, P.tz, P.c, P.k, P.p);
  const bJ = braco(J.ombro, tm, P.b, P.a);
  Object.assign(J, pJ, bJ, { quadril: J.quadril, ombro: J.ombro });
  const dB = ex.profBraco || [-3, -1];
  const qL = add(J.quadril, [-3, 0]), oL = add(J.ombro, dB);
  const tzL = P.tzL || (P.tz && add(P.tz, P.dz || [-5, 0]));
  Object.assign(K, perna(qL, P.cL != null ? null : tzL, P.cL ?? P.c, P.kL ?? P.k, P.pL ?? P.p),
    braco(oL, P.bL != null ? null : tm && add(tm, dB), P.bL ?? P.b, P.aL ?? P.a));
  J.lombar = add(J.quadril, mul(sub(J.ombro, J.quadril), 0.28));
  return { J, K };
}

// interpolação (números e pares). Campo ausente = valor padrão (sb/sa sem escorço, cabeça e pé retos);
// sem padrão, vem da outra pose. Sem isso, um sb:.3 numa pose só encolhia o braço nas duas.
const PADRAO = { sb: 1, sa: 1, cab: 0, p: 0 };
function interp(A, B, u) {
  const R = {};
  for (const k of new Set([...Object.keys(A), ...Object.keys(B)])) {
    const a = A[k] ?? PADRAO[k] ?? B[k], b = B[k] ?? PADRAO[k] ?? A[k];
    R[k] = Array.isArray(a) ? [lerp(a[0], b[0], u), lerp(a[1], b[1], u)] : typeof a === 'number' ? lerp(a, b, u) : (u < 0.5 ? a : b);
  }
  return R;
}
const curva = (A, Vv, B, u) => interp(interp(A, Vv, u), interp(Vv, B, u), u);
const suave = (u) => 0.5 - 0.5 * Math.cos(Math.PI * u);

export const duracao = (P) => P.ciclo.reduce((s, c) => s + c.s, 0);
export function estado(P, poses, tau) {
  const C = P.ciclo, T = duracao(P);
  tau = ((tau % T) + T) % T;
  let acc = 0, de = C[C.length - 1].para, fAnt = C[C.length - 1].forca;
  for (let i = 0; i < C.length; i++) {
    const c = C[i];
    if (tau <= acc + c.s || i === C.length - 1) {
      const e = suave(Math.min(1, (tau - acc) / c.s));
      const pose = c.via != null ? curva(poses[de], poses[c.via], poses[c.para], e) : interp(poses[de], poses[c.para], e);
      return { pose, seg: i, forca: lerp(fAnt, c.forca, e) };
    }
    acc += c.s; de = c.para; fAnt = c.forca;
  }
  return null;
}
export const posesDe = (P, erro) => (erro && P.erro ? P.poses.map((p, i) => (P.erro.poses[i] ? { ...p, ...P.erro.poses[i] } : p)) : P.poses);
const ehFrente = (pose) => !!pose.ombroE;

// ================= desenho =================
function caminho(pts, fechado = true) {
  const n = pts.length;
  let d = `M${pt(pts[0])}`;
  for (let i = 0; i < (fechado ? n : n - 1); i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    const q0 = !fechado && i === 0 ? p1 : p0, q3 = !fechado && i === n - 2 ? p2 : p3;
    d += `C${pt(add(p1, mul(sub(p2, q0), 1 / 6)))} ${pt(sub(p2, mul(sub(q3, p1), 1 / 6)))} ${pt(p2)}`;
  }
  return d + (fechado ? 'Z' : '');
}
const K4 = 0.5523;
function capsula(A, B, ra, rb) {
  const u = unit(sub(B, A)), n = nrm(u);
  const cap = (C, r, s) => {
    const a = add(C, mul(n, r * s)), m = add(C, mul(u, r * s)), b = sub(C, mul(n, r * s));
    return `C${pt(add(a, mul(u, r * K4 * s)))} ${pt(add(m, mul(n, r * s * K4)))} ${pt(m)}C${pt(sub(m, mul(n, r * s * K4)))} ${pt(add(b, mul(u, r * K4 * s)))} ${pt(b)}`;
  };
  return `M${pt(add(A, mul(n, ra)))}L${pt(add(B, mul(n, rb)))}${cap(B, rb, 1)}L${pt(sub(A, mul(n, ra)))}${cap(A, ra, -1)}Z`;
}
const circ = (c, r) => `M${pt([c[0] - r, c[1]])}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
const oval = (c, rx, ry, a = 0) => caminho([0, 60, 120, 180, 240, 300].map((g) => add(c, [Math.cos(rad(g)) * rx * Math.cos(rad(a)) - Math.sin(rad(g)) * ry * Math.sin(rad(a)), Math.cos(rad(g)) * rx * Math.sin(rad(a)) + Math.sin(rad(g)) * ry * Math.cos(rad(a))])));

// barriga de músculo colada num lado do osso (lado +1 = normal à esquerda de A→B; 0 = centrada)
function folha(A, B, w, lado, t0, t1, h, fundo = 0.08) {
  const d = sub(B, A), n = nrm(unit(d));
  const P = (t, k) => add(add(A, mul(d, t)), mul(n, k));
  const T = (f) => t0 + (t1 - t0) * f;
  if (lado === 0) return caminho([P(t0, 0), P(T(0.3), w(T(0.3)) + h), P(T(0.7), w(T(0.7)) + h * 0.8), P(t1, 0), P(T(0.7), -w(T(0.7)) - h * 0.8), P(T(0.3), -w(T(0.3)) - h)]);
  const o = (f) => lado * (w(T(f)) + h), i = (f) => lado * w(T(f)) * fundo, m = (f) => lado * w(T(f)) * 0.55;
  return caminho([P(t0, m(0)), P(T(0.3), o(0.3)), P(T(0.68), o(0.68)), P(t1, m(1)), P(T(0.72), i(0.72)), P(T(0.3), i(0.3))]);
}

const LIMBS = {
  coxa: ['quadril', 'joelho', 12, 8, [['quadriceps', -1, 0.12, 0.92, 1.6], ['posterior', 1, 0.22, 0.9, 1]]],
  canela: ['joelho', 'tornozelo', 7.4, 4.6, [['tibial', -1, 0.12, 0.7, 0.3], ['panturrilha', 1, 0.08, 0.6, 2.4]]],
  braco: ['ombro', 'cotovelo', 7.6, 5.8, [['triceps', 1, 0.22, 0.92, 1], ['biceps', -1, 0.32, 0.9, 1.3], ['deltoide', 0, -0.16, 0.4, 1.6]]],
  antebraco: ['cotovelo', 'punho', 5.8, 4, [['antebraco', -1, 0.06, 0.66, 0.9]]],
};
const PERFIL = { s: [-0.08, 0, 0.15, 0.32, 0.5, 0.66, 0.8, 0.92, 1, 1.06], f: [4, 13, 15, 14.5, 14, 16.5, 19.5, 17.5, 12, 5], b: [9, 16.5, 13.5, 12, 14, 16.5, 18, 17, 13, 5] };
const perfil = (arr) => (t) => {
  const s = PERFIL.s; let i = 0;
  while (i < s.length - 2 && t > s[i + 1]) i++;
  return lerp(arr[i], arr[i + 1], Math.min(1, Math.max(0, (t - s[i]) / (s[i + 1] - s[i]))));
};
const pf = perfil(PERFIL.f), pb = perfil(PERFIL.b);
const TRONCO_M = [['abdomen', 1, 0.1, 0.6, 0.4, pf], ['peitoral', 1, 0.63, 0.96, 1.6, pf], ['lombar', -1, 0.05, 0.4, 0.3, pb],
  ['dorsal', -1, 0.42, 0.88, 1.4, pb], ['trapezio', -1, 0.86, 1.05, 0.8, pb], ['obliquo', 0, 0.18, 0.55, 0, () => 4.5]];

// pele (contorno unido + preenchimento) e músculos por cima
function grupo(g, formas, musculos, longe, prim, sec, I) {
  const cor = (id) => (prim.includes(id) ? `url(#${g}P)` : sec.includes(id) ? `url(#${g}S)` : longe ? V.muscL : V.musc);
  let s = `<g fill="${V.linha}" stroke="${V.linha}" stroke-width="3" stroke-linejoin="round"${longe ? ' opacity=".55"' : ''}>${formas.map((d) => `<path d="${d}"/>`).join('')}</g>`;
  s += `<g fill="${longe ? V.peleL : `url(#${g}K)`}">${formas.map((d) => `<path d="${d}"/>`).join('')}</g>`;
  return s + musculos.map(([id, d]) => {
    const ativo = prim.includes(id) || sec.includes(id);
    const op = (prim.includes(id) ? 0.45 + 0.55 * I : 1) * (longe ? 0.55 : 1);
    return `<path d="${d}" fill="${cor(id)}" fill-opacity="${f1(op * 100) / 100}" stroke="${V.linha}" stroke-opacity="${ativo ? 0.45 : 0.14}" stroke-width=".8"/>`;
  }).join('');
}
function membro(nome, X, forms, musc) {
  const [a, b, wa, wb, mm] = LIMBS[nome];
  forms.push(capsula(X[a], X[b], wa, wb));
  for (const [id, lado, t0, t1, h] of mm) musc.push([id, folha(X[a], X[b], (t) => lerp(wa, wb, t), lado, t0, t1, h)]);
}
function peLado(X) {
  const f = dir(X.pAng), d = nrm(f), T = X.tornozelo, P = (a, b) => add(T, add(mul(f, a), mul(d, b)));
  return caminho([P(-6, -3), P(4, -3.5), P(L.pe - 2, 2), P(L.pe + 1, 5.5), P(-7, 6), P(-9, 2)]);
}

function corpoLado(P, ex, o) {
  const { g, prim, sec, I } = o;
  const { J, K } = fk(P, ex);
  const longe = () => {
    const fb = [], mb = [], fl = [], ml = [];
    membro('coxa', K, fl, ml); membro('canela', K, fl, ml); fl.push(peLado(K));
    membro('braco', K, fb, mb); membro('antebraco', K, fb, mb); fb.push(circ(K.punho, 5.4));
    return grupo(g, fl, ml, true, prim, sec, I) + grupo(g, fb, mb, true, prim, sec, I);
  };
  const u = unit(sub(J.ombro, J.quadril)), n = nrm(u), Lt = len(sub(J.ombro, J.quadril));
  const T = (s, k) => add(add(J.quadril, mul(u, s * Lt)), mul(n, k));
  const fc = [caminho([...PERFIL.s.map((s, i) => T(s, PERFIL.f[i])), ...PERFIL.s.map((s, i) => T(s, -PERFIL.b[i])).reverse()])], mc = [];
  for (const [id, lado, t0, t1, h, w] of TRONCO_M) mc.push([id, folha(J.quadril, J.ombro, w, lado, t0, t1, h, 0.5)]);
  const uh = dir(P.t + (P.cab || 0)), fh = nrm(uh), H = J.cabeca;
  fc.push(capsula(J.ombro, add(J.ombro, mul(uh, 20)), 6.6, 5.8), circ(H, 14.5), circ(add(H, add(mul(fh, 13.2), mul(uh, 1))), 3.2));
  const fp = [], mp = [];
  membro('coxa', J, fp, mp); membro('canela', J, fp, mp); fp.push(peLado(J));
  const glut = folha(J.quadril, J.joelho, (t) => lerp(12, 8, t), 1, -0.3, 0.3, 5);
  fp.push(glut); mp.push(['gluteo', glut]);
  const fa = [], ma = [];
  membro('braco', J, fa, ma); membro('antebraco', J, fa, ma); fa.push(circ(J.punho, 5.4));
  const fu = ang(uh), cab = [];
  for (let a = fu + 30; a >= fu - 120; a -= 15) cab.push(add(H, dir(a, 15.4)));
  for (let a = fu - 110; a <= fu + 20; a += 26) cab.push(add(add(H, mul(fh, -3)), dir(a, 9.5)));
  const olho = add(H, add(mul(fh, 7), mul(uh, 3)));
  const corpo = grupo(g, [...fp, ...fc], [...mc, ...mp], false, prim, sec, I) + `<path d="${caminho(cab)}" fill="${V.linha}" opacity=".55"/><circle cx="${f1(olho[0])}" cy="${f1(olho[1])}" r="1.4" fill="${V.linha}"/>`;
  return { J, K, svg: longe() + (ex.meio ? ex.meio(J, K) : '') + corpo + grupo(g, fa, ma, false, prim, sec, I) };
}

// ---------- vista de FRENTE (articulações explícitas, sufixos E/D = esquerda/direita da TELA) ----------
function corpoFrente(J, ex, o) {
  const { g, prim, sec, I } = o;
  const cO = mid(J.ombroE, J.ombroD), cQ = mid(J.quadrilE, J.quadrilD);
  const eixo = sub(cO, cQ), u = unit(eixo), n = nrm(u);
  const T = (t, k) => add(add(cQ, mul(eixo, t)), mul(n, k)); // +n = lado D (com o tronco em pé)
  const hs = len(sub(J.ombroD, J.ombroE)) / 2, hq = len(sub(J.quadrilD, J.quadrilE)) / 2;
  const lado = (s) => [[-0.12, 0], [0, hq + 7], [0.3, hq + 3], [0.55, hs - 2], [0.85, hs + 2], [1, hs - 2], [1.06, 7]].map(([t, k]) => T(t, s * k));
  const ladoD = lado(1), ladoE = lado(-1);
  const tronco = caminho([...ladoE, ...ladoD.reverse().slice(0, -1)]);
  const ft = [tronco], mt = [];
  const aT = ang(u) + 90;
  for (const s of [-1, 1]) {
    mt.push(['peitoral', oval(T(0.8, s * hs * 0.45), hs * 0.42, 9, aT)], ['obliquo', oval(T(0.36, s * (hq + 1)), 3.6, 12, aT)], ['gluteo_medio', oval(T(0.02, s * (hq + 6)), 5, 8, aT)]);
    mt.push(['trapezio', folha(T(1.04, s * 5), add(T(1, s * (hs - 4)), mul(u, 3)), () => 2.5, 0, 0, 1, 1)]);
  }
  mt.push(['abdomen', oval(T(0.36, 0), 7.5, 17, aT)]);
  const H = add(cO, mul(u, 30));
  ft.push(capsula(cO, add(cO, mul(u, 18)), 6.6, 5.8), circ(H, 14.5));
  const perna = (s) => {
    const X = { quadril: J[`quadril${s}`], joelho: J[`joelho${s}`], tornozelo: J[`tornozelo${s}`] };
    const f = [capsula(X.quadril, X.joelho, 12, 8), capsula(X.joelho, X.tornozelo, 7.4, 4.6)], m = [];
    const dentro = (A, B) => { const nn = nrm(unit(sub(B, A))), c = sub(cQ, A); return nn[0] * c[0] + nn[1] * c[1] > 0 ? 1 : -1; };
    m.push(['quadriceps', folha(X.quadril, X.joelho, (t) => lerp(12, 8, t), 0, 0.14, 0.9, 0.4)]);
    m.push(['adutor', folha(X.quadril, X.joelho, (t) => lerp(12, 8, t), dentro(X.quadril, X.joelho), 0.06, 0.55, 0.6)]);
    m.push(['tibial', folha(X.joelho, X.tornozelo, (t) => lerp(7.4, 4.6, t), 0, 0.1, 0.65, 0.2)]);
    const pe = unit(sub(X.tornozelo, X.joelho)), lat = s === 'E' ? -1 : 1;
    f.push(oval(add(X.tornozelo, add(mul(pe, 5), [lat * 3, 0])), 7, 5));
    return { f, m };
  };
  const braco = (s) => {
    const X = { ombro: J[`ombro${s}`], cotovelo: J[`cotovelo${s}`], punho: J[`punho${s}`] };
    const f = [capsula(X.ombro, X.cotovelo, 7.6, 5.8), capsula(X.cotovelo, X.punho, 5.8, 4), circ(X.punho, 5.4)], m = [];
    m.push(['biceps', folha(X.ombro, X.cotovelo, (t) => lerp(7.6, 5.8, t), 0, 0.32, 0.9, 0.4)], ['deltoide', folha(X.ombro, X.cotovelo, (t) => lerp(7.6, 5.8, t), 0, -0.16, 0.4, 1.8)],
      ['antebraco', folha(X.cotovelo, X.punho, (t) => lerp(5.8, 4, t), 0, 0.06, 0.66, 0.4)]);
    return { f, m };
  };
  const PE = perna('E'), PD = perna('D'), BE = braco('E'), BD = braco('D');
  const cab = [];
  for (let a = -200; a <= 20; a += 20) cab.push(add(H, dir(ang(u) + 90 + a, 15.4)));
  for (let a = 10; a >= -190; a -= 25) cab.push(add(add(H, mul(u, 4)), dir(ang(u) + 90 + a, 11)));
  return { J, svg: grupo(g, [...PE.f, ...PD.f], [...PE.m, ...PD.m], false, prim, sec, I) + grupo(g, ft, mt, false, prim, sec, I) +
    `<path d="${caminho(cab)}" fill="${V.linha}" opacity=".55"/>` + grupo(g, BE.f, BE.m, false, prim, sec, I) + grupo(g, BD.f, BD.m, false, prim, sec, I) };
}

// ---------- equipamentos ----------
const chao = (y, x0, x1) => `<path d="M${x0} ${y}H${x1}" stroke="${V.eq2}" stroke-width="3" stroke-linecap="round"/>`;
const sombra = (x, y, rx) => `<ellipse cx="${f1(x)}" cy="${y + 1}" rx="${rx}" ry="4" fill="#000" opacity=".22"/>`;
const banco = (x, y, w, chaoY, pes = [0.15, 0.85]) => pes.map((p) => `<rect x="${f1(x + w * p - 3)}" y="${y + 10}" width="6" height="${f1(chaoY - y - 10)}" rx="2" fill="${V.eq}"/>`).join('') +
  `<rect x="${x}" y="${y + 8}" width="${w}" height="5" rx="2" fill="${V.eq}"/><rect x="${x}" y="${y}" width="${w}" height="11" rx="5" fill="${V.eq2}"/><path d="M${x + 6} ${y + 3}H${x + w - 6}" stroke="#fff" stroke-opacity=".12" stroke-width="2" stroke-linecap="round"/>`;
const linhaEq = (a, b, w = 6, c = V.eq) => `<path d="M${pt(a)}L${pt(b)}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`;
const almofada = (a, b) => linhaEq(a, b, 13, V.eq2); // encosto, apoio de peito, rolo comprido
const anilha = (c, r) => `<circle cx="${f1(c[0])}" cy="${f1(c[1])}" r="${r}" fill="none" stroke="${V.eq2}" stroke-width="5.5"/><circle cx="${f1(c[0])}" cy="${f1(c[1])}" r="${r - 6}" fill="none" stroke="${V.eq2}" stroke-width="1.2" opacity=".7"/><circle cx="${f1(c[0])}" cy="${f1(c[1])}" r="4" fill="${V.eq2}" stroke="${V.linha}" stroke-width="1"/>`;
const disco = (c, r = 9) => `<circle cx="${f1(c[0])}" cy="${f1(c[1])}" r="${r}" fill="${V.eq2}" stroke="${V.linha}" stroke-width="1"/><circle cx="${f1(c[0])}" cy="${f1(c[1])}" r="${f1(r * 0.4)}" fill="none" stroke="${V.linha}" stroke-width="1" opacity=".6"/>`; // halter visto de ponta
const halter = (c, a) => `<g transform="translate(${f1(c[0])} ${f1(c[1])}) rotate(${f1(a)})"><rect x="-10" y="-2" width="20" height="4" rx="1" fill="${V.eq2}"/><rect x="-16" y="-8" width="7" height="16" rx="2.5" fill="${V.eq2}" stroke="${V.linha}" stroke-width="1"/><rect x="9" y="-8" width="7" height="16" rx="2.5" fill="${V.eq2}" stroke="${V.linha}" stroke-width="1"/></g>`;
const rolo = (c, r = 7) => `<circle cx="${f1(c[0])}" cy="${f1(c[1])}" r="${r}" fill="${V.eq2}" stroke="${V.linha}" stroke-width="1"/>`;
const coluna = (x, y0, y1) => `<path d="M${x} ${y0}V${y1}" stroke="${V.eq}" stroke-width="8" stroke-linecap="round"/>`;
const cabo = (de, ate) => `<path d="M${pt(de)}L${pt(ate)}" stroke="${V.txt2}" stroke-width="1.5" opacity=".8"/>${rolo(de, 6)}`;
const pegador = (c, a = 90) => `<g transform="translate(${f1(c[0])} ${f1(c[1])}) rotate(${a})"><rect x="-12" y="-3.5" width="24" height="7" rx="3.5" fill="${V.eq2}" stroke="${V.linha}" stroke-width="1"/></g>`;
const plataforma = (c, a, w = 52) => { const d = dir(a, w / 2); return linhaEq(sub(c, d), add(c, d), 8, V.eq2); };
const caixote = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="${V.eq2}"/><path d="M${x + 5} ${y + 3}H${x + w - 5}" stroke="#fff" stroke-opacity=".12" stroke-width="2"/>`;
const sola = (J) => { const f = dir(J.pAng), d = nrm(f); return add(J.tornozelo, add(mul(f, L.pe / 2 - 2), mul(d, 8))); }; // ponto do apoio do pé (plataformas)
const costas = (J, off = 17) => { const u = unit(sub(J.ombro, J.quadril)), n = nrm(u); return [sub(add(J.quadril, mul(u, -4)), mul(n, off)), sub(add(J.ombro, mul(u, 4)), mul(n, off))]; };
const frenteDo = (J, off = 20) => { const u = unit(sub(J.ombro, J.quadril)), n = nrm(u); return (t, k = off) => add(add(J.quadril, mul(sub(J.ombro, J.quadril), t)), mul(n, k)); };

// ---------- ritmo ----------
const R = (...segs) => segs.map(([rot, s, para, forca, x]) => ({ rot, s, para, forca, conc: x === 1 || !!x?.conc, via: x?.via }));
const s1 = (n) => `${String(n).replace('.', ',')} s`;
// empurrar/agachar: pose 0 = em cima, pose 1 = embaixo
const EXC = (d = 'desce', s = 'sobe', emb = 'embaixo', cima = 'em cima', via = null) =>
  R([`${d} ${s1(2)}`, 2, 1, 0.7, via != null ? { via } : null], [emb, 0.3, 1, 0.8], [`${s} ${s1(1)}`, 1, 0, 1, { conc: 1, via }], [cima, 0.5, 0, 0.4]);
// puxar/contrair: pose 0 = alongado, pose 1 = contraído
const PUX = (p = 'puxa', v = 'volta', seg = 'aperta', ini = 'alonga', tSeg = 0.4, tP = 1, tV = 2) =>
  R([`${p} ${s1(tP)}`, tP, 1, 1, 1], [seg, tSeg, 1, 1], [`${v} ${s1(tV)}`, tV, 0, 0.7], [ini, 0.5, 0, 0.4]);

// ================= poses =================
// base de quem está em pé: tornozelo em (152, 252), chão em 258
const EP = (o = {}) => ({ q: [150, 137], t: -90, tz: [152, 252], p: 0, b: 92, a: 92, ...o });
const CHAO_PE = chao(258, 40, 270);
const SUPINO = { q: [178, 124], t: 180, cab: -4, tz: [236, 204] };
const BANCO_SUP = chao(210, 40, 290) + banco(58, 136, 148, 210, [0.12, 0.9]);
const SENTADO = { q: [150, 160], t: -92, tz: [206, 222] };
const BANCO_SENT = chao(228, 80, 270) + banco(110, 172, 70, 228, [0.5]);
const BANCO_ENCOSTO = BANCO_SENT + almofada([126, 168], [122, 84]);
const LEG = { q: [120, 170], t: -140, cab: 20 };
const legAlvo = (dist) => add(LEG.q, dir(-45, dist));
const legPress = (J) => chao(214, 30, 280) + linhaEq([158, 168], [262, 64], 6, V.eq) + linhaEq([196, 130], [196, 214], 6, V.eq) + almofada(...costas(J, 16)) + linhaEq([110, 186], [140, 186], 10, V.eq2) + linhaEq([126, 190], [126, 214], 6, V.eq);

export const POSES = {
  // ---------------- peito / empurrar ----------------
  supino: {
    vb: '40 4 252 214', rastro: 'punho', rastroOff: [34, 0], profBraco: [-10, -7],
    poses: [{ ...SUPINO, tm: [108, 58], sb: 1, sa: 1 }, { ...SUPINO, tm: [125, 100], sb: 0.66, sa: 0.86 }, { ...SUPINO, tm: [117, 78], sb: 0.82, sa: 0.93 }],
    ciclo: EXC('desce', 'empurra', 'toca o peito', 'trava em cima', 2),
    atras: () => `<path d="M90 210V46" stroke="${V.eq}" stroke-width="7" stroke-linecap="round"/><path d="M90 60h12v-8" stroke="${V.eq}" stroke-width="5" fill="none" stroke-linecap="round"/>` + BANCO_SUP,
    meio: (J, K) => `<g opacity=".55">${anilha(add(K.punho, [-13, -9]), 16)}</g>` + linhaEq(add(K.punho, [-13, -9]), add(J.punho, [13, 9]), 4.5, V.eq2),
    frente: (J) => linhaEq(J.punho, add(J.punho, [13, 9]), 4.5, V.eq2) + anilha(add(J.punho, [13, 9]), 19),
    erro: { poses: [null, { tm: [108, 101], sb: 0.4, sa: 0.86 }, { tm: [108, 79], sb: 0.6, sa: 0.93 }], marca: 'ombro', texto: 'Barra descendo no alto do peito, perto do pescoço: é o cotovelo aberto a 90°, que sobrecarrega o ombro. A barra toca o peito baixo, com o braço a uns 45° do tronco.' },
  },
  supino_inclinado: {
    vb: '40 0 236 224', rastro: 'punho', rastroOff: [30, 0], profBraco: [-9, -6],
    poses: [{ q: [172, 150], t: 210, cab: -6, tz: [226, 214], tm: [114, 46], sb: 1, sa: 1 }, { q: [172, 150], t: 210, cab: -6, tz: [226, 214], tm: [125, 97], sb: 0.66, sa: 0.86 },
      { q: [172, 150], t: 210, cab: -6, tz: [226, 214], tm: [119, 72], sb: 0.82, sa: 0.93 }],
    ciclo: EXC('desce', 'empurra', 'embaixo', 'em cima', 2),
    atras: (J) => chao(220, 40, 280) + almofada(...costas(J, 16)) + linhaEq([150, 168], [150, 220], 6, V.eq) + banco(146, 162, 44, 220, [0.5]),
    meio: (J, K) => `<g opacity=".55">${disco(add(K.punho, [-2, -2]))}</g>`, frente: (J) => disco(J.punho),
    erro: { poses: [{ t: 228, tm: [99, 40] }, { t: 228, tm: [112, 94] }, { t: 228, tm: [105, 68] }], marca: 'ombro', texto: 'Banco a 45° ou mais: o exercício vira de ombro. Uns 30° bastam para a parte alta do peito.' },
  },
  supino_maquina: {
    vb: '84 0 186 236', rastro: 'punho', rastroOff: [0, 22],
    poses: [{ ...SENTADO, tm: [214, 96], sb: 1, sa: 1 }, { ...SENTADO, tm: [172, 98], sb: 0.7, sa: 0.9 }],
    ciclo: R(['volta 2 s', 2, 1, 0.7], ['no peito', 0.3, 1, 0.8], ['empurra 1 s', 1, 0, 1, 1], ['estende', 0.5, 0, 0.4]),
    atras: () => BANCO_ENCOSTO + coluna(250, 10, 228) + linhaEq([250, 30], [250, 30], 8),
    frente: (J) => linhaEq([250, 40], J.punho, 4, V.eq) + pegador(J.punho),
  },
  flexao: {
    vb: '0 80 250 126', rastro: 'ombro', rastroOff: [0, -24],
    poses: [{ q: [132.3, 146.3], t: -17.9, cab: 10, tz: [22, 182], p: 70, tm: [204, 193], sb: 1, sa: 1 }, { q: [137.8, 174.9], t: -3.5, cab: 12, tz: [22, 182], p: 70, tm: [204, 193], sb: 0.62, sa: 0.7 }],
    ciclo: EXC('desce', 'empurra', 'embaixo', 'em cima'),
    atras: () => chao(200, 0, 250),
    erro: { poses: [{ q: [132, 160], t: -25 }, { q: [138, 186], t: -12 }], marca: 'quadril', texto: 'Quadril caindo: a lombar arqueia e o abdômen desliga. O corpo é uma prancha reta da cabeça ao calcanhar.' },
  },
  crucifixo: {
    vb: '40 4 252 214', rastro: 'punho', rastroOff: [34, 0], profBraco: [-10, -7],
    poses: [{ ...SUPINO, tm: [108, 60], sb: 1, sa: 1 }, { ...SUPINO, tm: [116, 112], sb: 0.42, sa: 0.45 }, { ...SUPINO, tm: [113, 86], sb: 0.7, sa: 0.72 }],
    ciclo: EXC('abre', 'fecha', 'alonga', 'em cima', 2),
    atras: () => BANCO_SUP, meio: (J, K) => `<g opacity=".55">${halter(K.punho, 0)}</g>`, frente: (J) => halter(J.punho, 0),
  },
  crossover: {
    vb: '40 4 220 262', rastro: 'punho', rastroOff: [16, 0],
    poses: [{ q: [152, 138], t: -78, tz: [172, 252], dz: [-34, 0], tm: [150, 76], sb: 0.35, sa: 0.35 }, { q: [152, 138], t: -78, tz: [172, 252], dz: [-34, 0], tm: [205, 118], sb: 0.9, sa: 0.9 }],
    ciclo: PUX('fecha', 'abre', 'aperta', 'alonga'),
    atras: () => CHAO_PE + sombra(156, 258, 40) + coluna(52, 10, 258), frente: (J) => cabo([60, 22], J.punho) + rolo(J.punho, 4),
  },
  peck_deck: {
    vb: '100 14 140 222', rastro: 'punho', rastroOff: [0, -14],
    poses: [{ ...SENTADO, tm: [138, 70], sb: 0.25, sa: 0.95 }, { ...SENTADO, tm: [184, 72], sb: 0.9, sa: 0.95 }],
    ciclo: PUX('fecha', 'abre', 'aperta', 'alonga'),
    atras: () => BANCO_ENCOSTO,
    frente: (J) => { const a = ang(sub(J.punho, J.cotovelo)); return pegador(mid(J.cotovelo, J.punho), a); },
  },
  mergulho_banco: {
    vb: '14 10 244 200', rastro: 'ombro', rastroOff: [-22, 0],
    poses: [{ q: [114, 140], t: -90, tz: [214, 196], tm: [106, 134], sb: 1, sa: 1 }, { q: [116, 172], t: -90, tz: [214, 196], tm: [106, 134], sb: 1, sa: 1 }],
    ciclo: EXC('desce', 'sobe', 'embaixo', 'em cima'),
    atras: () => chao(202, 20, 240) + banco(30, 140, 80, 202),
    erro: { poses: [null, { q: [117, 190] }], marca: 'ombro', texto: 'Descer demais: o ombro vai para frente e reclama. Pare com o braço mais ou menos paralelo ao chão.' },
  },

  // ---------------- costas / puxar ----------------
  remada_curvada: {
    vb: '96 26 170 240', rastro: 'punho', rastroOff: [28, 0],
    poses: [{ q: [138, 142], t: -38, cab: -8, tz: [160, 252], tm: [194, 164] }, { q: [138, 142], t: -38, cab: -8, tz: [160, 252], tm: [168, 141] }],
    ciclo: PUX('puxa', 'desce', 'aperta', 'alonga'),
    atras: () => CHAO_PE + sombra(160, 258, 34), frente: (J) => anilha(J.punho, 17),
    erro: { poses: [{ t: -60, tm: [178, 150] }, { t: -62, tm: [160, 132] }], marca: 'lombar', texto: 'Usar o tronco para dar impulso: o tronco sobe a cada repetição e a lombar faz o trabalho. Tronco parado, a uns 45°.' },
  },
  remada_serrote: {
    vb: '44 60 200 206', rastro: 'punho', rastroOff: [26, 0],
    poses: [{ q: [128, 140], t: -10, cab: 0, tz: [148, 252], cL: 95, kL: 182, pL: 175, bL: 89, aL: 89, tm: [202, 194] }, { q: [128, 140], t: -10, cab: 0, tz: [148, 252], cL: 95, kL: 182, pL: 175, bL: 89, aL: 89, tm: [160, 144] }],
    ciclo: PUX('puxa', 'desce', 'aperta', 'alonga'),
    atras: () => chao(258, 44, 244) + banco(50, 202, 165, 258, [0.1, 0.9]), frente: (J) => halter(J.punho, 0),
  },
  puxada: {
    vb: '88 -22 180 258', rastro: 'punho', rastroOff: [22, 0],
    poses: [{ q: [150, 162], t: -95, cab: 0, tz: [207, 222], tm: [152, 24], sb: 1 }, { q: [150, 162], t: -106, cab: 8, tz: [207, 222], tm: [151, 95], sb: 0.8 }],
    ciclo: PUX('puxa', 'volta', 'aperta as escápulas', 'alonga'),
    atras: () => chao(228, 76, 266) + `<path d="M152 -16H246V228" stroke="${V.eq}" stroke-width="8" fill="none" stroke-linejoin="round"/>` + banco(112, 174, 66, 228, [0.5]),
    meio: (J) => {
      const sobe = Math.max(0, Math.min(50, (J.punho[1] - 24) * 0.62));
      return `<path d="M${pt(J.punho)}L152 -8H244V${f1(182 - sobe)}" stroke="${V.txt2}" stroke-width="1.6" fill="none" opacity=".8"/>${rolo([152, -8])}${rolo([244, -8])}` +
        [0, 1, 2, 3, 4].map((i) => `<rect x="232" y="${f1(182 - sobe + i * 9)}" width="24" height="8" rx="2" fill="${V.eq2}"/>`).join('') +
        [0, 1].map((i) => `<rect x="232" y="${208 + i * 9}" width="24" height="8" rx="2" fill="${V.eq}"/>`).join('');
    },
    frente: (J) => `<path d="M${pt(add(J.joelho, [-14, -15]))}H${f1(J.joelho[0] + 30)}" stroke="${V.eq}" stroke-width="4"/>${rolo(add(J.joelho, [-4, -16]), 8)}<circle cx="${f1(J.punho[0])}" cy="${f1(J.punho[1])}" r="5" fill="none" stroke="${V.eq2}" stroke-width="3"/>`,
    erro: { poses: [null, { t: -130, cab: 18, tm: [124, 101] }], marca: 'lombar', texto: 'Jogar o tronco para trás para baixar a barra: vira remada, o dorsal trabalha menos e a lombar entra. Uns 15° de inclinação é o certo.' },
  },
  remada_baixa: {
    vb: '70 40 220 180', rastro: 'punho', rastroOff: [0, -18],
    poses: [{ q: [130, 176], t: -75, cab: 0, tz: [222, 172], p: -80, tm: [206, 142] }, { q: [130, 176], t: -95, cab: 0, tz: [222, 172], p: -80, tm: [149, 142] }],
    ciclo: PUX('puxa', 'volta', 'aperta', 'alonga'),
    atras: () => chao(214, 70, 290) + banco(96, 188, 70, 214, [0.5]) + coluna(270, 40, 214) + linhaEq([234, 150], [234, 196], 8, V.eq2),
    frente: (J) => cabo([262, 150], J.punho) + pegador(J.punho),
    erro: { poses: [{ t: -58, tm: [212, 150] }, { t: -120, tm: [136, 138] }], marca: 'lombar', texto: 'Balançar o tronco para frente e para trás: a lombar puxa no lugar das costas. O tronco fica parado; só os braços e as escápulas trabalham.' },
  },
  remada_maquina: {
    vb: '84 0 190 236', rastro: 'punho', rastroOff: [0, 22],
    poses: [{ q: [146, 160], t: -86, tz: [204, 222], tm: [214, 100] }, { q: [146, 160], t: -86, tz: [204, 222], tm: [168, 110], sb: 0.9 }],
    ciclo: PUX('puxa', 'volta', 'aperta', 'alonga'),
    atras: () => BANCO_SENT + coluna(256, 20, 228) + almofada([174, 70], [174, 118]),
    frente: (J) => linhaEq([256, 150], J.punho, 4, V.eq) + pegador(J.punho),
  },
  face_pull: {
    vb: '84 6 180 260', rastro: 'punho', rastroOff: [0, -16],
    poses: [EP({ t: -92, tm: [212, 52], b: undefined, a: undefined }), EP({ t: -92, tm: [156, 40], sb: 0.8, b: undefined, a: undefined })],
    ciclo: PUX('puxa', 'volta', 'segura', 'estica', 0.5),
    atras: () => CHAO_PE + sombra(152, 258, 30) + coluna(250, 10, 258), frente: (J) => cabo([242, 50], J.punho) + rolo(J.punho, 4),
    erro: { poses: [null, { tm: [160, 92], sb: 1 }], marca: 'cotovelo', texto: 'Cotovelo baixo: vira uma remada. As mãos vão ao lado das orelhas, com o cotovelo alto.' },
  },
  crucifixo_inverso: {
    vb: '96 26 170 240', rastro: 'punho', rastroOff: [26, 0],
    poses: [{ q: [138, 142], t: -38, cab: -8, tz: [160, 252], tm: [196, 160] }, { q: [138, 142], t: -38, cab: -8, tz: [160, 252], tm: [190, 114], sb: 0.3, sa: 0.35 }],
    ciclo: PUX('abre', 'desce', 'segura', 'embaixo'),
    atras: () => CHAO_PE + sombra(160, 258, 34), frente: (J) => disco(J.punho, 8),
  },

  // ---------------- ombro e braço ----------------
  desenvolvimento: {
    vb: '84 -24 170 258', rastro: 'punho', rastroOff: [26, 0], profBraco: [-9, -5],
    poses: [{ ...SENTADO, tm: [150, 20], sb: 1, sa: 1 }, { ...SENTADO, tm: [156, 84], sb: 0.7, sa: 0.95 }, { ...SENTADO, tm: [153, 52], sb: 0.85, sa: 0.97 }],
    ciclo: EXC('desce', 'sobe', 'embaixo', 'em cima', 2),
    atras: () => BANCO_ENCOSTO, meio: (J, K) => `<g opacity=".55">${disco(K.punho)}</g>`, frente: (J) => disco(J.punho),
    erro: { poses: [{ t: -74 }, { t: -74 }, { t: -74 }], marca: 'lombar', texto: 'Arquear a lombar para subir o peso: a carga vai para as costas. Abdômen firme e costas no encosto.' },
  },
  rosca: {
    vb: '84 8 150 258', rastro: 'punho', rastroOff: [22, 0], profBraco: [-6, -2],
    poses: [EP({ b: 90, a: 84 }), EP({ b: 88, a: -62 })],
    ciclo: PUX('sobe', 'desce', 'aperta', 'embaixo'),
    atras: () => CHAO_PE + sombra(154, 258, 28), meio: (J, K) => `<g opacity=".55">${disco(K.punho, 8)}</g>`, frente: (J) => disco(J.punho, 8),
    erro: { poses: [null, { b: 45, a: -95 }], marca: 'cotovelo', texto: 'Cotovelo indo para frente na subida: o ombro entra e tira o bíceps do trabalho. O cotovelo fica parado ao lado do corpo.' },
  },
  rosca_polia: {
    vb: '84 8 170 258', rastro: 'punho', rastroOff: [22, 0],
    poses: [EP({ b: 90, a: 80 }), EP({ b: 86, a: -60 })],
    ciclo: PUX('sobe', 'desce', 'aperta', 'embaixo'),
    atras: () => CHAO_PE + sombra(154, 258, 28) + coluna(244, 10, 258), frente: (J) => cabo([236, 248], J.punho) + pegador(J.punho, 0),
  },
  triceps_testa: {
    vb: '40 10 252 208', rastro: 'punho', rastroOff: [0, -18], profBraco: [-10, -7],
    poses: [{ ...SUPINO, b: -100, a: -102, sb: 0.95 }, { ...SUPINO, b: -100, a: -200, sb: 0.95 }],
    ciclo: EXC('desce', 'estende', 'embaixo', 'em cima'),
    atras: () => BANCO_SUP,
    meio: (J, K) => `<g opacity=".55">${anilha(add(K.punho, [-10, -7]), 13)}</g>` + linhaEq(add(K.punho, [-10, -7]), add(J.punho, [10, 7]), 4, V.eq2),
    frente: (J) => linhaEq(J.punho, add(J.punho, [10, 7]), 4, V.eq2) + anilha(add(J.punho, [10, 7]), 14),
    erro: { poses: [null, { b: -135, a: -225 }], marca: 'ombro', texto: 'Mexer o ombro junto: o braço desce e vira um pullover. Só o cotovelo dobra; o braço fica parado.' },
  },
  triceps_polia: {
    vb: '84 6 176 260', rastro: 'punho', rastroOff: [22, 0],
    poses: [EP({ t: -82, b: 98, a: -8 }), EP({ t: -82, b: 96, a: 88 })],
    ciclo: PUX('empurra', 'volta', 'estica', 'em cima'),
    atras: () => CHAO_PE + sombra(154, 258, 28) + coluna(242, 10, 258),
    frente: (J) => cabo([234, 22], J.punho) + `<path d="M${pt(J.punho)}l-4 10M${pt(J.punho)}l5 9" stroke="${V.eq2}" stroke-width="3" stroke-linecap="round"/>`,
    erro: { poses: [{ b: 55, a: -40 }, null], marca: 'cotovelo', texto: 'Cotovelo subindo e descendo junto: o ombro ajuda e o tríceps trabalha menos. Cotovelo colado ao corpo, só o antebraço mexe.' },
  },
  pallof: {
    vb: '84 6 176 260', rastro: 'punho', rastroOff: [0, -16],
    poses: [EP({ q: [150, 140], tm: [176, 84], b: undefined, a: undefined }), EP({ q: [150, 140], tm: [214, 80], b: undefined, a: undefined })],
    ciclo: R(['empurra 2 s', 2, 1, 1, 1], ['segura 2 s', 2, 1, 1], ['volta 2 s', 2, 0, 0.7], ['no peito', 0.5, 0, 0.6]),
    atras: () => CHAO_PE + sombra(154, 258, 30) + coluna(250, 10, 258), frente: (J) => cabo([242, 82], J.punho) + pegador(J.punho),
  },

  // ---------------- perna ----------------
  agachamento: {
    vb: '78 -2 176 256', rastro: 'quadril', rastroOff: [-30, 0],
    poses: [{ q: [159, 125], t: -88, cab: 0, tz: [160, 240], b: 78, a: -72 }, { q: [127, 186], t: -60, cab: -25, tz: [160, 240], b: 70, a: -80 }],
    ciclo: EXC('desce', 'sobe', 'embaixo', 'em pé'),
    atras: () => chao(246, 70, 262) + sombra(158, 246, 34), frente: (J) => halter(J.punho, 90),
    erro: { poses: [null, { q: [121, 182], t: -36, cab: -45 }], marca: 'lombar', texto: 'Tronco desabando para frente: o peso sai do meio do pé e a lombar faz o trabalho da perna. O halter colado no peito ajuda a manter o tronco em pé.' },
  },
  v_squat: {
    vb: '78 -2 176 256', rastro: 'quadril', rastroOff: [-30, 0],
    poses: [{ q: [159, 125], t: -88, cab: 0, tz: [162, 240], tmO: [10, -6] }, { q: [128, 186], t: -70, cab: -15, tz: [162, 240], tmO: [10, -6] }],
    ciclo: EXC('desce', 'sobe', 'embaixo', 'em pé'),
    atras: (J) => chao(246, 70, 262) + almofada(...costas(J, 17)),
    frente: (J) => { const u = unit(sub(J.ombro, J.quadril)); return almofada(add(J.ombro, mul(u, 12)), add(add(J.ombro, mul(u, 12)), mul(nrm(u), 14))); },
  },
  leg_press: {
    vb: '30 30 240 190', rastro: 'joelho', rastroOff: [-14, -14],
    poses: [{ ...LEG, tz: legAlvo(110), p: -135, tmQ: [-14, -2] }, { ...LEG, tz: legAlvo(80), p: -135, tmQ: [-14, -2] }],
    ciclo: EXC('desce', 'empurra', 'embaixo (~90°)', 'em cima'),
    atras: (J) => legPress(J), frente: (J) => plataforma(sola(J), 45),
    erro: { poses: [null, { t: -126, tz: legAlvo(66) }], marca: 'lombar', texto: 'Descer tanto que o quadril "enrola" e a lombar sai do encosto. Pare com o joelho em ~90°, sem dor.' },
  },
  panturrilha_leg_press: {
    vb: '30 30 240 190', rastro: 'ponta', rastroOff: [10, -10],
    poses: [{ ...LEG, tz: legAlvo(112), p: -155, tmQ: [-14, -2] }, { ...LEG, tz: legAlvo(112), p: -95, tmQ: [-14, -2] }],
    ciclo: PUX('empurra', 'volta', 'segura', 'alonga', 1),
    atras: (J) => legPress(J), frente: (J) => plataforma(add(J.ponta, dir(-45, 6)), 45),
  },
  elevacao_pelvica: {
    vb: '2 36 240 140', rastro: 'quadril', rastroOff: [34, 4],
    poses: [{ o: [72, 100], t: 212, cab: 4, tz: [206, 160], p: 0, tmQ: [-4, -20] }, { o: [72, 100], t: 180, cab: 20, tz: [206, 160], p: 0, tmQ: [-4, -20] }],
    ciclo: PUX('sobe', 'desce', 'segura 1 s', 'embaixo', 1),
    atras: () => chao(167, 4, 238) + sombra(190, 166, 26) + banco(8, 106, 72, 167), frente: (J) => anilha(add(J.quadril, [0, -20]), 22),
    erro: { poses: [null, { t: 166, cab: -10 }], marca: 'lombar', texto: 'Passar do ponto no alto: a lombar arqueia, as costelas abrem e o glúteo desliga. O tronco para paralelo ao chão, com o queixo levemente para baixo.' },
  },
  ponte_gluteo: {
    vb: '16 96 222 88', rastro: 'quadril', rastroOff: [30, 0],
    poses: [{ o: [70, 160], t: 180, cab: 0, tz: [196, 169], b: 4, a: 4 }, { o: [70, 160], t: 158, cab: 22, tz: [196, 169], b: 4, a: 4 }],
    ciclo: PUX('sobe', 'desce', 'segura 1 s', 'embaixo', 1),
    atras: () => chao(176, 16, 238) + sombra(130, 175, 70),
    erro: { poses: [null, { t: 148, cab: 32 }], marca: 'lombar', texto: 'Empurrar com a lombar em vez do glúteo: o quadril passa da linha e as costas arqueiam. Suba até joelho, quadril e ombro ficarem em linha.' },
  },
  stiff: {
    vb: '90 8 170 258', rastro: 'punho', rastroOff: [28, 0],
    poses: [{ q: [159, 137], t: -90, cab: 0, tz: [160, 252], tm: [166, 130] }, { q: [124, 143], t: -16, cab: -12, tz: [160, 252], tm: [170, 186] }],
    ciclo: EXC('desce', 'sobe', 'embaixo', 'em pé'),
    atras: () => CHAO_PE + sombra(160, 258, 30), frente: (J) => anilha(J.punho, 16),
    erro: { poses: [null, { tm: [197, 192] }], marca: 'punho', texto: 'Peso longe do corpo: a lombar segura a carga. A barra desce raspando nas coxas e nas canelas, com o quadril indo para trás.' },
  },
  pull_through: {
    vb: '30 8 220 258', rastro: 'quadril', rastroOff: [-26, 0],
    poses: [{ q: [126, 142], t: -22, cab: -10, tz: [160, 252], tm: [150, 196] }, { q: [159, 137], t: -90, cab: 0, tz: [160, 252], tm: [168, 142] }],
    ciclo: PUX('estende o quadril', 'volta', 'aperta o glúteo', 'alonga', 0.5),
    atras: () => CHAO_PE + sombra(160, 258, 30) + coluna(36, 120, 258), frente: (J) => cabo([44, 240], J.punho) + rolo(J.punho, 4),
  },
  bulgaro: {
    vb: '30 8 210 258', rastro: 'quadril', rastroOff: [26, 0],
    poses: [{ q: [150, 140], t: -88, tz: [178, 252], tzL: [92, 196], pL: 175, b: 92, a: 92 }, { q: [140, 184], t: -78, cab: -10, tz: [178, 252], tzL: [92, 196], pL: 175, b: 92, a: 92 }],
    ciclo: EXC('desce', 'sobe', 'embaixo', 'em cima'),
    atras: () => CHAO_PE + sombra(178, 258, 20) + banco(40, 200, 64, 258), frente: (J) => halter(J.punho, 0),
    erro: { poses: [{ tz: [156, 252] }, { tz: [156, 252], q: [146, 182] }], marca: 'joelho', texto: 'Pé da frente perto demais do banco: o joelho passa muito da ponta do pé e a carga vai toda para ele. Dê um passo maior à frente.' },
  },
  step_up: {
    vb: '60 -30 200 292', rastro: 'quadril', rastroOff: [-26, 0],
    poses: [{ q: [150, 138], t: -86, tz: [200, 210], tzL: [148, 252] }, { q: [194, 96], t: -88, tz: [200, 210], tzL: [190, 210] }, { q: [176, 114], t: -80, tz: [200, 210], tzL: [170, 194] }].map((p) => ({ ...p, b: 92, a: 92 })),
    ciclo: R(['sobe 1 s', 1, 1, 1, { conc: 1, via: 2 }], ['em cima', 0.4, 1, 0.8], ['desce 2 s', 2, 0, 0.7, { via: 2 }], ['embaixo', 0.4, 0, 0.4]),
    atras: () => CHAO_PE + caixote(176, 216, 62, 42),
  },
  extensora: {
    vb: '80 40 200 200', rastro: 'tornozelo', rastroOff: [18, 0],
    poses: [{ q: [140, 160], t: -100, cab: 5, c: 0, k: 90, p: 0, tmQ: [6, 10] }, { q: [140, 160], t: -100, cab: 5, c: 0, k: 45, p: -45, tmQ: [6, 10] }],
    ciclo: PUX('estica até 45°', 'volta', 'segura 1 s', '90°', 1),
    atras: () => chao(236, 80, 280) + banco(100, 172, 80, 236, [0.3, 0.8]) + almofada([124, 168], [112, 90]),
    frente: (J) => rolo(sub(J.tornozelo, mul(nrm(unit(sub(J.tornozelo, J.joelho))), 11)), 8),
  },
  flexora: {
    vb: '80 40 200 200', rastro: 'tornozelo', rastroOff: [0, 16],
    poses: [{ q: [140, 160], t: -100, cab: 5, c: 0, k: 25, p: -65, tmQ: [6, 10] }, { q: [140, 160], t: -100, cab: 5, c: 0, k: 125, p: 35, tmQ: [6, 10] }],
    ciclo: PUX('dobra', 'volta', 'segura 1 s', 'estica', 1),
    atras: () => chao(236, 80, 280) + banco(100, 172, 80, 236, [0.3, 0.8]) + almofada([124, 168], [112, 90]),
    frente: (J) => almofada(add(J.joelho, [-26, -15]), add(J.joelho, [2, -15])) + rolo(add(J.tornozelo, mul(nrm(unit(sub(J.tornozelo, J.joelho))), 10)), 8),
    erro: { poses: [null, { q: [140, 148], t: -82 }], marca: 'quadril', texto: 'Tirar o quadril do banco para dobrar mais: a lombar entra. Quadril colado; ajuste a trava da coxa.' },
  },
  mesa_flexora: {
    vb: '0 60 276 140', rastro: 'tornozelo', rastroOff: [0, 0],
    poses: [{ q: [140, 130], t: 0, cab: 4, c: 180, k: 180, p: 90, tm: [244, 148] }, { q: [140, 130], t: 0, cab: 4, c: 180, k: 290, p: 200, tm: [244, 148] }],
    ciclo: PUX('dobra', 'volta', 'segura 1 s', 'estica', 1),
    atras: () => chao(196, 0, 276) + banco(32, 144, 214, 196, [0.1, 0.9]),
    frente: (J) => rolo(add(J.tornozelo, mul(nrm(unit(sub(J.tornozelo, J.joelho))), 10)), 8),
    erro: { poses: [null, { q: [140, 120], t: 12 }], marca: 'quadril', texto: 'Quadril subindo do banco: a lombar compensa. Quadril colado na almofada o tempo todo.' },
  },
  panturrilha_pe: {
    vb: '84 0 160 270', rastro: 'tornozelo', rastroOff: [-22, 0],
    poses: [{ q: [150, 137], t: -90, tz: [150, 252], p: -15, tmO: [8, -10] }, { q: [157, 115], t: -90, tz: [157.8, 230.4], p: 55, tmO: [8, -10] }],
    ciclo: R(['sobe 1 s', 1, 1, 1, 1], ['segura 1 s', 1, 1, 1], ['desce 3 s', 3, 0, 0.7], ['alonga embaixo', 0.5, 0, 0.5]),
    atras: () => chao(266, 84, 244) + caixote(158, 253, 56, 13), meio: (J) => almofada(add(J.ombro, [-16, -11]), add(J.ombro, [18, -11])), // almofada atrás do corpo: na frente parecia um chapéu
  },
  calcanhar_anilha: {
    vb: '84 0 160 266', rastro: 'tornozelo', rastroOff: [-22, 0],
    poses: [{ q: [149, 136], t: -90, tz: [150, 251], p: -8, cL: 95, kL: 165, pL: 120, tm: [200, 110] }, { q: [156, 119], t: -90, tz: [155.7, 234.1], p: 45, cL: 95, kL: 165, pL: 120, tm: [200, 110] }],
    ciclo: R(['sobe 3 s', 3, 1, 1, 1], ['parado 2 s', 2, 1, 1], ['desce 3 s', 3, 0, 0.7], ['embaixo', 0.5, 0, 0.4]),
    atras: () => CHAO_PE + coluna(210, 60, 258) + `<ellipse cx="172" cy="255" rx="15" ry="4" fill="${V.eq2}"/>`,
  },
  panturrilha_sentado: {
    vb: '80 20 190 216', rastro: 'tornozelo', rastroOff: [-18, 0],
    poses: [{ q: [140, 160], t: -92, tz: [200, 216], p: -20, tmQ: [40, -16] }, { q: [140, 160], t: -92, tz: [203.5, 196.3], p: 40, tmQ: [40, -16] }],
    ciclo: R(['sobe 1 s', 1, 1, 1, 1], ['segura 1 s', 1, 1, 1], ['desce 2 s', 2, 0, 0.7], ['alonga embaixo', 0.5, 0, 0.5]),
    atras: () => chao(228, 80, 270) + banco(100, 172, 60, 228, [0.5]) + caixote(204, 214, 34, 14),
    frente: (J) => almofada(add(J.joelho, [-18, -16]), add(J.joelho, [8, -16])),
  },
  tibial: {
    vb: '80 10 190 236', rastro: 'ponta', rastroOff: [16, 0],
    poses: [{ q: [140, 150], t: -92, tz: [196, 208], p: 45, tmQ: [-14, 8] }, { q: [140, 150], t: -92, tz: [196, 208], p: -30, tmQ: [-14, 8] }],
    ciclo: R(['sobe a ponta 1 s', 1, 1, 1, 1], ['segura', 0.5, 1, 1], ['desce 1,5 s', 1.5, 0, 0.7], ['embaixo', 0.3, 0, 0.4]),
    atras: () => chao(240, 80, 270) + banco(96, 162, 80, 240),
    frente: (J) => disco(add(J.ponta, mul(nrm(dir(J.pAng)), -7)), 7),
  },
  tibial_parede: {
    vb: '96 0 150 266', rastro: 'ponta', rastroOff: [10, -10],
    poses: [EP({ q: [150, 138], t: -97, tz: [176, 252], p: 0, b: 95, a: 95 }), EP({ q: [150, 138], t: -97, tz: [176, 252], p: -35, b: 95, a: 95 })],
    ciclo: R(['sobe a ponta 1 s', 1, 1, 1, 1], ['segura', 0.5, 1, 1], ['desce 1,5 s', 1.5, 0, 0.7], ['embaixo', 0.3, 0, 0.4]),
    atras: () => CHAO_PE + `<rect x="104" y="0" width="12" height="258" fill="${V.eq}"/>`,
  },

  // ---------------- core ----------------
  prancha: {
    vb: '-6 118 250 90', semTrilha: true,
    poses: [{ q: [126, 163], t: -4, cab: 14, tz: [10, 192], p: 85, b: 90, a: 0 }, { q: [126, 161.5], t: -4.5, cab: 14, tz: [10, 192], p: 85, b: 90, a: 0 }],
    ciclo: R(['segura firme', 2, 1, 0.9, 1], ['respira', 2, 0, 0.9]),
    atras: () => chao(200, -6, 244),
    erro: { poses: [{ q: [126, 176], t: -12 }, { q: [126, 175], t: -12 }], marca: 'quadril', texto: 'Quadril caído (ou alto demais): a lombar segura o peso. Linha reta da cabeça ao calcanhar, abdômen e glúteo contraídos.' },
  },

  // ---------------- vista de FRENTE ----------------
  abducao: {
    vb: '50 20 200 210', rastro: 'joelhoD', rastroOff: [14, 0],
    poses: [
      { ombroE: [124, 64], ombroD: [176, 64], cotoveloE: [116, 100], cotoveloD: [184, 100], punhoE: [114, 132], punhoD: [186, 132], quadrilE: [136, 140], quadrilD: [164, 140], joelhoE: [140, 168], joelhoD: [160, 168], tornozeloE: [138, 212], tornozeloD: [162, 212] },
      { ombroE: [124, 64], ombroD: [176, 64], cotoveloE: [116, 100], cotoveloD: [184, 100], punhoE: [114, 132], punhoD: [186, 132], quadrilE: [136, 140], quadrilD: [164, 140], joelhoE: [112, 164], joelhoD: [188, 164], tornozeloE: [118, 210], tornozeloD: [182, 210] }],
    ciclo: PUX('abre', 'volta', 'segura', 'fecha sem bater', 0.5),
    atras: () => chao(224, 50, 250) + `<rect x="108" y="146" width="84" height="16" rx="6" fill="${V.eq2}"/>` + linhaEq([150, 162], [150, 224], 8, V.eq),
    frente: (J) => [['E', -1], ['D', 1]].map(([s, l]) => `<rect x="${f1(J[`joelho${s}`][0] + l * 14 - 4)}" y="${f1(J[`joelho${s}`][1] - 12)}" width="8" height="24" rx="3" fill="${V.eq2}"/>`).join(''),
  },
  abducao_elastico: {
    vb: '50 -6 200 272', rastro: 'tornozeloD', rastroOff: [10, 0],
    poses: [
      { ombroE: [124, 54], ombroD: [176, 54], cotoveloE: [118, 90], cotoveloD: [182, 90], punhoE: [116, 122], punhoD: [184, 122], quadrilE: [138, 130], quadrilD: [162, 130], joelhoE: [134, 188], joelhoD: [166, 188], tornozeloE: [132, 246], tornozeloD: [168, 246] },
      { ombroE: [124, 54], ombroD: [176, 54], cotoveloE: [118, 90], cotoveloD: [182, 90], punhoE: [116, 122], punhoD: [184, 122], quadrilE: [138, 130], quadrilD: [162, 130], joelhoE: [134, 188], joelhoD: [186, 184], tornozeloE: [132, 246], tornozeloD: [208, 238] }],
    ciclo: PUX('abre', 'volta', 'segura', 'junta', 0.5),
    atras: () => chao(258, 50, 250),
    frente: (J) => `<path d="M${pt(add(J.joelhoE, [-4, 8]))}L${pt(add(J.joelhoD, [4, 8]))}" stroke="${V.eq2}" stroke-width="4" stroke-linecap="round"/>`,
  },
  elevacao_lateral: {
    vb: '30 -6 240 272', rastro: 'punhoD', rastroOff: [8, 0],
    poses: [
      { ombroE: [124, 54], ombroD: [176, 54], cotoveloE: [116, 88], cotoveloD: [184, 88], punhoE: [113, 120], punhoD: [187, 120], quadrilE: [138, 130], quadrilD: [162, 130], joelhoE: [136, 188], joelhoD: [164, 188], tornozeloE: [134, 246], tornozeloD: [166, 246] },
      { ombroE: [124, 54], ombroD: [176, 54], cotoveloE: [90, 58], cotoveloD: [210, 58], punhoE: [59, 62], punhoD: [241, 62], quadrilE: [138, 130], quadrilD: [162, 130], joelhoE: [136, 188], joelhoD: [164, 188], tornozeloE: [134, 246], tornozeloD: [166, 246] }],
    ciclo: PUX('sobe', 'desce', 'segura', 'embaixo', 0.3),
    atras: () => chao(258, 40, 260), frente: (J) => halter(J.punhoE, 90) + halter(J.punhoD, 90),
    erro: { poses: [null, { cotoveloE: [92, 40], cotoveloD: [208, 40], punhoE: [64, 20], punhoD: [236, 20], ombroE: [124, 48], ombroD: [176, 48] }], marca: 'ombroD', texto: 'Subir acima do ombro e encolher: o trapézio rouba o trabalho. Pare na linha do ombro, ombros longe das orelhas.' },
  },
  prancha_lateral: {
    vb: '20 40 270 175', rastro: 'tornozeloD', rastroOff: [12, 0],
    poses: [
      { ombroE: [92, 140], ombroD: [100, 118], cotoveloE: [92, 176], cotoveloD: [118, 150], punhoE: [118, 184], punhoD: [130, 138], quadrilE: [160, 160], quadrilD: [164, 148], joelhoE: [214, 174], joelhoD: [216, 162], tornozeloE: [262, 186], tornozeloD: [262, 174] },
      { ombroE: [92, 140], ombroD: [100, 118], cotoveloE: [92, 176], cotoveloD: [118, 150], punhoE: [118, 184], punhoD: [130, 138], quadrilE: [160, 160], quadrilD: [164, 148], joelhoE: [214, 174], joelhoD: [210, 128], tornozeloE: [262, 186], tornozeloD: [252, 104] }],
    ciclo: PUX('sobe a perna', 'desce', 'segura', 'prancha', 0.5),
    atras: () => chao(192, 20, 290),
    erro: { poses: [{ quadrilE: [160, 176], quadrilD: [164, 164] }, { quadrilE: [160, 176], quadrilD: [164, 164] }], marca: 'quadrilE', texto: 'Quadril caindo: a lombar e o ombro seguram o peso. Linha reta do ombro ao pé.' },
  },
  copenhagen: {
    vb: '20 30 270 196', rastro: 'quadrilE', rastroOff: [0, 18],
    poses: [
      { ombroE: [92, 150], ombroD: [100, 128], cotoveloE: [92, 186], cotoveloD: [118, 160], punhoE: [118, 194], punhoD: [130, 148], quadrilE: [160, 170], quadrilD: [164, 158], joelhoE: [206, 196], joelhoD: [212, 136], tornozeloE: [240, 222], tornozeloD: [256, 126] },
      { ombroE: [92, 132], ombroD: [100, 110], cotoveloE: [92, 168], cotoveloD: [118, 142], punhoE: [118, 196], punhoD: [130, 130], quadrilE: [160, 144], quadrilD: [164, 132], joelhoE: [214, 150], joelhoD: [216, 132], tornozeloE: [240, 178], tornozeloD: [258, 126] }],
    ciclo: PUX('sobe', 'desce', 'segura', 'embaixo', 0.5),
    atras: () => chao(222, 20, 290) + banco(222, 130, 60, 222),
  },
};
POSES.adutora = { ...POSES.abducao, poses: [POSES.abducao.poses[1], POSES.abducao.poses[0]], ciclo: PUX('fecha', 'abre', 'segura', 'abre sem forçar', 0.5) };

// ================= montagem =================
function defs(g) {
  return `<defs><linearGradient id="${g}P" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color:var(--fig-p0,#8ff3ff)"/><stop offset="1" style="stop-color:var(--fig-p1,#0ea5c6)"/></linearGradient>` +
    `<linearGradient id="${g}S" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color:var(--fig-s0,#fde68a)"/><stop offset="1" style="stop-color:var(--fig-s1,#d97706)"/></linearGradient>` +
    `<linearGradient id="${g}K" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:color-mix(in srgb, var(--fig-pele,#2e3b5c) 78%, #fff)"/><stop offset=".6" style="stop-color:var(--fig-pele,#2e3b5c)"/></linearGradient></defs>`;
}
// articulações de uma pose (lado ou frente) — usado também pelos testes
export function juntas(P, pose) { return ehFrente(pose) ? { J: pose, K: null } : fk(pose, P); }

const cacheRastro = new Map();
function rastroSVG(id, P, poses, erro) {
  const key = `${id}|${erro ? 1 : 0}`;
  if (cacheRastro.has(key)) return cacheRastro.get(key);
  const T = duracao(P), N = 72, pts = [], ponto = (tau) => juntas(P, estado(P, poses, tau).pose).J[P.rastro];
  for (let i = 0; i <= N; i += 3) pts.push(ponto((i / N) * T));
  let acc = 0, seta = '';
  for (const c of P.ciclo) {
    if (c.conc) {
      const a = ponto(acc + c.s * 0.72), b = ponto(acc + c.s * 0.8);
      if (len(sub(b, a)) > 0.2) { const u = unit(sub(b, a)), n = nrm(u), p = add(b, mul(u, 4)); seta = `<path d="M${pt(p)}L${pt(add(sub(p, mul(u, 9)), mul(n, 5)))}L${pt(sub(sub(p, mul(u, 9)), mul(n, 5)))}Z" fill="${V.txt2}"/>`; }
    }
    acc += c.s;
  }
  const s = `<g transform="translate(${P.rastroOff || [16, 0]})" opacity=".85"><path d="${caminho(pts, false)}" fill="none" stroke="${V.txt2}" stroke-width="1.6" stroke-dasharray="3 4" stroke-linecap="round"/>${seta}</g>`;
  cacheRastro.set(key, s);
  return s;
}

// pose do pico (fim da fase concêntrica): é a que fica parada com "reduzir movimento"
const picoIdx = (P) => (P.ciclo.find((c) => c.conc) || P.ciclo[0]).para;
const outroIdx = (P) => (picoIdx(P) === 0 ? 1 : 0);

function desenho(id, { prim, sec, g, pose, forca = 0.85, erro = false, trilha = true, fantasma = null }) {
  const P = POSES[id];
  const o = { g, prim, sec, I: forca };
  const r = ehFrente(pose) ? corpoFrente(pose, P, o) : corpoLado(pose, P, o);
  const K = r.K || {};
  let s = (P.atras ? P.atras(r.J, K) : '');
  if (fantasma) { const f = ehFrente(fantasma) ? corpoFrente(fantasma, P, o) : corpoLado(fantasma, P, o); s += `<g opacity=".22">${f.svg}</g>`; }
  s += r.svg + (P.frente ? P.frente(r.J, K) : '');
  if (trilha && !P.semTrilha && P.rastro) s += rastroSVG(id, P, posesDe(P, erro), erro);
  if (erro && P.erro?.marca) { const m = r.J[P.erro.marca]; if (m) s += `<circle cx="${f1(m[0])}" cy="${f1(m[1])}" r="17" fill="none" stroke="${V.amb}" stroke-width="2.4" stroke-dasharray="5 4"/>`; }
  return s;
}

// ---------------- animação: um laço só para todas as figuras na tela ----------------
const REG = new Map();
const reduzido = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const figT = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('figt') : null; // dev: congela o relógio
let relogio = figT != null ? +figT : 0, tAnt = 0, rodando = false;
function laco(now) {
  const dt = tAnt ? Math.min(0.1, (now - tAnt) / 1000) : 0; tAnt = now;
  if (typeof document !== 'undefined' && document.hidden) { requestAnimationFrame(laco); return; }
  if (figT == null) relogio += dt;
  const alt = innerHeight;
  for (const [k, r] of REG) {
    if (!r.el) { r.el = document.querySelector(`svg[data-fig="${k}"]`); if (!r.el) { if (++r.idade > 60) REG.delete(k); continue; } }
    if (!r.el.isConnected) { REG.delete(k); continue; }
    const b = r.el.getBoundingClientRect();
    if (b.bottom < 0 || b.top > alt || !b.width) continue;
    const P = POSES[r.id], st = estado(P, posesDe(P, r.erro), relogio);
    r.el.lastChild.innerHTML = desenho(r.id, { ...r, pose: st.pose, forca: st.forca });
    if (st.seg !== r.seg) {
      r.seg = st.seg;
      const ch = r.chips || (r.chips = document.querySelector(`[data-fases="${k}"]`));
      if (ch) [...ch.children].forEach((c, i) => c.classList.toggle('on', i === st.seg));
    }
  }
  if (REG.size && figT == null) requestAnimationFrame(laco); else { rodando = false; tAnt = 0; } // relógio congelado (?figt=): desenha uma vez só
}

// figura(id) → <svg> (animado se possível). quadro: índice de pose fixa (miniaturas, galeria parada).
export function figura(id, { prim = [], sec = [], rotulo = '', animar = true, quadro = null, trilha = true } = {}) {
  const P = POSES[id];
  if (!P) return '';
  const g = `fg${++uid}`;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const base = { prim, sec, g, trilha };
  let conteudo;
  if (quadro !== null) conteudo = desenho(id, { ...base, pose: P.poses[quadro], trilha: false });
  else if (!animar || reduzido()) conteudo = desenho(id, { ...base, pose: P.poses[picoIdx(P)], fantasma: P.poses[outroIdx(P)] });
  else {
    REG.set(g, { id, ...base, erro: false, idade: 0 });
    conteudo = desenho(id, { ...base, pose: estado(P, P.poses, relogio).pose });
    if (!rodando && typeof requestAnimationFrame !== 'undefined') { rodando = true; requestAnimationFrame(laco); }
  }
  return `<svg class="figura" viewBox="${P.vb}" role="img" aria-label="${esc(rotulo)}"${REG.has(g) ? ` data-fig="${g}"` : ''}>${defs(g)}<g>${conteudo}</g></svg>`;
}

// figura parada num instante do ciclo (folha de contato em tools/figuras/folha.html, testes visuais)
export function figuraEm(id, tau, { prim = [], sec = [], erro = false } = {}) {
  const P = POSES[id], g = `fg${++uid}`, st = estado(P, posesDe(P, erro), tau);
  return `<svg class="figura" viewBox="${P.vb}">${defs(g)}<g>${desenho(id, { prim, sec, g, pose: st.pose, forca: st.forca, erro })}</g></svg>`;
}

// figura + fases do ritmo (acendem junto) + "Ver o erro comum" (quando a pose tem)
export function figuraCompleta(id, opts = {}) {
  const P = POSES[id];
  if (!P) return '';
  const svg = figura(id, opts);
  const g = `fg${uid}`;
  const anim = REG.has(g);
  const fases = `<div class="fig-fases"${anim ? ` data-fases="${g}"` : ''}>${P.ciclo.map((c) => `<span>${c.rot}</span>`).join('')}</div>`;
  const erro = opts.comErro !== false && P.erro && anim ? `<button class="chip fig-erro-btn" data-fig-erro="${g}" aria-pressed="false">Ver o erro comum</button><p class="fig-erro" hidden>${P.erro.texto}</p>` : '';
  return `<div class="fig-anim">${svg}${fases}${erro}</div>`;
}
if (typeof document !== 'undefined') {
  document.addEventListener('click', (ev) => {
    const b = ev.target.closest?.('[data-fig-erro]');
    if (!b) return;
    const r = REG.get(b.dataset.figErro);
    if (!r) return;
    r.erro = !r.erro;
    b.setAttribute('aria-pressed', r.erro);
    b.textContent = r.erro ? 'Ver o jeito certo' : 'Ver o erro comum';
    const p = b.nextElementSibling;
    if (p) p.hidden = !r.erro;
  });
}

// ---------------- mapa muscular (frente e costas) ----------------
// [id, path, espelha?, tom]; desenhado na metade esquerda (x < 100) e espelhado
const FRENTE = [
  ['cabeca', 'M100 8c-13 0-21 10-21 24 0 12 7 24 21 24s21-12 21-24c0-14-8-24-21-24z', false, 'pele'],
  ['pescoco', 'M89 52c1 8 0 14-2 18h26c-2-4-3-10-2-18-7 4-15 4-22 0z', false, 'pele'],
  ['trapezio', 'M88 66c-8 5-17 8-26 10 8 2 18 2 28-2z', true],
  ['deltoide', 'M62 76c-12 1-20 9-21 22-1 8 0 14 2 18 4-4 8-6 12-6 0-10 4-20 13-28-1-3-3-5-6-6z', true],
  ['peitoral', 'M70 80c8-5 18-6 29-4v34c-10 6-23 6-32 0-4-3-5-8-4-13 1-7 3-13 7-17z', true],
  ['biceps', 'M44 116c-4 10-5 22-3 34 6 4 13 3 17-2 1-12 0-24-3-34-4-2-8-1-11 2z', true],
  ['antebraco', 'M41 152c-5 16-7 34-6 52 4 2 9 2 13 0 4-16 8-34 10-54-6 4-12 4-17 2z', true],
  ['mao', 'M35 206c-2 8-1 16 3 20 4 2 8 0 10-4 1-6 0-12 0-16-4 2-9 2-13 0z', true, 'pele'],
  ['abdomen', 'M88 114h11v18H86zM87 134h12v18H86zM87 154h12v18H87zM88 174h11v22c-4 0-8-2-11-6z', true],
  ['obliquo', 'M67 112c-2 26 2 52 12 76l6 2V114c-6 1-12 0-18-2z', true],
  ['quadriceps', 'M78 200c-10 16-14 40-12 66 1 12 4 22 8 30 6 3 12 2 16-2 2-20 4-42 6-64 1-10-2-20-8-28-4-1-7-2-10-2z', true],
  ['adutor', 'M96 204c-2 22-4 42-6 60 4-4 7-10 9-16V206z', true],
  ['joelho', 'M74 298c-2 5-1 10 3 13 4 2 9 1 11-2 1-4 0-8-2-11-4 1-8 1-12 0z', true, 'pele'],
  ['tibial', 'M76 312c-3 18-2 38 2 58h6c2-20 3-40 2-58-3 2-7 2-10 0z', true],
  ['panturrilha', 'M70 314c-5 12-6 26-3 40 2 6 6 10 10 14-3-18-4-36-1-54-2 0-4 0-6 0z', true],
  ['pe', 'M74 372c-3 6-6 12-6 18h22c0-6-1-12-3-18z', true, 'pele'],
];
const COSTAS = [
  ['cabeca', 'M100 8c-13 0-21 10-21 24 0 12 7 24 21 24s21-12 21-24c0-14-8-24-21-24z', false, 'pele'],
  ['pescoco', 'M89 52c1 8 0 14-2 18h26c-2-4-3-10-2-18-7 4-15 4-22 0z', false, 'pele'],
  ['trapezio', 'M100 58c-4 8-12 14-36 20 12 2 22 6 28 14 3 12 6 24 8 34V58z', true],
  ['deltoide', 'M62 78c-12 1-20 9-21 22-1 8 0 14 2 18 4-4 8-6 12-6 0-10 4-20 13-28-1-3-3-5-6-6z', true],
  ['dorsal', 'M70 92c-4 14-4 30 2 46 6 14 14 26 26 34v-48c-6-12-14-24-28-32z', true],
  ['triceps', 'M44 116c-4 10-5 22-3 34 6 4 13 3 17-2 1-12 0-24-3-34-4-2-8-1-11 2z', true],
  ['antebraco', 'M41 152c-5 16-7 34-6 52 4 2 9 2 13 0 4-16 8-34 10-54-6 4-12 4-17 2z', true],
  ['mao', 'M35 206c-2 8-1 16 3 20 4 2 8 0 10-4 1-6 0-12 0-16-4 2-9 2-13 0z', true, 'pele'],
  ['lombar', 'M99 172c-6-4-12-10-16-16v34l16 6z', true],
  ['gluteo_medio', 'M84 188c-6 0-10 4-12 10 6-2 12-2 18 0z', true],
  ['gluteo', 'M98 196c-8-2-16-2-22 2-6 6-7 18-4 28 6 6 16 8 26 4z', true],
  ['posterior', 'M74 232c-6 20-8 44-6 66 6 4 14 4 20 0 2-22 4-44 8-64-8 2-16 2-22-2z', true],
  ['adutor', 'M96 234c-2 18-4 36-6 52 4-4 7-10 9-16V234z', true],
  ['joelho', 'M72 300c-1 4 0 9 4 11 4 2 9 1 11-2 1-3 0-7-2-9-4 1-9 1-13 0z', true, 'pele'],
  ['panturrilha', 'M70 312c-6 14-6 30-2 44 3 6 8 10 12 12 4-18 6-36 4-56-5 2-10 2-14 0z', true],
  ['pe', 'M74 370c-3 6-6 12-6 20h22c0-8-1-14-3-20z', true, 'pele'],
];
const SIL = 'M100 54L88 56L64 72L46 80L38 96L38 120L36 150L32 206L32 226L42 230L50 224L54 200L58 156L62 124L66 118L66 150L70 186L72 206L64 248L64 280L70 302L64 334L68 360L72 372L66 392L92 392L90 372L90 330L92 302L96 268L100 214Z';
const DETALHE = {
  frente: 'M86 214c-2 26-4 52-6 76M70 230c4 20 6 40 6 60M54 84c2 8 2 16 0 24M48 118c4 10 6 20 6 32M76 316c-2 14-2 30 0 46',
  costas: 'M82 98c4 10 6 22 6 34M54 84c2 8 2 16 0 24M48 120c4 10 6 20 6 30M84 238c-2 22-4 44-4 62M76 318c0 14 2 28 4 40',
};
const ESPELHO = 'transform="translate(200 0) scale(-1 1)"';
function vista(partes, prim, sec, lado, g) {
  const cor = (id, tom) => prim.includes(id) ? `url(#${g}P)` : sec.includes(id) ? `url(#${g}S)` : tom === 'pele' ? V.peleL : V.musc;
  const sil = `<path d="${SIL}" fill="${V.peleL}"/><path d="${SIL}" ${ESPELHO} fill="${V.peleL}"/>`;
  const det = (t) => `<path d="${DETALHE[lado]}" ${t} fill="none" stroke="${V.linha}" stroke-opacity=".45" stroke-width="1.2" stroke-linecap="round"/>`;
  return sil + partes.map(([id, d, esp, tom]) => {
    const p = `<path d="${d}" fill="${cor(id, tom)}" stroke="${V.linha}" stroke-width="1.6" stroke-linejoin="round"/>`;
    return esp ? p + `<path d="${d}" ${ESPELHO} fill="${cor(id, tom)}" stroke="${V.linha}" stroke-width="1.6" stroke-linejoin="round"/>` : p;
  }).join('') + det('') + det(ESPELHO);
}
// so: 'frente' | 'costas' | null (as duas). Sem `so`, escolhe a vista que mostra o principal.
export const NA_FRENTE = new Set(['peitoral', 'biceps', 'abdomen', 'obliquo', 'quadriceps', 'tibial', 'adutor']);
export function mapa({ prim = [], sec = [], so = null, rotulo = 'Músculos trabalhados' } = {}) {
  const g = `mp${++uid}`;
  if (so === 'auto') so = prim.some((m) => NA_FRENTE.has(m)) ? 'frente' : 'costas';
  if (so) {
    const corpoV = so === 'frente' ? vista(FRENTE, prim, sec, 'frente', g) : vista(COSTAS, prim, sec, 'costas', g);
    return `<svg class="mapa" viewBox="0 0 200 400" role="img" aria-label="${rotulo}">${defs(g)}${corpoV}</svg>`;
  }
  return `<svg class="mapa" viewBox="0 0 400 400" role="img" aria-label="${rotulo}">${defs(g)}<g>${vista(FRENTE, prim, sec, 'frente', g)}</g><g transform="translate(200 0)">${vista(COSTAS, prim, sec, 'costas', g)}</g></svg>`;
}
