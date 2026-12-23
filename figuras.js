// Rotina v9 — ilustrações PRÓPRIAS dos exercícios (SVG gerado por código, zero imagem externa).
// O repo é público e os bancos de fotos grátis não têm licença clara — por isso tudo é desenhado
// aqui. Dois desenhos:
//   1. figura(id) — a pessoa fazendo o movimento (2 poses que alternam por CSS: .pa/.pb).
//      Membros = traço grosso com ponta redonda (afina em 3 trechos); músculos = "ventres" ovais
//      por cima. Principal em --fig-p (ciano no tema padrão), ajuda em --fig-s (âmbar).
//   2. mapa({prim, sec}) — corpo de frente e de costas com os músculos separados.
// Poses por ÂNGULO (cinemática direta): comprimentos fixos, então nenhum membro "estica" entre as
// poses. Ângulos em graus no sistema do SVG (0 = direita, 90 = para baixo). Figura de lado olha
// para a DIREITA. Galeria de revisão: ?figuras=1 no app.

const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
const mul = (a, k) => [a[0] * k, a[1] * k];
const len = (a) => Math.hypot(a[0], a[1]);
const r1 = (x) => Math.round(x * 10) / 10;
const rad = (g) => (g * Math.PI) / 180;
const dir = (g, L) => [Math.cos(rad(g)) * L, Math.sin(rad(g)) * L];

// cores vêm de variáveis CSS (mudam com o tema); o fallback é o tema padrão
const V = {
  pele: 'var(--fig-pele, #2e3b5c)', peleL: 'var(--fig-pele-longe, #1f2841)', musc: 'var(--fig-musc, #566ea3)',
  muscL: 'var(--fig-musc-longe, #2d3a5c)', linha: 'var(--fig-linha, #0b1220)', eq: 'var(--fig-equip, #2c3a5a)', eq2: 'var(--fig-equip-2, #3d4f78)',
};
let uid = 0; // ids únicos de gradiente por SVG (vários desenhos na mesma tela)

// ---------------- cinemática ----------------
const L = { tronco: 76, coxa: 58, canela: 58, braco: 35, antebraco: 32, pe: 18, pescoco: 25 };
// a: { q: [x,y] quadril, t: tronco, c: coxa, k: canela, p: pé, b: braço, a: antebraço,
//      cL/kL/pL/bL/aL: lado LONGE (default = perto), dq/dqL: deslocamento do quadril longe, cab: inclinação da cabeça }
function fk(a) {
  const J = {}, Lj = {};
  J.quadril = a.q;
  J.ombro = add(a.q, dir(a.t, L.tronco));
  J.cabeca = add(J.ombro, dir(a.t + (a.cab || 0), L.pescoco));
  J.joelho = add(J.quadril, dir(a.c, L.coxa));
  J.tornozelo = add(J.joelho, dir(a.k, L.canela));
  J.ponta = add(J.tornozelo, dir(a.p ?? 0, L.pe));
  J.cotovelo = add(J.ombro, dir(a.b, L.braco));
  J.punho = add(J.cotovelo, dir(a.a, L.antebraco));
  const qL = add(a.q, a.dqL || [-3, 0]);
  Lj.quadril = qL;
  Lj.joelho = add(qL, dir(a.cL ?? a.c, L.coxa));
  Lj.tornozelo = add(Lj.joelho, dir(a.kL ?? a.k, L.canela));
  Lj.ponta = add(Lj.tornozelo, dir(a.pL ?? a.p ?? 0, L.pe));
  const oL = add(J.ombro, [-3, 0]);
  Lj.ombro = oL;
  Lj.cotovelo = add(oL, dir(a.bL ?? a.b, L.braco));
  Lj.punho = add(Lj.cotovelo, dir(a.aL ?? a.a, L.antebraco));
  return { J, L: Lj };
}

// ---------------- vista de LADO ----------------
// osso: [de, até, largura A, largura B, músculos: [id, lado(+1 = normal à esquerda de A→B), t, comprimento, espessura]]
// Olhando para a direita: no tronco +n = frente; nos membros +n = trás (proximal→distal).
const OSSOS = {
  tronco: ['quadril', 'ombro', 13.5, 15, [['abdomen', 1, 0.3, 0.42, 0.55], ['peitoral', 1, 0.76, 0.3, 0.6], ['lombar', -1, 0.25, 0.4, 0.45], ['dorsal', -1, 0.66, 0.48, 0.55]]],
  coxa: ['quadril', 'joelho', 14, 8.5, [['quadriceps', -1, 0.5, 0.78, 0.78], ['posterior', 1, 0.55, 0.7, 0.62]]],
  canela: ['joelho', 'tornozelo', 7.5, 4.5, [['tibial', -1, 0.45, 0.6, 0.45], ['panturrilha', 1, 0.33, 0.5, 0.95]]],
  braco: ['ombro', 'cotovelo', 7.5, 6, [['biceps', -1, 0.55, 0.66, 0.65], ['triceps', 1, 0.5, 0.7, 0.62], ['deltoide', 1, 0.08, 0.36, 0.95]]],
  antebraco: ['cotovelo', 'punho', 6, 4, [['antebraco', -1, 0.35, 0.6, 0.6]]],
};

function base(A, B, wa, wb, cor) {
  let s = '';
  for (let i = 0; i < 3; i++) {
    const P = add(A, mul(sub(B, A), i / 3)), Q = add(A, mul(sub(B, A), (i + 1) / 3));
    const w = wa + (wb - wa) * (i + 0.5) / 3;
    s += `<line x1="${r1(P[0])}" y1="${r1(P[1])}" x2="${r1(Q[0])}" y2="${r1(Q[1])}" stroke="${cor}" stroke-width="${r1(2 * w)}" stroke-linecap="round"/>`;
  }
  return s;
}
function ventre(A, B, wa, wb, [, lado, t, comp, esp], fill, longe) {
  const d = sub(B, A), Ln = len(d) || 1, n = [-d[1] / Ln, d[0] / Ln];
  const w = wa + (wb - wa) * t;
  const c = add(add(A, mul(d, t)), mul(n, lado * w * (1 - esp * 0.62)));
  const ang = Math.atan2(d[1], d[0]) * 180 / Math.PI;
  return `<ellipse cx="${r1(c[0])}" cy="${r1(c[1])}" rx="${r1(Ln * comp / 2)}" ry="${r1(w * esp * 0.66)}" transform="rotate(${r1(ang)} ${r1(c[0])} ${r1(c[1])})" fill="${fill}" stroke="${V.linha}" stroke-opacity="${longe ? 0.25 : 0.4}" stroke-width=".9"/>`;
}
function corMusc(id, prim, sec, longe, g) {
  if (longe) return prim.includes(id) || sec.includes(id) ? V.musc : V.muscL;
  return prim.includes(id) ? `url(#${g}P)` : sec.includes(id) ? `url(#${g}S)` : V.musc;
}
function osso(nome, J, prim, sec, longe, g, def = OSSOS) {
  const [a, b, wa, wb, musc] = def[nome];
  const A = J[a], B = J[b];
  if (!A || !B) return '';
  return base(A, B, wa + 1.6, wb + 1.6, V.linha) + base(A, B, wa, wb, longe ? V.peleL : V.pele) +
    musc.map((m) => ventre(A, B, wa, wb, m, corMusc(m[0], prim, sec, longe, g), longe)).join('');
}
function gluteo(J, prim, sec, g) {
  const A = J.quadril, B = J.joelho, d = sub(B, A), Ln = len(d), n = [-d[1] / Ln, d[0] / Ln];
  const c = add(add(A, mul(d, 0.1)), mul(n, 9));
  const ang = Math.atan2(d[1], d[0]) * 180 / Math.PI;
  return `<ellipse cx="${r1(c[0])}" cy="${r1(c[1])}" rx="16" ry="11.5" transform="rotate(${r1(ang)} ${r1(c[0])} ${r1(c[1])})" fill="${corMusc('gluteo', prim, sec, false, g)}" stroke="${V.linha}" stroke-width="1.4"/>`;
}
function cabeca(J) {
  const h = J.cabeca, o = J.ombro, u = mul(sub(h, o), 1 / len(sub(h, o)));
  const p = add(o, mul(u, 10));
  return `<line x1="${r1(o[0])}" y1="${r1(o[1])}" x2="${r1(p[0])}" y2="${r1(p[1])}" stroke="${V.linha}" stroke-width="13" stroke-linecap="round"/>` +
    `<line x1="${r1(o[0])}" y1="${r1(o[1])}" x2="${r1(p[0])}" y2="${r1(p[1])}" stroke="${V.pele}" stroke-width="10" stroke-linecap="round"/>` +
    `<circle cx="${r1(h[0])}" cy="${r1(h[1])}" r="16" fill="${V.pele}" stroke="${V.linha}" stroke-width="1.6"/>`;
}
function pe(J, longe) {
  const t = J.tornozelo, p = J.ponta; if (!t || !p) return '';
  const d = sub(p, t), Ln = len(d) || 1, n = [-d[1] / Ln, d[0] / Ln];
  const calc = add(t, mul(d, -0.3));
  const pts = [add(calc, mul(n, -4)), add(p, mul(n, -2)), add(p, mul(n, 3)), add(calc, mul(n, 5))];
  return `<path d="M${pts.map((x) => `${r1(x[0])} ${r1(x[1])}`).join('L')}Z" fill="${longe ? V.peleL : V.pele}" stroke="${V.linha}" stroke-width="1.4" stroke-linejoin="round"/>`;
}
function mao(J, longe) {
  const w = J.punho; if (!w) return '';
  return `<circle cx="${r1(w[0])}" cy="${r1(w[1])}" r="4.6" fill="${longe ? V.peleL : V.pele}" stroke="${V.linha}" stroke-width="1.3"/>`;
}

function corpoLado(p, prim, sec, g) {
  const { J, L: Lj0 } = p.A ? fk(p.A) : { J: p.J, L: p.L || {} };
  const JL = { ...J, ...Lj0 };
  const eq = typeof p.equip === 'function' ? p.equip(J, JL) : (p.equip || '');
  const fr = typeof p.frente === 'function' ? p.frente(J, JL) : (p.frente || '');
  const semLonge = p.semLonge || [];
  const longe = (s) => (semLonge.includes(s) ? '' : osso(s, JL, prim, sec, true, g));
  return eq +
    longe('braco') + longe('antebraco') + (semLonge.includes('braco') ? '' : mao(JL, true)) +
    longe('coxa') + longe('canela') + (semLonge.includes('coxa') ? '' : pe(JL, true)) +
    (p.meio ? p.meio(J, JL) : '') +
    osso('tronco', J, prim, sec, false, g) + osso('coxa', J, prim, sec, false, g) + gluteo(J, prim, sec, g) +
    osso('canela', J, prim, sec, false, g) + pe(J) +
    cabeca(J) + osso('braco', J, prim, sec, false, g) + osso('antebraco', J, prim, sec, false, g) + mao(J) + fr;
}

// ---------------- vista de FRENTE ----------------
// joints com sufixo E/D (esquerda/direita da TELA); músculos centrados no membro
const OSSOS_F = {
  coxa: ['quadril', 'joelho', 13, 8.5, [['quadriceps', 0, 0.5, 0.74, 0.8], ['adutor', 1, 0.3, 0.4, 0.35]]],
  canela: ['joelho', 'tornozelo', 7.5, 4.5, [['tibial', 0, 0.42, 0.6, 0.55]]],
  braco: ['ombro', 'cotovelo', 7.5, 6, [['deltoide', 0, 0.1, 0.36, 0.95], ['biceps', 0, 0.6, 0.6, 0.65]]],
  antebraco: ['cotovelo', 'punho', 6, 4, [['antebraco', 0, 0.35, 0.6, 0.6]]],
};
function corpoFrente(p, prim, sec, g) {
  const J = p.J;
  const lado = (s) => {
    const m = (k) => J[k + s];
    const Js = { quadril: m('quadril'), joelho: m('joelho'), tornozelo: m('tornozelo'), ombro: m('ombro'), cotovelo: m('cotovelo'), punho: m('punho') };
    // adutor fica do lado de DENTRO: para E o +n aponta pra fora, então inverte
    const def = s === 'E' ? OSSOS_F : { ...OSSOS_F, coxa: [...OSSOS_F.coxa.slice(0, 4), [['quadriceps', 0, 0.5, 0.74, 0.8], ['adutor', -1, 0.3, 0.4, 0.35]]] };
    const pes = Js.tornozelo ? `<ellipse cx="${r1(Js.tornozelo[0] + (s === 'E' ? -3 : 3))}" cy="${r1(Js.tornozelo[1] + 5)}" rx="7" ry="5" fill="${V.pele}" stroke="${V.linha}" stroke-width="1.3"/>` : '';
    return { pernas: osso('coxa', Js, prim, sec, false, g, def) + osso('canela', Js, prim, sec, false, g, def) + pes,
      bracos: osso('braco', Js, prim, sec, false, g, def) + osso('antebraco', Js, prim, sec, false, g, def) + (Js.punho ? mao(Js) : '') };
  };
  const E = lado('E'), D = lado('D');
  // tronco: trapézio dos ombros ao quadril, peitorais + abdômen + oblíquos
  const oE = J.ombroE, oD = J.ombroD, qE = J.quadrilE, qD = J.quadrilD;
  const cO = mul(add(oE, oD), 0.5), cQ = mul(add(qE, qD), 0.5);
  const eixo = sub(cO, cQ), Le = len(eixo), u = mul(eixo, 1 / Le), n = [-u[1], u[0]];
  const P = (t, k) => add(add(cQ, mul(eixo, t)), mul(n, k));
  const larg = (t) => 15 + 9 * t;
  const pt = (x) => `${r1(x[0])} ${r1(x[1])}`;
  const tronco = `<path d="M${pt(P(0, -larg(0) - 1.5))}L${pt(P(1, -larg(1) - 1.5))}L${pt(P(1, larg(1) + 1.5))}L${pt(P(0, larg(0) + 1.5))}Z" fill="${V.linha}" stroke="${V.linha}" stroke-width="3" stroke-linejoin="round"/>` +
    `<path d="M${pt(P(0, -larg(0)))}L${pt(P(1, -larg(1)))}L${pt(P(1, larg(1)))}L${pt(P(0, larg(0)))}Z" fill="${V.pele}" stroke-linejoin="round"/>`;
  const ang = Math.atan2(u[1], u[0]) * 180 / Math.PI + 90;
  const el = (c, rx, ry, id) => `<ellipse cx="${r1(c[0])}" cy="${r1(c[1])}" rx="${rx}" ry="${ry}" transform="rotate(${r1(ang)} ${r1(c[0])} ${r1(c[1])})" fill="${corMusc(id, prim, sec, false, g)}" stroke="${V.linha}" stroke-opacity=".4" stroke-width=".9"/>`;
  const musc = el(P(0.8, -8.5), 8, 9, 'peitoral') + el(P(0.8, 8.5), 8, 9, 'peitoral') +
    el(P(0.38, 0), 6.5, 16, 'abdomen') + el(P(0.35, -13), 3.6, 12, 'obliquo') + el(P(0.35, 13), 3.6, 12, 'obliquo');
  const cab = add(cO, mul(u, 26));
  const cabeca = `<line x1="${r1(cO[0])}" y1="${r1(cO[1])}" x2="${r1(cO[0] + u[0] * 10)}" y2="${r1(cO[1] + u[1] * 10)}" stroke="${V.pele}" stroke-width="11" stroke-linecap="round"/>` +
    `<circle cx="${r1(cab[0])}" cy="${r1(cab[1])}" r="16" fill="${V.pele}" stroke="${V.linha}" stroke-width="1.6"/>`;
  const eq = typeof p.equip === 'function' ? p.equip(J) : (p.equip || '');
  const fr = typeof p.frente === 'function' ? p.frente(J) : (p.frente || '');
  const quadris = `<ellipse cx="${r1(cQ[0])}" cy="${r1(cQ[1])}" rx="${r1(len(sub(qD, qE)) / 2 + 9)}" ry="11" transform="rotate(${r1(ang - 90)} ${r1(cQ[0])} ${r1(cQ[1])})" fill="${corMusc('gluteo_medio', prim, sec, false, g)}" stroke="${V.linha}" stroke-width="1.4"/>`;
  return eq + E.pernas + D.pernas + quadris + tronco + musc + cabeca + E.bracos + D.bracos + fr;
}

function defs(g) {
  return `<defs><linearGradient id="${g}P" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color:var(--fig-p0,#8ff3ff)"/><stop offset="1" style="stop-color:var(--fig-p1,#0ea5c6)"/></linearGradient>` +
    `<linearGradient id="${g}S" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color:var(--fig-s0,#fde68a)"/><stop offset="1" style="stop-color:var(--fig-s1,#d97706)"/></linearGradient></defs>`;
}
const corpo = (p, prim, sec, g) => (p.J && p.J.ombroE ? corpoFrente(p, prim, sec, g) : corpoLado(p, prim, sec, g));

// ---------------- equipamentos ----------------
const chao = (y, x0 = 0, x1 = 300) => `<path d="M${x0} ${y}H${x1}" stroke="${V.eq}" stroke-width="3" stroke-linecap="round"/>`;
const banco = (x, y, w, h = 14, pernas = true, chaoY = 200) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="5" fill="${V.eq2}"/>` +
  (pernas ? `<path d="M${x + 12} ${y + h}V${chaoY}M${x + w - 12} ${y + h}V${chaoY}" stroke="${V.eq}" stroke-width="7" stroke-linecap="round"/>` : '');
const encosto = (x1, y1, x2, y2) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${V.eq2}" stroke-width="14" stroke-linecap="round"/>`;
const anilha = (c, r = 22) => `<circle cx="${r1(c[0])}" cy="${r1(c[1])}" r="${r}" fill="none" stroke="${V.eq2}" stroke-width="6" stroke-opacity=".9"/><circle cx="${r1(c[0])}" cy="${r1(c[1])}" r="4.5" fill="${V.eq2}"/>`;
const halter = (c, ang = 0) => {
  const d = dir(ang, 9);
  return `<line x1="${r1(c[0] - d[0])}" y1="${r1(c[1] - d[1])}" x2="${r1(c[0] + d[0])}" y2="${r1(c[1] + d[1])}" stroke="${V.eq2}" stroke-width="4"/>` +
    `<circle cx="${r1(c[0] - d[0])}" cy="${r1(c[1] - d[1])}" r="6.5" fill="${V.eq2}"/><circle cx="${r1(c[0] + d[0])}" cy="${r1(c[1] + d[1])}" r="6.5" fill="${V.eq2}"/>`;
};
const cabo = (de, ate) => `<line x1="${r1(de[0])}" y1="${r1(de[1])}" x2="${r1(ate[0])}" y2="${r1(ate[1])}" stroke="${V.eq2}" stroke-width="2" stroke-dasharray="4 3"/><circle cx="${r1(de[0])}" cy="${r1(de[1])}" r="5" fill="${V.eq2}"/>`;
const coluna = (x, y0, y1) => `<line x1="${x}" y1="${y0}" x2="${x}" y2="${y1}" stroke="${V.eq}" stroke-width="8" stroke-linecap="round"/>`;
const rolo = (c) => `<circle cx="${r1(c[0])}" cy="${r1(c[1])}" r="7" fill="${V.eq2}"/>`;
const plataforma = (c, ang) => { const d = dir(ang, 24); return `<line x1="${r1(c[0] - d[0])}" y1="${r1(c[1] - d[1])}" x2="${r1(c[0] + d[0])}" y2="${r1(c[1] + d[1])}" stroke="${V.eq2}" stroke-width="8" stroke-linecap="round"/>`; };

// ---------------- poses ----------------
// Cada entrada: { vb: viewBox, poses: [inicio, fim] }. Pose = { A: ângulos } (lado) ou { J } (frente).
const EM_PE = { q: [150, 130], t: -90, c: 90, k: 90, p: 0, b: 92, a: 92 };
const em = (o) => ({ ...EM_PE, ...o });
const CHAO_PE = chao(258, 40, 270);

export const POSES = {
  elevacao_pelvica: { vb: '8 52 236 122', poses: [
    { A: { q: [140, 138], t: 211.7, c: -40.2, k: 71.6, p: 6, b: 37, a: 4, cab: -10, cL: -38, kL: 75, bL: 39, aL: 3 }, equip: chao(167, 0, 300) + banco(12, 104, 78, 15, true, 165), frente: (J) => anilha(add(J.quadril, [0, -16])) },
    { A: { q: [144, 98], t: 181.5, c: -1.9, k: 88, p: 6, b: 13, a: -21, cab: -14, cL: -2, kL: 90, bL: 15, aL: -22 }, equip: chao(167, 0, 300) + banco(12, 104, 78, 15, true, 165), frente: (J) => anilha(add(J.quadril, [0, -16])) },
  ] },
  ponte_gluteo: { vb: '10 80 260 100', poses: [
    { A: { q: [140, 160], t: 180, c: -35, k: 62, p: 4, b: 5, a: 0, cab: 0 }, equip: chao(176, 0, 300), frente: (J) => anilha(add(J.quadril, [0, -14]), 15) },
    { A: { q: [140, 132], t: 200, c: -8, k: 80, p: 4, b: 15, a: 2, cab: 0 }, equip: chao(176, 0, 300), frente: (J) => anilha(add(J.quadril, [0, -14]), 15) },
  ] },
  supino: { vb: '20 30 240 175', poses: [
    { A: { q: [175, 122], t: 180, c: 18, k: 96, p: 0, b: 78, a: -88, cab: -6 }, equip: chao(200, 20, 280) + banco(55, 134, 130, 13, true, 199), frente: (J) => `<line x1="${r1(J.punho[0])}" y1="${r1(J.punho[1] - 6)}" x2="${r1(J.punho[0])}" y2="${r1(J.punho[1] + 6)}" stroke="${V.eq2}" stroke-width="5"/>` + anilha(add(J.punho, [0, -2]), 18) },
    { A: { q: [175, 122], t: 180, c: 18, k: 96, p: 0, b: -88, a: -90, cab: -6 }, equip: chao(200, 20, 280) + banco(55, 134, 130, 13, true, 199), frente: (J) => anilha(add(J.punho, [0, -2]), 18) },
  ] },
  supino_inclinado: { vb: '30 20 240 185', poses: [
    { A: { q: [170, 140], t: 213, c: 10, k: 98, p: 0, b: 85, a: -80, cab: -4 }, equip: chao(200, 30, 280) + encosto(170, 150, 92, 98) + coluna(150, 154, 200), frente: (J) => halter(J.punho, 90) },
    { A: { q: [170, 140], t: 213, c: 10, k: 98, p: 0, b: -82, a: -88, cab: -4 }, equip: chao(200, 30, 280) + encosto(170, 150, 92, 98) + coluna(150, 154, 200), frente: (J) => halter(J.punho, 90) },
  ] },
  remada_curvada: { vb: '60 10 230 255', poses: [
    { A: em({ q: [140, 132], t: -28, c: 100, k: 78, b: 92, a: 90, cab: 10 }), equip: CHAO_PE, frente: (J) => anilha(J.punho, 18) },
    { A: em({ q: [140, 132], t: -28, c: 100, k: 78, b: 165, a: 88, cab: 10 }), equip: CHAO_PE, frente: (J) => anilha(J.punho, 18) },
  ] },
  remada_serrote: { vb: '50 40 240 225', poses: [
    { A: { q: [130, 140], t: -12, c: 100, k: 80, p: 0, b: 92, a: 90, cab: 10, cL: 30, kL: 90, bL: 80, aL: 85 }, equip: CHAO_PE + banco(150, 172, 100, 13, true, 257), frente: (J) => halter(J.punho, 0) },
    { A: { q: [130, 140], t: -12, c: 100, k: 80, p: 0, b: 175, a: 92, cab: 10, cL: 30, kL: 90, bL: 80, aL: 85 }, equip: CHAO_PE + banco(150, 172, 100, 13, true, 257), frente: (J) => halter(J.punho, 0) },
  ] },
  puxada: { vb: '60 -40 220 260', poses: [
    { A: { q: [150, 150], t: -98, c: 0, k: 90, p: 0, b: -78, a: -80, cab: 0 }, equip: chao(212, 60, 280) + banco(115, 158, 70, 12, true, 211) + rolo([200, 140]) + cabo([156, -36], [158, -12]), frente: (J) => `<line x1="${r1(J.punho[0] - 30)}" y1="${r1(J.punho[1])}" x2="${r1(J.punho[0] + 30)}" y2="${r1(J.punho[1])}" stroke="${V.eq2}" stroke-width="5" stroke-linecap="round"/>` },
    { A: { q: [150, 150], t: -100, c: 0, k: 90, p: 0, b: 98, a: -62, cab: 0 }, equip: chao(212, 60, 280) + banco(115, 158, 70, 12, true, 211) + rolo([200, 140]) + cabo([156, -36], [156, 44]), frente: (J) => `<line x1="${r1(J.punho[0] - 30)}" y1="${r1(J.punho[1])}" x2="${r1(J.punho[0] + 30)}" y2="${r1(J.punho[1])}" stroke="${V.eq2}" stroke-width="5" stroke-linecap="round"/>` },
  ] },
  desenvolvimento: { vb: '60 -30 220 250', poses: [
    { A: { q: [150, 150], t: -92, c: 0, k: 90, p: 0, b: 15, a: -90, cab: 0 }, equip: chao(212, 60, 280) + banco(110, 158, 70, 12, true, 211) + encosto(140, 150, 138, 80), frente: (J) => halter(J.punho, 0) },
    { A: { q: [150, 150], t: -92, c: 0, k: 90, p: 0, b: -84, a: -88, cab: 0 }, equip: chao(212, 60, 280) + banco(110, 158, 70, 12, true, 211) + encosto(140, 150, 138, 80), frente: (J) => halter(J.punho, 0) },
  ] },
  rosca: { vb: '60 0 200 265', poses: [
    { A: em({ b: 90, a: 88 }), equip: CHAO_PE, frente: (J) => halter(J.punho, 0) },
    { A: em({ b: 88, a: -62 }), equip: CHAO_PE, frente: (J) => halter(J.punho, 0) },
  ] },
  triceps_testa: { vb: '20 20 240 185', poses: [
    { A: { q: [175, 122], t: 180, c: 18, k: 96, p: 0, b: -110, a: 40, cab: -6 }, equip: chao(200, 20, 280) + banco(55, 134, 130, 13, true, 199), frente: (J) => halter(J.punho, 90) },
    { A: { q: [175, 122], t: 180, c: 18, k: 96, p: 0, b: -105, a: -100, cab: -6 }, equip: chao(200, 20, 280) + banco(55, 134, 130, 13, true, 199), frente: (J) => halter(J.punho, 90) },
  ] },
  triceps_polia: { vb: '60 0 220 265', poses: [
    { A: em({ t: -84, b: 98, a: -25 }), equip: CHAO_PE + coluna(230, 10, 258), frente: (J) => cabo([222, 14], J.punho) },
    { A: em({ t: -84, b: 96, a: 88 }), equip: CHAO_PE + coluna(230, 10, 258), frente: (J) => cabo([222, 14], J.punho) },
  ] },
  rosca_polia: { vb: '60 0 220 265', poses: [
    { A: em({ b: 90, a: 80 }), equip: CHAO_PE + coluna(230, 10, 258), frente: (J) => cabo([222, 250], J.punho) },
    { A: em({ b: 88, a: -60 }), equip: CHAO_PE + coluna(230, 10, 258), frente: (J) => cabo([222, 250], J.punho) },
  ] },
  pallof: { vb: '60 0 220 265', poses: [
    { A: em({ c: 95, k: 85, b: 100, a: -25 }), equip: CHAO_PE + coluna(240, 10, 258), frente: (J) => cabo([232, 92], J.punho) },
    { A: em({ c: 95, k: 85, b: 4, a: 0 }), equip: CHAO_PE + coluna(240, 10, 258), frente: (J) => cabo([232, 92], J.punho) },
  ] },
  remada_baixa: { vb: '50 30 250 190', poses: [
    { A: { q: [130, 170], t: -82, c: -8, k: 15, p: -75, b: 8, a: 2, cab: 0 }, equip: chao(205, 50, 290) + banco(70, 178, 90, 10, true, 204) + plataforma([252, 182], 95) + coluna(282, 40, 204), frente: (J) => cabo([276, 110], J.punho) },
    { A: { q: [130, 170], t: -96, c: -8, k: 15, p: -75, b: 120, a: -2, cab: 0 }, equip: chao(205, 50, 290) + banco(70, 178, 90, 10, true, 204) + plataforma([252, 182], 95) + coluna(282, 40, 204), frente: (J) => cabo([276, 110], J.punho) },
  ] },
  face_pull: { vb: '60 0 230 265', poses: [
    { A: em({ t: -95, b: -8, a: -6 }), equip: CHAO_PE + coluna(250, 10, 258), frente: (J) => cabo([242, 46], J.punho) },
    { A: em({ t: -95, b: 182, a: -70 }), equip: CHAO_PE + coluna(250, 10, 258), frente: (J) => cabo([242, 46], J.punho) },
  ] },
  crossover: { vb: '40 0 240 265', poses: [
    { A: em({ c: 95, k: 85, b: -170, a: -175 }), equip: CHAO_PE + coluna(56, 10, 258), frente: (J) => cabo([64, 30], J.punho) },
    { A: em({ c: 95, k: 85, b: 50, a: 45 }), equip: CHAO_PE + coluna(56, 10, 258), frente: (J) => cabo([64, 30], J.punho) },
  ] },
  leg_press: { vb: '15 40 275 180', poses: [
    { A: { q: [120, 170], t: -140, c: -55, k: 35, p: -55, b: 60, a: 0, cab: 20 }, equip: chao(205, 40, 290) + encosto(130, 180, 66, 128) + banco(100, 176, 60, 12, false), frente: (J) => plataforma(add(J.ponta, [3, 3]), 125) },
    { A: { q: [120, 170], t: -140, c: -30, k: -30, p: -120, b: 60, a: 0, cab: 20 }, equip: chao(205, 40, 290) + encosto(130, 180, 66, 128) + banco(100, 176, 60, 12, false), frente: (J) => plataforma(add(J.ponta, [3, 3]), 125) },
  ] },
  agachamento: { vb: '60 0 210 265', poses: [
    { A: em({ b: 70, a: -20 }), equip: CHAO_PE, frente: (J) => halter(add(J.punho, [0, -3]), 90) },
    { A: em({ q: [130, 196], t: -66, c: 8, k: 115, b: 80, a: -30 }), equip: CHAO_PE, frente: (J) => halter(add(J.punho, [0, -3]), 90) },
  ] },
  stiff: { vb: '40 10 240 255', poses: [
    { A: em({ q: [140, 132], c: 92, k: 88, b: 92, a: 90 }), equip: CHAO_PE, frente: (J) => anilha(J.punho, 18) },
    { A: em({ q: [128, 134], t: -18, c: 98, k: 82, b: 88, a: 90, cab: 25 }), equip: CHAO_PE, frente: (J) => anilha(J.punho, 18) },
  ] },
  pull_through: { vb: '20 10 260 255', poses: [
    { A: em({ q: [150, 132], t: -30, c: 96, k: 84, b: 120, a: 110, cab: 20 }), equip: CHAO_PE + coluna(40, 120, 258), frente: (J) => cabo([48, 250], J.punho) },
    { A: em({ q: [150, 130], c: 92, k: 88, b: 100, a: 95 }), equip: CHAO_PE + coluna(40, 120, 258), frente: (J) => cabo([48, 250], J.punho) },
  ] },
  panturrilha_pe: { vb: '60 -10 200 275', poses: [
    { A: em({ q: [150, 126], p: -12, b: 92, a: 92 }), equip: chao(262, 40, 270) + `<rect x="140" y="250" width="60" height="12" rx="3" fill="${V.eq2}"/>` },
    { A: em({ q: [150, 112], p: 52, b: 92, a: 92 }), equip: chao(262, 40, 270) + `<rect x="140" y="250" width="60" height="12" rx="3" fill="${V.eq2}"/>` },
  ] },
  calcanhar_anilha: { vb: '60 -10 200 275', poses: [
    { A: em({ q: [150, 128], p: -16, cL: 110, kL: 160, b: 30, a: -5 }), equip: chao(262, 40, 270) + `<ellipse cx="168" cy="254" rx="16" ry="5" fill="${V.eq2}"/>` + coluna(204, 130, 262) },
    { A: em({ q: [150, 114], p: 50, cL: 110, kL: 160, b: 38, a: 8 }), equip: chao(262, 40, 270) + `<ellipse cx="168" cy="254" rx="16" ry="5" fill="${V.eq2}"/>` + coluna(204, 130, 262) },
  ] },
  panturrilha_sentado: { vb: '60 40 220 190', poses: [
    { A: { q: [140, 150], t: -92, c: 0, k: 92, p: -18, b: 40, a: 0, cab: 0 }, equip: chao(220, 60, 280) + banco(105, 158, 60, 12, true, 219) + `<rect x="178" y="203" width="40" height="10" rx="3" fill="${V.eq2}"/>`, frente: (J) => `<rect x="${r1(J.joelho[0] - 16)}" y="${r1(J.joelho[1] - 18)}" width="34" height="9" rx="4" fill="${V.eq2}"/>` },
    { A: { q: [140, 136], t: -92, c: -14, k: 104, p: 44, b: 40, a: 0, cab: 0 }, equip: chao(220, 60, 280) + banco(105, 158, 60, 12, true, 219) + `<rect x="178" y="203" width="40" height="10" rx="3" fill="${V.eq2}"/>`, frente: (J) => `<rect x="${r1(J.joelho[0] - 16)}" y="${r1(J.joelho[1] - 18)}" width="34" height="9" rx="4" fill="${V.eq2}"/>` },
  ] },
  tibial: { vb: '60 40 220 190', poses: [
    { A: { q: [140, 150], t: -92, c: 0, k: 90, p: 40, b: 40, a: 0, cab: 0 }, equip: chao(222, 60, 280) + banco(105, 158, 60, 12, true, 221), frente: (J) => halter(add(J.ponta, [0, -7]), 0) },
    { A: { q: [140, 150], t: -92, c: 0, k: 90, p: -30, b: 40, a: 0, cab: 0 }, equip: chao(222, 60, 280) + banco(105, 158, 60, 12, true, 221), frente: (J) => halter(add(J.ponta, [0, -7]), 0) },
  ] },
  flexora: { vb: '60 40 230 190', poses: [
    { A: { q: [140, 150], t: -100, c: 0, k: 25, p: -60, b: 40, a: 0, cab: 0 }, equip: chao(222, 60, 290) + banco(105, 158, 60, 12, true, 221) + encosto(120, 150, 112, 84), frente: (J) => rolo(add(J.tornozelo, [4, 8])) + rolo(add(J.joelho, [-6, -12])) },
    { A: { q: [140, 150], t: -100, c: 0, k: 125, p: -30, b: 40, a: 0, cab: 0 }, equip: chao(222, 60, 290) + banco(105, 158, 60, 12, true, 221) + encosto(120, 150, 112, 84), frente: (J) => rolo(add(J.tornozelo, [4, 8])) + rolo(add(J.joelho, [-6, -12])) },
  ] },
  extensora: { vb: '60 40 230 190', poses: [
    { A: { q: [140, 150], t: -100, c: 0, k: 90, p: 0, b: 40, a: 0, cab: 0 }, equip: chao(222, 60, 290) + banco(105, 158, 60, 12, true, 221) + encosto(120, 150, 112, 84), frente: (J) => rolo(add(J.tornozelo, [7, -3])) },
    { A: { q: [140, 150], t: -100, c: 0, k: 45, p: -45, b: 40, a: 0, cab: 0 }, equip: chao(222, 60, 290) + banco(105, 158, 60, 12, true, 221) + encosto(120, 150, 112, 84), frente: (J) => rolo(add(J.tornozelo, [6, -6])) },
  ] },
  bulgaro: { vb: '20 0 250 265', poses: [
    { A: em({ q: [150, 136], c: 84, k: 96, cL: 128, kL: 150, pL: 180, b: 92, a: 92 }), equip: CHAO_PE + banco(30, 222, 60, 12, true, 257), frente: (J) => halter(J.punho, 90) },
    { A: em({ q: [148, 178], t: -82, c: 18, k: 100, cL: 100, kL: 172, pL: 190, b: 92, a: 92 }), equip: CHAO_PE + banco(30, 222, 60, 12, true, 257), frente: (J) => halter(J.punho, 90) },
  ] },
  step_up: { vb: '40 -20 240 285', poses: [
    { A: em({ q: [140, 130], c: 70, k: 118, cL: 90, kL: 90, b: 92, a: 92 }), equip: CHAO_PE + `<rect x="160" y="216" width="70" height="42" rx="4" fill="${V.eq2}"/>` },
    { A: em({ q: [176, 90], c: 92, k: 88, cL: 110, kL: 130, dqL: [-3, 0], b: 92, a: 92 }), equip: CHAO_PE + `<rect x="160" y="216" width="70" height="42" rx="4" fill="${V.eq2}"/>` },
  ] },
  prancha: { vb: '20 100 270 110', poses: [
    { A: { q: [150, 162], t: 182, c: 2, k: 2, p: 60, b: 92, a: 0, cab: 0 }, equip: chao(196, 20, 290) },
    { A: { q: [150, 162], t: 182, c: 2, k: 2, p: 60, b: 92, a: 0, cab: 0 }, equip: chao(196, 20, 290) },
  ] },
  // ---- substitutos com desenho próprio (v9.1) ----
  flexao: { vb: '40 100 260 130', poses: [
    { A: { q: [165, 176], t: 201, c: 19.7, k: 19.7, p: 80, b: 90, a: 90, cab: -8 }, equip: chao(218, 40, 300) },
    { A: { q: [165, 192], t: 192, c: 12.4, k: 12.4, p: 80, b: 40, a: 145, cab: -8 }, equip: chao(218, 40, 300) },
  ] },
  crucifixo: { vb: '20 30 240 175', poses: [
    { A: { q: [175, 122], t: 180, c: 18, k: 96, p: 0, b: 100, a: 95, cab: -6 }, equip: chao(200, 20, 280) + banco(55, 134, 130, 13, true, 199), frente: (J) => halter(J.punho, 90) },
    { A: { q: [175, 122], t: 180, c: 18, k: 96, p: 0, b: -88, a: -92, cab: -6 }, equip: chao(200, 20, 280) + banco(55, 134, 130, 13, true, 199), frente: (J) => halter(J.punho, 90) },
  ] },
  peck_deck: { vb: '60 -10 230 230', poses: [
    { A: { q: [150, 150], t: -92, c: 0, k: 90, p: 0, b: 182, a: 178, cab: 0 }, equip: chao(212, 60, 290) + banco(110, 158, 70, 12, true, 211) + encosto(140, 150, 138, 80), frente: (J) => `<rect x="${r1(J.punho[0] - 4)}" y="${r1(J.punho[1] - 18)}" width="8" height="30" rx="3" fill="${V.eq2}"/>` },
    { A: { q: [150, 150], t: -92, c: 0, k: 90, p: 0, b: 4, a: 0, cab: 0 }, equip: chao(212, 60, 290) + banco(110, 158, 70, 12, true, 211) + encosto(140, 150, 138, 80), frente: (J) => `<rect x="${r1(J.punho[0] - 4)}" y="${r1(J.punho[1] - 18)}" width="8" height="30" rx="3" fill="${V.eq2}"/>` },
  ] },
  supino_maquina: { vb: '60 -10 230 230', poses: [
    { A: { q: [150, 150], t: -92, c: 0, k: 90, p: 0, b: 150, a: 2, cab: 0 }, equip: chao(212, 60, 290) + banco(110, 158, 70, 12, true, 211) + encosto(140, 150, 138, 80), frente: (J) => `<rect x="${r1(J.punho[0] - 3)}" y="${r1(J.punho[1] - 12)}" width="7" height="24" rx="3" fill="${V.eq2}"/>` },
    { A: { q: [150, 150], t: -92, c: 0, k: 90, p: 0, b: 2, a: 0, cab: 0 }, equip: chao(212, 60, 290) + banco(110, 158, 70, 12, true, 211) + encosto(140, 150, 138, 80), frente: (J) => `<rect x="${r1(J.punho[0] - 3)}" y="${r1(J.punho[1] - 12)}" width="7" height="24" rx="3" fill="${V.eq2}"/>` },
  ] },
  remada_maquina: { vb: '60 -10 240 230', poses: [
    { A: { q: [140, 150], t: -84, c: 0, k: 90, p: 0, b: 6, a: 0, cab: 0 }, equip: chao(212, 60, 300) + banco(105, 158, 70, 12, true, 211) + encosto(176, 70, 176, 120) + coluna(250, 20, 211), frente: (J) => `<rect x="${r1(J.punho[0] - 3)}" y="${r1(J.punho[1] - 12)}" width="7" height="24" rx="3" fill="${V.eq2}"/>` },
    { A: { q: [140, 150], t: -84, c: 0, k: 90, p: 0, b: 128, a: -4, cab: 0 }, equip: chao(212, 60, 300) + banco(105, 158, 70, 12, true, 211) + encosto(176, 70, 176, 120) + coluna(250, 20, 211), frente: (J) => `<rect x="${r1(J.punho[0] - 3)}" y="${r1(J.punho[1] - 12)}" width="7" height="24" rx="3" fill="${V.eq2}"/>` },
  ] },
  crucifixo_inverso: { vb: '60 10 230 255', poses: [
    { A: em({ q: [140, 132], t: -28, c: 100, k: 78, b: 92, a: 90, cab: 10 }), equip: CHAO_PE, frente: (J) => halter(J.punho, 0) },
    { A: em({ q: [140, 132], t: -28, c: 100, k: 78, b: 178, a: 172, cab: 10 }), equip: CHAO_PE, frente: (J) => halter(J.punho, 0) },
  ] },
  mergulho_banco: { vb: '20 20 240 190', poses: [
    { A: { q: [112, 139], t: -90, c: 0, k: 90, p: 0, b: 90, a: 90, cab: 0 }, equip: chao(200, 20, 260) + banco(36, 130, 76, 14, true, 199) },
    { A: { q: [112, 169], t: -90, c: -10, k: 88, p: 0, b: 146, a: 33, cab: 0 }, equip: chao(200, 20, 260) + banco(36, 130, 76, 14, true, 199) },
  ] },
  v_squat: { vb: '40 0 230 265', poses: [
    { A: em({ t: -95, b: 92, a: 80 }), equip: (J) => CHAO_PE + encosto(J.quadril[0] - 18, J.quadril[1] + 4, J.ombro[0] - 18, J.ombro[1] - 4) },
    { A: em({ q: [126, 196], t: -72, c: 8, k: 115, b: 92, a: 80 }), equip: (J) => CHAO_PE + encosto(J.quadril[0] - 18, J.quadril[1] + 4, J.ombro[0] - 18, J.ombro[1] - 4) },
  ] },
  mesa_flexora: { vb: '20 50 275 150', poses: [
    { A: { q: [150, 120], t: 180, c: 0, k: 0, p: 90, b: 150, a: 180, cab: -10 }, equip: chao(190, 20, 295) + banco(60, 132, 190, 12, true, 189), frente: (J) => rolo(add(J.tornozelo, [0, -9])) },
    { A: { q: [150, 120], t: 180, c: 0, k: -112, p: -20, b: 150, a: 180, cab: -10 }, equip: chao(190, 20, 295) + banco(60, 132, 190, 12, true, 189), frente: (J) => rolo(add(J.tornozelo, [6, 4])) },
  ] },
  panturrilha_leg_press: { vb: '15 40 275 180', poses: [
    { A: { q: [120, 170], t: -140, c: -30, k: -30, p: -95, b: 60, a: 0, cab: 20 }, equip: chao(205, 15, 290) + encosto(130, 180, 66, 128) + banco(100, 176, 60, 12, false), frente: (J) => plataforma(add(J.ponta, [3, 3]), 125) },
    { A: { q: [120, 170], t: -140, c: -30, k: -30, p: -150, b: 60, a: 0, cab: 20 }, equip: chao(205, 15, 290) + encosto(130, 180, 66, 128) + banco(100, 176, 60, 12, false), frente: (J) => plataforma(add(J.ponta, [3, 3]), 125) },
  ] },
  tibial_parede: { vb: '70 -10 200 275', poses: [
    { A: em({ q: [146, 130], t: -97, c: 78, k: 98, p: 8, b: 95, a: 95 }), equip: CHAO_PE + coluna(122, 10, 258) },
    { A: em({ q: [146, 130], t: -97, c: 78, k: 98, p: -38, b: 95, a: 95 }), equip: CHAO_PE + coluna(122, 10, 258) },
  ] },
  // ---- vista de FRENTE (J explícito, E/D = esquerda/direita da tela) ----
  abducao: { vb: '50 20 200 200', poses: [
    { J: { ombroE: [124, 64], ombroD: [176, 64], cotoveloE: [116, 100], cotoveloD: [184, 100], punhoE: [114, 132], punhoD: [186, 132], quadrilE: [136, 140], quadrilD: [164, 140], joelhoE: [140, 168], joelhoD: [160, 168], tornozeloE: [138, 212], tornozeloD: [162, 212] },
      equip: chao(222, 50, 250) + `<rect x="112" y="142" width="76" height="16" rx="6" fill="${V.eq2}"/>`, frente: (J) => `<rect x="${J.joelhoE[0] - 18}" y="160" width="8" height="22" rx="3" fill="${V.eq2}"/><rect x="${J.joelhoD[0] + 10}" y="160" width="8" height="22" rx="3" fill="${V.eq2}"/>` },
    { J: { ombroE: [124, 64], ombroD: [176, 64], cotoveloE: [116, 100], cotoveloD: [184, 100], punhoE: [114, 132], punhoD: [186, 132], quadrilE: [136, 140], quadrilD: [164, 140], joelhoE: [112, 164], joelhoD: [188, 164], tornozeloE: [118, 210], tornozeloD: [182, 210] },
      equip: chao(222, 50, 250) + `<rect x="112" y="142" width="76" height="16" rx="6" fill="${V.eq2}"/>`, frente: (J) => `<rect x="${J.joelhoE[0] - 18}" y="156" width="8" height="22" rx="3" fill="${V.eq2}"/><rect x="${J.joelhoD[0] + 10}" y="156" width="8" height="22" rx="3" fill="${V.eq2}"/>` },
  ] },
  abducao_elastico: { vb: '50 -10 200 275', poses: [
    { J: { ombroE: [124, 54], ombroD: [176, 54], cotoveloE: [118, 90], cotoveloD: [182, 90], punhoE: [116, 122], punhoD: [184, 122], quadrilE: [138, 130], quadrilD: [162, 130], joelhoE: [134, 188], joelhoD: [166, 188], tornozeloE: [132, 246], tornozeloD: [168, 246] }, equip: chao(258, 50, 250), frente: (J) => `<path d="M${J.joelhoE[0] - 4} ${J.joelhoE[1] + 6}H${J.joelhoD[0] + 4}" stroke="${V.eq2}" stroke-width="4"/>` },
    { J: { ombroE: [124, 54], ombroD: [176, 54], cotoveloE: [118, 90], cotoveloD: [182, 90], punhoE: [116, 122], punhoD: [184, 122], quadrilE: [138, 130], quadrilD: [162, 130], joelhoE: [134, 188], joelhoD: [186, 184], tornozeloE: [132, 246], tornozeloD: [208, 238] }, equip: chao(258, 50, 250), frente: (J) => `<path d="M${J.joelhoE[0] - 4} ${J.joelhoE[1] + 6}L${J.joelhoD[0] + 4} ${J.joelhoD[1] + 6}" stroke="${V.eq2}" stroke-width="4"/>` },
  ] },
  adutora: null,
  elevacao_lateral: { vb: '30 -10 240 275', poses: [
    { J: { ombroE: [124, 54], ombroD: [176, 54], cotoveloE: [116, 88], cotoveloD: [184, 88], punhoE: [113, 120], punhoD: [187, 120], quadrilE: [138, 130], quadrilD: [162, 130], joelhoE: [136, 188], joelhoD: [164, 188], tornozeloE: [134, 246], tornozeloD: [166, 246] }, equip: chao(258, 40, 260), frente: (J) => halter(J.punhoE, 90) + halter(J.punhoD, 90) },
    { J: { ombroE: [124, 54], ombroD: [176, 54], cotoveloE: [90, 56], cotoveloD: [210, 56], punhoE: [59, 60], punhoD: [241, 60], quadrilE: [138, 130], quadrilD: [162, 130], joelhoE: [136, 188], joelhoD: [164, 188], tornozeloE: [134, 246], tornozeloD: [166, 246] }, equip: chao(258, 40, 260), frente: (J) => halter(J.punhoE, 90) + halter(J.punhoD, 90) },
  ] },
  prancha_lateral: { vb: '20 40 270 175', poses: [
    { J: { ombroE: [92, 140], ombroD: [100, 118], cotoveloE: [92, 176], cotoveloD: [118, 150], punhoE: [118, 184], punhoD: [130, 138], quadrilE: [160, 160], quadrilD: [164, 148], joelhoE: [214, 174], joelhoD: [216, 162], tornozeloE: [262, 186], tornozeloD: [262, 174] }, equip: chao(192, 20, 290) },
    { J: { ombroE: [92, 140], ombroD: [100, 118], cotoveloE: [92, 176], cotoveloD: [118, 150], punhoE: [118, 184], punhoD: [130, 138], quadrilE: [160, 160], quadrilD: [164, 148], joelhoE: [214, 174], joelhoD: [210, 128], tornozeloE: [262, 186], tornozeloD: [252, 104] }, equip: chao(192, 20, 290) },
  ] },
  copenhagen: { vb: '20 30 270 175', poses: [
    { J: { ombroE: [92, 150], ombroD: [100, 128], cotoveloE: [92, 186], cotoveloD: [118, 160], punhoE: [118, 194], punhoD: [130, 148], quadrilE: [160, 170], quadrilD: [164, 158], joelhoE: [206, 196], joelhoD: [212, 136], tornozeloE: [240, 222], tornozeloD: [256, 126] }, equip: chao(200, 20, 290) + banco(222, 130, 60, 12, true, 200) },
    { J: { ombroE: [92, 132], ombroD: [100, 110], cotoveloE: [92, 168], cotoveloD: [118, 142], punhoE: [118, 196], punhoD: [130, 130], quadrilE: [160, 144], quadrilD: [164, 132], joelhoE: [214, 150], joelhoD: [216, 132], tornozeloE: [240, 178], tornozeloD: [258, 126] }, equip: chao(200, 20, 290) + banco(222, 130, 60, 12, true, 200) },
  ] },
};

POSES.adutora = { vb: POSES.abducao.vb, poses: [POSES.abducao.poses[1], POSES.abducao.poses[0]] };

// ---------------- API ----------------
export function figura(poseId, { prim = [], sec = [], rotulo = '', animar = true, quadro = null } = {}) {
  const P = POSES[poseId];
  if (!P) return '';
  const g = `fg${++uid}`;
  const [a, b] = P.poses;
  const conteudo = quadro !== null ? corpo(P.poses[quadro], prim, sec, g)
    : animar && b ? `<g class="pa">${corpo(a, prim, sec, g)}</g><g class="pb">${corpo(b, prim, sec, g)}</g>` : corpo(a, prim, sec, g);
  return `<svg class="figura" viewBox="${P.vb}" role="img" aria-label="${rotulo}">${defs(g)}${conteudo}</svg>`;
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
