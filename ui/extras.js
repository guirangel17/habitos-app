// Rotina v9 — treinos extras (natação, pilates, bike…): lançar à mão ou confirmar o do Garmin.
// Sem digitação obrigatória: modalidade, duração e esforço em chips de 1 toque.
import * as D from '../derive.js';
import * as S from '../store.js';
import { el, esc, abrirSheet, fecharSheet, snackbar, hojeKey, fmtData, MODALIDADES, NOME_MODALIDADE, IC } from './base.js';
import { dados, analiseExtra, blocoAnaliseExtra } from './garmin.js';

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

// ---------- v10.2: o extra ganha "mais atenção" — detalhe, parecer da IA, lista por semana ----------
// Extras de um período: os contados (eventos) + os do relógio ainda não contados (para ele ver e contar).
export function extrasDoPeriodoCompleto(st, ini, fim) {
  const contados = D.extrasDoPeriodo(st.events, ini, fim).map((e) => ({ ...e, contado: true }));
  const usados = new Set(contados.map((e) => e.activityId).filter(Boolean));
  const dispensados = st.settings.extrasDispensados || {};
  const doRelogio = (dados.historico?.extras || []).filter((x) => x.date >= ini && x.date <= fim && !usados.has(x.activityId))
    .map((x) => ({ date: x.date, tipo: x.tipo, min: x.minutos, activityId: x.activityId, fonte: 'garmin', contado: false, dispensado: !!dispensados[x.activityId], distanciaKm: x.distanciaKm, fcMedia: x.fcMedia }));
  return [...contados, ...doRelogio].sort((a, b) => (a.date < b.date ? -1 : 1));
}
export function linhaExtra(x) {
  const an = analiseExtra(x);
  const sub = [`${x.min || an?.garmin?.minutos || '?'} min`, x.fonte === 'garmin' ? 'relógio' : 'lançado à mão', !x.contado ? (x.dispensado ? 'não contado' : 'no relógio — contar?') : null].filter(Boolean).join(' · ');
  const b = el(`<button class="extra-linha ${x.contado ? '' : 'pendente'}"><span class="ic-sessao extra">${IC.extra[x.tipo] || IC.extra.outro}</span>
    <span class="ls-info"><span class="k">${esc(DIA_CURTO_X[D.parseKey(x.date).getDay()])} · ${fmtData(x.date)}</span><b>${esc(NOME_MODALIDADE[x.tipo] || x.tipo)}</b>
    <small>${an?.ia ? '<span class="acento">Parecer da IA pronto — toque para ler</span> · ' : ''}${esc(sub)}</small></span><span class="seta">${IC.seta}</span></button>`);
  b.onclick = () => sheetDetalheExtra(x);
  return b;
}
const DIA_CURTO_X = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

export function sheetDetalheExtra(x) {
  const an = analiseExtra(x);
  const box = el(`<div class="extra-det"><p class="k">${esc(DIA_CURTO_X[D.parseKey(x.date).getDay()])} · ${fmtData(x.date)}${x.contado ? ' · contado na semana' : ''}</p>
    <h3 class="extra-tit">${IC.extra[x.tipo] || IC.extra.outro}<span>${esc(NOME_MODALIDADE[x.tipo] || x.tipo)}</span></h3>
    <p class="sub">${esc([`${x.min || an?.garmin?.minutos || '?'} min`, x.esforco ? `esforço ${x.esforco}/10` : null, x.fonte === 'garmin' ? 'do relógio' : 'lançado à mão'].filter(Boolean).join(' · '))}</p>
    <div id="acoes" class="botoes"></div><div id="parecer"></div></div>`);
  const acoes = box.querySelector('#acoes');
  if (!x.contado) {
    const b = el(`<button class="btn pri">${IC.check}Contar na semana</button>`);
    b.onclick = () => { S.addEvent({ type: 'extra', date: x.date, tipo: x.tipo, min: x.min, fonte: 'garmin', activityId: x.activityId }); fecharSheet(); snackbar('Extra contado na semana.'); };
    acoes.append(b);
  } else {
    const b = el('<button class="btn sec">Editar</button>');
    b.onclick = () => sheetExtra(null, x);
    acoes.append(b);
  }
  const p = box.querySelector('#parecer');
  if (an) p.append(blocoAnaliseExtra(an));
  else if (x.activityId) p.append(el(`<p class="nota">${x.date >= D.addDays(hojeKey(), -7) ? 'O parecer da IA chega com a próxima busca no Garmin (o app busca sozinho ao abrir; leva 2 a 4 min).' : 'Treino de antes da IA analisar extras (v10.2): sem parecer.'}</p>`));
  else p.append(el('<p class="nota">Lançado à mão, sem dados do relógio, então não tem parecer da IA. Se gravar no relógio da próxima vez, ele aparece aqui com a análise.</p>'));
  abrirSheet(box, { classe: 'alta' });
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
