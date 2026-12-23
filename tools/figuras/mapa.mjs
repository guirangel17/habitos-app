// Mapa muscular anatômico (frente e costas). Cada músculo é desenhado do lado ESQUERDO da
// tela (x < 100) e espelhado; os do centro (x cruzando 100) não espelham.
// Uso: mapa({ prim: ['gluteo'], sec: ['posterior'] }) -> string SVG

const C = { base: '#2a3654', linha: '#0b1220', prim: '#22d3ee', sec: '#f59e0b', pele: '#1c2540' };

// [id, path, espelha?]
export const FRENTE = [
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

export const COSTAS = [
  ['cabeca', 'M100 8c-13 0-21 10-21 24 0 12 7 24 21 24s21-12 21-24c0-14-8-24-21-24z', false, 'pele'],
  ['pescoco', 'M89 52c1 8 0 14-2 18h26c-2-4-3-10-2-18-7 4-15 4-22 0z', false, 'pele'],
  ['trapezio', 'M100 58c-4 8-12 14-36 20 12 2 22 6 28 14 3 12 6 24 8 34V58z', true],
  ['deltoide', 'M62 78c-12 1-20 9-21 22-1 8 0 14 2 18 4-4 8-6 12-6 0-10 4-20 13-28-1-3-3-5-6-6z', true],
  ['dorsal', 'M70 92c-4 14-4 30 2 46 6 14 14 26 26 34v-48c-6-12-14-24-28-32z', true],
  ['triceps', 'M44 116c-4 10-5 22-3 34 6 4 13 3 17-2 1-12 0-24-3-34-4-2-8-1-11 2z', true],
  ['antebraco', 'M41 152c-5 16-7 34-6 52 4 2 9 2 13 0 4-16 8-34 10-54-6 4-12 4-17 2z', true],
  ['mao', 'M35 206c-2 8-1 16 3 20 4 2 8 0 10-4 1-6 0-12 0-16-4 2-9 2-13 0z', true, 'pele'],
  ['lombar', 'M99 172c-6-4-12-10-16-16v34l16 6z', true],
  ['gluteo', 'M98 196c-8-2-16-2-22 2-6 6-7 18-4 28 6 6 16 8 26 4z', true],
  ['posterior', 'M74 232c-6 20-8 44-6 66 6 4 14 4 20 0 2-22 4-44 8-64-8 2-16 2-22-2z', true],
  ['adutor', 'M96 234c-2 18-4 36-6 52 4-4 7-10 9-16V234z', true],
  ['joelho', 'M72 300c-1 4 0 9 4 11 4 2 9 1 11-2 1-3 0-7-2-9-4 1-9 1-13 0z', true, 'pele'],
  ['panturrilha', 'M70 312c-6 14-6 30-2 44 3 6 8 10 12 12 4-18 6-36 4-56-5 2-10 2-14 0z', true],
  ['pe', 'M74 370c-3 6-6 12-6 20h22c0-8-1-14-3-20z', true, 'pele'],
];

// silhueta (metade esquerda, espelhada) por baixo dos músculos: os vãos viram corpo, não fundo
const SIL = 'M100 54L88 56L64 72L46 80L38 96L38 120L36 150L32 206L32 226L42 230L50 224L54 200L58 156L62 124L66 118L66 150L70 186L72 206L64 248L64 280L70 302L64 334L68 360L72 372L66 392L92 392L90 372L90 330L92 302L96 268L100 214Z';
const DETALHE = {
  frente: 'M86 214c-2 26-4 52-6 76M70 230c4 20 6 40 6 60M54 84c2 8 2 16 0 24M48 118c4 10 6 20 6 32M76 316c-2 14-2 30 0 46',
  costas: 'M82 98c4 10 6 22 6 34M54 84c2 8 2 16 0 24M48 120c4 10 6 20 6 30M84 238c-2 22-4 44-4 62M76 318c0 14 2 28 4 40',
};
function vista(partes, prim, sec, lado) {
  const cor = (id, tom) => prim.includes(id) ? 'url(#gP)' : sec.includes(id) ? 'url(#gS)' : tom === 'pele' ? C.pele : 'url(#gB)';
  const sil = `<path d="${SIL}" fill="${C.pele}"/><path d="${SIL}" transform="translate(200 0) scale(-1 1)" fill="${C.pele}"/>`;
  const det = `<path d="${DETALHE[lado]}" fill="none" stroke="${C.linha}" stroke-opacity=".45" stroke-width="1.2" stroke-linecap="round"/>`;
  return sil + partes.map(([id, d, esp, tom]) => {
    const p = `<path d="${d}" fill="${cor(id, tom)}" stroke="${C.linha}" stroke-width="1.6" stroke-linejoin="round"/>`;
    return esp ? p + `<path d="${d}" transform="translate(200 0) scale(-1 1)" fill="${cor(id, tom)}" stroke="${C.linha}" stroke-width="1.6" stroke-linejoin="round"/>` : p;
  }).join('') + det + `<path d="${DETALHE[lado]}" transform="translate(200 0) scale(-1 1)" fill="none" stroke="${C.linha}" stroke-opacity=".45" stroke-width="1.2" stroke-linecap="round"/>`;
}
const DEFS = `<defs><linearGradient id="gB" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3a4a6e"/><stop offset="1" stop-color="#26324d"/></linearGradient>` +
  `<linearGradient id="gP" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7ff0ff"/><stop offset="1" stop-color="#0ea5c6"/></linearGradient>` +
  `<linearGradient id="gS" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fcd34d"/><stop offset="1" stop-color="#d97706"/></linearGradient></defs>`;

export function mapa({ prim = [], sec = [], largura = 180, so = null } = {}) {
  if (so) {
    const g = so === 'frente' ? vista(FRENTE, prim, sec, 'frente') : vista(COSTAS, prim, sec, 'costas');
    return `<svg width="${largura}" height="${largura}" viewBox="0 0 200 400" role="img" aria-label="Músculo trabalhado">${DEFS}${g}</svg>`;
  }
  return `<svg width="${largura}" height="${largura}" viewBox="0 0 400 400" role="img" aria-label="Mapa muscular: frente e costas">` +
    DEFS + `<g>${vista(FRENTE, prim, sec, 'frente')}</g><g transform="translate(200 0)">${vista(COSTAS, prim, sec, 'costas')}</g></svg>`;
}
