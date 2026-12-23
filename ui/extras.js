// Rotina v9 — treinos extras (natação, pilates, bike…): lançar à mão ou confirmar o do Garmin.
// Sem digitação obrigatória: modalidade, duração e esforço em chips de 1 toque.
import * as D from '../derive.js';
import * as S from '../store.js';
import { el, esc, abrirSheet, fecharSheet, snackbar, hojeKey, fmtData, MODALIDADES, NOME_MODALIDADE, IC } from './base.js';
import { dados } from './garmin.js';

export function sheetExtra(dataInicial = hojeKey(), editar = null) {
  const key = hojeKey();
  let tipo = editar?.tipo || 'pilates', min = editar?.min || 50, esforco = editar?.esforco ?? null, data = editar?.date || dataInicial;
  const box = el(`<div><h3>${editar ? 'Editar treino extra' : 'Treino extra'}</h3>
    <p class="sub">O que não é academia nem corrida do plano. Se gravou no relógio, ele aparece sozinho na Hoje para confirmar.</p>
    <p class="k">Modalidade</p><div class="chips grade" id="tipos"></div>
    <p class="k">Duração</p><div class="chips" id="mins"></div>
    <p class="k">Esforço <small>(opcional)</small></p><div class="chips" id="esf"></div>
    <p class="k">Dia</p><div class="chips" id="dias"></div>
    <button class="btn pri largo" id="ok">${editar ? 'Salvar' : 'Lançar'}</button>
    ${editar ? '<button class="btn sec largo" id="del">Apagar este extra</button>' : ''}</div>`);
  const chips = (sel, itens, atual, set) => {
    const wrap = box.querySelector(sel);
    wrap.innerHTML = '';
    for (const [v, rot, ic] of itens) {
      const b = el(`<button class="chip ${v === atual() ? 'sel' : ''}" aria-pressed="${v === atual()}">${ic || ''}<span>${esc(rot)}</span></button>`);
      b.onclick = () => { set(v); chips(sel, itens, atual, set); };
      wrap.append(b);
    }
  };
  chips('#tipos', MODALIDADES.map(([v, r]) => [v, r, IC.extra[v]]), () => tipo, (v) => { tipo = v; });
  chips('#mins', [20, 30, 45, 50, 60, 90].map((m) => [m, `${m} min`]), () => min, (v) => { min = v; });
  chips('#esf', [[3, 'leve'], [5, 'moderado'], [7, 'forte'], [9, 'muito forte']], () => esforco, (v) => { esforco = esforco === v ? null : v; });
  chips('#dias', [[key, 'hoje'], [D.addDays(key, -1), 'ontem'], [D.addDays(key, -2), fmtData(D.addDays(key, -2))]], () => data, (v) => { data = v; });
  box.querySelector('#ok').onclick = () => {
    if (editar) S.removeEvent(editar.id);
    const e = S.addEvent({ type: 'extra', date: data, tipo, min, esforco, fonte: editar?.fonte || 'manual', activityId: editar?.activityId });
    fecharSheet();
    snackbar(`${NOME_MODALIDADE[tipo]} de ${min} min lançado.`, () => S.removeEvent(e.id));
  };
  box.querySelector('#del')?.addEventListener('click', () => { S.removeEvent(editar.id); fecharSheet(); snackbar('Extra apagado.'); });
  abrirSheet(box);
}

// slot da Hoje: atividade extra do Garmin ainda não confirmada (últimos 3 dias)
export function cardExtraPendente(st, key) {
  const x = D.extraPendente(st.events, dados.historico?.extras, key, st.settings.extrasDispensados || {});
  if (!x) return null;
  const quando = x.date === key ? 'hoje' : x.date === D.addDays(key, -1) ? 'ontem' : `em ${fmtData(x.date)}`;
  const c = el(`<div class="card slot"><div class="slot-ic">${IC.extra[x.tipo] || IC.extra.outro}</div>
    <p class="slot-txt">O Garmin registrou <b>${esc(NOME_MODALIDADE[x.tipo] || x.tipo)} ${quando}, ${x.minutos} min</b>${x.distanciaKm ? ` · ${String(x.distanciaKm).replace('.', ',')} km` : ''}. Conta como treino extra?</p>
    <div class="botoes"><button class="btn sec" id="nao">Agora não</button><button class="btn pri" id="sim">Sim, contar</button></div></div>`);
  c.querySelector('#sim').onclick = () => {
    S.addEvent({ type: 'extra', date: x.date, tipo: x.tipo, min: x.minutos, fonte: 'garmin', activityId: x.activityId });
    snackbar('Extra contado na semana.');
  };
  c.querySelector('#nao').onclick = () => S.setSetting('extrasDispensados', { ...(st.settings.extrasDispensados || {}), [x.activityId]: true });
  return c;
}
