// Rotina v9.9 — resumo da semana pelo Claude (pipeline/semana.py → data/semanas.json).
// Domingo à noite e segunda de manhã ele aparece no slot da Hoje; o histórico mora em Progresso.
// O app manda junto os números que só ele sabe (academia marcada à mão, versão curta, outra academia,
// extras lançados à mão) — nada de peso/cintura: o repo é público.
import * as D from '../derive.js';
import * as S from '../store.js';
import { el, esc, abrirSheet, hojeKey, agora, fmtData, IC, viagensCfg } from './base.js';
import { dados, dispararAnalise, patGarmin } from './garmin.js';
import { ehCurto, ehOutraAcademia } from './exercicio.js';

export const resumos = () => dados.semanas?.semanas || [];
export const resumoDa = (ini) => resumos().find((s) => s.semana === ini) || null;

// qual semana a Hoje oferece: domingo ≥18h → a atual; segunda → a que acabou
export function semanaDoMomento(key = hojeKey()) {
  const dow = D.parseKey(key).getDay();
  if (dow === 0 && agora().getHours() >= 18) return D.inicioSemana(key);
  if (dow === 1) return D.addDays(D.inicioSemana(key), -7);
  return null;
}

export function numerosDoApp(ini) {
  const st = S.getState();
  const sem = D.semanaTreino(st.events, ini, viagensCfg());
  const dias = sem.dias.map((d) => d.date);
  const extras = D.extrasDoPeriodo(st.events, ini, D.addDays(ini, 6)).filter((x) => x.fonte !== 'garmin').map((x) => ({ tipo: x.tipo, min: x.min }));
  return {
    academia: `${sem.gymFeito} de ${sem.gymPlan}`,
    corrida: `${sem.corridaFeita} de ${sem.corridaPlan}`,
    versoes_curtas: dias.filter((d) => ehCurto(d)).length,
    outra_academia: dias.filter((d) => ehOutraAcademia(d)).length,
    treinos_que_decidiu_nao_fazer: dias.filter((d) => D.foiPulado(st.events, d, 'gym') || D.foiPulado(st.events, d, 'corrida')).length,
    extras_lancados_no_app: extras,
  };
}

// pede o resumo uma vez por semana (o cron também gera, mas sem os números do app)
export function pedirResumoSeFaltar() {
  const ini = semanaDoMomento();
  if (!ini || resumoDa(ini) || !patGarmin() || !dados.semanas) return;
  const chave = `resumoPedido_${ini}`;
  if (S.getState().settings[chave]) return;
  S.setSetting(chave, Date.now());
  dispararAnalise('auto-resumo', { resumo_semana: JSON.stringify({ semana: ini, app: numerosDoApp(ini) }) });
}

export function cardResumo(key) {
  const ini = semanaDoMomento(key);
  const r = ini && resumoDa(ini);
  if (!r || S.getState().settings[`resumoVisto_${ini}`]) return null;
  const c = el(`<button class="card slot destaque"><span class="slot-ic">${IC.progresso}</span>
    <span class="slot-txt"><b>Resumo da semana</b><small>${esc(r.manchete)}</small></span><span class="seta">${IC.seta}</span></button>`);
  c.onclick = () => { S.setSetting(`resumoVisto_${ini}`, true); sheetResumo(r); };
  return c;
}

export function sheetResumo(r) {
  const bloco = (rot, txt, cls = '') => (txt ? `<div class="rs-bloco ${cls}"><p class="k">${rot}</p><p>${esc(txt)}</p></div>` : '');
  abrirSheet(el(`<div class="resumo-sem"><p class="k">Semana de ${fmtData(r.semana)} a ${fmtData(D.addDays(r.semana, 6))}</p>
    <div class="ia-cab"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/></svg>
      <span><b>Resumo da semana pela IA</b><small>${esc(r.modelo || 'Claude')} · ${r.geradoEm ? `${r.geradoEm.slice(8, 10)}/${r.geradoEm.slice(5, 7)} às ${r.geradoEm.slice(11, 16)}` : ''}</small></span></div>
    <div class="ia-corpo"><h3 class="rs-manchete">${esc(r.manchete)}</h3>
      ${bloco('Academia', r.academia)}${bloco('Corrida', r.corrida)}${bloco('Destaque', r.destaque)}${bloco('Atenção', r.atencao, 'atencao')}
      <div class="rs-ajuste"><p class="k">Para a próxima semana</p><p>${esc(r.ajuste)}</p></div>
      ${bloco('O que vem', r.proxima_semana)}</div></div>`), { classe: 'alta' });
}

export function listaResumos() {
  const lista = [...resumos()].reverse().slice(0, 8);
  if (!lista.length) return null;
  const c = el('<div class="card"><p class="k">Resumos das semanas</p><div class="av-lista"></div></div>');
  for (const r of lista) {
    const b = el(`<button class="av-item"><span><b>${fmtData(r.semana)} – ${fmtData(D.addDays(r.semana, 6))}</b><small>${esc(r.manchete)}</small></span><span class="seta">${IC.seta}</span></button>`);
    b.onclick = () => sheetResumo(r);
    c.querySelector('.av-lista').append(b);
  }
  return c;
}
