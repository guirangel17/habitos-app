// Rotina v9 — dados do pipeline Garmin (data/*.json): leitura, disparo rápido, confirmações.
// Herdado da v7–v8 sem mudar a semântica: confirmação de treino é SEMPRE 1 toque (nunca automática),
// e todo gate de "feito" reduz ao ÚLTIMO evento do dia (ver CLAUDE.md, rodadas v7.10/v7.17/v7.20).
import * as D from '../derive.js';
import * as S from '../store.js';
import { el, esc, fmtData, hojeKey, agora, snackbar, abrirSheet, fecharSheet, DIA_NOME, num, ctx } from './base.js';

const REPO_API = 'https://api.github.com/repos/guirangel17/habitos-app';
export const dados = { analises: null, historico: null, forca: null, clima: null, status: null, semanas: null, extras: null };
let carregando = null, tentou = false, pollAnalise = null;
export const estado = { aguardando: false };

export const patGarmin = () => S.getState().settings.garminPat || null;

export async function fetchDados(nome) {
  const pat = patGarmin();
  if (pat) {
    try {
      const r = await fetch(`${REPO_API}/contents/data/${nome}?ref=main`, {
        headers: { Accept: 'application/vnd.github.raw+json', Authorization: `Bearer ${pat}` }, cache: 'no-store',
      });
      if (r.ok) return await r.json();
    } catch { /* cai no Pages */ }
  }
  try {
    const r = await fetch(`./data/${nome}`, { cache: 'no-cache' });
    if (r.ok) return await r.json();
  } catch { /* offline */ }
  return null;
}

const indexar = (doc) => {
  const porData = {};
  for (const x of doc.analises || []) (porData[x.date] = porData[x.date] || []).push(x);
  return { doc, porData };
};

export function carregarAnalises(force = false) {
  if (carregando) return carregando;
  if ((dados.analises || tentou) && !force) return Promise.resolve();
  carregando = (async () => {
    const antes = [dados.analises?.doc?.atualizadoEm, dados.forca?.doc?.atualizadoEm, dados.historico?.atualizadoEm].join('|');
    const [an, hist, cli, fa, sem, xa] = await Promise.all(['analises.json', 'historico.json', 'clima.json', 'forca-analises.json', 'semanas.json', 'extras-analises.json'].map(fetchDados));
    tentou = true;
    dados.semanas = sem || { semanas: [] };
    if (hist) dados.historico = hist;
    if (cli) dados.clima = cli;
    if (fa) dados.forca = indexar(fa);
    if (an) dados.analises = indexar(an);
    if (xa) dados.extras = indexar(xa);
    const depois = [dados.analises?.doc?.atualizadoEm, dados.forca?.doc?.atualizadoEm, dados.historico?.atualizadoEm].join('|');
    sincronizarMarcacoes();
    if (depois !== antes) ctx.render();
  })().finally(() => { carregando = null; });
  return carregando;
}

export const analisesDoDia = (key) => dados.analises?.porData?.[key] || [];
export const forcaDoDia = (key) => dados.forca?.porData?.[key] || [];
export const sessoesForca = () => dados.forca?.doc?.analises || [];
// v10.2: parecer de um treino extra — pelo activityId do relógio; lançado à mão, pelo dia + modalidade
export const analiseExtra = (x) => (dados.extras?.doc?.analises || []).find((a) => (x.activityId ? a.activityId === x.activityId : a.date === x.date && a.tipo === x.tipo)) || null;
export const forcasPorData = () => new Set((dados.historico?.forcas || []).map((f) => f.date));

export function climaProximaJanela(key) {
  const j = dados.clima?.janelas || [];
  const agoraIso = `${key}T${String(agora().getHours()).padStart(2, '0')}:00`;
  const p = j.find((x) => x.quando >= agoraIso);
  if (!p) return null;
  const [d, h] = p.quando.split('T');
  return { ...p, rotulo: `${d === key ? '' : 'amanhã '}${parseInt(h, 10)}h` };
}

export async function dispararAnalise(origem, inputs = null) {
  const pat = patGarmin();
  if (!pat) return false;
  const ultimo = Number(S.getState().settings.garminUltimoDisparo || 0);
  const cooldown = origem === 'auto' ? 20 * 60e3 : 3 * 60e3;
  if (!inputs && Date.now() - ultimo < cooldown) { // marcação de outra academia passa direto
    if (origem !== 'auto') snackbar('Análise já disparada há pouco — aguarde alguns minutos.');
    return false;
  }
  S.setSetting('garminUltimoDisparo', Date.now());
  try {
    const r = await fetch(`${REPO_API}/actions/workflows/analisar-corridas.yml/dispatches`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${pat}`, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' },
      body: JSON.stringify(inputs ? { ref: 'main', inputs } : { ref: 'main' }),
    });
    if (r.status !== 204) throw new Error(`HTTP ${r.status}`);
    iniciarPolling();
    if (origem !== 'auto' && !inputs) snackbar('Buscando no Garmin — chega em 2 a 4 min.');
    return true;
  } catch {
    if (origem !== 'auto') snackbar('Não consegui disparar — confira o token em Ajustes e a rede.');
    return false;
  }
}

function iniciarPolling() {
  clearInterval(pollAnalise);
  const fim = Date.now() + 8 * 60e3;
  estado.aguardando = true;
  pollAnalise = setInterval(async () => {
    if (Date.now() > fim) { clearInterval(pollAnalise); estado.aguardando = false; ctx.render(); return; }
    const antes = [dados.analises?.doc?.atualizadoEm, dados.forca?.doc?.atualizadoEm, dados.historico?.atualizadoEm].join('|');
    await carregarAnalises(true);
    const depois = [dados.analises?.doc?.atualizadoEm, dados.forca?.doc?.atualizadoEm, dados.historico?.atualizadoEm].join('|');
    if (antes !== depois) {
      clearInterval(pollAnalise);
      estado.aguardando = false;
      snackbar('Chegou coisa nova do Garmin.');
      ctx.render();
    }
  }, 30e3);
}

// abrir/voltar ao app em dia de treino sem análise → dispara sozinho (com cooldown de 20 min)
export function autoDisparar() {
  const key = hojeKey();
  if (!patGarmin() || agora().getHours() < 7) return;
  const p = D.treinoDoDia(key);
  if (!p.corrida && !p.gym) return;
  if (p.corrida && analisesDoDia(key).length) return;
  dispararAnalise('auto');
}

// ---------- marcações do app que o parecer da IA precisa saber (v9.9) ----------
// "versão curta" e "outra academia" costumam ser marcadas ANTES do treino, quando o relógio ainda não
// gravou nada. Depois que a sessão chega analisada sem a marcação, o app pede a reanálise UMA vez.
export function sincronizarMarcacoes() {
  if (!patGarmin()) return;
  const st = S.getState();
  const ult = (tipo) => { const m = new Map(); for (const e of st.events) if (e.type === tipo) m.set(e.date, e); return m; };
  const curtos = ult('gym_curto'), locais = ult('gym_local');
  const limite = D.addDays(hojeKey(), -6);
  const curto = [], fora = [], remanejado = [];
  for (const a of sessoesForca()) {
    if (!a.ia || a.date < limite) continue;
    const pedido = st.settings.marcacoesPedidas || {};
    if (curtos.get(a.date)?.curto && !a.versaoCurta && !pedido[`c${a.activityId}`]) curto.push(a.activityId);
    if (locais.get(a.date)?.outra && !a.outraAcademia && !pedido[`o${a.activityId}`]) fora.push(a.activityId);
    // v9.10: treino de outro dia do plano (trazido ou vinculado) — a IA avalia contra o plano daquele dia
    const pl = D.planoGym(st.events, a.date);
    const quer = pl !== a.date ? pl : null;
    if ((a.planoDe || null) !== quer && !pedido[`r${a.activityId}:${quer || ''}`]) remanejado.push(`${a.activityId}:${quer || ''}`);
  }
  // sessão do relógio ainda SEM parecer: já manda o dia do plano, para o 1º parecer sair certo
  const analisadas = new Set(sessoesForca().map((a) => a.activityId));
  for (const f of dados.historico?.forcas || []) {
    if (f.date < limite || analisadas.has(f.activityId)) continue;
    const pl = D.planoGym(st.events, f.date);
    if (pl !== f.date && !(st.settings.marcacoesPedidas || {})[`r${f.activityId}:${pl}`]) remanejado.push(`${f.activityId}:${pl}`);
  }
  if (!curto.length && !fora.length && !remanejado.length) return;
  const marca = { ...(st.settings.marcacoesPedidas || {}) };
  curto.forEach((i) => { marca[`c${i}`] = Date.now(); });
  fora.forEach((i) => { marca[`o${i}`] = Date.now(); });
  remanejado.forEach((r) => { marca[`r${r}`] = Date.now(); });
  S.setSetting('marcacoesPedidas', marca);
  const inputs = {};
  if (curto.length) inputs.versao_curta = curto.join(',');
  if (fora.length) inputs.outra_academia = fora.join(',');
  if (remanejado.length) inputs.remanejado = remanejado.join(',');
  dispararAnalise('auto', inputs);
}

// ---------- treino em outra academia (v9.4) ----------
// Marca no app (sai da comparação aqui) e, com token, pede ao pipeline para reanalisar a sessão do
// relógio daquele dia sem comparar cargas (input outra_academia do workflow; "!" = voltar ao normal).
export function marcarOutraAcademia(date, outra = true) {
  S.addEvent({ type: 'gym_local', date, outra });
  const ids = (dados.historico?.forcas || []).filter((f) => f.date === date).map((f) => f.activityId);
  if (ids.length && patGarmin()) {
    dispararAnalise('manual', { outra_academia: ids.map((i) => `${outra ? '' : '!'}${i}`).join(',') });
    snackbar(outra ? 'Marcado: outra academia. O parecer do relógio é refeito sem comparar cargas (2 a 4 min).' : 'Desfeito. O parecer volta a comparar com as sessões de sempre (2 a 4 min).');
  } else {
    snackbar(outra ? 'Marcado: outra academia — fica fora da comparação.' : 'Desfeito.');
  }
}

// ---------- confirmações de 1 toque ----------
export function corridaPendente(st, key) {
  if (!dados.analises) return null;
  for (const [date, lista] of Object.entries(dados.analises.porData)) {
    if (date > key || date < D.addDays(key, -3)) continue;
    if (st.settings[`garminDispensado_${date}`]) continue;
    if (D.workoutsDoDia(st.events, date).corrida || D.foiPulado(st.events, date, 'corrida')) continue;
    if (D.treinoDoDia(date).corrida) return { date, analise: lista[0] };
    const sugestaoData = D.sugestaoRemanejamento(st.events, date, 'corrida');
    if (sugestaoData) return { date, analise: lista[0], sugestaoData };
  }
  return null;
}
export function forcaPendente(st, key) {
  const us = usadas(st, 'gym');
  for (const f of [...(dados.historico?.forcas || [])].reverse()) {
    if (f.date > key || f.date < D.addDays(key, -3)) continue;
    if (st.settings[`garminDispensadoGym_${f.date}`]) continue;
    // já é o treino de outro dia (vinculado ou concluído no app) — antes a mesma sessão era oferecida de novo
    if (us.has(f.date)) continue;
    // trazido antes de treinar (v9.10): a sessão é desse dia do plano, sem pergunta
    const rem = D.gymRemarcado(st.events, f.date);
    if (rem) { if (!D.workoutsDoDia(st.events, rem).gym && !D.foiPulado(st.events, rem, 'gym')) return { ...f, remarcadoDe: rem }; continue; }
    if (D.workoutsDoDia(st.events, f.date).gym || D.foiPulado(st.events, f.date, 'gym')) continue;
    if (D.treinoDoDia(f.date).gym) return f;
    const sugestaoData = D.sugestaoRemanejamento(st.events, f.date, 'gym');
    if (sugestaoData) return { ...f, sugestaoData };
  }
  return null;
}

export function cardConfirmacao({ kind, dataReal, sugestaoData, remarcadoDe, resumo, dispensarChave }) {
  const nomeDia = (d) => `${DIA_NOME[D.parseKey(d).getDay()]} (${fmtData(d)})`;
  const oque = kind === 'corrida' ? 'uma corrida' : 'um treino de força';
  if (remarcadoDe) {
    const c = el(`<div class="card slot"><p class="slot-txt">O Garmin registrou o treino de ${nomeDia(remarcadoDe)}, feito na ${nomeDia(dataReal)}. ${esc(resumo)} Marcar como feito?</p>
      <div class="botoes"><button class="btn sec" id="nao">Agora não</button><button class="btn pri" id="sim">Marcar feito</button></div></div>`);
    c.querySelector('#sim').onclick = () => { S.addEvent({ type: 'workout', date: remarcadoDe, kind, done: true, origemData: dataReal }); snackbar('Treino marcado.'); sincronizarMarcacoes(); };
    c.querySelector('#nao').onclick = () => S.setSetting(dispensarChave, true);
    return c;
  }
  if (sugestaoData) {
    const alvo = kind === 'corrida' ? D.treinoDoDia(sugestaoData).corrida?.nome : D.treinoDoDia(sugestaoData).gym;
    const c = el(`<div class="card slot"><p class="slot-txt">O Garmin registrou ${oque} na ${nomeDia(dataReal)}, fora do plano. ${esc(resumo)} Foi o treino de ${nomeDia(sugestaoData)}${alvo ? ` (${esc(alvo)})` : ''}?</p>
      <div class="botoes"><button class="btn sec" id="nao">Agora não</button><button class="btn sec" id="extra">Foi extra</button><button class="btn pri" id="sim">Foi esse</button></div></div>`);
    c.querySelector('#sim').onclick = () => { S.addEvent({ type: 'workout', date: sugestaoData, kind, done: true, origemData: dataReal }); snackbar('Treino marcado.'); if (kind === 'gym') sincronizarMarcacoes(); };
    c.querySelector('#extra').onclick = () => { S.addEvent({ type: 'workout', date: dataReal, kind, done: true }); snackbar('Marcado como treino extra.'); };
    c.querySelector('#nao').onclick = () => S.setSetting(dispensarChave, true);
    return c;
  }
  const c = el(`<div class="card slot"><p class="slot-txt">O Garmin registrou ${kind === 'corrida' ? 'sua corrida' : 'seu treino de força'} de ${fmtData(dataReal)}. ${esc(resumo)} Marcar como feito?</p>
    <div class="botoes"><button class="btn sec" id="nao">Agora não</button><button class="btn pri" id="sim">Marcar feito</button></div>
    ${kind === 'gym' ? '<button class="link esq" id="fora">Foi em outra academia (equipamento diferente)</button>' : ''}</div>`);
  c.querySelector('#sim').onclick = () => { S.addEvent({ type: 'workout', date: dataReal, kind, done: true }); snackbar('Treino marcado.'); };
  c.querySelector('#fora')?.addEventListener('click', () => { S.addEvent({ type: 'workout', date: dataReal, kind, done: true }); marcarOutraAcademia(dataReal, true); });
  c.querySelector('#nao').onclick = () => S.setSetting(dispensarChave, true);
  return c;
}

// ---------- vincular manualmente / pular ----------
function usadas(st, kind) {
  const ult = new Map();
  for (const e of st.events) if (e.type === 'workout' && e.kind === kind) ult.set(e.date, e);
  const s = new Set();
  for (const e of ult.values()) if (e.done) { s.add(e.date); if (e.origemData) s.add(e.origemData); }
  return s;
}
export function acoesDiaSemCheck(st, kind, alvo) {
  const key = hojeKey();
  const wrap = el('<div class="acoes-dia"></div>');
  if (alvo > key || D.workoutsDoDia(st.events, alvo)[kind] || D.foiPulado(st.events, alvo, kind)) return wrap;
  const lista = kind === 'corrida' ? (dados.historico?.corridas || []) : (dados.historico?.forcas || []);
  const us = usadas(st, kind);
  const cand = lista.filter((c) => c.date >= D.addDays(alvo, -13) && c.date <= key && !us.has(c.date))
    .sort((a, b) => b.date.localeCompare(a.date)).slice(0, 10);
  if (cand.length) {
    const b = el(`<button class="linha-acao">Vincular a ${kind === 'corrida' ? 'uma corrida' : 'um treino'} do Garmin<span class="seta">›</span></button>`);
    b.onclick = () => sheetVincular(kind, alvo, cand);
    wrap.append(b);
  }
  const p = el(`<button class="linha-acao">Não vou fazer ${kind === 'corrida' ? 'essa corrida' : 'esse treino'}<span class="seta">›</span></button>`);
  p.onclick = () => { const e = S.addEvent({ type: 'workout', date: alvo, kind, done: false, pulado: true }); snackbar('Registrado. Sem problema — segue o plano.', () => S.removeEvent(e.id)); };
  wrap.append(p);
  return wrap;
}
function sheetVincular(kind, alvo, candidatos) {
  const box = el(`<div><h3>Qual atividade foi o treino de ${DIA_NOME[D.parseKey(alvo).getDay()]} (${fmtData(alvo)})?</h3><div class="lista" id="l"></div></div>`);
  for (const c of candidatos) {
    const resumo = kind === 'corrida' ? `${num(c.distanciaKm, 2)} km${c.paceMedio ? ` · ${c.paceMedio}/km` : ''}` : `${c.minutos ? `${c.minutos} min` : 'sessão'}${c.nome ? ` · ${esc(c.nome)}` : ''}`;
    const b = el(`<button class="item-lista"><span><b>${DIA_NOME[D.parseKey(c.date).getDay()]} ${fmtData(c.date)}</b><small>${resumo}</small></span><span class="seta">›</span></button>`);
    b.onclick = () => { S.addEvent({ type: 'workout', date: alvo, kind, done: true, origemData: c.date }); fecharSheet(); snackbar('Treino marcado.'); if (kind === 'gym') sincronizarMarcacoes(); };
    box.querySelector('#l').append(b);
  }
  abrirSheet(box);
}

// ---------- pareceres ----------
// quem escreveu o parecer: o pipeline grava ia.modelo desde a v9.7; antes disso tudo era Gemini
export function autorIA(a) {
  return a.ia?.modelo || 'Gemini 3.5 flash';
}
const quandoIA = (a) => (a.geradoEm ? `${a.geradoEm.slice(8, 10)}/${a.geradoEm.slice(5, 7)} às ${a.geradoEm.slice(11, 16)}` : '');
const ICO_IA = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/></svg>';
function cabIA(a, tipo) {
  return `<div class="ia-cab">${ICO_IA}<span><b>Parecer da IA</b><small>${esc(autorIA(a))}${quandoIA(a) ? ` · ${quandoIA(a)}` : ''} · ${tipo}</small></span>${a.ia?.nota_execucao ? `<span class="ia-nota">${a.ia.nota_execucao}<small>/10</small></span>` : ''}</div>`;
}
const ROTULO_TE = { RECOVERY: 'Recuperação', AEROBIC_BASE: 'Base aeróbica', TEMPO: 'Tempo', LACTATE_THRESHOLD: 'Limiar', VO2MAX: 'VO2max', ANAEROBIC_CAPACITY: 'Anaeróbico', SPRINT: 'Sprint' };
const stat = (l, v) => `<div class="stat"><span>${l}</span><b>${v ?? '–'}</b></div>`;
function blocoIA(ia) {
  if (!ia) return '';
  return `<div class="ia">
    <p>${esc(ia.resumo)}</p><p class="ia-comp">${esc(ia.comparacao_plano)}</p>
    ${(ia.pontos_fortes || []).map((p) => `<p class="ia-item bom">${esc(p)}</p>`).join('')}
    ${(ia.pontos_atencao || []).map((p) => `<p class="ia-item atencao">${esc(p)}</p>`).join('')}
    <p class="ia-dica">${esc(ia.proxima_dica)}</p></div>`;
}
export function blocoAnalise(a) {
  const g = a.garmin;
  const zonas = g.zonasFc ? `<div class="zonas"><div class="zbar">${['z1', 'z2', 'z3', 'z4', 'z5'].map((z, i) => (g.zonasFc[z] ? `<span style="width:${g.zonasFc[z]}%;background:var(--zona-${i + 1})"></span>` : '')).join('')}</div>
    <div class="zleg">${['z1', 'z2', 'z3', 'z4', 'z5'].map((z, i) => (g.zonasFc[z] ? `<span><i style="background:var(--zona-${i + 1})"></i>${z.toUpperCase()} <b>${g.zonasFc[z]}%</b></span>` : '')).join('')}</div></div>` : '';
  const splits = g.splits?.length ? `<div class="splits">${g.splits.map((s) => `<span>${s.km}k ${s.pace}${s.fc ? ` · ${s.fc}` : ''}</span>`).join('')}</div>` : '';
  return comChat(a, 'corrida', el(`<div class="analise">
    ${a.ia ? cabIA(a, 'corrida do Garmin') : ''}
    ${a.ia ? `<div class="ia-corpo">${blocoIA(a.ia)}</div>` : ''}
    <div class="chat-slot"></div>
    <p class="k">Dados do relógio</p>
    <div class="stats">${stat('pace', g.paceMedio ? `${g.paceMedio}/km` : null)}${stat('distância', `${num(g.distanciaKm, 2)} km`)}${stat('tempo', `${g.duracaoMin} min`)}
      ${stat('FC méd/máx', g.fcMedia ? `${g.fcMedia}/${g.fcMax}` : null)}${stat('cadência', g.cadencia ? `${g.cadencia} spm` : null)}${stat('Garmin diz', ROTULO_TE[g.trainingEffect?.label] || '–')}</div>
    ${zonas}${splits}</div>`));
}
// v10.1: "Conversar sobre este treino" logo abaixo do parecer (import dinâmico: chat.js importa este arquivo)
function comChat(a, tipo, bloco) {
  const slot = bloco.querySelector('.chat-slot');
  if (!a.ia || !a.activityId || !slot) { slot?.remove(); return bloco; }
  const b = el(`<button class="linha-acao chat-abrir"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/></svg><span>Conversar sobre este treino<small>o relógio errou? sentiu algo? conte para a IA</small></span><span class="seta">›</span></button>`);
  b.onclick = () => import('./chat.js').then((m) => m.abrirChat(a, tipo));
  slot.replaceWith(b);
  return bloco;
}
// v10.2: parecer de treino extra (natação, pilates…)
export function blocoAnaliseExtra(a) {
  const g = a.garmin || {}, n = g.natacao;
  return comChat(a, 'extra', el(`<div class="analise">
    ${a.ia ? cabIA(a, 'treino extra do Garmin') : ''}
    ${a.ia ? `<div class="ia-corpo">${blocoIA(a.ia)}</div>` : ''}
    <div class="chat-slot"></div>
    <p class="k">Dados do relógio</p>
    <div class="stats">${stat('tempo', g.minutos ? `${g.minutos} min${g.minutosEmMovimento ? ` (${g.minutosEmMovimento} ativos)` : ''}` : null)}${stat('distância', g.distanciaKm ? (g.distanciaKm < 2 ? `${Math.round(g.distanciaKm * 1000)} m` : `${num(g.distanciaKm, 2)} km`) : null)}${stat('FC méd/máx', g.fcMedia ? `${g.fcMedia}${g.fcMax ? `/${g.fcMax}` : ''}` : null)}
      ${n ? `${stat('ritmo', n.ritmo100m ? `${n.ritmo100m}/100 m` : null)}${stat('piscinas', n.piscinas ? `${n.piscinas} × ${n.piscinaM || '?'} m` : null)}${stat('braçadas/piscina', n.bracadasPorPiscina ? num(n.bracadasPorPiscina, 1) : null)}` : ''}
      ${g.velocidadeKmh ? stat('velocidade', `${num(g.velocidadeKmh, 1)} km/h`) : ''}${g.ritmoKm ? stat('ritmo', `${g.ritmoKm}/km`) : ''}${stat('Garmin diz', ROTULO_TE[g.trainingEffect?.label] || '–')}</div>
    ${g.zonasFc ? `<div class="zonas"><div class="zbar">${['z1', 'z2', 'z3', 'z4', 'z5'].map((z, i) => (g.zonasFc[z] ? `<span style="width:${g.zonasFc[z]}%;background:var(--zona-${i + 1})"></span>` : '')).join('')}</div>
      <div class="zleg">${['z1', 'z2', 'z3', 'z4', 'z5'].map((z, i) => (g.zonasFc[z] ? `<span><i style="background:var(--zona-${i + 1})"></i>${z.toUpperCase()} <b>${g.zonasFc[z]}%</b></span>` : '')).join('')}</div></div>` : ''}
    </div>`));
}
const nomeGarmin = (ex) => ([ex.nome, ex.categoria].find((v) => v && v !== 'UNKNOWN') || 'exercício').replaceAll('_', ' ').toLowerCase().replace(/^./, (c) => c.toUpperCase());
export function blocoAnaliseForca(a, nomePara = null) {
  const s = a.sessao || {};
  const badge = (ex) => ({ carga_up: `carga +${num(ex.deltaCarga)} kg`, reps_up: `reps +${ex.deltaReps ?? ''}`, igual: 'manteve', ajuste: 'ajuste', novo: 'novo', pulado: 'pulado' }[ex.status] || '');
  const series = (ex) => {
    const ss = ex.series || [];
    if (!ss.length || ex.status === 'pulado') return '—';
    const reps = ss.map((x) => x.reps).filter((r) => r > 0);
    if (!reps.length) return `${ss.length} × ${Math.round(ss.reduce((t, x) => t + (x.s || 0), 0) / ss.length)} s`;
    const kg = Math.max(...ss.map((x) => x.kg || 0));
    return `${reps.join(' · ')}${kg ? ` · ${num(kg)} kg` : ''}`;
  };
  return comChat(a, 'forca', el(`<div class="analise">
    ${a.ia ? cabIA(a, a.outraAcademia ? 'sessão em outra academia' : 'sessão do Garmin') : '<p class="k">Sua sessão · Garmin</p>'}
    ${a.ia ? `<div class="ia-corpo">${blocoIA(a.ia)}</div>` : ''}
    <div class="chat-slot"></div>
    <p class="k">Dados do relógio${a.corrigido ? ' <span class="tag">corrigido por você</span>' : ''}</p>
    <div class="stats">${stat('volume', s.volumeKg ? `${s.volumeKg.toLocaleString('pt-BR')} kg` : null)}${stat('séries', s.series || null)}${stat('tempo', s.minutos ? `${s.minutos} min` : null)}</div>
    ${s.exercicios?.length ? `<div class="lista-ex">${s.exercicios.map((ex) => `<div class="ex-linha ${ex.status === 'pulado' ? 'pulado' : ''}"><span>${esc(nomePara?.(ex) || nomeGarmin(ex))}<small>${esc(badge(ex))}</small></span><b>${series(ex)}</b></div>`).join('')}</div>` : ''}
    </div>`));
}
