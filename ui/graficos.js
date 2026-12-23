// Rotina v9 — gráficos em SVG puro. Regras (CLAUDE.md, princípio 7): um eixo Y só, um matiz por
// série, texto nas cores de texto (nunca na do dado), tendência (média móvel) > ponto cru.
import * as D from '../derive.js';
import { CHECKPOINTS } from '../data.js';
import { fmtData, num } from './base.js';

function marcasCheckpoint(x, d0, d1, padT, yFim) {
  return CHECKPOINTS.filter((c) => c.date > d0 && c.date <= d1)
    .map((c) => `<line x1="${x(c.date).toFixed(1)}" x2="${x(c.date).toFixed(1)}" y1="${padT}" y2="${yFim}" stroke="var(--linha-base)" stroke-width="1" stroke-dasharray="3 4"/>
      <text x="${x(c.date).toFixed(1)}" y="${padT - 3}" text-anchor="middle" font-size="8" fill="var(--texto-2)">teste ${fmtData(c.date)}</text>`).join('');
}

// linha genérica: pontos crus esmaecidos + média móvel 7 protagonista
// fmt: formata o valor do eixo/rótulo; cor: var CSS da série
export function graficoTendencia(pontos, hoje, { fmt = (v) => num(v), cor = 'var(--serie-1)', passo = null, folgaMin = 0.5, checkpoints = false, h = 170 } = {}) {
  if (!pontos.length) return '';
  const mm = D.mediaMovel7(pontos);
  const w = 420, padL = 40, padR = 12, padT = 14, padB = 22;
  const d0 = pontos[0].date, d1 = hoje > pontos[pontos.length - 1].date ? hoje : pontos[pontos.length - 1].date;
  const span = Math.max(1, D.diffDays(d0, d1));
  const vs = pontos.map((p) => p.valor);
  let min = Math.min(...vs), max = Math.max(...vs);
  const folga = Math.max(folgaMin, (max - min) * 0.12);
  min -= folga; max += folga;
  const x = (dk) => padL + (D.diffDays(d0, dk) / span) * (w - padL - padR);
  const y = (v) => padT + (1 - (v - min) / (max - min)) * (h - padT - padB);
  const p = passo || ((max - min) / 4);
  let grid = '';
  for (let v = Math.ceil(min / p) * p; v <= max; v += p) {
    grid += `<line x1="${padL}" x2="${w - padR}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" stroke="var(--grade)" stroke-width="1"/>
      <text x="${padL - 5}" y="${(y(v) + 3).toFixed(1)}" text-anchor="end" font-size="9" fill="var(--texto-2)">${fmt(v)}</text>`;
  }
  const dots = pontos.map((q) => `<circle cx="${x(q.date).toFixed(1)}" cy="${y(q.valor).toFixed(1)}" r="2.5" fill="var(--texto-2)" opacity=".4"/>`).join('');
  const path = mm.map((q, i) => `${i ? 'L' : 'M'}${x(q.date).toFixed(1)},${y(q.valor).toFixed(1)}`).join(' ');
  const fim = mm[mm.length - 1];
  const rot = `<circle cx="${x(fim.date).toFixed(1)}" cy="${y(fim.valor).toFixed(1)}" r="4.5" fill="${cor}" stroke="var(--superficie)" stroke-width="2"/>
    <text x="${Math.min(x(fim.date) + 7, w - padR - 2).toFixed(1)}" y="${(y(fim.valor) - 8).toFixed(1)}" font-size="10.5" font-weight="650" fill="var(--texto)" text-anchor="${x(fim.date) > w - 60 ? 'end' : 'start'}">${fmt(fim.valor)}</text>`;
  const eixo = `<text x="${padL}" y="${h - 6}" font-size="9" fill="var(--texto-2)">${fmtData(d0)}</text><text x="${w - padR}" y="${h - 6}" font-size="9" fill="var(--texto-2)" text-anchor="end">${fmtData(d1)}</text>`;
  return `<svg viewBox="0 0 ${w} ${h}" width="100%" role="img" aria-label="tendência">${grid}${checkpoints ? marcasCheckpoint(x, d0, d1, padT, h - padB) : ''}${dots}
    <path d="${path}" fill="none" stroke="${cor}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>${rot}${eixo}</svg>`;
}

export const fmtPace = (s) => `${Math.floor(s / 60)}:${String(Math.round(s) % 60).padStart(2, '0')}`;

export function graficoBarras(itens, { rotulo = (i) => i.rotulo, valor = (i) => i.valor, fmt = (v) => num(v), destacarUltimo = true, h = 150, teto = null } = {}) {
  if (!itens.length) return '';
  const w = 420, padL = 30, padR = 8, padT = 16, padB = 22;
  const max = Math.max(teto || 0, ...itens.map(valor), 1) * 1.15;
  const n = itens.length, passoX = (w - padL - padR) / n, larg = Math.min(26, passoX - 6);
  const y = (v) => padT + (1 - v / max) * (h - padT - padB);
  const iMax = itens.reduce((m, it, i) => (valor(it) > valor(itens[m]) ? i : m), 0);
  const barras = itens.map((it, i) => {
    const v = valor(it), bx = padL + i * passoX + (passoX - larg) / 2, atual = destacarUltimo && i === n - 1;
    const r = (i === iMax || atual) && v > 0 ? `<text x="${(bx + larg / 2).toFixed(1)}" y="${(y(v) - 4).toFixed(1)}" text-anchor="middle" font-size="9" font-weight="650" fill="var(--texto)">${fmt(v)}</text>` : '';
    return `<rect x="${bx.toFixed(1)}" y="${y(v).toFixed(1)}" width="${larg.toFixed(1)}" height="${Math.max(0, h - padB - y(v)).toFixed(1)}" rx="4" fill="var(--serie-1)" opacity="${atual ? 0.5 : 1}"/>${r}
      <text x="${(bx + larg / 2).toFixed(1)}" y="${h - 6}" text-anchor="middle" font-size="8.5" fill="var(--texto-2)">${rotulo(it)}</text>`;
  }).join('');
  const linhaTeto = teto ? `<line x1="${padL}" x2="${w - padR}" y1="${y(teto).toFixed(1)}" y2="${y(teto).toFixed(1)}" stroke="var(--texto-2)" stroke-dasharray="4 4"/>` : '';
  return `<svg viewBox="0 0 ${w} ${h}" width="100%" role="img" aria-label="barras">${linhaTeto}${barras}</svg>`;
}

export function sparkline(valores, { w = 96, h = 26, cor = 'var(--serie-1)' } = {}) {
  if (valores.length < 2) return '';
  const min = Math.min(...valores), max = Math.max(...valores), r = max - min || 1;
  const x = (i) => 2 + (i / (valores.length - 1)) * (w - 6);
  const y = (v) => h - 3 - ((v - min) / r) * (h - 6);
  const d = valores.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('');
  return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><path d="${d}" fill="none" stroke="${cor}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${x(valores.length - 1).toFixed(1)}" cy="${y(valores[valores.length - 1]).toFixed(1)}" r="3" fill="${cor}"/></svg>`;
}
