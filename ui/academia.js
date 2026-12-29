// Rotina v9 — aba Academia: os 4 treinos da semana, a lista do dia, a biblioteca e a evolução.
import * as D from '../derive.js';
import * as S from '../store.js';
import { EXERCICIOS, GRUPOS, NOME_MUSCULO, exercicioDoPlano } from '../exercicios.js';
import { el, esc, fmtData, hojeKey, snackbar, IC, DIA_CURTO, num, ctx, viagensCfg } from './base.js';
import { forcaDoDia, sessoesForca, forcasPorData, blocoAnaliseForca, acoesDiaSemCheck, carregarAnalises, sincronizarMarcacoes } from './garmin.js';
import { itensDoDia, textoUltima, miniatura, sheetExercicio, todasSessoes, nomesDe, ehOutraAcademia, alternarOutraAcademia, ehCurto, alternarCurto } from './exercicio.js';
import { abrirModoTreino } from './modo-treino.js';
import { sparkline } from './graficos.js';
import { subabas } from './corrida.js';
import { avaliacoes, sheetResultado } from './video.js';
import { extrasDoPeriodoCompleto, linhaExtra } from './extras.js';

export const nomeTreino = (key) => (D.treinoDoDia(key).gym || '').split(' · ')[0];
export const faseTreino = (key) => D.gymDoDia(key).fase;
export function minutosEstimados(itens) {
  const s = itens.reduce((t, it) => t + it.faixa.series * (40 + (it.faixa.max <= 8 ? 120 : it.faixa.max <= 12 ? 90 : 60)), 0);
  return Math.round(s / 60 / 5) * 5;
}
// nome do catálogo a partir do exerciseName do Garmin (para o parecer da sessão)
export const nomePorGarmin = (ex) => EXERCICIOS.find((e) => e.garmin?.includes(ex.nome))?.nome || null;

// `origemData`: dia real em que o treino do plano `date` foi feito (v9.10, treino de outro dia)
export function marcarGym(date, feito, origemData = null) {
  const e = S.addEvent({ type: 'workout', date, kind: 'gym', done: !feito, fonte: 'app', ...(origemData && origemData !== date && !feito ? { origemData } : {}) });
  if (!feito) snackbar('Treino marcado.', () => S.removeEvent(e.id));
  if (!feito && origemData && origemData !== date) sincronizarMarcacoes();
}
// trazer o treino do plano `de` para `real` (v9.10); de = null desfaz
export function trazerTreino(real, de) {
  const e = S.addEvent({ type: 'gym_remarcado', date: real, de });
  snackbar(de ? `Treino de ${DIA_NOME_LONGO[D.parseKey(de).getDay()]} trazido para ${real === hojeKey() ? 'hoje' : fmtData(real)}.` : 'Desfeito.', () => S.removeEvent(e.id));
}
export const DIA_NOME_LONGO = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];

export function renderAcademia(root) {
  carregarAnalises();
  root.append(el('<header class="pagina-topo"><h1>Academia</h1></header>'));
  subabas(root, ctx.sub.academia, [['treinos', 'Treinos'], ['exercicios', 'Exercícios'], ['evolucao', 'Evolução']], (v) => { ctx.sub.academia = v; ctx.render(); });
  if (ctx.sub.academia === 'exercicios') return renderBiblioteca(root);
  if (ctx.sub.academia === 'evolucao') return renderEvolucaoForca(root);
  renderTreinos(root);
}

function diaPadrao(sem, key) {
  const gyms = sem.dias.filter((d) => d.plano.gym);
  const rem = D.gymRemarcado(S.getState().events, key); // treino trazido para hoje (v9.10)
  return (gyms.find((d) => d.date === rem) || gyms.find((d) => d.date === key) || gyms.find((d) => d.date > key) || gyms[gyms.length - 1])?.date || null;
}

function renderTreinos(root) {
  const st = S.getState();
  const key = hojeKey();
  const semAtual = D.inicioSemana(key);
  const semIni = ctx.diaAcademia ? D.inicioSemana(ctx.diaAcademia) : (ctx.semAcademia || semAtual);
  const sem = D.semanaTreino(st.events, semIni, viagensCfg());
  const alvo = ctx.diaAcademia || diaPadrao(sem, key);

  // navegação entre semanas (‹ ›), como no app antigo: volta até a 1ª semana com registro
  const datas = [st.settings.startKey, ...forcasPorData(), ...st.events.filter((e) => e.type === 'workout' && e.kind === 'gym').map((e) => e.date)].filter(Boolean);
  const limite = D.inicioSemana(datas.length ? datas.reduce((x, y) => (x < y ? x : y)) : key);
  const nav = el(`<div class="sem-nav">
    <button class="icone-btn" id="ant" aria-label="Semana anterior" ${semIni <= limite ? 'disabled' : ''}>${IC.voltar}</button>
    <div><b>${semIni === semAtual ? 'Esta semana' : semIni === D.addDays(semAtual, 7) ? 'Próxima semana' : semIni === D.addDays(semAtual, -7) ? 'Semana passada' : `Semana de ${fmtData(semIni)}`}</b><small>${fmtData(semIni)} – ${fmtData(D.addDays(semIni, 6))}</small></div>
    <button class="icone-btn" id="prox" aria-label="Próxima semana" ${semIni >= D.addDays(semAtual, 7) ? 'disabled' : ''}><span style="transform:rotate(180deg);display:inline-flex">${IC.voltar}</span></button>
  </div>`);
  const irSemana = (d) => { const n = D.addDays(semIni, 7 * d); ctx.semAcademia = n === semAtual ? null : n; ctx.diaAcademia = null; ctx.render(); };
  nav.querySelector('#ant').onclick = () => irSemana(-1);
  nav.querySelector('#prox').onclick = () => irSemana(1);
  root.append(nav);
  if (semIni !== semAtual) {
    const v = el('<button class="chip voltar-sem">Voltar para esta semana</button>');
    v.onclick = () => { ctx.semAcademia = null; ctx.diaAcademia = null; ctx.render(); };
    root.append(v);
  }
  const doDia = alvo ? D.gymDoDia(alvo) : null;
  if (doDia?.fase && semIni === semAtual) root.append(el(`<div class="faixa-fase"><b>${esc(doDia.fase[0].toUpperCase() + doDia.fase.slice(1))}.</b> ${esc(doDia.nota || '')}</div>`));

  // os treinos da semana
  const grade = el(`<div class="grade-treinos"></div>`);
  const forcas = forcasPorData();
  for (const d of sem.dias.filter((x) => x.plano.gym)) {
    const feito = !!d.feito.gym;
    const pulado = !feito && D.foiPulado(st.events, d.date, 'gym');
    const real = D.dataRealGym(st.events, d.date);
    const emOutro = real !== d.date ? ` no ${DIA_CURTO[D.parseKey(real).getDay()].toLowerCase()}` : '';
    const sub = feito ? `feito${emOutro}${forcaDoDia(real)[0]?.sessao?.minutos ? ` · ${forcaDoDia(real)[0].sessao.minutos} min` : ''}`
      : pulado ? 'não vai fazer' : emOutro ? `vai fazer${emOutro}` : forcas.has(d.date) ? 'no relógio — confirmar' : d.viagem ? 'viagem' : d.date === key ? 'hoje' : faseTreino(d.date) || '';
    const c = el(`<div class="card treino-card ${d.date === alvo ? 'sel' : ''} ${feito ? 'feito' : ''}">
      <button class="tc-info" aria-pressed="${d.date === alvo}"><span class="k">${DIA_CURTO[D.parseKey(d.date).getDay()]}${d.date === key ? ' · hoje' : ''}</span><b>${esc(nomeTreino(d.date))}</b><small>${esc(sub)}</small></button>
      ${d.date <= key ? `<button class="check ${feito ? 'on' : ''}" aria-pressed="${feito}" aria-label="Marcar ${esc(nomeTreino(d.date))} como feito">${IC.check}</button>` : ''}
    </div>`);
    c.querySelector('.tc-info').onclick = () => { ctx.diaAcademia = d.date === diaPadrao(sem, key) ? null : d.date; if (!ctx.diaAcademia) ctx.semAcademia = semIni === semAtual ? null : semIni; ctx.render(); };
    c.querySelector('.check')?.addEventListener('click', () => marcarGym(d.date, feito, real));
    grade.append(c);
  }
  const placar = el(`<p class="placar">${sem.gymFeito} de ${sem.gymPlan} ${semIni === semAtual ? 'nesta semana' : 'na semana'}${sem.gymFeito >= sem.gymPlan && sem.gymPlan ? ' · semana completa' : sem.gymFeito >= Math.min(3, sem.gymPlan) && sem.gymPlan ? ' · piso batido' : ` · piso ${Math.min(3, sem.gymPlan)}`}</p>`);
  root.append(grade, placar);
  // v10.2: os extras da semana (natação, pilates…) — com o parecer da IA, também nas semanas passadas
  const xs = extrasDoPeriodoCompleto(st, semIni, D.addDays(semIni, 6)).filter((x) => x.contado || !x.dispensado);
  if (xs.length) {
    const cx = el(`<div class="card extras-semana"><p class="k">Extras ${semIni === semAtual ? 'desta semana' : 'da semana'} · ${xs.filter((x) => x.contado).length}</p></div>`);
    for (const x of xs) cx.append(linhaExtra(x));
    root.append(cx);
  }
  if (!alvo) { root.append(el('<div class="card vazio"><p>Sem academia no plano nesta semana.</p></div>')); return; }

  // o treino do dia selecionado — `real` = dia em que foi (ou vai ser) feito, se trazido para outro dia (v9.10)
  const real = D.dataRealGym(st.events, alvo);
  const itens = itensDoDia(real);
  const feito = !!D.workoutsDoDia(st.events, alvo).gym;
  const sa = D.sessaoApp(st.events, real);
  const card = el(`<div class="card treino-dia">
    <div class="linha-k"><h2>${esc(nomeTreino(alvo))}</h2><span class="sub">${itens.length} exercícios · ~${minutosEstimados(itens)} min</span></div>
    ${real !== alvo ? `<p class="nota">${feito ? 'Feito' : 'Vai ser feito'} ${real === key ? '<b>hoje</b>' : `no <b>${DIA_NOME_LONGO[D.parseKey(real).getDay()]} (${fmtData(real)})</b>`}, no lugar do dia do plano.</p>` : ''}
    ${ehOutraAcademia(real) ? '<p class="nota">Treino em <b>outra academia</b>: fica fora da comparação de cargas.</p>' : ''}
    ${ehCurto(real) ? '<p class="nota"><b>Versão curta</b>: só o essencial, 2 séries cada. Conta para o mínimo de 3 na semana.</p>' : ''}
    <details class="colapsa" ${forcaDoDia(real).some((p) => p.ia) ? '' : 'open'}><summary><span>Exercícios · ${itens.length}</span><small class="ao-fechar">toque para ver</small><small class="ao-abrir">toque para recolher</small></summary><div class="lista-ex"></div></details><div class="botoes"></div></div>`);
  for (const it of itens) {
    // direita do card: o que foi feito NESSE dia (se já treinou); senão, a última vez antes dele
    const fmtSeries = (x) => (it.faixa.porTempo ? x.segundos.map((s) => `${s}s`) : x.reps).join(' · ');
    const u = textoUltima(it);
    const dir = it.noDia ? `<small class="rot acento">feito</small><b>${it.noDia.kg ? `${num(it.noDia.kg)} kg` : 'sem carga'}</b><small>${esc(fmtSeries(it.noDia))}</small>`
      : it.puladoNoDia ? '<small class="rot">nesse dia</small><span class="tag">pulado</span>'
      : u?.tag === 'pulado' ? `<small class="rot">última vez</small><span class="tag">pulado</span>`
      : u ? `<small class="rot">última vez · ${fmtData(u.data)}</small><b>${u.kg ? `${num(u.kg)} kg` : 'sem carga'}</b><small>${esc(u.reps)}</small>`
      : '<small class="rot">primeira vez</small>';
    const row = el(`<button class="ex-row">
      <span class="thumb">${miniatura(it.ex)}</span>
      <span class="ex-txt"><b>${esc(it.ex?.nome || it.nomePlano)}</b><small>${esc(it.sr)}${it.obs ? ` · ${esc(it.obs)}` : ''}${it.trocado ? ' · trocado hoje' : ''}</small></span>
      <span class="ex-carga">${dir}</span>
    </button>`);
    row.onclick = () => sheetExercicio(it.ex);
    card.querySelector('.lista-ex').append(row);
  }
  const bt = card.querySelector('.botoes');
  if (real === key && !feito) {
    const b = el(`<button class="btn pri">${IC.play}${sa.iniciada ? `Continuar (${sa.total} séries)` : `Começar ${esc(nomeTreino(alvo))}`}</button>`);
    b.onclick = () => abrirModoTreino(real);
    bt.append(b);
  }
  // treino que ficou para trás (feriado): trazer para hoje — vira o treino de hoje, com Modo Treino (v9.10)
  const podeTrazer = alvo < key && alvo >= D.addDays(key, -6) && real === alvo && !feito && !D.foiPulado(st.events, alvo, 'gym') && !D.gymRemarcado(st.events, key);
  if (podeTrazer) {
    const b = el(`<button class="btn pri">${IC.play}Fazer hoje</button>`);
    b.onclick = () => { trazerTreino(key, alvo); };
    bt.append(b);
  }
  if (real <= key) {
    const b = el(`<button class="btn ${feito || real === key || podeTrazer ? 'sec' : 'pri'}">${IC.check}${feito ? 'Feito — desmarcar' : 'Já fiz'}</button>`);
    b.onclick = () => marcarGym(alvo, feito, real);
    bt.append(b);
  }
  if (real !== alvo && !feito && !sa.iniciada) {
    const l = el(`<button class="link esq">Desfazer: não vou fazer no ${DIA_NOME_LONGO[D.parseKey(real).getDay()]}</button>`);
    l.onclick = () => trazerTreino(real, null);
    bt.after(l);
  }
  // versão curta: antes do treino, ou depois (até 6 dias) para a IA saber — ela reanalisa a sessão
  if (real >= D.addDays(key, -6) && (real < key || !feito)) {
    const passado = real < key || feito;
    const lc = el(`<button class="link esq">${ehCurto(real) ? (passado ? 'Desfazer "versão curta"' : 'Voltar para o treino completo') : (passado ? 'Foi a versão de 25 min? Marcar' : 'Não dá o treino inteiro? Versão de 25 min')}</button>`);
    lc.onclick = () => alternarCurto(real);
    bt.after(lc);
  }
  if (real <= D.addDays(key, 1)) {
    const l = el(`<button class="link esq">${ehOutraAcademia(real) ? 'Desfazer "outra academia"' : 'Foi em outra academia (equipamento diferente)'}</button>`);
    l.onclick = () => alternarOutraAcademia(real);
    bt.after(l);
  }
  root.append(card);
  if (real === alvo) root.append(acoesDiaSemCheck(st, 'gym', alvo));
  const pareceres = forcaDoDia(real);
  if (pareceres.some((p) => p.ia)) {
    // atalho no topo do card: o parecer fica embaixo da lista, longe de quem abre o treino
    const ir = el(`<button class="linha-acao destaque" id="ver-parecer"><span>Ver o parecer da IA sobre este treino</span><span class="seta">${IC.seta}</span></button>`);
    card.querySelector('.linha-k').after(ir);
  }
  for (const p of pareceres) { const b = blocoAnaliseForca(p, nomePorGarmin); b.id = 'parecer'; b.classList.add('card'); root.append(b); }
  card.querySelector('#ver-parecer')?.addEventListener('click', () => document.getElementById('parecer')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
}

function renderBiblioteca(root) {
  const busca = el(`<label class="busca">${IC.busca}<input type="search" placeholder="Buscar exercício ou músculo" aria-label="Buscar exercício"></label>`);
  const lista = el('<div></div>');
  const desenhar = (q) => {
    const n = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    const qq = n(q || '');
    lista.innerHTML = '';
    for (const [grupo, musculos] of GRUPOS) {
      const exs = EXERCICIOS.filter((e) => musculos.includes(e.prim[0])
        && (!qq || n(e.nome).includes(qq) || e.prim.some((m) => n(NOME_MUSCULO[m]).includes(qq)) || n(grupo).includes(qq)));
      if (!exs.length) continue;
      const sec = el(`<div class="grupo"><p class="k">${esc(grupo)}</p></div>`);
      for (const e of exs) {
        const b = el(`<button class="ex-row"><span class="thumb">${miniatura(e)}</span><span class="ex-txt"><b>${esc(e.nome)}</b><small>${esc(e.prim.map((m) => NOME_MUSCULO[m]).join(', '))} · ${esc(e.equip)}</small></span><span class="seta">${IC.seta}</span></button>`);
        b.onclick = () => sheetExercicio(e);
        sec.append(b);
      }
      lista.append(sec);
    }
    if (!lista.children.length) lista.append(el('<p class="sub centro">Nada com esse nome.</p>'));
  };
  busca.querySelector('input').oninput = (ev) => desenhar(ev.target.value);
  // as últimas avaliações por vídeo, de qualquer exercício (v9.8)
  const avs = avaliacoes().slice(-5).reverse();
  if (avs.length) {
    const c = el('<div class="card"><p class="k">Suas avaliações por vídeo</p><div class="av-lista"></div></div>');
    for (const av of avs) {
      const b = el(`<button class="av-item"><span><b>${esc(av.nome)}</b><small>${fmtData(av.date)} · ${av.status === 'pronta' ? 'pronta' : av.status === 'erro' ? 'falhou' : 'avaliando…'}</small></span>${av.resultado?.nota != null ? `<span class="ia-nota">${av.resultado.nota}<small>/10</small></span>` : ''}</button>`);
      b.onclick = () => sheetResultado(av);
      c.querySelector('.av-lista').append(b);
    }
    root.append(c);
  } else {
    root.append(el('<p class="sub">Dica: abra um exercício e toque em <b>Avaliar minha execução por vídeo</b> — a IA olha a sua técnica.</p>'));
  }
  root.append(busca, lista);
  desenhar('');
}

function renderEvolucaoForca(root) {
  const st = S.getState();
  const key = hojeKey();
  const gf = D.gradeForca(st.events, key, 10, forcasPorData(), viagensCfg());
  root.append(el(`<div class="card"><p class="k">Academia por semana · meta 4, piso 3</p>
    <div class="grade-semanas"><span></span>${['T', 'Q', 'Q', 'S'].map((l) => `<span class="cab">${l}</span>`).join('')}<span></span>
    ${gf.map((s) => `<span class="rot">${fmtData(s.ini)}</span>${s.dias.map((d) => `<span class="cel ${d.estado}"></span>`).join('')}<span class="tot ${s.completa ? 'cheio' : s.piso ? 'piso' : ''}">${s.plan ? `${s.feitos}/${s.plan}` : '–'}</span>`).join('')}</div>
    <div class="legenda"><span><i class="cel feito"></i>feito</span><span><i class="cel evidencia"></i>no relógio, sem confirmar</span><span><i class="cel perdido"></i>não feito</span></div></div>`));

  // carga topo de cada exercício do plano, sessão a sessão
  const vistos = new Set();
  const linhas = [];
  const foraDeCasa = D.datasOutraAcademia(st.events, sessoesForca());
  const sessoes = todasSessoes(st.events).filter((s) => !foraDeCasa.has(s.date));
  for (const lista of [2, 3, 4, 5].map((dow) => D.gymDoDia(D.addDays(D.inicioSemana(key), dow - 1)).exercicios)) {
    for (const [nome] of lista) {
      const ex = exercicioDoPlano(nome);
      if (!ex || vistos.has(ex.id) || ex.porTempo) continue;
      vistos.add(ex.id);
      const nomes = nomesDe(ex);
      const serie = sessoes.filter((a) => a.sessao?.exercicios?.some((e) => nomes.includes(e.nome)))
        .sort((a, b) => (a.date < b.date ? -1 : 1))
        .map((a) => { const e = a.sessao.exercicios.find((x) => nomes.includes(x.nome)); return D.ehPulado(e.series) ? null : Math.max(0, ...e.series.map((s) => s.kg || 0)); })
        .filter((v) => v);
      if (serie.length) linhas.push({ ex, serie: serie.slice(-10) });
    }
  }
  const card = el(`<div class="card"><p class="k">Carga topo · últimas sessões</p><div class="evol"></div></div>`);
  if (!linhas.length) card.querySelector('.evol').append(el('<p class="sub">Aparece depois das primeiras sessões gravadas com o treino do relógio.</p>'));
  for (const { ex, serie } of linhas) {
    const delta = serie[serie.length - 1] - serie[0];
    const b = el(`<button class="evol-linha"><span>${esc(ex.nome)}</span>${sparkline(serie)}<b>${num(serie[serie.length - 1])} kg</b><small class="${delta > 0 ? 'acento' : ''}">${delta > 0 ? `+${num(delta)}` : delta < 0 ? num(delta) : '='}</small></button>`);
    b.onclick = () => sheetExercicio(ex);
    card.querySelector('.evol').append(b);
  }
  root.append(card);
}
