// Rotina v9 — o exercício: lista do dia (com trocas), "como fazer" e carga da última vez.
import * as D from '../derive.js';
import * as S from '../store.js';
import { exercicioDoPlano, substitutos, NOME_MUSCULO, EXERCICIOS, SERVE, fraseMusculos } from '../exercicios.js';
import { figuraCompleta, mapa } from '../figuras.js';
import { GYM_TREINOS, GYM_POR_DIA } from '../data.js';
import { el, esc, abrirSheet, fecharSheet, fmtData, num, IC, hojeKey } from './base.js';
import { sessoesForca, forcasPorData, marcarOutraAcademia, sincronizarMarcacoes } from './garmin.js';
import { sheetAvaliarVideo, listaAvaliacoes } from './video.js';

// nomes pelos quais o exercício aparece nas sessões: os do Garmin + o do app (sem relógio)
export const nomesDe = (ex) => [...(ex?.garmin || []), `APP_${ex?.id}`];
export const nomeGravado = (ex) => ex?.garmin?.[0] || `APP_${ex?.id}`;
// sessões do relógio + as registradas no app (só nos dias sem sessão do relógio)
export function todasSessoes(events = S.getState().events) {
  const garmin = sessoesForca();
  const datas = new Set([...garmin.map((a) => a.date), ...forcasPorData()]);
  // planoDe: sessão que foi o treino de outro dia (v9.10) — o app sabe antes do pipeline reanalisar
  return [...garmin, ...D.sessoesDoApp(events, datas)].map((a) => {
    const p = D.planoGym(events, a.date);
    return p !== a.date ? { ...a, planoDe: p } : a;
  });
}

// descanso sugerido pela faixa de reps (força pede mais pausa que hipertrofia)
export const descansoS = (faixa) => (faixa.porTempo ? 45 : faixa.max <= 8 ? 120 : faixa.max <= 12 ? 90 : 60);

// treino de academia de uma data → itens com catálogo, faixa, troca aplicada e carga da última vez
// `key` = dia REAL do treino; a lista vem do dia do PLANO (o mesmo, ou outro dia trazido — v9.10)
export function itensDoDia(key, events = S.getState().events) {
  const plano = D.planoGym(events, key);
  const doDia = D.gymDoDia(plano);
  const sa = D.sessaoApp(events, key);
  const contagem = {};
  const seriesAcum = {};
  const todas = todasSessoes(events);
  const outras = D.datasOutraAcademia(events, sessoesForca());
  const outraHoje = outras.has(key);
  // "última vez" e sugestão só com sessões da academia de sempre; o feito do dia vem de todas
  const sessoes = todas.filter((a) => !outras.has(a.date));
  // quantas vezes cada nome do Garmin aparece no plano do dia (para repartir séries juntadas pelo relógio)
  const repete = {};
  for (const [n] of doDia.exercicios) { const g = exercicioDoPlano(n)?.garmin?.[0]; if (g) repete[g] = (repete[g] || 0) + 1; }
  const segurar = !!doDia.fase; // adaptação, descarga ou joelho: semana leve
  // (outraHoje: equipamento diferente — a carga de casa vira só referência, sem sugestão)
  const curto = ehCurto(key, events);
  const manter = curto ? indicesCurtos(doDia.exercicios) : null;
  return doDia.exercicios.map(([nome, sr0, obs], idx) => {
    // contagens de ocorrência/séries usam o plano COMPLETO (é o que o relógio grava); o corte vem no fim
    const sr = manter ? sr0.replace(/^\d+(-\d+)? ×/, '2 ×') : sr0;
    const faixaPlano = D.parseFaixa(sr0);
    const original = exercicioDoPlano(nome);
    const trocaId = sa.trocas.get(idx);
    const ex = (trocaId && EXERCICIOS.find((e) => e.id === trocaId)) || original;
    const faixa = D.parseFaixa(sr);
    const g = ex?.garmin?.[0];
    const ocorrencia = g ? (contagem[g] = (contagem[g] ?? -1) + 1) : 0;
    const seriesAntes = g ? (seriesAcum[g] || 0) : 0;
    if (g) seriesAcum[g] = seriesAntes + faixaPlano.series;
    if (manter && !manter.has(idx)) return null;
    const opts = { ocorrencia, porTempo: ex?.porTempo || faixa.porTempo, preferirDow: D.parseKey(plano).getDay(), seriesAntes, nSeries: faixaPlano.series, garminRepete: (repete[g] || 0) > 1 };
    const ultima = ex ? D.ultimaCarga(sessoes, nomesDe(ex), key, opts) : null;
    // o que foi feito NO PRÓPRIO dia exibido (relógio ou app) — é isso que o card mostra depois do treino
    const noDia = ex ? D.ultimaCarga(todas.filter((a) => a.date === key), nomesDe(ex), D.addDays(key, 1), opts) : null;
    return {
      idx, nomePlano: nome, sr, obs, ex, original, trocado: !!trocaId && ex !== original, faixa, noDia: noDia?.date === key ? noDia : null, puladoNoDia: !!noDia && !noDia.date,
      ultima, outraAcademia: outraHoje, curto, sugestao: outraHoje ? null : D.sugestaoCarga(ultima, faixa, { segurar }), feitas: sa.feitas(idx), registros: registrosDoItem(events, key, idx),
    };
  }).filter(Boolean);
}

export function textoUltima(it) {
  const u = it.ultima;
  if (!u) return null;
  if (!u.date && u.puladoNaUltima) return { tag: 'pulado', txt: `pulado em ${fmtData(u.puladoNaUltima)}` };
  const reps = it.faixa.porTempo ? u.segundos.map((s) => `${s}s`).join(' · ') : u.reps.join(' · ');
  return { kg: u.kg, reps, data: u.date, pulado: u.puladoNaUltima };
}

// carga e reps já registradas hoje em cada série do item (último vence)
function registrosDoItem(events, date, idx) {
  const r = [];
  for (const e of events) if (e.type === 'gym_set' && e.date === date && e.idx === idx) r[e.n] = e.done ? { kg: e.kg, reps: e.reps } : null;
  return r;
}

// versão curta (v9.9): "hoje não dá o treino inteiro" → ~25 min com o essencial, 2 séries cada.
// Principais = os primeiros do dia (o plano já começa pelos compostos); proteção = joelho/pé/canela/virilha.
const PROTECAO = new Set(['abducao_maquina', 'panturrilha_pe', 'panturrilha_sentado', 'calcanhar_anilha', 'tibial', 'copenhagen']);
export function indicesCurtos(exercicios) {
  const ids = exercicios.map(([nome]) => exercicioDoPlano(nome)?.id);
  const prot = ids.map((id, i) => (PROTECAO.has(id) ? i : -1)).filter((i) => i >= 0);
  const princ = ids.map((id, i) => (PROTECAO.has(id) ? -1 : i)).filter((i) => i >= 0);
  return new Set([...princ.slice(0, prot.length ? 2 : 4), ...prot.slice(0, 2)]);
}
export function ehCurto(date, events = S.getState().events) {
  let v = false;
  for (const e of events) if (e.type === 'gym_curto' && e.date === date) v = !!e.curto;
  return v;
}
export function alternarCurto(date) {
  const novo = !ehCurto(date);
  S.addEvent({ type: 'gym_curto', date, curto: novo });
  if (novo && date < hojeKey()) sincronizarMarcacoes(); // marcado depois do treino: a IA refaz o parecer
}

// treino em outra academia (v9.4): marcar/desmarcar o dia
export const ehOutraAcademia = (date, events = S.getState().events) => D.datasOutraAcademia(events, sessoesForca()).has(date);
export function alternarOutraAcademia(date) {
  marcarOutraAcademia(date, !ehOutraAcademia(date));
}

// miniatura: o mapa na vista que mostra o músculo principal
export const miniatura = (ex) => (ex ? mapa({ prim: ex.prim, sec: ex.sec, so: 'auto', rotulo: `Músculos: ${ex.prim.map((m) => NOME_MUSCULO[m]).join(', ')}` }) : '');

// onde o exercício está no plano (v10): "terça · Superior A — força · 4 × 6-8"
const DIA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
export function noPlano(ex) {
  const r = [];
  for (const [d, lista] of Object.entries(GYM_TREINOS)) for (const [nome, sr] of lista) if (exercicioDoPlano(nome)?.id === ex.id) r.push(`${DIA[d]} · ${GYM_POR_DIA[d]} · ${sr}`);
  if (r.length) return r;
  const de = EXERCICIOS.filter((e) => e.subs?.some(([id]) => id === ex.id) && Object.values(GYM_TREINOS).flat().some(([n]) => exercicioDoPlano(n)?.id === e.id));
  return de.length ? [`fora do plano: substituto de ${de.map((e) => e.nome).join(', ')}`] : [];
}

// sheet "Como fazer" (+ trocar, quando chamado do Modo Treino)
export function sheetExercicio(ex, { onTrocar = null, item = null } = {}) {
  if (!ex) return;
  const box = el(`<div class="exercicio-det">
    <h3>${esc(ex.nome)}</h3>
    <p class="sub">${esc(ex.equip || '')}</p>
    ${figuraCompleta(ex.pose, { prim: ex.prim, sec: ex.sec, rotulo: `${ex.nome}: o movimento` })}
    <div class="serve"><p class="k">Para que serve</p><p>${esc(fraseMusculos(ex))} ${esc(SERVE[ex.id] || '')}</p>
      ${noPlano(ex).map((t) => `<p class="no-plano">${esc(t)}</p>`).join('')}</div>
    <div class="musculos">
      <div class="mapa-grande">${mapa({ prim: ex.prim, sec: ex.sec })}</div>
      <div class="leg">
        ${ex.prim.map((m) => `<p><i class="cor-p"></i><b>${NOME_MUSCULO[m]}</b> · principal</p>`).join('')}
        ${ex.sec.map((m) => `<p><i class="cor-s"></i>${NOME_MUSCULO[m]} · ajuda</p>`).join('')}
      </div>
    </div>
    ${ex.dica ? `<p class="nota">${esc(ex.dica)}</p>` : ''}
    <p class="k">Passo a passo</p>
    <ol class="passos">${ex.passos.map((p) => `<li>${esc(p)}</li>`).join('')}</ol>
    ${ex.erros?.length ? `<p class="k">Erros comuns</p><ul class="erros">${ex.erros.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>` : ''}
    ${ex.joelho ? `<p class="aviso">${IC.joelho}<span><b>Joelho:</b> ${esc(ex.joelho)}</span></p>` : ''}
    ${ex.fascite ? `<p class="aviso">${IC.pe}<span><b>Pé:</b> ${esc(ex.fascite)}</span></p>` : ''}
    ${ex.nota ? `<p class="nota">${esc(ex.nota)}</p>` : ''}
    <div id="video"></div>
    <div id="hist"></div>
    <div id="subs"></div>
  </div>`);
  // avaliação da execução por vídeo (v9.8)
  const vbox = box.querySelector('#video');
  const bv = el(`<button class="linha-acao destaque">${IC.play}<span>Avaliar minha execução por vídeo</span><span class="seta">${IC.seta}</span></button>`);
  bv.onclick = () => sheetAvaliarVideo(ex);
  vbox.append(bv);
  const lv = listaAvaliacoes(ex.id);
  if (lv) vbox.append(el('<p class="k">Suas avaliações por vídeo</p>'), lv);

  // últimas sessões no relógio (carga topo)
  const nomes = nomesDe(ex);
  const outras = D.datasOutraAcademia(S.getState().events, sessoesForca());
  const hist = todasSessoes().filter((a) => a.sessao?.exercicios?.some((e) => nomes.includes(e.nome)))
    .sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 5);
  if (hist.length) {
    box.querySelector('#hist').append(el(`<div><p class="k">Últimas vezes</p><div class="hist-cargas">${hist.map((a) => {
      const e = a.sessao.exercicios.find((x) => nomes.includes(x.nome));
      const pul = D.ehPulado(e.series, ex.porTempo);
      const kg = Math.max(0, ...e.series.map((s) => s.kg || 0));
      return `<span class="${outras.has(a.date) ? 'fora' : ''}"><small>${fmtData(a.date)}${a.fonte === 'app' ? ' · app' : ''}${outras.has(a.date) ? ' · outra academia' : ''}</small><b>${pul ? 'pulado' : kg ? `${num(kg)} kg` : '—'}</b><small>${pul ? '' : e.series.map((s) => s.reps || `${s.s}s`).join(' · ')}</small></span>`;
    }).join('')}</div></div>`));
  }
  const subs = substitutos(ex);
  if (subs.length) {
    const s = el(`<div><p class="k">${onTrocar ? 'Aparelho ocupado? Troque por' : 'Substitutos'}</p><div class="subs"></div></div>`);
    for (const { ex: sx, motivo } of subs) {
      const row = el(`<div class="sub-linha">
        <span class="sub-mini">${miniatura(sx)}</span>
        <button class="sub-info"><b>${esc(sx.nome)}</b><small>${esc(motivo)}</small></button>
        ${onTrocar ? '<button class="btn pri peq">Usar</button>' : `<span class="seta">${IC.seta}</span>`}
      </div>`);
      row.querySelector('.sub-info').onclick = () => sheetExercicio(sx, { onTrocar, item });
      if (onTrocar) row.querySelector('.btn').onclick = () => { onTrocar(sx); fecharSheet(); };
      s.querySelector('.subs').append(row);
    }
    box.querySelector('#subs').append(s);
  }
  if (onTrocar && item?.trocado) {
    const v = el(`<button class="btn sec largo">Voltar para ${esc(item.original.nome)}</button>`);
    v.onclick = () => { onTrocar(null); fecharSheet(); };
    box.append(v);
  }
  abrirSheet(box, { classe: 'alta' });
}
