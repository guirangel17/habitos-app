// Rotina v9 — a promessa de 13 semanas sem doce (temporária: some sozinha 3 dias depois do fim).
// Única coisa de "hábito" que ficou no app (pedido dele). Regras em D.estadoPromessa.
import * as D from '../derive.js';
import * as S from '../store.js';
import { PROMESSA, PROMESSA_BENEFICIOS } from '../data.js';
import { el, esc, fmtData, hojeKey, params, snackbar, abrirSheet, fecharSheet, IC } from './base.js';

export function promessaAtual(st = S.getState(), key = hojeKey()) {
  if (params.get('promessa') === '0') return null;
  const p = D.estadoPromessa(st.events, key);
  return p.fase === 'inativa' ? null : p;
}
const ehNatal = (key) => PROMESSA.excecoes.includes(key);

export function linhaPromessa(p) {
  const frac = p.fase === 'cumprida' ? 1 : p.fase === 'ativa' ? p.dia / p.duracao : 0;
  const txt = p.fase === 'cumprida' ? '<b>Promessa cumprida</b> · 13 semanas sem doce'
    : p.fase === 'recomeca_amanha' ? `Promessa sem doce · <b>recomeça amanhã</b>`
    : `Promessa sem doce · <b>dia ${p.dia} de ${p.duracao}</b>`;
  const b = el(`<button class="linha-promessa"><span>${txt}</span><span class="barra"><i style="width:${Math.round(frac * 100)}%"></i></span><span class="seta">${IC.seta}</span></button>`);
  b.onclick = () => sheetPromessa();
  return b;
}

export function sheetPromessa() {
  const key = hojeKey();
  const p = promessaAtual();
  if (!p) return;
  const sub = p.fase === 'cumprida' ? `Cumprida em ${fmtData(p.fim)}.` : p.fase === 'recomeca_amanha' ? `Recomeça amanhã: ${fmtData(p.ini)} → ${fmtData(p.fim)}.` : `De ${fmtData(p.ini)} a ${fmtData(p.fim)} · Natal (24–25/12) liberado.`;
  const semanas = Array.from({ length: PROMESSA.semanas }, (_, s) => {
    const feitos = p.fase === 'cumprida' ? 7 : Math.max(0, Math.min(7, p.dia - 1 - s * 7));
    return `<span class="${p.fase === 'ativa' && p.semanaAtual === s + 1 ? 'atual' : ''}"><i style="width:${Math.round(feitos / 7 * 100)}%"></i></span>`;
  }).join('');
  const box = el(`<div><h3>13 semanas sem doce</h3><p class="sub">${sub}</p>
    ${p.fase === 'ativa' ? `<div class="pr-num"><b>${p.dia}</b><span>de ${p.duracao} dias · semana ${p.semanaAtual} de ${PROMESSA.semanas}${p.faltam ? ` · faltam ${p.faltam}` : ''}</span></div>` : ''}
    <div class="pr-semanas">${semanas}</div>
    <p class="k">O que acontece no corpo</p>
    <div class="pr-ben">${PROMESSA_BENEFICIOS.map((b) => `<details ${b.dia <= (p.dia || 0) ? 'class="feito"' : ''}><summary><span>${b.dia <= (p.dia || 0) ? '✓' : `dia ${b.dia}`}</span>${esc(b.titulo)}</summary><p>${esc(b.texto)}</p><p class="sub">Estudado em: ${esc(b.populacao)} · <a href="${esc(b.url)}" target="_blank" rel="noopener">${esc(b.fonte)}</a></p></details>`).join('')}</div>
    ${p.tentativas.length ? `<p class="k">Tentativas anteriores</p>${p.tentativas.map((t) => `<p class="sub">${fmtData(t.ini)} → ${fmtData(D.addDays(t.fim, -1))} · ${t.dias} dias sem doce</p>`).join('')}` : ''}
    ${p.fase === 'ativa' ? '<button class="btn sec largo" id="doce">Comi doce</button>' : ''}</div>`);
  box.querySelector('#doce')?.addEventListener('click', () => sheetDoce(key, p));
  abrirSheet(box, { classe: 'alta' });
}

function sheetDoce(key, p) {
  if (ehNatal(key)) {
    const box = el(`<div><h3>Natal liberado</h3><p class="sub">Hoje é a exceção que você mesmo escolheu. Registrar é opcional e não recomeça nada.</p><button class="btn pri largo" id="ok">Registrar o doce de Natal</button></div>`);
    box.querySelector('#ok').onclick = () => { const e = S.addEvent({ type: 'sweet', date: key, planejado: true }); fecharSheet(); snackbar(`Registrado. A promessa segue — dia ${p.dia} de ${p.duracao}.`, () => S.removeEvent(e.id)); };
    abrirSheet(box);
    return;
  }
  const box = el(`<div><h3>Comeu doce?</h3><p class="sub">Sem culpa — vira dado. Pela regra que você escolheu, as 13 semanas recomeçam amanhã, e os ${p.dia - 1} dias feitos ficam guardados.</p>
    <button class="btn pri largo" id="ok">Registrar</button><button class="btn sec largo" id="nao">Ainda não comi</button></div>`);
  box.querySelector('#ok').onclick = () => { const e = S.addEvent({ type: 'sweet', date: key }); fecharSheet(); snackbar('Registrado. Amanhã começa de novo, com mais experiência.', () => S.removeEvent(e.id)); };
  box.querySelector('#nao').onclick = fecharSheet;
  abrirSheet(box);
}
