// Figura de lado, estilo ilustração de anatomia: membros lisos (traço grosso com ponta redonda,
// afinando em 3 trechos) e músculos como "barrigas" ovais por cima, nas cores do papel:
// principal = ciano, ajuda = âmbar, resto = azul-ardósia. Tudo a partir das articulações da pose.
// Convenção: osso sempre proximal→distal; n = normal à esquerda de A→B (em SVG, y para baixo).
// Com a figura olhando para a DIREITA, o lado +n do tronco é a frente; nos membros, +n é o de trás.

const COR = { pele: '#2e3b5c', peleLonge: '#1f2841', musc: '#566ea3', muscLonge: '#2d3a5c', linha: '#0b1220',
  p0: '#8ff3ff', p1: '#0ea5c6', s0: '#fde68a', s1: '#d97706', equip: '#2c3a5a', equip2: '#3d4f78' };

const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
const mul = (a, k) => [a[0] * k, a[1] * k];
const len = (a) => Math.hypot(a[0], a[1]);
const r1 = (x) => Math.round(x * 10) / 10;

// osso: [de, até, largura em A, largura em B, músculos: [id, lado(+1/−1), centro t, comprimento (fração), espessura (fração de w)]]
const OSSOS = {
  tronco: ['quadril', 'ombro', 13.5, 15, [['abdomen', 1, 0.3, 0.42, 0.55], ['peitoral', 1, 0.76, 0.3, 0.6], ['lombar', -1, 0.25, 0.4, 0.45], ['dorsal', -1, 0.66, 0.48, 0.55]]],
  coxa: ['quadril', 'joelho', 14, 8.5, [['quadriceps', -1, 0.5, 0.78, 0.78], ['posterior', 1, 0.55, 0.7, 0.62]]],
  canela: ['joelho', 'tornozelo', 7.5, 4.5, [['tibial', -1, 0.45, 0.6, 0.45], ['panturrilha', 1, 0.33, 0.5, 0.95]]],
  braco: ['ombro', 'cotovelo', 7.5, 6, [['biceps', -1, 0.55, 0.66, 0.65], ['triceps', 1, 0.5, 0.7, 0.62], ['deltoide', 1, 0.08, 0.36, 0.95]]],
  antebraco: ['cotovelo', 'punho', 6, 4, [['antebraco', -1, 0.35, 0.6, 0.6]]],
};

function base(A, B, wa, wb, cor) {
  // 3 trechos com largura interpolada: o arredondado das pontas esconde o degrau
  let s = '';
  for (let i = 0; i < 3; i++) {
    const P = add(A, mul(sub(B, A), i / 3)), Q = add(A, mul(sub(B, A), (i + 1) / 3));
    const w = wa + (wb - wa) * (i + 0.5) / 3;
    s += `<line x1="${r1(P[0])}" y1="${r1(P[1])}" x2="${r1(Q[0])}" y2="${r1(Q[1])}" stroke="${cor}" stroke-width="${r1(2 * w)}" stroke-linecap="round"/>`;
  }
  return s;
}

function ventre(A, B, wa, wb, [id, lado, t, comp, esp], fill, longe) {
  const d = sub(B, A), L = len(d), n = [-d[1] / L, d[0] / L];
  const w = wa + (wb - wa) * t;
  const c = add(add(A, mul(d, t)), mul(n, lado * w * (1 - esp * 0.62)));
  const ang = Math.atan2(d[1], d[0]) * 180 / Math.PI;
  return `<ellipse cx="${r1(c[0])}" cy="${r1(c[1])}" rx="${r1(L * comp / 2)}" ry="${r1(w * esp * 0.66)}" transform="rotate(${r1(ang)} ${r1(c[0])} ${r1(c[1])})" fill="${fill}" stroke="${COR.linha}" stroke-opacity="${longe ? 0.25 : 0.4}" stroke-width=".9"/>`;
}

function osso(nome, J, prim, sec, longe) {
  const [a, b, wa, wb, musc] = OSSOS[nome];
  const A = J[a], B = J[b];
  if (!A || !B) return '';
  const cor = (id) => longe ? COR.muscLonge : prim.includes(id) ? 'url(#fP)' : sec.includes(id) ? 'url(#fS)' : COR.musc;
  return base(A, B, wa + 1.6, wb + 1.6, COR.linha) + base(A, B, wa, wb, longe ? COR.peleLonge : COR.pele) +
    musc.map((m) => ventre(A, B, wa, wb, m, cor(m[0]), longe)).join('');
}

function gluteo(J, prim, sec) {
  const A = J.quadril, B = J.joelho, d = sub(B, A), L = len(d), n = [-d[1] / L, d[0] / L];
  const c = add(add(A, mul(d, 0.1)), mul(n, 9));
  const ang = Math.atan2(d[1], d[0]) * 180 / Math.PI;
  const fill = prim.includes('gluteo') ? 'url(#fP)' : sec.includes('gluteo') ? 'url(#fS)' : COR.musc;
  return `<ellipse cx="${r1(c[0])}" cy="${r1(c[1])}" rx="16" ry="11.5" transform="rotate(${r1(ang)} ${r1(c[0])} ${r1(c[1])})" fill="${fill}" stroke="${COR.linha}" stroke-width="1.4"/>`;
}

function cabeca(J) {
  const h = J.cabeca, o = J.ombro, u = mul(sub(h, o), 1 / len(sub(h, o)));
  const p = add(o, mul(u, 10));
  return `<line x1="${r1(o[0])}" y1="${r1(o[1])}" x2="${r1(p[0])}" y2="${r1(p[1])}" stroke="${COR.linha}" stroke-width="13" stroke-linecap="round"/>` +
    `<line x1="${r1(o[0])}" y1="${r1(o[1])}" x2="${r1(p[0])}" y2="${r1(p[1])}" stroke="${COR.pele}" stroke-width="10" stroke-linecap="round"/>` +
    `<circle cx="${h[0]}" cy="${h[1]}" r="16" fill="${COR.pele}" stroke="${COR.linha}" stroke-width="1.6"/>`;
}
function pe(J, longe) {
  const t = J.tornozelo, p = J.ponta; if (!t || !p) return '';
  const cor = longe ? COR.peleLonge : COR.pele;
  return `<path d="M${r1(t[0] - 5)} ${r1(t[1] - 4)}Q${r1(t[0] + 4)} ${r1(t[1] - 5)} ${r1(p[0])} ${r1(p[1] - 1)}L${r1(p[0])} ${r1(p[1] + 3)}L${r1(t[0] - 7)} ${r1(t[1] + 4)}Z" fill="${cor}" stroke="${COR.linha}" stroke-width="1.4" stroke-linejoin="round"/>`;
}
function mao(J, longe) {
  const w = J.punho; if (!w) return '';
  return `<circle cx="${w[0]}" cy="${w[1]}" r="4.6" fill="${longe ? COR.peleLonge : COR.pele}" stroke="${COR.linha}" stroke-width="1.3"/>`;
}

export const DEFS = `<defs><linearGradient id="fP" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${COR.p0}"/><stop offset="1" stop-color="${COR.p1}"/></linearGradient>` +
  `<linearGradient id="fS" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${COR.s0}"/><stop offset="1" stop-color="${COR.s1}"/></linearGradient></defs>`;

// pose: { J: articulações do lado PERTO, L: as do lado LONGE que diferem, equip: svg atrás, frente: svg na frente }
export function corpo(pose, prim = [], sec = []) {
  const J = pose.J, JL = { ...J, ...(pose.L || {}) };
  return (pose.equip || '') +
    osso('braco', JL, prim, sec, true) + osso('antebraco', JL, prim, sec, true) + mao(JL, true) +
    osso('coxa', JL, prim, sec, true) + osso('canela', JL, prim, sec, true) + pe(JL, true) +
    (pose.meio || '') +
    osso('tronco', J, prim, sec) + osso('coxa', J, prim, sec) + gluteo(J, prim, sec) + osso('canela', J, prim, sec) + pe(J) +
    cabeca(J) + osso('braco', J, prim, sec) + osso('antebraco', J, prim, sec) + mao(J) + (pose.frente || '');
}

export function figura(poses, { prim = [], sec = [], w = 300, h = 190, rotulo = '' } = {}) {
  const [a, b] = poses;
  const anim = b ? `<g class="pa">${corpo(a, prim, sec)}</g><g class="pb">${corpo(b, prim, sec)}</g>` : corpo(a, prim, sec);
  return `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${rotulo}">${DEFS}${anim}</svg>`;
}

// ---- elevação pélvica ----
const BANCO = `<rect x="12" y="104" width="78" height="15" rx="5" fill="${COR.equip2}"/><path d="M26 119v44M76 119v44" stroke="${COR.equip}" stroke-width="7" stroke-linecap="round"/>`;
const CHAO = `<path d="M6 167h288" stroke="${COR.equip}" stroke-width="3" stroke-linecap="round"/>`;
const barra = (c) => `<circle cx="${c[0]}" cy="${c[1]}" r="23" fill="none" stroke="${COR.equip2}" stroke-width="6" stroke-opacity=".85"/><circle cx="${c[0]}" cy="${c[1]}" r="4.5" fill="${COR.equip2}"/>`;
export const ELEVACAO_PELVICA = [
  { J: { cabeca: [48, 86], ombro: [70, 96], cotovelo: [99, 118], punho: [134, 120], quadril: [140, 138], joelho: [185, 102], tornozelo: [205, 160], ponta: [224, 163] },
    L: { joelho: [179, 101], tornozelo: [197, 160], ponta: [216, 163], cotovelo: [97, 116], punho: [130, 117] }, equip: CHAO + BANCO, frente: barra([138, 122]) },
  { J: { cabeca: [42, 84], ombro: [64, 94], cotovelo: [97, 102], punho: [131, 87], quadril: [144, 98], joelho: [203, 96], tornozelo: [205, 160], ponta: [224, 163] },
    L: { joelho: [196, 95], tornozelo: [197, 160], ponta: [216, 163], cotovelo: [95, 100], punho: [127, 85] }, equip: CHAO + BANCO, frente: barra([140, 83]) },
];
