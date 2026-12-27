// Funções puras de derivação — sem DOM, sem storage. Testáveis via node.
import { TIPO_POR_DIA_SEMANA, FIM_DEFICIT, CARGA_CARBO, PROVA, MEAL_IDS, METAS_30D, CORRIDAS, GYM_POR_DIA, GYM_TREINOS, GYM_FASES, CICLO, CHECKPOINTS, MARCOS_DIAS, PROMESSA, PROMESSA_BENEFICIOS } from './data.js';

export const DAY_MS = 86400000;

export function dateKey(d) {
  const y = d.getFullYear(), m = String(d.getMonth() + 1).padStart(2, '0'), dd = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${dd}`;
}
export function parseKey(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}
export function addDays(key, n) {
  return dateKey(new Date(parseKey(key).getTime() + n * DAY_MS));
}
export function diffDays(a, b) {
  return Math.round((parseKey(b) - parseKey(a)) / DAY_MS);
}

// ---- Fases do calendário (Dieta §5) ----
export function fase(key) {
  // v8.0: a prova de 2026 virou histórico — depois dela a dieta volta à manutenção (antes era
  // `key >= PROVA`, que deixava o app em "dia de prova" para sempre)
  if (key === PROVA) return 'prova';
  if (CARGA_CARBO.includes(key)) return 'carga';
  if (key > FIM_DEFICIT) return 'manutencao';
  return 'deficit';
}

export function tipoDoDia(key, overrides = {}) {
  if (overrides[key]) return overrides[key];
  return TIPO_POR_DIA_SEMANA[parseKey(key).getDay()];
}

export function semanasAteProva(key) {
  return Math.max(0, Math.ceil(diffDays(key, PROVA) / 7));
}

// ---- Ciclo e blocos (v8.0) — substitui a contagem até a Pampulha ----
// Onde você está no semestre: bloco atual, semana dentro dele, próximo checkpoint e % do ciclo.
export function blocoDoCiclo(key) {
  const bl = CICLO.blocos;
  let i = bl.findIndex(([ini, fim]) => key >= ini && key <= fim);
  if (i < 0) i = key < bl[0][0] ? 0 : bl.length - 1;
  const [ini, fim, nome, objetivo] = bl[i];
  const semanas = Math.round((diffDays(ini, fim) + 1) / 7);
  const semana = Math.min(semanas, Math.max(1, Math.floor(diffDays(ini, key) / 7) + 1));
  const cp = CHECKPOINTS.find((c) => c.date >= key) || null;
  const total = diffDays(CICLO.ini, CICLO.fim);
  const pct = Math.min(100, Math.max(0, Math.round((diffDays(CICLO.ini, key) / total) * 100)));
  return {
    idx: i, nome, objetivo, ini, fim, semana, semanas, pct,
    checkpoint: cp, diasAteCheckpoint: cp ? diffDays(key, cp.date) : null,
  };
}

// ---- Eventos ----
// events: [{id, ts, type, ...}] append-only. Para refeições, o último evento
// do dia+refeição vence (permite corrigir/desfazer sem apagar histórico).
export function mealsOfDay(events, key) {
  const map = {};
  for (const e of events) {
    if (e.type === 'meal' && e.date === key) map[e.meal] = e.status; // ordem de inserção = cronológica
  }
  return map; // {cafe: 'ok'|'sub'|'skip'|'off'|'none', ...}
}

export function mealsDone(mealMap) {
  return MEAL_IDS.filter((m) => mealMap[m] === 'ok' || mealMap[m] === 'sub').length;
}

// o evento conta como deslize do tipo? Doce PLANEJADO (pré-decidido, v7.9) não é
// deslize — restrição flexível ≠ falha (Westenhoefer; evita o efeito violação da abstinência)
function ehDeslize(e, type) {
  if (e.planejado) return false;
  return e.type === type
    || (type === 'delivery' && e.type === 'sos' && e.kind === 'ifood' && e.outcome === 'gave_in')
    || (type === 'sweet' && e.type === 'sos' && e.kind === 'doce' && e.outcome === 'gave_in');
}

// ---- Viagens (v7.9): períodos de manutenção — settings.viagens = [{ini, fim}] ----
export function emViagem(key, viagens = []) {
  return viagens.some((v) => key >= v.ini && key <= v.fim);
}

export function viagemDoDia(key, viagens = []) {
  const v = viagens.find((x) => key >= x.ini && key <= x.fim);
  return v ? { ini: v.ini, fim: v.fim, dia: diffDays(v.ini, key) + 1, total: diffDays(v.ini, v.fim) + 1 } : null;
}

// doce planejado da semana de key (seg–dom), ou null — guarda suave de 1/semana
export function docePlanejadoDaSemana(events, key) {
  const ini = inicioSemana(key), fim = addDays(ini, 6);
  return events.find((e) => e.type === 'sweet' && e.planejado && e.date >= ini && e.date <= fim) || null;
}

export function slipDays(events, type, viagens = []) {
  // dias (dateKey) que tiveram pelo menos um deslize do tipo.
  // Deslize em dia de viagem fica de fora: viagem protege streak/anéis/jardim (vira só dado de Relatório)
  const s = new Set();
  for (const e of events) {
    if (!ehDeslize(e, type)) continue;
    const d = e.date || dateKey(new Date(e.ts));
    if (!emViagem(d, viagens)) s.add(d);
  }
  return [...s].sort();
}

// ---- Contador resiliente (never miss twice, Protocolo 3B.6) ----
// A streak só quebra com deslizes em DOIS dias consecutivos. Um deslize isolado
// deixa o contador "amassado" por 24h mas não zera a contagem resiliente.
export function contadorResiliente(events, type, hojeKey, startKey, viagens = []) {
  const slips = slipDays(events, type, viagens).filter((d) => d <= hojeKey);
  const inicio = startKey || (slips.length ? slips[0] : hojeKey);

  // segmentos de streak: quebra acontece no 2º dia de um par consecutivo
  const quebras = []; // dateKey do dia em que a streak recomeça
  for (let i = 1; i < slips.length; i++) {
    if (diffDays(slips[i - 1], slips[i]) === 1) quebras.push(slips[i]);
  }

  const ultimoSlip = slips[slips.length - 1] || null;
  const ultimaQuebra = quebras[quebras.length - 1] || null;

  // streak resiliente atual: dias desde a última QUEBRA (ou desde o início),
  // descontando nada — deslize isolado não zera.
  const base = ultimaQuebra || inicio;
  const streak = Math.max(0, diffDays(base, hojeKey));

  // recorde: maior intervalo entre quebras (aproximação honesta)
  const marcos = [inicio, ...quebras, hojeKey];
  let recorde = 0;
  for (let i = 1; i < marcos.length; i++) recorde = Math.max(recorde, diffDays(marcos[i - 1], marcos[i]));

  // dias limpos nos últimos 30
  const slipSet = new Set(slips);
  let limpos30 = 0;
  const janela = Math.min(30, diffDays(inicio, hojeKey) + 1);
  for (let i = 0; i < janela; i++) if (!slipSet.has(addDays(hojeKey, -i))) limpos30++;

  const diasDesdeUltimo = ultimoSlip ? diffDays(ultimoSlip, hojeKey) : streak;
  const amassado = ultimoSlip !== null && diasDesdeUltimo <= 1 && ultimoSlip !== ultimaQuebra;
  const quebradoHoje = ultimaQuebra !== null && diffDays(ultimaQuebra, hojeKey) === 0;

  return { streak, recorde, limpos30, janela, diasDesdeUltimo, amassado, quebradoHoje, recuperacoes: contaRecuperacoes(slips, hojeKey), temHistorico: slips.length > 0 };
}

function contaRecuperacoes(slips, hojeKey) {
  // recuperação = deslize NÃO seguido de deslize no dia seguinte (e já passou 1 dia)
  let n = 0;
  for (let i = 0; i < slips.length; i++) {
    const next = slips[i + 1];
    if (next ? diffDays(slips[i], next) > 1 : diffDays(slips[i], hojeKey) >= 1) n++;
  }
  return n;
}

// ---- Métricas semanais (Protocolo §4) ----
export function inicioSemana(key) {
  // semana começa na segunda (o plano gira em torno do Longão de segunda)
  const d = parseKey(key);
  const dow = (d.getDay() + 6) % 7; // 0 = segunda
  return addDays(key, -dow);
}

export function metricasSemana(events, key) {
  const ini = inicioSemana(key), fim = addDays(ini, 6);
  const dentro = (e) => { const d = e.date || dateKey(new Date(e.ts)); return d >= ini && d <= fim; };
  // consumo HONESTO do §4: doce planejado e deslize em viagem CONTAM aqui (a proteção
  // de viagem/planejado vale para streak/anéis/jardim, não para a métrica de consumo)
  const delivery = events.filter((e) => dentro(e) && (e.type === 'delivery' || (e.type === 'sos' && e.kind === 'ifood' && e.outcome === 'gave_in'))).length;
  const sweet = events.filter((e) => dentro(e) && (e.type === 'sweet' || (e.type === 'sos' && e.kind === 'doce' && e.outcome === 'gave_in'))).length;
  const sweetPlanejado = events.filter((e) => dentro(e) && e.type === 'sweet' && e.planejado).length;
  const saidas = events.filter((e) => dentro(e) && e.type === 'night_out');
  const drinks = saidas.length ? saidas.reduce((s, e) => s + (e.drinks || 0), 0) / saidas.length : null;
  return { ini, fim, delivery, sweet, sweetPlanejado, drinks, saidas: saidas.length };
}

export function metaAtingida(metrica, valor, baseline) {
  if (valor === null) return null;
  if (metrica === 'drinks') return valor <= METAS_30D.drinks;
  const alvo = baseline != null ? baseline * METAS_30D[metrica] : null;
  return alvo === null ? null : valor <= alvo;
}

// ---- Peso / cintura ----
export function serie(events, type) {
  // um valor por dia (último vence), ordenado por data
  const map = new Map();
  for (const e of events) if (e.type === type) map.set(e.date || dateKey(new Date(e.ts)), e.valor);
  return [...map.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([date, valor]) => ({ date, valor }));
}

export function mediaMovel7(pontos) {
  // média dos valores nos 7 dias-calendário que terminam em cada ponto
  return pontos.map((p, i) => {
    const ini = addDays(p.date, -6);
    const win = pontos.filter((q, j) => j <= i && q.date >= ini);
    return { date: p.date, valor: win.reduce((s, q) => s + q.valor, 0) / win.length };
  });
}

export function corredorMeta(pontosMM, hojeKey) {
  // corredor -0,3 a -0,5 kg/semana a partir da 1ª média, achatando após o fim do déficit
  if (!pontosMM.length) return null;
  const a0 = pontosMM[0];
  const dias = (k) => Math.min(diffDays(a0.date, k), Math.max(0, diffDays(a0.date, FIM_DEFICIT)));
  return (k) => ({
    alto: a0.valor - (0.3 / 7) * dias(k),
    baixo: a0.valor - (0.5 / 7) * dias(k),
  });
}

export function ritmoSemanal(pontosMM) {
  // variação da média móvel nos últimos 7 dias (kg/semana)
  if (pontosMM.length < 2) return null;
  const fim = pontosMM[pontosMM.length - 1];
  const iniKey = addDays(fim.date, -7);
  let ref = null;
  for (const p of pontosMM) if (p.date <= iniKey) ref = p;
  if (!ref) return null;
  const d = diffDays(ref.date, fim.date);
  return d ? ((fim.valor - ref.valor) / d) * 7 : null;
}

// ---- Heatmap de constância ----
export function heatmapConstancia(events, hojeKey, semanas = 16, viagens = []) {
  // matriz [semana][diaDaSemana] com nº de refeições feitas (ok|sub); null = futuro/sem uso;
  // 'viagem' = dia de viagem sem registro (fora da cobrança — se registrou, conta normal)
  const out = [];
  for (let w = semanas - 1; w >= 0; w--) {
    const linha = [];
    for (let d = 0; d < 7; d++) {
      const key = addDays(addDays(inicioSemana(hojeKey), -7 * w), d);
      if (key > hojeKey) { linha.push(null); continue; }
      const n = mealsDone(mealsOfDay(events, key));
      linha.push(n === 0 && emViagem(key, viagens) ? 'viagem' : n);
    }
    out.push({ ini: addDays(inicioSemana(hojeKey), -7 * w), dias: linha });
  }
  return out;
}

// meta de refeições da semana ajustada por viagem: 80% de 5 refeições × dias cobrados (7 dias → 28)
export function metaSemanaRefeicoes(diasCobrados) {
  return Math.ceil(0.8 * 5 * diasCobrados);
}

// ---- Ressaca ----
export function ressacaDoDia(events, key) {
  const on = events.some((e) => e.type === 'hangover_on' && e.date === key && !events.some((x) => x.type === 'hangover_off' && x.date === key && x.ts > e.ts));
  const steps = new Set(events.filter((e) => e.type === 'hangover_step' && e.date === key).map((e) => e.step));
  const meals = mealsDone(mealsOfDay(events, key));
  const completo = steps.size >= 3 && meals >= 4;
  return { on, steps, completo };
}

export function dominosQuebrados(events, hojeKey) {
  const dias = new Set(events.filter((e) => e.type === 'hangover_on').map((e) => e.date));
  let n = 0;
  for (const d of dias) if (d <= hojeKey && ressacaDoDia(events, d).completo) n++;
  return n;
}

export function ondasSurfadas(events) {
  return events.filter((e) => e.type === 'sos' && e.outcome === 'surfed').length;
}

export function saiuOntem(events, hojeKey) {
  const ontem = addDays(hojeKey, -1);
  return events.some((e) => e.type === 'night_out' && (e.date || dateKey(new Date(e.ts))) === ontem);
}

// ---- Contrato da Noite (Protocolo 3A: decidir ANTES de sair) ----
// contract {date, maxDrinks, horaSaida} · contract_tick {date, kind:'drink'|'agua'}
// fecha ao registrar night_out com a mesma date (ou ao descartar com contract_cancel)
export function contratoAtivo(events, hojeKey, horaAgora = 12) {
  // um contrato vale da criação até as 06h do dia seguinte
  const candidatas = horaAgora < 6 ? [addDays(hojeKey, -1), hojeKey] : [hojeKey];
  for (const d of candidatas.reverse()) {
    const c = [...events].reverse().find((e) => e.type === 'contract' && e.date === d);
    if (!c) continue;
    const fechado = events.some((e) => (e.type === 'night_out' || e.type === 'contract_cancel') && e.date === d && e.ts >= c.ts);
    if (fechado) continue;
    const ticks = events.filter((e) => e.type === 'contract_tick' && e.date === d && e.ts >= c.ts);
    return {
      date: d, maxDrinks: c.maxDrinks, horaSaida: c.horaSaida,
      drinks: ticks.filter((t) => t.kind === 'drink').length,
      aguas: ticks.filter((t) => t.kind === 'agua').length,
    };
  }
  return null;
}

// ---- Revisão de domingo (Protocolo §4) ----
export function semanaRevisada(events, semanaIni) {
  return events.some((e) => e.type === 'review' && e.week === semanaIni);
}

// pendente de domingo 18h até terça (graça de 2 dias), sobre a semana que termina no domingo
export function revisaoPendente(events, hojeKey, horaAgora = 12) {
  const dow = parseKey(hojeKey).getDay(); // 0=Dom
  let semana = null;
  if (dow === 0 && horaAgora >= 18) semana = inicioSemana(hojeKey);
  else if (dow === 1 || dow === 2) semana = addDays(inicioSemana(hojeKey), -7);
  if (!semana) return null;
  return semanaRevisada(events, semana) ? null : semana;
}

export function semanasComRevisao(events) {
  return new Set(events.filter((e) => e.type === 'review').map((e) => e.week));
}

// identidade "assinada": as últimas 4 semanas FECHADAS têm revisão (Protocolo §4)
export function identidadeAssinada(events, hojeKey) {
  const rev = semanasComRevisao(events);
  const semanaAtual = inicioSemana(hojeKey);
  let ok = 0;
  for (let i = 1; i <= 4; i++) if (rev.has(addDays(semanaAtual, -7 * i))) ok++;
  return { assinada: ok === 4, progresso: ok };
}

// ---- Gatilho × período do dia (v2: heatmap de estressores) ----
export const PERIODOS = ['manhã', 'almoço', 'tarde', 'noite'];
export function periodoDoTs(ts) {
  const h = new Date(ts).getHours();
  if (h >= 6 && h < 12) return 0;
  if (h >= 12 && h < 15) return 1;
  if (h >= 15 && h < 19) return 2;
  return 3;
}

export function gatilhosPorPeriodo(events, hojeKey, dias = 28) {
  const ini = addDays(hojeKey, -dias + 1);
  const mapa = {};
  let total = 0;
  for (const e of events) {
    const d = e.date || dateKey(new Date(e.ts));
    if (!e.trigger || d < ini || d > hojeKey) continue;
    if (!mapa[e.trigger]) mapa[e.trigger] = [0, 0, 0, 0];
    mapa[e.trigger][periodoDoTs(e.ts)]++;
    total++;
  }
  return { mapa, total };
}

// ---- Treino (corrida do calendário + musculação da estrutura semanal) ----
const CORRIDA_POR_DATA = new Map(CORRIDAS.map(([d, tipo, nome]) => [d, { tipo, nome }]));

export function treinoDoDia(key) {
  // na quinta o nome vem da FASE (v7.30): "Pernas A" é o nome do dia pesado de hipertrofia e
  // ficava no card mesmo depois que a fase virou força máxima, deload ou polimento
  const nome = GYM_POR_DIA[parseKey(key).getDay()] || null;
  const fase = nome ? gymDoDia(key).fase : null;
  return {
    corrida: CORRIDA_POR_DATA.get(key) || null,
    gym: nome && fase ? `${nome.split(' — ')[0]} · ${fase}` : nome,
  };
}

// workout events: {type:'workout', date, kind:'corrida'|'gym', done, origemData?} — último vence
export function workoutsDoDia(events, key) {
  const out = {};
  for (const e of events) if (e.type === 'workout' && e.date === key) out[e.kind] = e.done;
  return out; // {corrida: true|false, gym: true|false}
}

// data real da atividade Garmin por trás do dia `date` (remanejamento) — sem remanejar, é a própria data
export function origemAtividade(events, date, kind) {
  let ultimo = null;
  for (const e of events) if (e.type === 'workout' && e.date === date && e.kind === kind) ultimo = e;
  return ultimo?.origemData || date;
}

// treino pulado DE PROPÓSITO (v7.12): {done:false, pulado:true} — distinto de um done:false
// acidental (ex.: checkbox tocado e destocado, que deve seguir contando como "sem decisão").
// Só o botão explícito "pular esse treino" grava pulado:true.
export function foiPulado(events, date, kind) {
  let ultimo = null;
  for (const e of events) if (e.type === 'workout' && e.date === date && e.kind === kind) ultimo = e;
  return !!ultimo?.pulado;
}

// dia planejado mais recente (até `janelaDias` atrás) ainda sem decisão — sugestão de remanejamento
// quando uma atividade do Garmin cai num dia sem plano (ex.: Longão de segunda feito na quarta).
// "sem decisão" = nunca marcado feito E nunca pulado de propósito (done:false acidental conta
// como sem decisão, senão um toque perdido no checkbox tiraria o dia da lista pra sempre).
export function sugestaoRemanejamento(events, dataAtividade, kind, janelaDias = 4) {
  for (let i = 1; i <= janelaDias; i++) {
    const d = addDays(dataAtividade, -i);
    const planejado = kind === 'corrida' ? treinoDoDia(d).corrida : treinoDoDia(d).gym;
    if (planejado && !workoutsDoDia(events, d)[kind] && !foiPulado(events, d, kind)) return d;
  }
  return null;
}

// ---- v9.10: fazer o treino de OUTRO dia (sexta feriado → sábado) ----
// Evento {type:'gym_remarcado', date: dia REAL, de: dia do PLANO | null (desfaz)} — último vence.
// As séries, a versão curta e a sessão do relógio ficam na data REAL; o "feito" vai para o dia do
// plano com origemData = data real (o mesmo formato do remanejamento da v7.10).
export function gymRemarcado(events, date) {
  let de = null;
  for (const e of events) if (e.type === 'gym_remarcado' && e.date === date) de = e.de || null;
  return de;
}
// dia do PLANO por trás da academia feita em `date`: remarcado antes, vinculado depois, ou o próprio dia
export function planoGym(events, date) {
  const rem = gymRemarcado(events, date);
  if (rem) return rem;
  const ult = new Map();
  for (const e of events) if (e.type === 'workout' && e.kind === 'gym') ult.set(e.date, e);
  for (const e of ult.values()) if (e.done && e.origemData === date && e.date !== date) return e.date;
  return date;
}
// dia REAL em que o treino do plano `date` foi (ou vai ser) feito
export function dataRealGym(events, date) {
  const orig = origemAtividade(events, date, 'gym');
  if (orig !== date) return orig;
  const ult = new Map();
  for (const e of events) if (e.type === 'gym_remarcado') ult.set(e.date, e.de || null);
  for (const [real, de] of ult) if (de === date) return real;
  return date;
}
// treino de academia dos últimos dias que dá para trazer para `key` (dia sem academia no plano).
// Só da MESMA semana (a seguinte tem os seus) e nunca um dia com sessão no relógio — esse é para confirmar.
export function gymParaTrazer(events, key, datasGarmin = new Set(), janelaDias = 4) {
  if (gymRemarcado(events, key)) return null;
  const ult = new Map();
  for (const e of events) if (e.type === 'gym_remarcado') ult.set(e.date, e.de || null);
  const jaRemarcados = new Set([...ult.values()].filter(Boolean));
  for (let i = 1; i <= janelaDias; i++) {
    const d = addDays(key, -i);
    if (d < inicioSemana(key)) break;
    if (treinoDoDia(d).gym && !workoutsDoDia(events, d).gym && !foiPulado(events, d, 'gym') && !jaRemarcados.has(d) && !datasGarmin.has(d)) return d;
  }
  return null;
}

export function semanaTreino(events, key, viagens = []) {
  const ini = inicioSemana(key);
  let gymPlan = 0, gymFeito = 0, corridaPlan = 0, corridaFeita = 0;
  const dias = [];
  for (let i = 0; i < 7; i++) {
    const d = addDays(ini, i);
    const plano = treinoDoDia(d);
    const feito = workoutsDoDia(events, d);
    const viagem = emViagem(d, viagens);
    // dia de viagem sai do plano — a menos que tenha treinado mesmo assim (aí conta plano E feito)
    if (plano.gym && (!viagem || feito.gym)) { gymPlan++; if (feito.gym) gymFeito++; }
    if (plano.corrida && (!viagem || feito.corrida)) { corridaPlan++; if (feito.corrida) corridaFeita++; }
    dias.push({ date: d, plano, feito, viagem });
  }
  return { ini, dias, gymPlan, gymFeito, corridaPlan, corridaFeita };
}

// ---- Grade panorâmica de FORÇA (Evolução) ----
// Uma linha por semana (antiga→atual), colunas Ter–Sáb (os 5 dias com gym no plano).
// forcasDates: Set de dateKeys com sessão de força registrada no Garmin — vira estado
// 'evidencia' visual e NÃO soma em `feitos` (confirmação de treino é sempre manual).
export function gradeForca(events, hojeKey, semanas = 16, forcasDates = new Set(), viagens = []) {
  const iniAtual = inicioSemana(hojeKey);
  const out = [];
  for (let w = semanas - 1; w >= 0; w--) {
    const ini = addDays(iniAtual, -7 * w);
    const dias = [];
    let feitos = 0, plan = 4;
    for (let i = 1; i <= 4; i++) { // v8.0: segunda+1 = Ter … segunda+4 = Sex (4 dias; o sábado saiu)
      const date = addDays(ini, i);
      const feito = workoutsDoDia(events, date).gym === true;
      if (feito) feitos++;
      const estado = feito ? 'feito' // treinou em viagem = conta normal
        : emViagem(date, viagens) ? 'viagem'
          : forcasDates.has(date) && date <= hojeKey ? 'evidencia'
            : date < hojeKey ? 'perdido'
              : 'aberto'; // hoje ainda em aberto + futuro — nunca "perdido" antes do dia acabar
      if (estado === 'viagem') plan--;
      dias.push({ date, estado });
    }
    // piso (v8.0): meta 4, piso 3 — semana de 3 não é semana perdida
    out.push({ ini, dias, feitos, plan, completa: plan > 0 && feitos === plan, piso: plan > 0 && feitos >= Math.min(3, plan) });
  }
  return out;
}

export function corridasStats(events, hojeKey) {
  const feitas = new Set(events.filter((e) => e.type === 'workout' && e.kind === 'corrida' && e.done).map((e) => e.date));
  // v8.0: só o ciclo atual — o cronograma de 2026 é histórico
  const doCiclo = CORRIDAS.filter(([d]) => d >= CICLO.ini);
  const passadas = doCiclo.filter(([d]) => d <= hojeKey);
  return {
    feitas: passadas.filter(([d]) => feitas.has(d)).length,
    passadas: passadas.length,
    total: doCiclo.length,
  };
}

// ---- Contador com precisão de tempo (estilo SugarCut) ----
export function ultimoSlipTs(events, type, fallbackTs, viagens = []) {
  // doce planejado e deslize em viagem NÃO resetam o anel: ele segue contando
  // contíguo desde o deslize real anterior (determinístico, sem "pausa")
  let max = null;
  for (const e of events) {
    if (!ehDeslize(e, type)) continue;
    if (emViagem(e.date || dateKey(new Date(e.ts)), viagens)) continue;
    if (max === null || e.ts > max) max = e.ts;
  }
  return max ?? fallbackTs;
}

export function tempoLimpo(desdeTs, agoraTs) {
  const ms = Math.max(0, agoraTs - desdeTs);
  const s = Math.floor(ms / 1000);
  return {
    dias: Math.floor(s / 86400),
    horas: Math.floor((s % 86400) / 3600),
    min: Math.floor((s % 3600) / 60),
    seg: s % 60,
    totalDias: ms / 86400000,
  };
}

export function proximoMarco(totalDias) {
  const alvo = MARCOS_DIAS.find((m) => m > totalDias) ?? Math.ceil((totalDias + 30) / 30) * 30;
  const anterior = [...MARCOS_DIAS].reverse().find((m) => m <= totalDias) ?? 0;
  return { alvo, anterior, frac: Math.min(1, (totalDias - anterior) / (alvo - anterior)) };
}

// ---- Dashboard da Hoje (v6) ----
// Marco mais próximo entre os dois contadores: escolhe o de maior frac, então
// sempre há um "quase lá" na tela (goal gradient). Marco batido há <24h ganha
// prioridade para celebrar em vez de mostrar o anel novo quase vazio.
export function marcoDashboard(events, settings, key, agoraTs) {
  const inicioTs = parseKey(settings.startKey || key).getTime();
  const viagens = settings.viagens || [];
  const ambos = ['delivery', 'sweet'].map((tipo) => {
    const t = tempoLimpo(ultimoSlipTs(events, tipo, inicioTs, viagens), agoraTs);
    const m = proximoMarco(t.totalDias);
    return {
      tipo, dias: t.dias, totalDias: t.totalDias,
      marco: m.alvo, marcoAnterior: m.anterior, frac: m.frac,
      batidoHa24h: m.anterior > 0 && t.totalDias - m.anterior < 1,
    };
  });
  const celebrando = ambos.filter((c) => c.batidoHa24h).sort((a, b) => b.marcoAnterior - a.marcoAnterior)[0];
  const escolhido = celebrando || (ambos[1].frac > ambos[0].frac ? ambos[1] : ambos[0]);
  return { escolhido, ambos };
}

// ---- Abertura de semana (fresh start de segunda) ----
// Semana "verde" = ≥28/35 refeições no plano (80%, nunca exigir 35/35).
// O gate de "é segunda de manhã" fica na UI; aqui só os dados.
export function aberturaSemana(events, key, viagens = []) {
  const ini = inicioSemana(key);
  const semana = (s) => { // {ref, meta} — meta ajustada por dias de viagem sem registro
    let ref = 0, cobrados = 7;
    for (let i = 0; i < 7; i++) {
      const d = addDays(s, i);
      const n = mealsDone(mealsOfDay(events, d));
      ref += n;
      if (n === 0 && emViagem(d, viagens)) cobrados--;
    }
    return { ref, meta: metaSemanaRefeicoes(cobrados), cobrados };
  };
  const ant = semana(addDays(ini, -7));
  const verde = (s) => { const x = semana(s); return x.cobrados > 0 && x.ref >= x.meta; };
  let verdesSeguidas = 0;
  for (let s = addDays(ini, -7); verde(s) && verdesSeguidas < 52; s = addDays(s, -7)) verdesSeguidas++;
  return {
    ini,
    bloco: blocoDoCiclo(key),
    temDados: ant.ref > 0,
    verdeAnterior: ant.cobrados > 0 && ant.ref >= ant.meta,
    verdesSeguidas,
  };
}

// ================================================================
// RELATÓRIO — agregações e cruzamentos (cada insight tem guarda de amostra mínima)
// ================================================================

export function slipsNoPeriodo(events, ini, fim, type) {
  // deslizes REAIS (planejado fica de fora); deslize em viagem conta — Relatório é dado
  return events.filter((e) => {
    const d = e.date || dateKey(new Date(e.ts));
    return d >= ini && d <= fim && ehDeslize(e, type);
  }).length;
}

// dia "observado" = dia com pelo menos 1 registro de refeição (evita contar dias sem uso do app)
export function diasObservados(events, ini, fim) {
  const s = new Set();
  for (const e of events) if (e.type === 'meal' && e.date >= ini && e.date <= fim) s.add(e.date);
  return [...s].sort();
}

export function resumoPeriodo(events, ini, fim, viagens = []) {
  const obs = diasObservados(events, ini, fim);
  let refFeitas = 0;
  for (const d of obs) refFeitas += mealsDone(mealsOfDay(events, d));
  const saidas = events.filter((e) => e.type === 'night_out' && e.date >= ini && e.date <= fim);
  let treinoPlan = 0, treinoFeito = 0;
  for (let d = ini; d <= fim; d = addDays(d, 1)) {
    const plano = treinoDoDia(d);
    const feito = workoutsDoDia(events, d);
    const viagem = emViagem(d, viagens); // viagem sai do plano (a menos que tenha treinado)
    if (plano.corrida && (!viagem || feito.corrida)) { treinoPlan++; if (feito.corrida) treinoFeito++; }
    if (plano.gym && (!viagem || feito.gym)) { treinoPlan++; if (feito.gym) treinoFeito++; }
  }
  const mm = mediaMovel7(serie(events, 'weight').filter((p) => p.date <= fim));
  const mmIni = [...mm].reverse().find((p) => p.date <= ini);
  const mmFim = mm[mm.length - 1];
  return {
    delivery: slipsNoPeriodo(events, ini, fim, 'delivery'),
    sweet: slipsNoPeriodo(events, ini, fim, 'sweet'),
    saidas: saidas.length,
    drinksMedia: saidas.length ? saidas.reduce((s, e) => s + (e.drinks || 0), 0) / saidas.length : null,
    diasObs: obs.length,
    adesao: obs.length ? refFeitas / (obs.length * 5) : null,
    treinoPlan, treinoFeito,
    pesoDelta: mmIni && mmFim && mmFim.date > mmIni.date ? mmFim.valor - mmIni.valor : null,
  };
}

// Tese do protocolo 2C: pular o lanche da tarde prediz o ataque de doce. Guarda: ≥3 dias em cada grupo.
export function insightLancheDoce(events, hojeKey, dias = 90) {
  const ini = addDays(hojeKey, -dias + 1);
  const obs = diasObservados(events, ini, hojeKey);
  const doceEm = new Set(events.filter((e) => ehDeslize(e, 'sweet')).map((e) => e.date || dateKey(new Date(e.ts))));
  const grupo = { com: { dias: 0, doces: 0 }, sem: { dias: 0, doces: 0 } };
  for (const d of obs) {
    const lanche = mealsOfDay(events, d).lanche2;
    const g = lanche === 'ok' || lanche === 'sub' ? grupo.com : grupo.sem;
    g.dias++;
    if (doceEm.has(d)) g.doces++;
  }
  if (grupo.com.dias < 3 || grupo.sem.dias < 3) return null;
  return {
    ...grupo,
    taxaCom: grupo.com.doces / grupo.com.dias,
    taxaSem: grupo.sem.doces / grupo.sem.dias,
  };
}

// Tese do protocolo 3 (dominó de 36h): adesão no dia seguinte a uma saída vs dias normais. Guarda: ≥2 saídas.
export function insightDomino(events, hojeKey) {
  const saidas = new Set(events.filter((e) => e.type === 'night_out').map((e) => e.date || dateKey(new Date(e.ts))));
  const posSaida = new Set([...saidas].map((d) => addDays(d, 1)));
  const obs = diasObservados(events, addDays(hojeKey, -364), hojeKey);
  const g = { pos: { dias: 0, soma: 0 }, normal: { dias: 0, soma: 0 } };
  for (const d of obs) {
    const grupo = posSaida.has(d) ? g.pos : g.normal;
    grupo.dias++;
    grupo.soma += mealsDone(mealsOfDay(events, d)) / 5;
  }
  if (g.pos.dias < 2 || g.normal.dias < 5) return null;
  return { pos: g.pos.soma / g.pos.dias, normal: g.normal.soma / g.normal.dias, nSaidas: g.pos.dias };
}

// Em qual dia da semana os deslizes acontecem? Guarda: ≥5 deslizes no total. [0]=Seg … [6]=Dom
export function deslizesPorDiaSemana(events, hojeKey, dias = 90) {
  const ini = addDays(hojeKey, -dias + 1);
  const out = Array.from({ length: 7 }, () => ({ delivery: 0, sweet: 0 }));
  let total = 0;
  for (const e of events) {
    const d = e.date || dateKey(new Date(e.ts));
    if (d < ini || d > hojeKey) continue;
    const tipo = ehDeslize(e, 'delivery') ? 'delivery' : ehDeslize(e, 'sweet') ? 'sweet' : null;
    if (!tipo) continue;
    out[(parseKey(d).getDay() + 6) % 7][tipo]++;
    total++;
  }
  return total >= 5 ? out : null;
}

// O timer de 10 min funciona? Guarda: ≥3 SOS com desfecho.
export function sosTaxa(events) {
  const s = events.filter((e) => e.type === 'sos' && (e.outcome === 'surfed' || e.outcome === 'gave_in'));
  if (s.length < 3) return null;
  return { total: s.length, surfed: s.filter((e) => e.outcome === 'surfed').length };
}

// Semana verde (≥28/35 refeições) × variação da média móvel de peso. Guarda: ≥2 semanas em cada grupo.
export function insightSemanaVerdePeso(events, hojeKey) {
  const mm = mediaMovel7(serie(events, 'weight'));
  const mmEm = (dk) => { let r = null; for (const p of mm) { if (p.date <= dk) r = p; else break; } return r; };
  const g = { verdes: [], outras: [] };
  for (let s = inicioSemana(addDays(hojeKey, -7 * 16)); addDays(s, 6) < hojeKey; s = addDays(s, 7)) {
    let ref = 0;
    for (let i = 0; i < 7; i++) ref += mealsDone(mealsOfDay(events, addDays(s, i)));
    if (ref === 0) continue; // semana sem uso
    const a = mmEm(s), b = mmEm(addDays(s, 6));
    if (!a || !b || diffDays(a.date, b.date) < 4) continue; // sem pesagens suficientes na semana
    (ref >= 28 ? g.verdes : g.outras).push(b.valor - a.valor);
  }
  if (g.verdes.length < 2 || g.outras.length < 2) return null;
  const media = (arr) => arr.reduce((x, y) => x + y, 0) / arr.length;
  return { verdes: { n: g.verdes.length, delta: media(g.verdes) }, outras: { n: g.outras.length, delta: media(g.outras) } };
}

// Pedidos evitados vs baseline × preço médio (recompensa em R$ — estimativa honesta, rotulada como tal)
export const PRECO_DELIVERY = 45;
export function economiaEstimada(events, settings, hojeKey) {
  const base = settings.baseline?.delivery;
  if (base == null || !settings.startKey) return null;
  const semanas = Math.max(1, diffDays(settings.startKey, hojeKey) / 7);
  const esperado = Math.round(base * semanas);
  const reais = slipsNoPeriodo(events, settings.startKey, hojeKey, 'delivery');
  const evitados = Math.max(0, esperado - reais);
  return { evitados, reais, esperado, valor: evitados * PRECO_DELIVERY, semanas: Math.round(semanas) };
}

// ---- Gatilhos ----
export function gatilhosFrequentes(events, dias = 14, hojeKey) {
  const ini = addDays(hojeKey, -dias + 1);
  const cont = {};
  for (const e of events) {
    const d = e.date || dateKey(new Date(e.ts));
    if (e.trigger && d >= ini && d <= hojeKey) cont[e.trigger] = (cont[e.trigger] || 0) + 1;
  }
  return Object.entries(cont).sort((a, b) => b[1] - a[1]);
}

// ================================================================
// BALANÇO SEMANAL (v7.23) — o retrato de UMA semana, parcial ou fechada
// ================================================================
// Duas regras de design que o resto do arquivo não tinha como impor sozinho:
// 1. MAÇÃ COM MAÇÃ: semana em curso só se compara com o MESMO PONTO da semana anterior
//    (seg→qui vs seg→qui). Comparar 4 dias contra 7 faria toda terça parecer fracasso —
//    o card vira ruído e o usuário aprende a ignorar.
// 2. Nada é "perdido" antes do dia acabar (mesma regra da gradeForca): o treino planejado
//    de HOJE fica em `hojePendente`, nunca em `perdidos`.
// Os dados do Garmin (corridas/forças do historico.json) entram por parâmetro, como em
// gradeForca — derive.js segue sem I/O.

export function janelaSemana(semanaIni, hojeKey) {
  const fim = addDays(semanaIni, 6);
  const futura = hojeKey < semanaIni;
  const ate = hojeKey > fim ? fim : hojeKey; // último dia contado
  return {
    ini: semanaIni, fim, ate, futura,
    emCurso: !futura && hojeKey <= fim,
    diasCorridos: futura ? 0 : diffDays(semanaIni, ate) + 1,
    diasRestantes: futura ? 7 : diffDays(ate, fim),
  };
}

export function balancoSemana(events, settings = {}, semanaIni, hojeKey, opts = {}) {
  const { corridas = [], forcas = [], comparar = true } = opts;
  const viagens = opts.viagens || settings.viagens || [];
  const j = janelaSemana(semanaIni, hojeKey);
  if (j.futura) return null;
  const baseline = settings.baseline || {};

  // ---- refeições: a meta é a semana verde (80%), com desconto de viagem ----
  let feitas = 0, cobrados = 0, cobradosSemana = 0, maxRestante = 0, diasViagem = 0;
  for (let i = 0; i < 7; i++) {
    const d = addDays(semanaIni, i);
    const n = mealsDone(mealsOfDay(events, d));
    const viagem = emViagem(d, viagens);
    if (viagem) diasViagem++;
    if (d <= j.ate) {
      feitas += n;
      if (!(viagem && n === 0)) { cobrados++; cobradosSemana++; } // viagem só sai se não registrou
    } else if (!viagem) { cobradosSemana++; maxRestante += 5; }
  }
  const metaParcial = metaSemanaRefeicoes(cobrados);
  const metaSemana = metaSemanaRefeicoes(cobradosSemana);
  const refeicoes = {
    feitas, cobrados, metaParcial, metaSemana, maxRestante,
    faltam: Math.max(0, metaSemana - feitas),
    noRitmo: feitas >= metaParcial,
    verde: cobradosSemana > 0 && feitas >= metaSemana,
    verdePossivel: cobradosSemana > 0 && feitas + maxRestante >= metaSemana,
  };

  // ---- treinos: viagem sai do plano (a menos que tenha treinado); hoje nunca é "perdido" ----
  const treinos = { plan: 0, feito: 0, pulados: 0, perdidos: 0, hojePendente: 0, restantes: 0, planSemana: 0, abertos: [] };
  for (let i = 0; i < 7; i++) {
    const d = addDays(semanaIni, i);
    const plano = treinoDoDia(d);
    const feito = workoutsDoDia(events, d);
    const viagem = emViagem(d, viagens);
    for (const kind of ['corrida', 'gym']) {
      if (!plano[kind] || (viagem && feito[kind] !== true)) continue;
      treinos.planSemana++;
      if (d > j.ate) { treinos.restantes++; continue; }
      treinos.plan++;
      if (feito[kind] === true) treinos.feito++;
      else if (foiPulado(events, d, kind)) treinos.pulados++;
      else if (d < hojeKey) { treinos.perdidos++; treinos.abertos.push({ date: d, kind }); }
      else treinos.hojePendente++;
    }
  }
  treinos.semFalta = treinos.plan > 0 && treinos.perdidos === 0;
  treinos.cheio = treinos.plan > 0 && treinos.feito === treinos.plan;

  // ---- deslizes: ORÇAMENTO da semana (§4), nunca "erro" ----
  const naJanela = (e) => { const d = e.date || dateKey(new Date(e.ts)); return d >= semanaIni && d <= j.ate; };
  const conta = (type) => events.filter((e) => naJanela(e) && ehDeslize(e, type)).length;
  const alvoDe = (m) => (baseline[m] != null ? baseline[m] * METAS_30D[m] : null);
  const saidas = events.filter((e) => e.type === 'night_out' && naJanela(e));
  const deslizes = {
    delivery: conta('delivery'),
    sweet: conta('sweet'),
    planejados: events.filter((e) => naJanela(e) && e.type === 'sweet' && e.planejado).length,
    alvoDelivery: alvoDe('delivery'),
    alvoSweet: alvoDe('sweet'),
    saidas: saidas.length,
    drinks: saidas.length ? saidas.reduce((s, e) => s + (e.drinks || 0), 0) / saidas.length : null,
  };
  deslizes.total = deslizes.delivery + deslizes.sweet;
  deslizes.restaDelivery = deslizes.alvoDelivery === null ? null : deslizes.alvoDelivery - deslizes.delivery;
  deslizes.restaSweet = deslizes.alvoSweet === null ? null : deslizes.alvoSweet - deslizes.sweet;
  deslizes.foraOrcamento = (deslizes.restaDelivery !== null && deslizes.restaDelivery < 0)
    || (deslizes.restaSweet !== null && deslizes.restaSweet < 0);

  // ---- dias limpos e never miss twice DENTRO da semana ----
  // o dia anterior à segunda entra na conta: recuperar na segunda é recuperação igual
  const sujo = (d) => !emViagem(d, viagens)
    && events.some((e) => (e.date || dateKey(new Date(e.ts))) === d && (ehDeslize(e, 'delivery') || ehDeslize(e, 'sweet')));
  let limpos = 0, sequencia = 0, recuperacoes = 0;
  let antesSujo = sujo(addDays(semanaIni, -1));
  for (let d = semanaIni; d <= j.ate; d = addDays(d, 1)) {
    const s = sujo(d);
    if (s) sequencia = 0;
    else { limpos++; sequencia++; if (antesSujo) recuperacoes++; }
    antesSujo = s;
  }
  const dias = { limpos, sequencia, recuperacoes, todosLimpos: limpos === j.diasCorridos };

  // ---- o atleta: corridas/força do Garmin + o longão da semana ----
  const naSemana = (x) => x && x.date >= semanaIni && x.date <= j.ate;
  const corridasSem = corridas.filter(naSemana);
  const efs = corridasSem.filter((c) => c.ef && (c.paradoPct || 0) <= 10 && c.fcMedia && c.fcMedia <= 165);
  let longaoPlanejado = null, longaoFeito = false;
  for (let i = 0; i < 7; i++) {
    const d = addDays(semanaIni, i);
    const c = treinoDoDia(d).corrida;
    if (c && c.tipo === 'longo') {
      longaoPlanejado = { date: d, nome: c.nome };
      if (workoutsDoDia(events, d).corrida === true) longaoFeito = true;
    }
  }
  const atleta = {
    corridas: corridasSem.length,
    km: Math.round(corridasSem.reduce((s, c) => s + (c.distanciaKm || 0), 0) * 10) / 10,
    longao: corridasSem.filter((c) => c.tipoPlano === 'longo').sort((a, b) => (b.distanciaKm || 0) - (a.distanciaKm || 0))[0] || null,
    longaoPlanejado, longaoFeito,
    forcas: forcas.filter(naSemana).length,
    ef: efs.length ? Math.round((efs.reduce((s, c) => s + c.ef, 0) / efs.length) * 100) / 100 : null,
  };

  // ---- risco à frente: o dia vulnerável (90d) que ainda VEM nesta semana ----
  // é o que uma análise parcial tem e uma retrospectiva não: dá pra mudar o resultado
  const ds = deslizesPorDiaSemana(events, j.ate, 90);
  let risco = null;
  if (ds) {
    for (let i = 0; i < 7; i++) {
      const d = addDays(semanaIni, i);
      if (d <= j.ate) continue;
      const n = ds[i].delivery + ds[i].sweet;
      if (n >= 2 && (!risco || n > risco.n)) risco = { date: d, dow: i, n, delivery: ds[i].delivery, sweet: ds[i].sweet };
    }
  }

  // ---- comparativo maçã com maçã (1 nível de recursão, comparar:false) ----
  let comparativo = null;
  if (comparar) {
    const ant = balancoSemana(events, settings, addDays(semanaIni, -7), addDays(j.ate, -7), { ...opts, comparar: false });
    if (ant && (ant.refeicoes.cobrados > 0 || ant.treinos.plan > 0)) {
      comparativo = {
        ate: ant.ate,
        refeicoes: feitas - ant.refeicoes.feitas,
        treinos: treinos.feito - ant.treinos.feito,
        delivery: deslizes.delivery - ant.deslizes.delivery,
        sweet: deslizes.sweet - ant.deslizes.sweet,
        km: Math.round((atleta.km - ant.atleta.km) * 10) / 10,
        anterior: { refeicoes: ant.refeicoes.feitas, treinos: ant.treinos.feito, deslizes: ant.deslizes.total, km: ant.atleta.km },
      };
    }
  }

  // ---- selo: três estados, nenhum punitivo ----
  const selo = (treinos.perdidos === 0 && refeicoes.noRitmo && !deslizes.foraOrcamento) ? 'redonda'
    : (treinos.perdidos >= 2 || !refeicoes.verdePossivel || deslizes.foraOrcamento) ? 'virar'
      : 'corredor';

  // ---- destaques: fatos ordenados por relevância. O texto mora na UI (app.js) ----
  // Regra: manchete NUNCA é negativa. O que falta aparece nas barras e na alavanca —
  // liderar com o furo é o caminho mais curto pro usuário parar de abrir a tela.
  const destaques = [];
  if (treinos.semFalta && treinos.feito > 0) destaques.push({ id: 'treinos_sem_falta', tom: 'bom', dados: { feito: treinos.feito, plan: treinos.plan, restantes: treinos.restantes, cheio: treinos.cheio } });
  if (dias.todosLimpos && j.diasCorridos >= 3) destaques.push({ id: 'semana_limpa', tom: 'bom', dados: { dias: dias.limpos } });
  if (dias.recuperacoes > 0) destaques.push({ id: 'recuperacao', tom: 'bom', dados: { n: dias.recuperacoes } });
  if (refeicoes.verde) destaques.push({ id: 'verde_garantida', tom: 'bom', dados: { feitas, meta: metaSemana } });
  if (atleta.longao && atleta.longao.distanciaKm) destaques.push({ id: 'longao', tom: 'bom', dados: { km: atleta.longao.distanciaKm, pace: atleta.longao.paceMedio, fc: atleta.longao.fcMedia } });
  if (refeicoes.cobrados > 0) destaques.push({ id: 'adesao', tom: 'neutro', dados: { feitas, metaParcial, cobrados, pct: Math.round((feitas / (refeicoes.cobrados * 5)) * 100), noRitmo: refeicoes.noRitmo } });
  if (comparativo && (comparativo.delivery + comparativo.sweet) < 0) destaques.push({ id: 'menos_deslizes', tom: 'bom', dados: { n: -(comparativo.delivery + comparativo.sweet) } });
  if (diasViagem > 0) destaques.push({ id: 'viagem', tom: 'neutro', dados: { dias: diasViagem } });

  // ---- a alavanca: UMA coisa acionável nos dias que sobram (só em semana aberta) ----
  const alavanca = !j.emCurso || j.diasRestantes === 0 ? null
    : !refeicoes.verdePossivel ? { id: 'alvo_alternativo', dados: { sequencia: dias.sequencia, treinosRestantes: treinos.restantes, diasRestantes: j.diasRestantes } }
      : refeicoes.faltam > 0 ? { id: 'fechar_verde', dados: { faltam: refeicoes.faltam, diasRestantes: j.diasRestantes, treinosRestantes: treinos.restantes, folga: refeicoes.maxRestante - refeicoes.faltam } }
        : treinos.restantes > 0 ? { id: 'treinos_restantes', dados: { n: treinos.restantes } }
          : risco ? { id: 'pre_decidir', dados: risco }
            : null;

  const revisao = [...events].reverse().find((e) => e.type === 'review' && e.week === semanaIni) || null;

  return { ...j, refeicoes, treinos, deslizes, dias, atleta, risco, comparativo, selo, destaques, alavanca, revisao, diasViagem };
}

// lista de semanas com balanço, da mais recente para a mais antiga (histórico do Relatório)
export function semanasComBalanco(events, settings, hojeKey, limite = 12, opts = {}) {
  const primeira = inicioSemana(settings.startKey || hojeKey);
  const out = [];
  for (let s = inicioSemana(hojeKey); s >= primeira && out.length < limite; s = addDays(s, -7)) {
    const b = balancoSemana(events, settings, s, hojeKey, opts);
    if (b) out.push(b);
  }
  return out;
}

// Exercícios da academia do dia. A quinta (dia de perna) muda de fase ao longo do plano —
// força máxima, deload da semana do teste, manutenção, polimento — e a fase vale pela DATA,
// não pelo mês: o deload é de uma quinta só. Fora das janelas de GYM_PERNA_FASES, e em todo
// outro dia da semana, vale a lista fixa de GYM_TREINOS.
export function gymDoDia(key) {
  const dow = parseKey(key).getDay();
  const base = GYM_TREINOS[dow] || [];
  // v8.0: fases por DATA e dia da semana (GYM_FASES). Primeira que casar vence; exercícios null =
  // a lista do dia com 2 séries (adaptação/descarga — mesma variante "leve" do relógio).
  const f = GYM_FASES.find(([ini, fim, dias]) => key >= ini && key <= fim && dias.includes(dow));
  if (f) {
    const ex = f[5] || base.map(([n, sr, nota]) => [n, sr.replace(/^\d+(-\d+)? ×/, '2 ×'), nota].filter((x) => x !== undefined));
    return { exercicios: ex, fase: f[3], nota: f[4] };
  }
  return { exercicios: base, fase: null, nota: null };
}

// ---- Promessa (v7.39): N semanas sem doce, com recomeço ----
// Mais rígida que o ehDeslize de propósito: aqui doce PLANEJADO também conta (a promessa é zero
// doce), e qualquer doce fora das exceções (Natal) recomeça as N semanas a partir do dia seguinte.
// Doce depois do fim da tentativa não desfaz uma promessa cumprida.
function ehDocePromessa(e) {
  return e.type === 'sweet' || (e.type === 'sos' && e.kind === 'doce' && e.outcome === 'gave_in');
}

export function estadoPromessa(events, hojeKey, cfg = PROMESSA, beneficios = PROMESSA_BENEFICIOS) {
  const duracao = cfg.semanas * 7;
  const exc = new Set(cfg.excecoes || []);
  const slips = events.filter(ehDocePromessa)
    .map((e) => ({ date: e.date || dateKey(new Date(e.ts)), ts: e.ts }))
    .filter((s) => s.date >= cfg.ini && s.date <= hojeKey && !exc.has(s.date))
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.ts - b.ts));

  let ini = cfg.ini;
  let desdeTs = parseKey(cfg.ini).getTime();
  let ultimoSlip = null;
  const tentativas = [];
  for (const s of slips) {
    const fimAtual = addDays(ini, duracao - 1);
    if (s.date > fimAtual) break; // promessa já cumprida antes desse doce
    if (s.date >= ini) {
      tentativas.push({ ini, fim: s.date, dias: diffDays(ini, s.date) });
      ini = addDays(s.date, 1);
    }
    ultimoSlip = s.date;
    desdeTs = Math.max(desdeTs, s.ts);
  }
  const fim = addDays(ini, duracao - 1);

  let fase;
  if (hojeKey < cfg.ini) fase = 'inativa';
  else if (ultimoSlip === hojeKey) fase = 'recomeca_amanha';
  else if (hojeKey <= fim) fase = 'ativa';
  else if (diffDays(fim, hojeKey) <= (cfg.posFimDias ?? 0)) fase = 'cumprida';
  else fase = 'inativa';

  const dia = fase === 'ativa' ? diffDays(ini, hojeKey) + 1 : fase === 'cumprida' ? duracao : 0;
  const dias = [];
  for (let i = 0; i < duracao; i++) {
    const date = addDays(ini, i);
    const estado = exc.has(date) ? 'natal' : date < hojeKey ? 'limpo' : date === hojeKey ? 'hoje' : 'futuro';
    dias.push({ date, estado });
  }
  const desbloqueados = beneficios.filter((b) => b.dia <= dia);
  const prox = beneficios.find((b) => b.dia > dia);
  return {
    fase, ini, fim, dia, duracao,
    semanaAtual: dia ? Math.min(cfg.semanas, Math.floor((dia - 1) / 7) + 1) : 0,
    faltam: fase === 'ativa' ? diffDays(hojeKey, fim) : fase === 'recomeca_amanha' ? duracao : 0,
    natal: dias.filter((d) => d.estado === 'natal').length,
    desdeTs, dias, tentativas, desbloqueados,
    proximoBeneficio: prox ? { ...prox, emDias: prox.dia - dia } : null,
  };
}

// ================================================================
// v9 — personal trainer: carga da última vez, sugestão, séries no app, extras
// ================================================================

// "4 × 6-8", "2 × 10/perna", "3 × 20-30 s/lado" → {series, min, max, porTempo}
export function parseFaixa(sr) {
  const m = String(sr || '').match(/(\d+)\s*×\s*(\d+)(?:\s*-\s*(\d+))?\s*(s\b)?/);
  if (!m) return { series: 0, min: null, max: null, porTempo: false };
  const min = Number(m[2]), max = Number(m[3] || m[2]);
  return { series: Number(m[1]), min, max, porTempo: !!m[4] };
}

// convenção do atleta no relógio: todas as séries com 0 kg × 0 reps = exercício PULADO.
// Por tempo (prancha/Copenhagen) 0 reps é normal — aí só é pulado se nenhuma série durou ≥15 s.
export function ehPulado(series, porTempo = false) {
  if (!series?.length || !series.every((s) => !s.reps && !s.kg)) return false;
  return porTempo ? series.every((s) => (s.s || 0) < 15) : true;
}

// Última vez de um exercício nas sessões do Garmin (forca-analises.json → analises[]).
// garminNomes: exerciseName(s) do catálogo. ocorrencia: k-ésima vez que o nome aparece no treino
// (o plano pode repetir o mesmo nome do Garmin — ex.: STANDING_CALF_RAISE duas vezes no Inferior B).
// Retorna a sessão mais recente ANTES de `antes` em que o exercício foi FEITO; se a mais recente
// tem ele pulado, avisa (puladoNaUltima) mas busca a carga numa anterior.
// dia da semana do PLANO da sessão (v9.10: sessão feita em outro dia carrega planoDe)
const dowPlano = (s) => parseKey(s.planoDe || s.date).getDay();
export function ultimaCarga(analises, garminNomes, antes, { ocorrencia = 0, porTempo = false, preferirDow = null, seriesAntes = 0, nSeries = null, garminRepete = false } = {}) {
  const nomes = new Set(garminNomes || []);
  if (!nomes.size) return null;
  const sessoes = (analises || []).filter((a) => a.date < antes && a.sessao?.exercicios?.length)
    .sort((a, b) => (a.date < b.date ? 1 : -1));
  // mesmo dia da semana primeiro (mesmo treino), depois qualquer um
  const ordem = preferirDow === null ? sessoes
    : [...sessoes.filter((s) => dowPlano(s) === preferirDow), ...sessoes.filter((s) => dowPlano(s) !== preferirDow)];
  let puladoNaUltima = null;
  for (const s of ordem) {
    const achados = s.sessao.exercicios.filter((e) => nomes.has(e.nome));
    let ex = achados[Math.min(ocorrencia, achados.length - 1)];
    if (!ex) continue;
    // o relógio às vezes junta dois exercícios de mesmo nome numa sequência só (ex.: panturrilha em pé
    // 3 séries + calcanhar 2 séries = 5 séries de STANDING_CALF_RAISE): reparte pelas séries do plano
    if (ocorrencia >= achados.length && nSeries && ex.series.length >= seriesAntes + 1) {
      ex = { ...ex, series: ex.series.slice(seriesAntes, seriesAntes + nSeries) };
    } else if (ocorrencia === 0 && achados.length === 1 && nSeries && ex.series.length > nSeries && seriesAntes === 0 && garminRepete) {
      ex = { ...ex, series: ex.series.slice(0, nSeries) };
    }
    if (ehPulado(ex.series, porTempo)) { if (puladoNaUltima === null) puladoNaUltima = s.date; continue; }
    const validas = ex.series.filter((x) => x.reps > 0 || (porTempo && x.s >= 15));
    const kg = Math.max(0, ...validas.map((x) => x.kg || 0));
    return { date: s.date, kg: kg || null, reps: validas.map((x) => x.reps), segundos: validas.map((x) => x.s), puladoNaUltima };
  }
  return puladoNaUltima ? { date: null, kg: null, reps: [], puladoNaUltima } : null;
}

// degrau de carga: halter leve sobe 1 kg, máquina/barra média 2,5, pesada 5
export function degrauCarga(kg) {
  return kg < 12 ? 1 : kg < 45 ? 2.5 : 5;
}
const arred = (x) => Math.round(x * 2) / 2;

// Progressão dupla. ultima = retorno de ultimaCarga; faixa = parseFaixa; segurar = semana leve
// (adaptação/descarga/joelho): mesma carga, sem buscar reps a mais.
export function sugestaoCarga(ultima, faixa, { segurar = false } = {}) {
  if (!ultima || !ultima.kg || !faixa?.max || faixa.porTempo) return null;
  const reps = ultima.reps || [];
  if (segurar) return { kg: ultima.kg, reps: faixa.min, acao: 'manter', motivo: 'Semana leve: mesma carga, parando 3–4 reps antes da falha.' };
  const topoTodas = reps.length > 0 && reps.every((r) => r >= faixa.max);
  if (topoTodas) {
    const kg = arred(ultima.kg + degrauCarga(ultima.kg));
    return { kg, reps: faixa.min, acao: 'subir', motivo: `Chegou ao topo da faixa (${faixa.max}) em todas as séries: a carga sobe um degrau.` };
  }
  const abaixo = reps.length > 0 && Math.max(...reps) < faixa.min;
  if (abaixo) return { kg: ultima.kg, reps: faixa.min, acao: 'manter', motivo: `Ficou abaixo de ${faixa.min} reps: mantenha a carga até chegar na faixa.` };
  const alvo = Math.min(faixa.max, Math.min(...reps) + 1);
  return { kg: ultima.kg, reps: alvo, acao: 'reps', motivo: `Mesma carga, buscando ${alvo} reps em todas as séries.` };
}

// Séries marcadas no Modo Treino: eventos {type:'gym_set', date, idx, n, done} — último vence.
// Trocas: {type:'gym_troca', date, idx, para} (para = id do catálogo; null desfaz).
export function sessaoApp(events, date) {
  const sets = new Map(), trocas = new Map();
  for (const e of events) {
    if (e.date !== date) continue;
    if (e.type === 'gym_set') sets.set(`${e.idx}:${e.n}`, !!e.done);
    else if (e.type === 'gym_troca') trocas.set(e.idx, e.para || null);
  }
  const feitas = (idx) => [...sets.entries()].filter(([k, v]) => v && k.startsWith(`${idx}:`)).length;
  const total = [...sets.values()].filter(Boolean).length;
  return { sets, trocas, feitas, total, iniciada: total > 0 };
}

// Extras da semana: eventos manuais {type:'extra', date, tipo, min, esforco?, activityId?} +
// atividades do Garmin (historico.extras) JÁ confirmadas (evento com o activityId).
// Garmin não confirmado não conta (mesma regra de sempre: confirmação é de 1 toque, nunca automática).
export function extrasDoPeriodo(events, ini, fim) {
  return events.filter((e) => e.type === 'extra' && e.date >= ini && e.date <= fim && !e.removido);
}
export function extraPendente(events, garminExtras, hojeKey, dispensados = {}) {
  const usados = new Set(events.filter((e) => e.type === 'extra' && e.activityId).map((e) => e.activityId));
  return [...(garminExtras || [])].reverse().find((x) => x.date <= hojeKey && x.date >= addDays(hojeKey, -3)
    && !usados.has(x.activityId) && !dispensados[x.activityId]) || null;
}

// Sessões registradas NO APP (Modo Treino sem relógio): gym_set com carga. Vira o mesmo formato das
// sessões do Garmin (forca-analises: {date, sessao:{exercicios:[{nome, series:[{reps,kg,s}]}]}}) para a
// "última vez" funcionar igual. `nome` = o `g` gravado no evento (exerciseName do Garmin ou APP_<id>).
// Datas com sessão do Garmin ficam fora (o relógio é a fonte quando existe).
export function sessoesDoApp(events, datasGarmin = new Set()) {
  const ult = new Map(); // date|idx|n → evento (último vence)
  for (const e of events) if (e.type === 'gym_set' && e.g) ult.set(`${e.date}|${e.idx}|${e.n}`, e);
  const porData = new Map();
  for (const e of ult.values()) {
    if (!e.done || datasGarmin.has(e.date)) continue;
    if (!porData.has(e.date)) porData.set(e.date, new Map());
    const m = porData.get(e.date);
    if (!m.has(e.idx)) m.set(e.idx, { nome: e.g, series: [] });
    m.get(e.idx).series[e.n] = { reps: e.reps || 0, kg: e.kg || 0, s: e.s || 0 };
  }
  return [...porData.entries()].map(([date, m]) => ({
    date, fonte: 'app',
    sessao: { exercicios: [...m.entries()].sort((a, b) => a[0] - b[0]).map(([, x]) => ({ nome: x.nome, series: x.series.filter(Boolean) })) },
  }));
}

// Treino em OUTRA academia (v9.4): equipamento diferente = cargas não comparáveis. Marcado no app
// ({type:'gym_local', date, outra}) ou no relógio (pipeline lê "outra academia" no nome da atividade →
// sessão com outraAcademia:true). Essas datas ficam FORA da "última vez" e da sugestão de carga.
export function datasOutraAcademia(events, sessoesGarmin = []) {
  const ult = new Map();
  for (const e of events) if (e.type === 'gym_local') ult.set(e.date, !!e.outra);
  for (const s of sessoesGarmin) if (s.outraAcademia && !ult.has(s.date)) ult.set(s.date, true);
  return new Set([...ult.entries()].filter(([, v]) => v).map(([d]) => d));
}
