// Rotina v9 — Hoje: o briefing do personal. Responde "o que eu faço hoje" em 2 segundos:
// as sessões do dia (com começar e "já fiz"), a semana à vista e UM card contextual por vez.
import * as D from '../derive.js';
import * as S from '../store.js';
import { CORRIDA_GUIA, CHECKPOINTS, CICLO } from '../data.js';
import { el, esc, hojeKey, agora, fmtData, fmtDiaLongo, IC, ctx, irPara, viagensCfg, num, NOME_MODALIDADE, DIA_CURTO } from './base.js';
import { dados, carregarAnalises, corridaPendente, forcaPendente, cardConfirmacao, climaProximaJanela, forcaDoDia, forcasPorData } from './garmin.js';
import { itensDoDia, ehOutraAcademia, alternarOutraAcademia, ehCurto, alternarCurto } from './exercicio.js';
import { cardResumo } from './semana.js';
import { abrirModoTreino } from './modo-treino.js';
import { nomeTreino, minutosEstimados, marcarGym, trazerTreino, DIA_NOME_LONGO } from './academia.js';
import { tituloCorrida, sheetCorridaDetalhe, sheetCheckpoint, marcarCorrida, regra10, kmDoNome } from './corrida.js';
import { sheetExtra, cardExtraPendente, sheetDetalheExtra, extrasDoPeriodoCompleto, linhaExtra } from './extras.js';
import { promessaAtual, linhaPromessa } from './promessa.js';

export function renderHoje(root) {
  carregarAnalises();
  const st = S.getState();
  const key = hojeKey();
  const plano = D.treinoDoDia(key);
  const feito = D.workoutsDoDia(st.events, key);
  const vg = D.viagemDoDia(key, viagensCfg());
  const nSessoes = (plano.gym ? 1 : 0) + (plano.corrida ? 1 : 0);
  const titulo = vg ? 'Viagem' : nSessoes === 2 ? 'Duas sessões hoje' : plano.gym || D.gymRemarcado(st.events, key) ? 'Dia de academia' : plano.corrida ? 'Dia de corrida' : 'Dia de descanso';

  const topo = el(`<header class="pagina-topo">
    <div><p class="k">${esc(fmtDiaLongo(key))}</p><h1>${titulo}</h1></div>
    <div class="topo-botoes">
      <button class="icone-btn acento" id="extra" aria-label="Lançar treino extra">${IC.mais}</button>
      <button class="icone-btn" id="btn-ajustes" aria-label="Ajustes">${IC.ajustes}</button>
    </div></header>`);
  topo.querySelector('#extra').onclick = () => sheetExtra();
  topo.querySelector('#btn-ajustes').onclick = () => irPara('ajustes');
  root.append(topo);

  // bloco do semestre: chip numa linha só, o próximo teste embaixo (pedido dele)
  const bc = D.blocoDoCiclo(key);
  if (bc) {
    const cp = bc.checkpoint;
    root.append(el(`<div class="bloco">
      <span class="chip-bloco">${esc(bc.nome)} · semana ${bc.semana} de ${bc.semanas}</span>
      ${cp ? `<span class="sub">${esc(cp.titulo.split(' — ')[0].replace('TESTE', 'Teste').replace('PROVA', 'Prova'))} ${bc.diasAteCheckpoint === 0 ? 'é hoje' : bc.diasAteCheckpoint === 1 ? 'é amanhã' : `em ${bc.diasAteCheckpoint} dias`} (${fmtData(cp.date)})</span>` : ''}
    </div>`));
  }

  if (vg) root.append(el(`<div class="card"><p class="txt"><b>Viagem · dia ${vg.dia} de ${vg.total}.</b> Os treinos destes dias saem da cobrança. Treinou mesmo assim? Marca que conta.</p></div>`));

  // ---- academia ----
  // v9.10: num dia sem academia, ele pode trazer o treino de um dia que ficou para trás (feriado)
  const remarcado = D.gymRemarcado(st.events, key);
  // trazer outro treino para um dia que já tinha o seu = trocar: o do dia fica pendente (dá para trazer depois)
  if (plano.gym && !remarcado) root.append(cardAcademia(st, key, key));
  if (remarcado) root.append(cardAcademia(st, key, remarcado));
  const trazer = !plano.gym && !remarcado && !vg ? D.gymParaTrazer(st.events, key, forcasPorData()) : null;
  if (trazer) {
    const dia = `${DIA_NOME_LONGO[D.parseKey(trazer).getDay()]} (${fmtData(trazer)})`;
    const c = el(`<div class="card hero">
      <p class="k acento">Academia</p>
      <h2>O treino de ${esc(dia)} ficou para trás</h2>
      <p class="sub">${esc(nomeTreino(trazer))}${D.gymDoDia(trazer).fase ? ` · ${esc(D.gymDoDia(trazer).fase.split(' — ')[0])}` : ''}</p>
      <p class="txt">Quer fazer hoje? Ele vira o treino de hoje, com Modo Treino e versão de 25 min, e conta para ${esc(DIA_NOME_LONGO[D.parseKey(trazer).getDay()])}.</p>
      <div class="botoes"><button class="btn pri grande" id="trazer">${IC.play}Fazer hoje</button></div>
      <button class="link esq" id="pular">Não vou fazer o de ${esc(DIA_NOME_LONGO[D.parseKey(trazer).getDay()])}</button>
    </div>`);
    c.querySelector('#trazer').onclick = () => trazerTreino(key, trazer);
    c.querySelector('#pular').onclick = () => { const e = S.addEvent({ type: 'workout', date: trazer, kind: 'gym', done: false, pulado: true }); snackbar('Registrado. Sem problema — segue o plano.', () => S.removeEvent(e.id)); };
    root.append(c);
  }

  // ---- corrida ----
  if (plano.corrida) {
    const c = plano.corrida;
    const ok = !!feito.corrida;
    const g = CORRIDA_GUIA[c.tipo] || {};
    const cli = climaProximaJanela(key);
    const linha2 = [(g.fc || '').replace(' (Z2)', '').replace('≤', 'FC até').replace(' bpm', ''), cli ? `${cli.rotulo} · ${cli.temp}°${(cli.chuvaPct ?? 0) >= 50 ? ' · chuva' : ''}` : null].filter(Boolean).join(' · ');
    const card = el(`<div class="card linha-sessao ${ok ? 'feito' : ''}">
      <span class="ic-sessao">${IC.corrida}</span>
      <button class="ls-info"><span class="k">Corrida${plano.gym ? ' · outro turno' : ''}</span><b>${esc(tituloCorrida(c))}</b><small>${dados.analises?.porData?.[key]?.some((x) => x.ia) ? '<span class="acento">Parecer da IA pronto — toque para ler</span>' : esc(linha2)}</small></button>
      <button class="check grande ${ok ? 'on' : ''}" aria-pressed="${ok}" aria-label="Marcar corrida como feita">${IC.check}</button>
    </div>`);
    card.querySelector('.ls-info').onclick = () => sheetCorridaDetalhe(key, c);
    card.querySelector('.check').onclick = () => marcarCorrida(key, ok);
    root.append(card);
    const r10 = regra10(key);
    const km = kmDoNome(c.nome);
    if (r10 && km && km > r10.teto) root.append(el(`<p class="aviso">${IC.alvo}<span>Essa corrida (${num(km)} km) passa do teto da regra dos 10% (${num(r10.teto)} km). Encurte para o teto.</span></p>`));
  }

  // v10.2: extra de hoje já contado ganha linha própria, com o parecer da IA
  const extrasHoje = D.extrasDoPeriodo(st.events, key, key);
  if (extrasHoje.length) {
    const c = el('<div class="card extras-hoje"><p class="k">Treino extra</p></div>');
    for (const x of extrasHoje) c.append(linhaExtra({ ...x, contado: true }));
    root.append(c);
  }

  if (!plano.gym && !plano.corrida && !vg && !remarcado && !extrasHoje.length) {
    const card = el(`<div class="card hero descanso"><p class="k">Descanso</p><h2>Recuperar também é treino</h2>
      <p class="txt">Sono de 7 a 8 horas faz metade do trabalho. Se quiser se mexer: mobilidade de 10 minutos, caminhada ou pilates leve.</p>
      <div class="botoes"><button class="btn sec" id="ext">${IC.mais}Lançar treino extra</button></div></div>`);
    card.querySelector('#ext').onclick = () => sheetExtra();
    root.append(card);
  }

  root.append(cardSemana(st, key));
  root.append(...slotContextual(st, key));
  const p = promessaAtual(st, key);
  if (p) root.append(linhaPromessa(p));
}

// card do treino de academia feito no dia REAL `key`; `pl` = dia do plano (o mesmo, ou outro trazido — v9.10)
function cardAcademia(st, key, pl) {
  const outroDia = pl !== key;
  const itens = itensDoDia(key);
  const sa = D.sessaoApp(st.events, key);
  const ok = !!D.workoutsDoDia(st.events, pl).gym;
  const fase = D.gymDoDia(pl).fase;
  const totalSeries = itens.reduce((t, i) => t + i.faixa.series, 0);
  // resumo da última vez que fez ESTE treino (mesmo dia da semana do plano)
  const dowPl = D.parseKey(pl).getDay();
  const ultima = (dados.forca?.doc?.analises || []).filter((a) => a.date < key && D.parseKey(a.planoDe || a.date).getDay() === dowPl).sort((a, b) => (a.date < b.date ? 1 : -1))[0];
  const subiu = ultima?.sessao?.exercicios?.filter((e) => ['carga_up', 'reps_up'].includes(e.status)).length;
  const card = el(`<div class="card hero ${ok ? 'feito' : ''}">
    <div class="linha-k"><p class="k acento">Academia${outroDia ? ` · treino de ${esc(DIA_NOME_LONGO[dowPl])}` : ''}</p>${ehCurto(key) ? '<span class="tag ambar">versão curta</span>' : fase ? `<span class="tag ambar">${esc(fase.split(' — ')[0])}</span>` : ''}</div>
    <h2>${esc(nomeTreino(pl))}</h2>
    <p class="sub">${itens.length} exercícios · ${totalSeries} séries · ~${minutosEstimados(itens)} min</p>
    ${ok ? `<p class="txt acento">${IC.check} Feito${sa.total ? ` · ${sa.total} séries marcadas no app` : forcaDoDia(key).length ? ' · sessão no relógio' : ''}</p>`
    : ultima && subiu ? `<p class="txt">Na última ${esc(nomeTreino(pl))} (${fmtData(ultima.date)}), ${subiu} de ${ultima.sessao.exercicios.length} exercícios evoluíram.</p>` : ''}
    <div class="botoes">
      ${ok ? `<button class="btn sec" id="ver">${forcaDoDia(key).some((p) => p.ia) ? 'Ver parecer da IA' : 'Ver treino'}</button>` : `<button class="btn pri grande" id="comecar">${IC.play}${sa.iniciada ? `Continuar · ${sa.total}/${totalSeries}` : 'Começar treino'}</button>`}
      <button class="btn sec" id="feito" aria-pressed="${ok}">${IC.check}${ok ? 'Desmarcar' : 'Já fiz'}</button>
    </div>
    ${ok ? '' : '<p class="mini">Gravou no relógio? Ele aparece aqui para confirmar quando sincronizar.</p>'}
    ${ok ? '' : `<button class="link esq" id="curto">${ehCurto(key) ? 'Voltar para o treino completo' : 'Hoje não dá o treino inteiro? Fazer a versão de 25 min'}</button>`}
    ${ehOutraAcademia(key) ? '<button class="link esq" id="local">Outra academia hoje — desfazer</button>' : ''}
    ${outroDia && !ok && !sa.iniciada ? `<button class="link esq" id="desfazer">Não vou fazer o de ${esc(DIA_NOME_LONGO[dowPl])} hoje — desfazer</button>` : ''}
  </div>`);
  card.querySelector('#local')?.addEventListener('click', () => alternarOutraAcademia(key));
  card.querySelector('#curto')?.addEventListener('click', () => alternarCurto(key));
  card.querySelector('#comecar')?.addEventListener('click', () => abrirModoTreino(key));
  card.querySelector('#desfazer')?.addEventListener('click', () => trazerTreino(key, null));
  card.querySelector('#ver')?.addEventListener('click', () => irPara('academia', { diaAcademia: outroDia ? pl : null, semAcademia: null }));
  card.querySelector('#feito').onclick = () => marcarGym(pl, ok, key);
  return card;
}

// a semana: quadradinho = corrida, bolinha = academia, ponto âmbar = extra
function cardSemana(st, key) {
  const sem = D.semanaTreino(st.events, key, viagensCfg());
  const extras = D.extrasDoPeriodo(st.events, sem.ini, D.addDays(sem.ini, 6));
  const LET = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'];
  // ícone por modalidade (halter, corredor, e o da modalidade extra), preenchido quando feito
  const ic = (svg, est, rot) => `<span class="ic-dia ${est}" role="img" aria-label="${rot}">${svg}</span>`;
  const pt = (d, kind) => {
    if (!d.plano[kind] && !d.feito[kind]) return '';
    const est = d.feito[kind] ? 'on' : d.viagem ? 'viagem' : D.foiPulado(st.events, d.date, kind) ? 'pulado' : d.date < key ? 'passou' : '';
    const nome = kind === 'gym' ? 'academia' : 'corrida';
    return ic(kind === 'gym' ? IC.academia : IC.corrida, est, `${nome}${est === 'on' ? ' feita' : est === 'passou' ? ' não feita' : est === 'pulado' ? ' pulada' : ' planejada'}`);
  };
  const piso = Math.min(3, sem.gymPlan);
  const card = el(`<div class="card semana">
    <div class="linha-k"><p class="k">Semana</p><p class="sub"><b>${sem.gymFeito}/${sem.gymPlan}</b> academia${sem.gymPlan && sem.gymFeito >= piso && sem.gymFeito < sem.gymPlan ? ' (piso ok)' : ''} · <b>${sem.corridaFeita}/${sem.corridaPlan}</b> corrida${extras.length ? ` · <b class="ambar">${extras.length}</b> extra${extras.length > 1 ? 's' : ''}` : ''}</p></div>
    <div class="sem-dias">${sem.dias.map((d, i) => `<button class="sem-dia ${d.date === key ? 'hoje' : ''}" data-d="${d.date}" aria-label="${DIA_CURTO[i === 6 ? 0 : i + 1]} ${fmtData(d.date)}">
      <span>${LET[i]}</span>${pt(d, 'corrida')}${pt(d, 'gym')}${extras.filter((x) => x.date === d.date).map((x) => ic(IC.extra[x.tipo] || IC.extra.outro, 'on extra', `extra: ${x.tipo}`)).join('')}
      ${!d.plano.gym && !d.plano.corrida && !d.feito.gym && !d.feito.corrida && !extras.some((x) => x.date === d.date) ? '<i class="pt nada"></i>' : ''}</button>`).join('')}</div>
    <p class="legenda-mini"><span>${ic(IC.corrida, 'on', 'corrida')}corrida</span><span>${ic(IC.academia, 'on', 'academia')}academia</span><span>${ic(IC.extra.outro, 'on extra', 'extra')}extra</span><span>${ic(IC.academia, '', 'a fazer')}a fazer</span></p>
  </div>`);
  card.querySelectorAll('.sem-dia').forEach((b) => {
    b.onclick = () => {
      const d = b.dataset.d;
      const pl = D.treinoDoDia(d);
      const ex = extrasDoPeriodoCompleto(st, d, d).filter((x) => x.contado || !x.dispensado);
      const rem = D.gymRemarcado(st.events, d);
      if (pl.gym || rem) irPara('academia', { diaAcademia: pl.gym ? d : rem, semAcademia: null }); else if (pl.corrida) sheetCorridaDetalhe(d, pl.corrida); else if (ex.length) sheetDetalheExtra(ex[0]);
    };
  });
  return card;
}

// UM card por vez, por prioridade: checkpoint > corrida do Garmin > força do Garmin > extra do Garmin
function slotContextual(st, key) {
  const hora = agora().getHours();
  const cpHoje = CHECKPOINTS.find((c) => c.date === key);
  const analiseNoAr = !!dados.analises?.porData?.[key] && !st.settings[`garminDispensado_${key}`];
  if (cpHoje && !D.workoutsDoDia(st.events, key).corrida && !D.foiPulado(st.events, key, 'corrida') && !analiseNoAr) {
    const c = el(`<button class="card slot destaque"><span class="slot-ic">${IC.alvo}</span><span class="slot-txt"><b>Hoje: ${esc(cpHoje.titulo)}</b><small>Como executar — 2 min de leitura</small></span><span class="seta">${IC.seta}</span></button>`);
    c.onclick = () => sheetCheckpoint(cpHoje);
    return [c];
  }
  const cpAmanha = CHECKPOINTS.find((c) => c.date === D.addDays(key, 1));
  if (cpAmanha && hora >= 17) {
    const c = el(`<button class="card slot destaque"><span class="slot-ic">${IC.alvo}</span><span class="slot-txt"><b>Amanhã: ${esc(cpAmanha.titulo)}</b><small>${esc(cpAmanha.vespera)}</small></span><span class="seta">${IC.seta}</span></button>`);
    c.onclick = () => sheetCheckpoint(cpAmanha);
    return [c];
  }
  const pend = corridaPendente(st, key);
  if (pend) {
    const g = pend.analise.garmin;
    return [cardConfirmacao({ kind: 'corrida', dataReal: pend.date, sugestaoData: pend.sugestaoData, resumo: `${num(g.distanciaKm, 2)} km a ${g.paceMedio || '–'}/km.`, dispensarChave: `garminDispensado_${pend.date}` })];
  }
  const fp = forcaPendente(st, key);
  if (fp) return [cardConfirmacao({ kind: 'gym', dataReal: fp.date, sugestaoData: fp.sugestaoData, remarcadoDe: fp.remarcadoDe, resumo: fp.minutos ? `${fp.minutos} min de sessão.` : '', dispensarChave: `garminDispensadoGym_${fp.date}` })];
  const ex = cardExtraPendente(st, key);
  if (ex) return [ex];
  const rs = cardResumo(key);
  if (rs) return [rs];
  return [];
}
