import * as D from '../derive.js';
import { CORRIDAS, GYM_TREINOS, GYM_FASES } from '../data.js';
import { EXERCICIOS, POR_ID, exercicioDoPlano } from '../exercicios.js';
import { POSES, juntas, estado, duracao, posesDe, flexaoOk, L as OSSO } from '../figuras.js';

let falhas = 0;
const ok = (cond, msg) => { if (!cond) { falhas++; console.error('FALHA:', msg); } else console.log('ok:', msg); };

// tipo de dia (2026-07-07 é terça)
ok(D.tipoDoDia('2026-07-07') === 'MODERADO', 'terça = MODERADO');
ok(D.tipoDoDia('2026-07-06') === 'INTENSO', 'segunda = INTENSO');
ok(D.tipoDoDia('2026-07-11') === 'LEVE', 'sábado = LEVE');
ok(D.tipoDoDia('2026-07-12') === 'DESCANSO', 'domingo = DESCANSO');
ok(D.tipoDoDia('2026-07-07', { '2026-07-07': 'LEVE' }) === 'LEVE', 'override vence');

// fases
ok(D.fase('2026-10-04') === 'deficit', '04/10 ainda déficit');
ok(D.fase('2026-10-05') === 'manutencao', '05/10 manutenção');
ok(D.fase('2026-12-04') === 'carga', '04/12 carga');
ok(D.fase('2026-12-06') === 'prova', '06/12 prova');

// semana começa na segunda
ok(D.inicioSemana('2026-07-07') === '2026-07-06', 'início da semana = segunda 06/07');
ok(D.inicioSemana('2026-07-06') === '2026-07-06', 'segunda é início dela mesma');
ok(D.inicioSemana('2026-07-12') === '2026-07-06', 'domingo pertence à semana da segunda anterior');

// contador resiliente
const ev = (type, date, extra = {}) => ({ id: date + type + Math.random(), ts: D.parseKey(date).getTime(), type, date, ...extra });

// sem deslizes: streak = dias desde startKey
let c = D.contadorResiliente([], 'delivery', '2026-07-07', '2026-06-27');
ok(c.streak === 10 && !c.amassado, 'sem deslizes: 10 dias desde início');

// deslize isolado ontem: amassado, streak NÃO zera
c = D.contadorResiliente([ev('delivery', '2026-07-06')], 'delivery', '2026-07-07', '2026-06-27');
ok(c.amassado === true, 'deslize ontem → amassado');
ok(c.streak === 10, `deslize isolado não zera streak (${c.streak})`);
ok(c.recuperacoes === 1, 'recuperação contada após 1 dia limpo');

// deslize hoje: amassado, ainda sem recuperação
c = D.contadorResiliente([ev('delivery', '2026-07-07')], 'delivery', '2026-07-07', '2026-06-27');
ok(c.amassado === true && c.recuperacoes === 0, 'deslize hoje → amassado, sem recuperação ainda');

// dois dias seguidos: quebra — streak recomeça no 2º deslize
c = D.contadorResiliente([ev('delivery', '2026-07-03'), ev('delivery', '2026-07-04')], 'delivery', '2026-07-07', '2026-06-27');
ok(c.streak === 3, `2 seguidos: streak recomeça (3 dias desde 04/07, veio ${c.streak})`);
ok(c.recorde >= 6, `recorde preserva o segmento anterior (${c.recorde})`);
ok(!c.amassado, 'não está amassado (deslize há 3 dias)');

// sos gave_in conta como deslize do tipo
c = D.contadorResiliente([ev('sos', '2026-07-06', { kind: 'ifood', outcome: 'gave_in' })], 'delivery', '2026-07-07', '2026-06-27');
ok(c.amassado === true, 'sos ifood gave_in conta como deslize de delivery');
c = D.contadorResiliente([ev('sos', '2026-07-06', { kind: 'ifood', outcome: 'surfed' })], 'delivery', '2026-07-07', '2026-06-27');
ok(c.amassado === false, 'sos surfado NÃO conta como deslize');

// métricas da semana (semana de 06/07 a 12/07)
const evs = [
  ev('delivery', '2026-07-06'),
  ev('sos', '2026-07-07', { kind: 'ifood', outcome: 'gave_in' }),
  ev('sweet', '2026-07-07'),
  ev('night_out', '2026-07-06', { drinks: 4 }),
  ev('night_out', '2026-07-07', { drinks: 2 }),
  ev('delivery', '2026-07-05'), // semana anterior — não conta
];
const m = D.metricasSemana(evs, '2026-07-07');
ok(m.delivery === 2, `delivery da semana = 2 (veio ${m.delivery})`);
ok(m.sweet === 1, 'sweet da semana = 1');
ok(m.drinks === 3, `média de drinks = 3 (veio ${m.drinks})`);

// média móvel 7d
const pesos = [
  { date: '2026-07-01', valor: 84 }, { date: '2026-07-03', valor: 85 },
  { date: '2026-07-08', valor: 83 },
];
const mm = D.mediaMovel7(pesos);
ok(mm[1].valor === 84.5, 'MM inclui pontos na janela de 7 dias');
ok(mm[2].valor === 84, 'MM ignora pontos fora da janela (01/07 fora da janela de 08/07)');

// refeições
const mEvs = [
  ev('meal', '2026-07-07', { meal: 'cafe', status: 'ok' }),
  ev('meal', '2026-07-07', { meal: 'almoco', status: 'skip' }),
  ev('meal', '2026-07-07', { meal: 'almoco', status: 'sub' }), // último vence
];
const mm2 = D.mealsOfDay(mEvs, '2026-07-07');
ok(D.mealsDone(mm2) === 2, 'ok + sub contam; último evento vence');

// ressaca
const rEvs = [
  ev('hangover_on', '2026-07-07'),
  ev('hangover_step', '2026-07-07', { step: 'agua' }),
  ev('hangover_step', '2026-07-07', { step: 'cafe' }),
  ev('hangover_step', '2026-07-07', { step: 'caminhada' }),
  ...['cafe', 'lanche1', 'almoco', 'lanche2'].map((meal) => ev('meal', '2026-07-07', { meal, status: 'ok' })),
];
const r = D.ressacaDoDia(rEvs, '2026-07-07');
ok(r.on && r.completo, 'ressaca: 3 passos + 4 refeições = dominó quebrado');
ok(D.dominosQuebrados(rEvs, '2026-07-08') === 1, 'dominós quebrados = 1');

// corredor
const cor = D.corredorMeta([{ date: '2026-07-01', valor: 84 }], '2026-07-07');
const c14 = cor('2026-07-15');
ok(Math.abs(c14.alto - (84 - 0.3 * 2)) < 1e-9, 'corredor -0,3/sem em 2 semanas');
const cPos = cor('2026-12-01');
const diasDeficit = D.diffDays('2026-07-01', '2026-10-04');
ok(Math.abs(cPos.alto - (84 - (0.3 / 7) * diasDeficit)) < 1e-9, 'corredor achata após fim do déficit');

// heatmap
const hm = D.heatmapConstancia(mEvs, '2026-07-07', 4);
ok(hm.length === 4 && hm[3].dias[1] === 2 && hm[3].dias[2] === null, 'heatmap: terça=2 refeições, quarta=futuro');

// semanas até a prova
ok(D.semanasAteProva('2026-12-06') === 0, 'dia da prova: 0 semanas');
ok(D.semanasAteProva('2026-11-29') === 1, '1 semana antes');

// ---- v2: contrato da noite ----
let ts = D.parseKey('2026-07-10').getTime() + 20 * 3600e3; // sexta 20h
const cEvs = [
  { id: 'c1', ts, type: 'contract', date: '2026-07-10', maxDrinks: 3, horaSaida: '00:30' },
  { id: 't1', ts: ts + 1e6, type: 'contract_tick', date: '2026-07-10', kind: 'drink' },
  { id: 't2', ts: ts + 2e6, type: 'contract_tick', date: '2026-07-10', kind: 'agua' },
  { id: 't3', ts: ts + 3e6, type: 'contract_tick', date: '2026-07-10', kind: 'drink' },
];
let ct = D.contratoAtivo(cEvs, '2026-07-10', 22);
ok(ct && ct.drinks === 2 && ct.aguas === 1 && ct.maxDrinks === 3, 'contrato ativo com placar 2 drinks / 1 água');
ct = D.contratoAtivo(cEvs, '2026-07-11', 2);
ok(ct && ct.date === '2026-07-10', 'contrato de ontem ainda ativo às 2h da manhã');
ct = D.contratoAtivo(cEvs, '2026-07-11', 12);
ok(ct === null, 'contrato expira às 6h do dia seguinte');
ct = D.contratoAtivo([...cEvs, { id: 'n1', ts: ts + 5e6, type: 'night_out', date: '2026-07-10', drinks: 2 }], '2026-07-10', 23);
ok(ct === null, 'night_out fecha o contrato');

// ---- v2: revisão de domingo ----
// 2026-07-12 é domingo; semana = 2026-07-06
ok(D.revisaoPendente([], '2026-07-12', 19) === '2026-07-06', 'domingo 19h: revisão pendente da semana');
ok(D.revisaoPendente([], '2026-07-12', 15) === null, 'domingo 15h: ainda não cobra');
ok(D.revisaoPendente([], '2026-07-13', 10) === '2026-07-06', 'segunda: graça para revisar semana anterior');
ok(D.revisaoPendente([], '2026-07-15', 10) === null, 'quarta: janela fechou');
const rev = [{ id: 'r', ts: 1, type: 'review', week: '2026-07-06' }];
ok(D.revisaoPendente(rev, '2026-07-12', 20) === null, 'revisão feita: não cobra mais');

// ---- v2: identidade assinada ----
const revs4 = ['2026-06-08', '2026-06-15', '2026-06-22', '2026-06-29'].map((w, i) => ({ id: 'r' + i, ts: i, type: 'review', week: w }));
let ident = D.identidadeAssinada(revs4, '2026-07-08'); // semana atual 06/07; 4 anteriores revisadas
ok(ident.assinada && ident.progresso === 4, 'identidade assinada com 4 semanas revisadas');
ident = D.identidadeAssinada(revs4.slice(1), '2026-07-08');
ok(!ident.assinada && ident.progresso === 3, 'identidade 3/4 sem assinar');

// ---- v2: gatilho × período ----
const g1 = D.parseKey('2026-07-06').getTime();
const gEvs = [
  { id: 'g1', ts: g1 + 15.5 * 3600e3, type: 'sweet', date: '2026-07-06', trigger: '15h' },
  { id: 'g2', ts: g1 + 16 * 3600e3, type: 'sos', kind: 'doce', outcome: 'surfed', date: '2026-07-06', trigger: '15h' },
  { id: 'g3', ts: g1 + 21 * 3600e3, type: 'delivery', date: '2026-07-06', trigger: 'preguiça' },
];
const gp = D.gatilhosPorPeriodo(gEvs, '2026-07-07', 28);
ok(gp.total === 3 && gp.mapa['15h'][2] === 2 && gp.mapa['preguiça'][3] === 1, 'gatilhos agregados por período do dia');

// ---- v3: treino ----
let td = D.treinoDoDia('2026-07-13'); // segunda: LONGO 10 km, sem academia
ok(td.corrida && td.corrida.nome.includes('LONGO 10') && td.gym === null, 'segunda 13/07: longão, sem academia');
td = D.treinoDoDia('2026-07-16'); // quinta: social run + Superior B (v8.0: o plano de 4 dias vale pra qualquer data)
ok(td.corrida && td.corrida.tipo === 'social' && td.gym.includes('Superior B'), 'quinta 16/07: social + Superior B');
td = D.treinoDoDia('2026-07-14'); // terça: só academia
ok(td.corrida === null && td.gym.includes('Superior A'), 'terça: só Superior A');
td = D.treinoDoDia('2026-07-12'); // domingo
ok(td.corrida === null && td.gym === null, 'domingo: descanso total');

const wEvs = [
  { id: 'w1', ts: 1, type: 'workout', date: '2026-07-13', kind: 'corrida', done: true },
  { id: 'w2', ts: 2, type: 'workout', date: '2026-07-14', kind: 'gym', done: true },
  { id: 'w3', ts: 3, type: 'workout', date: '2026-07-15', kind: 'gym', done: true },
  { id: 'w4', ts: 4, type: 'workout', date: '2026-07-15', kind: 'gym', done: false }, // desfez — último vence
];
const semT = D.semanaTreino(wEvs, '2026-07-15');
ok(semT.gymPlan === 4 && semT.gymFeito === 1, `semana treino: academia 1/4 (veio ${semT.gymFeito}/${semT.gymPlan})`);
ok(semT.corridaPlan === 3 && semT.corridaFeita === 1, `semana treino: corrida 1/3 (veio ${semT.corridaFeita}/${semT.corridaPlan})`);

const cs = D.corridasStats(wEvs, '2026-07-16');
// 68 desde a v7.38 (era 69 na v7.36): o replanejamento de novembro (só completar a prova, corre/anda)
// trocou tiros/tempo/taper por longão + bike + social e tirou o trote de 03/12
// v8.0: as estatísticas contam só o ciclo atual (1º semestre de 2027, 89 corridas) — 2026 é histórico
ok(cs.feitas === 0 && cs.passadas === 0 && cs.total === 89, `corridas: ciclo de 2027 ainda não começou em 16/07/26 (veio ${cs.feitas}/${cs.passadas}/${cs.total})`);
const cs27 = D.corridasStats([{ id: 'c', ts: 1, type: 'workout', date: '2027-01-04', kind: 'corrida', done: true }], '2027-01-07');
ok(cs27.feitas === 1 && cs27.passadas === 3 && cs27.total === 89, `corridas 2027: 1/3 até 07/01 (veio ${cs27.feitas}/${cs27.passadas}/${cs27.total})`);

// ---- v7.10: remanejamento de treino pro dia certo do plano ----
// terça 14/07 não tem corrida planejada; o longão de segunda 13/07 ficou sem check
ok(D.sugestaoRemanejamento([], '2026-07-14', 'corrida') === '2026-07-13', 'sugere o longão de segunda pra atividade de terça sem plano');
// se segunda já foi confirmada, não sugere de novo
const jaFeito = [{ id: 'jf', ts: 1, type: 'workout', date: '2026-07-13', kind: 'corrida', done: true }];
ok(D.sugestaoRemanejamento(jaFeito, '2026-07-14', 'corrida') === null, 'não sugere dia já confirmado');
// janela curta sem dia planejado dentro dela: não sugere nada
ok(D.sugestaoRemanejamento([], '2026-07-18', 'corrida', 1) === null, 'nada a sugerir dentro da janela');

const remEvs = [{ id: 'r1', ts: 1, type: 'workout', date: '2026-07-13', kind: 'corrida', done: true, origemData: '2026-07-14' }];
ok(D.origemAtividade(remEvs, '2026-07-13', 'corrida') === '2026-07-14', 'origemAtividade acha a data real remanejada');
ok(D.origemAtividade(remEvs, '2026-07-16', 'corrida') === '2026-07-16', 'sem remanejamento: origem é a própria data');

// ---- v7.12: treino pulado de propósito ----
const semDecisao = [{ id: 'a1', ts: 1, type: 'workout', date: '2026-07-13', kind: 'corrida', done: false }];
ok(D.foiPulado(semDecisao, '2026-07-13', 'corrida') === false, 'done:false acidental não é pulado');
ok(D.sugestaoRemanejamento(semDecisao, '2026-07-14', 'corrida') === '2026-07-13', 'done:false acidental não bloqueia a sugestão de remanejamento');
const pulado = [{ id: 'p1', ts: 1, type: 'workout', date: '2026-07-13', kind: 'corrida', done: false, pulado: true }];
ok(D.foiPulado(pulado, '2026-07-13', 'corrida') === true, 'pulado:true é reconhecido');
ok(D.sugestaoRemanejamento(pulado, '2026-07-14', 'corrida') === null, 'dia pulado de propósito não entra na sugestão de remanejamento');

// ---- v3: tempo limpo ----
const t0 = D.parseKey('2026-07-01').getTime();
const tl = D.tempoLimpo(t0, t0 + (2 * 86400 + 5 * 3600 + 30 * 60 + 10) * 1000);
ok(tl.dias === 2 && tl.horas === 5 && tl.min === 30 && tl.seg === 10, 'tempoLimpo decompõe d/h/m/s');
ok(D.ultimoSlipTs([{ id: 'a', ts: 100, type: 'delivery' }, { id: 'b', ts: 900, type: 'sos', kind: 'ifood', outcome: 'gave_in' }], 'delivery', 5) === 900, 'ultimoSlipTs pega o mais recente (inclui sos gave_in)');
ok(D.ultimoSlipTs([], 'delivery', 5) === 5, 'ultimoSlipTs usa fallback sem deslizes');
const marco = D.proximoMarco(4.5);
ok(marco.alvo === 7 && Math.abs(marco.frac - 0.375) < 1e-9, 'próximo marco: 7 dias, 37,5% do trecho 3→7');

// ---- v5: relatório ----
const mk = (type, date, extra = {}) => ({ id: type + date + Math.random(), ts: D.parseKey(date).getTime() + 12 * 3600e3, type, date, ...extra });
const meals5 = (date, n) => ['cafe', 'lanche1', 'almoco', 'lanche2', 'jantar'].slice(0, n).map((meal) => mk('meal', date, { meal, status: 'ok' }));

// insightLancheDoce: 4 dias com lanche (1 doce), 3 dias sem lanche (2 doces)
const ldEvs = [
  ...['2026-07-01', '2026-07-02', '2026-07-03', '2026-07-04'].flatMap((d) => meals5(d, 4)), // inclui lanche2
  ...['2026-07-05', '2026-07-06', '2026-07-07'].flatMap((d) => meals5(d, 3)), // sem lanche2
  mk('sweet', '2026-07-01'), mk('sweet', '2026-07-05'), mk('sweet', '2026-07-06'),
];
const ld = D.insightLancheDoce(ldEvs, '2026-07-07', 30);
ok(ld && ld.com.dias === 4 && ld.sem.dias === 3, `lanche×doce: grupos 4/3 (veio ${ld && ld.com.dias}/${ld && ld.sem.dias})`);
ok(ld && Math.abs(ld.taxaCom - 0.25) < 1e-9 && Math.abs(ld.taxaSem - 2 / 3) < 1e-9, 'lanche×doce: taxas 25% vs 67%');
ok(D.insightLancheDoce(ldEvs.slice(0, 8), '2026-07-07', 30) === null, 'lanche×doce: guarda de amostra mínima');

// insightDomino: 2 saídas, dias seguintes com adesão menor
const dmEvs = [
  mk('night_out', '2026-07-01', { drinks: 4 }), mk('night_out', '2026-07-04', { drinks: 3 }),
  ...meals5('2026-07-02', 2), ...meals5('2026-07-05', 3), // pós-saída: 2/5 e 3/5
  ...meals5('2026-07-03', 5), ...meals5('2026-07-06', 5), ...meals5('2026-07-07', 4),
  ...meals5('2026-06-30', 5), ...meals5('2026-06-29', 5), ...meals5('2026-06-28', 4),
];
const dm = D.insightDomino(dmEvs, '2026-07-07');
ok(dm && Math.abs(dm.pos - 0.5) < 1e-9 && dm.nSaidas === 2, `dominó: adesão pós-saída 50% (veio ${dm && dm.pos})`);
ok(dm && dm.normal > 0.9, `dominó: adesão normal ~93% (veio ${dm && dm.normal.toFixed(2)})`);

// deslizesPorDiaSemana: 5 deslizes, quarta (01/07/2026 é quarta) com 2
const dsEvs = [
  mk('delivery', '2026-07-01'), mk('sweet', '2026-07-01'),
  mk('delivery', '2026-07-06'), mk('sweet', '2026-07-03'), mk('delivery', '2026-06-24'),
];
const ds = D.deslizesPorDiaSemana(dsEvs, '2026-07-07', 90);
ok(ds && ds[2].delivery + ds[2].sweet === 3 && ds[0].delivery === 1, 'deslizes por dia da semana (qua=3, seg=1)');
ok(D.deslizesPorDiaSemana(dsEvs.slice(0, 3), '2026-07-07', 90) === null, 'deslizes/semana: guarda ≥5');

// sosTaxa
ok(D.sosTaxa([mk('sos', '2026-07-01', { outcome: 'surfed' }), mk('sos', '2026-07-02', { outcome: 'surfed' }), mk('sos', '2026-07-03', { outcome: 'gave_in' })]).surfed === 2, 'sosTaxa 2/3');
ok(D.sosTaxa([mk('sos', '2026-07-01', { outcome: 'surfed' })]) === null, 'sosTaxa: guarda ≥3');

// resumoPeriodo
const rp = D.resumoPeriodo([...meals5('2026-07-02', 4), ...meals5('2026-07-03', 5), mk('delivery', '2026-07-02'), mk('night_out', '2026-07-03', { drinks: 2 })], '2026-07-01', '2026-07-07');
ok(rp.delivery === 1 && rp.diasObs === 2 && Math.abs(rp.adesao - 0.9) < 1e-9 && rp.drinksMedia === 2, `resumoPeriodo (adesão ${rp.adesao})`);

// economiaEstimada
const eco = D.economiaEstimada([mk('delivery', '2026-07-05')], { baseline: { delivery: 4 }, startKey: '2026-06-23' }, '2026-07-07');
ok(eco && eco.evitados === 7 && eco.valor === 315, `economia: 7 pedidos evitados, R$315 (veio ${eco && eco.evitados}/${eco && eco.valor})`);

// marcoDashboard (v6): escolhe o contador de maior frac; celebra marco batido <24h
const meioDia = (date) => D.parseKey(date).getTime() + 12 * 3600e3;
// sem deslizes, início há 10 dias → ambos com 10d: marco 14, anterior 7, frac (10-7)/7
let mdash = D.marcoDashboard([], { startKey: '2026-06-27' }, '2026-07-07', meioDia('2026-07-07'));
ok(mdash.escolhido.marco === 14 && mdash.escolhido.dias === 10, `marcoDashboard: marco 14 aos 10d (veio ${mdash.escolhido.marco})`);
ok(Math.abs(mdash.escolhido.frac - 3.5 / 7) < 1e-9, 'marcoDashboard: frac 3,5/7 (10,5 dias limpos)');
ok(!mdash.escolhido.batidoHa24h, 'marcoDashboard: 10d não é celebração');
// doce deslizou há 6 dias (frac 3/4 rumo ao marco 7) vs delivery com 10,5d (frac 1/2) → doce vence
mdash = D.marcoDashboard([mk('sweet', '2026-07-01')], { startKey: '2026-06-27' }, '2026-07-07', meioDia('2026-07-07'));
ok(mdash.escolhido.tipo === 'sweet' && mdash.escolhido.marco === 7, `marcoDashboard: maior frac vence (${mdash.escolhido.tipo}→${mdash.escolhido.marco})`);
// marco de 7 batido há meio dia → celebração vence qualquer frac
mdash = D.marcoDashboard([mk('sweet', '2026-06-30')], { startKey: '2026-06-27' }, '2026-07-07', meioDia('2026-07-07') + 12 * 3600e3);
ok(mdash.escolhido.tipo === 'sweet' && mdash.escolhido.batidoHa24h && mdash.escolhido.marcoAnterior === 7, 'marcoDashboard: celebra marco 7 batido <24h');
ok(mdash.ambos.length === 2, 'marcoDashboard: retorna os dois contadores');
// proximoMarco agora expõe o marco anterior
ok(D.proximoMarco(10).anterior === 7 && D.proximoMarco(10).alvo === 14, 'proximoMarco expõe anterior');

// aberturaSemana (v6): fresh start de segunda — 2026-07-13 é segunda
const semVerde = (ini) => [0, 1, 2, 3, 4, 5].flatMap((i) => meals5(D.addDays(ini, i), 5)); // 30/35 ≥ 28
let ab = D.aberturaSemana([], '2026-07-13');
ok(ab.ini === '2026-07-13' && !ab.verdeAnterior && ab.verdesSeguidas === 0 && !ab.temDados, 'aberturaSemana: sem dados');
ab = D.aberturaSemana(semVerde('2026-07-06'), '2026-07-13');
ok(ab.verdeAnterior && ab.verdesSeguidas === 1, 'aberturaSemana: 1 semana verde anterior');
ab = D.aberturaSemana([...semVerde('2026-06-29'), ...semVerde('2026-07-06')], '2026-07-13');
ok(ab.verdesSeguidas === 2, `aberturaSemana: 2 verdes seguidas (veio ${ab.verdesSeguidas})`);
ab = D.aberturaSemana([...semVerde('2026-06-29'), ...meals5('2026-07-06', 3)], '2026-07-13');
ok(!ab.verdeAnterior && ab.verdesSeguidas === 0 && ab.temDados, 'aberturaSemana: semana anterior não-verde zera a sequência');
ok(D.aberturaSemana([], '2026-07-15').ini === '2026-07-13', 'aberturaSemana: quarta aponta para a segunda da semana');

// gradeForca (v7.8): grade semanal de musculação, Ter–Sáb — 2026-07-15 é quarta
const gEv = (date, done = true) => ({ id: 'g' + date + done + Math.random(), ts: D.parseKey(date).getTime(), type: 'workout', date, kind: 'gym', done });
let gf = D.gradeForca([gEv('2026-07-14')], '2026-07-15', 2, new Set(['2026-07-08']));
ok(gf.length === 2 && gf[0].ini === '2026-07-06' && gf[1].ini === '2026-07-13', 'gradeForca: linhas por segunda, antiga→atual');
ok(gf[1].dias.length === 4 && gf[1].dias[0].date === '2026-07-14' && gf[1].dias[3].date === '2026-07-17', 'gradeForca: colunas Ter–Sex (v8.0)');
ok(gf[1].dias[0].estado === 'feito' && gf[1].feitos === 1, 'gradeForca: check manual = feito e soma');
ok(gf[1].dias[1].estado === 'aberto' && gf[1].dias[2].estado === 'aberto', 'gradeForca: hoje e futuro = aberto (nunca perdido antes da hora)');
ok(gf[0].dias[1].estado === 'evidencia' && gf[0].feitos === 0, 'gradeForca: Garmin sem check = evidência e NÃO conta no total');
ok(gf[0].dias[0].estado === 'perdido', 'gradeForca: passado sem nada = perdido');
gf = D.gradeForca(['2026-07-07', '2026-07-08', '2026-07-09', '2026-07-10'].map((d) => gEv(d)), '2026-07-15', 2);
ok(gf[0].feitos === 4 && gf[0].completa && gf[0].piso, 'gradeForca: 4/4 = semana completa');
gf = D.gradeForca(['2026-07-07', '2026-07-08', '2026-07-09'].map((d) => gEv(d)), '2026-07-15', 2);
ok(gf[0].feitos === 3 && !gf[0].completa && gf[0].piso, 'gradeForca: 3/4 = piso batido, não completa');
gf = D.gradeForca(['2026-07-07', '2026-07-08'].map((d) => gEv(d)), '2026-07-15', 2);
ok(!gf[0].piso, 'gradeForca: 2/4 não bate o piso');
gf = D.gradeForca([gEv('2026-07-08', true), gEv('2026-07-08', false)], '2026-07-15', 2);
ok(gf[0].dias[1].estado === 'perdido' && gf[0].feitos === 0, 'gradeForca: desfazer check volta a perdido (último vence)');

// ---- v7.9: viagens + doce planejado ----
const VIAG = [{ ini: '2026-07-06', fim: '2026-07-10' }];

// emViagem / viagemDoDia: pontas inclusivas
ok(D.emViagem('2026-07-06', VIAG) && D.emViagem('2026-07-10', VIAG) && !D.emViagem('2026-07-11', VIAG) && !D.emViagem('2026-07-05', VIAG), 'emViagem: pontas inclusivas');
let vg = D.viagemDoDia('2026-07-08', VIAG);
ok(vg && vg.dia === 3 && vg.total === 5, `viagemDoDia: dia 3 de 5 (veio ${vg && vg.dia}/${vg && vg.total})`);
ok(D.viagemDoDia('2026-07-11', VIAG) === null, 'viagemDoDia: fora do range = null');
ok(D.emViagem('2026-08-02', [...VIAG, { ini: '2026-08-01', fim: '2026-08-03' }]), 'emViagem: 2 viagens (OR)');

// slipDays: doce planejado não é deslize; deslize em viagem sai quando viagens é passado
ok(!D.slipDays([mk('sweet', '2026-07-04', { planejado: true })], 'sweet').includes('2026-07-04'), 'slipDays: planejado não é deslize');
ok(D.slipDays([mk('sweet', '2026-07-08')], 'sweet').includes('2026-07-08'), 'slipDays: sem viagens, deslize conta');
ok(!D.slipDays([mk('sweet', '2026-07-08')], 'sweet', VIAG).includes('2026-07-08'), 'slipDays: deslize em viagem protegido');
ok(D.slipDays([mk('sos', '2026-07-04', { kind: 'doce', outcome: 'gave_in' })], 'sweet').includes('2026-07-04'), 'slipDays: sos gave_in segue contando');

// ultimoSlipTs: planejado e viagem não resetam o anel
const tsDe = (d) => D.parseKey(d).getTime() + 12 * 3600e3;
let uts = D.ultimoSlipTs([mk('sweet', '2026-07-02'), mk('sweet', '2026-07-08')], 'sweet', 0, VIAG);
ok(uts === tsDe('2026-07-02'), 'ultimoSlipTs: slip em viagem não reseta (anel conta do anterior)');
uts = D.ultimoSlipTs([mk('sweet', '2026-07-02'), mk('sweet', '2026-07-12', { planejado: true })], 'sweet', 0);
ok(uts === tsDe('2026-07-02'), 'ultimoSlipTs: doce planejado não reseta');

// contadorResiliente: 2 dias seguidos DENTRO da viagem não quebram streak
let cr = D.contadorResiliente([mk('sweet', '2026-07-07'), mk('sweet', '2026-07-08')], 'sweet', '2026-07-14', '2026-06-27', VIAG);
ok(cr.streak === 17 && !cr.amassado, `resiliente: par consecutivo em viagem não quebra (streak ${cr.streak})`);
cr = D.contadorResiliente([mk('sweet', '2026-07-12', { planejado: true }), mk('sweet', '2026-07-13')], 'sweet', '2026-07-14', '2026-06-27');
ok(cr.streak === 17 && cr.amassado, 'resiliente: planejado + deslize real no dia seguinte não vira par (só amassa)');

// docePlanejadoDaSemana: semana seg–dom
const dp = mk('sweet', '2026-07-15', { planejado: true });
ok(D.docePlanejadoDaSemana([dp], '2026-07-13') === dp && D.docePlanejadoDaSemana([dp], '2026-07-19') === dp, 'docePlanejadoDaSemana: acha na semana');
ok(D.docePlanejadoDaSemana([dp], '2026-07-12') === null && D.docePlanejadoDaSemana([dp], '2026-07-20') === null, 'docePlanejadoDaSemana: semana vizinha = null');

// metricasSemana: planejado conta no consumo e aparece separado
let ms = D.metricasSemana([mk('sweet', '2026-07-14'), mk('sweet', '2026-07-15', { planejado: true })], '2026-07-15');
ok(ms.sweet === 2 && ms.sweetPlanejado === 1, `metricasSemana: consumo honesto 2 (1 planejado) — veio ${ms.sweet}/${ms.sweetPlanejado}`);

// semanaTreino: viagem sai do plano; treino feito em viagem conta plano+feito
let stv = D.semanaTreino([], '2026-07-08', VIAG); // semana 06–12/07 toda com Ter–Sex em viagem (gym Ter–Sáb)
ok(stv.gymPlan === 0 && stv.dias[1].viagem, `semanaTreino: Ter–Sex em viagem → nenhum gym cobrado (plan ${stv.gymPlan})`);
stv = D.semanaTreino([gEv('2026-07-07')], '2026-07-08', VIAG);
ok(stv.gymPlan === 1 && stv.gymFeito === 1, 'semanaTreino: treino feito em viagem conta plano e feito');

// gradeForca: célula viagem, feito vence, plan ajustado
gf = D.gradeForca([], '2026-07-15', 2, new Set(), VIAG);
ok(gf[0].dias[0].estado === 'viagem' && gf[0].plan === 0 && !gf[0].completa, `gradeForca: Ter–Sex viagem → plan 0 (veio ${gf[0].plan})`);
gf = D.gradeForca([gEv('2026-07-07')], '2026-07-15', 2, new Set(), VIAG);
ok(gf[0].dias[0].estado === 'feito' && gf[0].plan === 1 && gf[0].feitos === 1, 'gradeForca: feito vence viagem e volta ao plano');
gf = D.gradeForca([], '2026-07-15', 2, new Set(), [{ ini: '2026-07-06', fim: '2026-07-12' }]);
ok(gf[0].plan === 0 && !gf[0].completa, 'gradeForca: semana toda em viagem → plan 0, nunca completa');

// heatmapConstancia: célula viagem só sem registro; meta ajustada
const hmv = D.heatmapConstancia(meals5('2026-07-07', 3), '2026-07-12', 1, VIAG);
ok(hmv[0].dias[0] === 'viagem' && hmv[0].dias[1] === 3, 'heatmap: viagem sem registro = célula viagem; com registro = número');
ok(D.metaSemanaRefeicoes(7) === 28 && D.metaSemanaRefeicoes(5) === 20 && D.metaSemanaRefeicoes(0) === 0, 'metaSemanaRefeicoes: 28 cheia, 20 com 2 dias fora');

// aberturaSemana: semana anterior verde com meta ajustada por viagem
const semViagemVerde = [0, 1, 2, 3].flatMap((i) => meals5(D.addDays('2026-07-09', i), 5)); // qui–dom 5/5 = 20 refeições
ab = D.aberturaSemana(semViagemVerde, '2026-07-13', [{ ini: '2026-07-06', fim: '2026-07-08' }]);
ok(ab.verdeAnterior === true, 'aberturaSemana: 20/20 com 3 dias de viagem = verde');
ab = D.aberturaSemana(semViagemVerde, '2026-07-13');
ok(ab.verdeAnterior === false, 'aberturaSemana: mesmas 20 refeições sem viagem = não-verde (meta 28)');

// resumoPeriodo: treinoPlan pula viagem (na semana 06–12/07 só o gym de sábado 11 fica cobrado)
let rpv = D.resumoPeriodo([], '2026-07-06', '2026-07-12', VIAG);
ok(rpv.treinoPlan === 0, `resumoPeriodo: viagem seg–sex não deixa treino cobrado (plan ${rpv.treinoPlan})`);

// ================================================================
// BALANÇO SEMANAL (v7.23)
// ================================================================
// semana de referência: 06/07 (seg) a 12/07 (dom). Plano dessa semana:
// gym Ter–Sáb (5) + corridas 08/07 (leve) e 09/07 (social) = 7 sessões.
const SEM = '2026-07-06';
const QUI = '2026-07-09';
const cfg = { baseline: { delivery: 4, sweet: 5, drinks: 5 }, startKey: '2026-06-01' };

const jan = D.janelaSemana(SEM, QUI);
ok(jan.ate === QUI && jan.diasCorridos === 4 && jan.diasRestantes === 3 && jan.emCurso, 'janelaSemana: quinta = 4 dias corridos, 3 restantes, em curso');
ok(D.janelaSemana(SEM, '2026-07-20').ate === '2026-07-12' && !D.janelaSemana(SEM, '2026-07-20').emCurso, 'janelaSemana: semana passada fecha no domingo');
ok(D.balancoSemana([], cfg, '2026-08-10', QUI) === null, 'balancoSemana: semana futura devolve null');

// 4 dias × 5 refeições até quinta
const refSem = [0, 1, 2, 3].flatMap((i) => meals5(D.addDays(SEM, i), 5));
let b = D.balancoSemana(refSem, cfg, SEM, QUI);
ok(b.refeicoes.feitas === 20 && b.refeicoes.metaParcial === 16 && b.refeicoes.noRitmo, 'balanço: 20 refeições até quinta ≥ meta parcial 16 → no ritmo');
ok(b.refeicoes.metaSemana === 28 && b.refeicoes.faltam === 8 && b.refeicoes.verdePossivel && !b.refeicoes.verde, 'balanço: meta da semana 28, faltam 8, verde ainda possível');
ok(b.alavanca.id === 'fechar_verde' && b.alavanca.dados.faltam === 8, 'alavanca: fechar a semana verde com 8 refeições');

// treinos: hoje (quinta) nunca conta como perdido
const treinosOk = [
  mk('workout', '2026-07-07', { kind: 'gym', done: true }),
  mk('workout', '2026-07-08', { kind: 'gym', done: true }),
  mk('workout', '2026-07-08', { kind: 'corrida', done: true }),
];
b = D.balancoSemana([...refSem, ...treinosOk], cfg, SEM, QUI);
ok(b.treinos.plan === 5 && b.treinos.feito === 3 && b.treinos.hojePendente === 2 && b.treinos.perdidos === 0,
  `balanço: quinta ainda aberta → 2 pendentes de hoje, 0 perdidos (plan ${b.treinos.plan}/feito ${b.treinos.feito}/hoje ${b.treinos.hojePendente})`);
ok(b.treinos.restantes === 1 && b.treinos.planSemana === 6, `balanço: só o Inferior B de sexta resta, 6 na semana (${b.treinos.restantes}/${b.treinos.planSemana})`);
ok(b.treinos.semFalta && b.destaques[0].id === 'treinos_sem_falta', 'destaque: sem falta em treino é a manchete');

// treino não feito em dia JÁ PASSADO vira perdido (e um done:false acidental não é "pulado")
b = D.balancoSemana([...refSem, mk('workout', '2026-07-07', { kind: 'gym', done: false })], cfg, SEM, QUI);
ok(b.treinos.perdidos === 3 && b.treinos.pulados === 0, `balanço: ter+qua sem check = 3 perdidos (${b.treinos.perdidos})`);
b = D.balancoSemana([...refSem, mk('workout', '2026-07-07', { kind: 'gym', done: false, pulado: true })], cfg, SEM, QUI);
ok(b.treinos.pulados === 1 && b.treinos.perdidos === 2, 'balanço: pulado de propósito sai dos perdidos');

// manchete NUNCA é negativa — semana com 3 treinos perdidos E deslize hoje lidera pela adesão
b = D.balancoSemana([...refSem, mk('sweet', QUI)], cfg, SEM, QUI);
ok(b.treinos.perdidos === 3 && b.destaques[0].id === 'adesao' && !b.destaques.some((d) => d.tom === 'ruim'),
  `destaques: com furo em treino e deslize hoje, a manchete cai na adesão (nunca em falha) — ${b.destaques[0].id}`);

// orçamento de deslizes (§4: −50% do baseline → 2 delivery, 2,5 doces)
b = D.balancoSemana([...refSem, mk('delivery', '2026-07-07'), mk('sweet', '2026-07-08')], cfg, SEM, QUI);
ok(b.deslizes.restaDelivery === 1 && b.deslizes.restaSweet === 1.5 && !b.deslizes.foraOrcamento, 'orçamento: 1 delivery e 1 doce ainda dentro do alvo');
b = D.balancoSemana([...refSem, ...[7, 8, 9].map((d) => mk('sweet', `2026-07-0${d}`))], cfg, SEM, QUI);
ok(b.deslizes.foraOrcamento && b.selo === 'virar', 'orçamento: 3 doces estoura o alvo de 2,5 → selo "dá pra virar"');
b = D.balancoSemana([...refSem, mk('sweet', '2026-07-08', { planejado: true })], cfg, SEM, QUI);
ok(b.deslizes.sweet === 0 && b.deslizes.planejados === 1, 'orçamento: doce planejado não é deslize (mas aparece como planejado)');

// dias limpos + never miss twice dentro da semana
b = D.balancoSemana([...refSem, mk('sweet', '2026-07-07')], cfg, SEM, QUI);
ok(b.dias.limpos === 3 && b.dias.sequencia === 2 && b.dias.recuperacoes === 1, `never miss twice: deslize na terça, qua+qui limpas → 1 recuperação (seq ${b.dias.sequencia})`);
b = D.balancoSemana([...refSem, mk('sweet', '2026-07-05')], cfg, SEM, QUI);
ok(b.dias.recuperacoes === 1, 'never miss twice: deslize no domingo anterior conta a recuperação da segunda');

// selo
b = D.balancoSemana([...refSem, ...treinosOk], cfg, SEM, QUI);
ok(b.selo === 'redonda', 'selo: no ritmo, sem perdidos e dentro do orçamento = redonda');

// COMPARATIVO MAÇÃ COM MAÇÃ: semana anterior CHEIA vs 4 dias da atual
const semAnteriorCheia = [0, 1, 2, 3, 4, 5, 6].flatMap((i) => meals5(D.addDays(SEM, -7 + i), 5)); // 35 refeições
b = D.balancoSemana([...refSem, ...semAnteriorCheia], cfg, SEM, QUI);
ok(b.comparativo.refeicoes === 0 && b.comparativo.anterior.refeicoes === 20,
  `comparativo: compara seg→qui com seg→qui (${b.comparativo.anterior.refeicoes} refeições antes, delta ${b.comparativo.refeicoes}) — nunca 4 dias contra 7`);
b = D.balancoSemana([...refSem, ...semAnteriorCheia, mk('delivery', '2026-06-30')], cfg, SEM, QUI);
ok(b.comparativo.delivery === -1 && b.destaques.some((d) => d.id === 'menos_deslizes'), 'comparativo: 1 delivery a menos que a semana passada nesta altura vira destaque');

// semana fechada não tem alavanca (não há o que mudar) e devolve a revisão de domingo
b = D.balancoSemana([...refSem, mk('review', '2026-07-12', { week: SEM, nota: 'sprint apertada', ajuste: 'Bloquear buffer' })], cfg, SEM, '2026-07-20');
ok(b.alavanca === null && !b.emCurso && b.revisao.ajuste === 'Bloquear buffer', 'semana fechada: sem alavanca, com a revisão de domingo anexada');
ok(b.refeicoes.metaSemana === 28 && b.refeicoes.faltam === 8 && !b.refeicoes.verde, 'semana fechada: meta cheia, sem verde (20/28)');

// verde impossível → alvo alternativo em vez de derrota
b = D.balancoSemana(meals5('2026-07-06', 1), cfg, SEM, '2026-07-11'); // sábado, 1 refeição na semana
ok(!b.refeicoes.verdePossivel && b.alavanca.id === 'alvo_alternativo', 'verde fora de alcance no sábado → alavanca vira alvo alternativo');

// viagem desconta a meta e não conta dia limpo/deslize
const VIAGEM_SEM = [{ ini: '2026-07-06', fim: '2026-07-08' }];
b = D.balancoSemana(refSem.filter((e) => e.date === QUI), cfg, SEM, QUI, { viagens: VIAGEM_SEM });
ok(b.refeicoes.cobrados === 1 && b.refeicoes.metaParcial === 4 && b.diasViagem === 3, `viagem: 3 dias sem registro saem da cobrança (cobrados ${b.refeicoes.cobrados})`);
ok(b.treinos.plan === 2, `viagem: só o plano de quinta é cobrado (plan ${b.treinos.plan})`);

// risco à frente: dia vulnerável que ainda VEM na semana (guarda de 5 deslizes em 90d)
const historicoSextas = ['2026-05-08', '2026-05-15', '2026-05-22', '2026-05-29', '2026-06-05', '2026-06-12'].map((d) => mk('delivery', d));
b = D.balancoSemana([...refSem, ...historicoSextas], cfg, SEM, QUI);
ok(b.risco && b.risco.dow === 4 && b.risco.date === '2026-07-10', `risco: sexta é o dia vulnerável e ainda está por vir (${b.risco?.date})`);
b = D.balancoSemana([...refSem, ...historicoSextas], cfg, SEM, '2026-07-11');
ok(b.risco === null, 'risco: passada a sexta, não há mais o que pré-decidir nesta semana');

// histórico de semanas: da mais recente pra trás, limitado pelo startKey
const hist = D.semanasComBalanco(refSem, { ...cfg, startKey: '2026-06-22' }, QUI, 12);
ok(hist.length === 3 && hist[0].ini === SEM && hist[2].ini === '2026-06-22', `histórico: 3 semanas desde 22/06, atual primeiro (${hist.length})`);
ok(D.semanasComBalanco(refSem, cfg, QUI, 2).length === 2, 'histórico: limite respeitado');

// academia (v8.0): fases por DATA e dia da semana — joelho pós-infiltração, adaptação e descargas
const gd = (k) => D.gymDoDia(k);
ok(gd('2026-12-23').fase === 'Joelho — pós-infiltração', 'academia: 23/12 (qua) é a perna do joelho pós-infiltração');
ok(gd('2026-12-23').exercicios[0][0].startsWith('Abdução'), 'academia: na fase do joelho o glúteo médio vem primeiro');
ok(!gd('2026-12-30').exercicios.some((e) => /Leg press|Búlgaro|extensora/i.test(e[0])), 'academia: fase do joelho sem leg press, búlgaro nem extensora');
ok(gd('2026-12-29').fase === 'adaptação' && gd('2026-12-29').exercicios.every((e) => e[1].startsWith('2 ×')), 'academia: superior da semana de 28/12 é adaptação com 2 séries');
ok(gd('2027-01-06').fase === 'adaptação' && gd('2027-01-06').exercicios[0][1] === '2 × 6-8', 'academia: janeiro começa leve (2 séries)');
ok(gd('2027-01-19').fase === null && gd('2027-01-19').exercicios[0][1] === '4 × 6-8', 'academia: a partir de 18/01 o Superior A é o cheio');
ok(gd('2027-02-10').fase === 'descarga' && gd('2027-04-06').fase === 'descarga', 'academia: descarga no Carnaval e em 05/04');
ok(D.treinoDoDia('2027-02-10').gym === 'Inferior A · descarga', 'academia: o card do dia leva o nome da fase');
ok(D.treinoDoDia('2027-01-20').gym === 'Inferior A — força + joelho', 'academia: fora de fase, o nome do dia');
ok(gd('2027-01-19').exercicios.some((e) => e[0] === 'Rosca direta') && gd('2027-01-19').exercicios.some((e) => e[0] === 'Tríceps testa'), 'academia: bíceps e tríceps em exercícios separados');
ok(D.treinoDoDia('2027-01-09').gym === null && D.treinoDoDia('2027-01-04').gym === null, 'academia: sábado e segunda sem academia');

// ciclo (v8.0): bloco, semana e próximo teste
let bc = D.blocoDoCiclo('2027-01-07');
ok(bc.nome === 'Base aeróbica' && bc.semana === 1 && bc.semanas === 10 && bc.checkpoint.date === '2027-03-10', `ciclo: 07/01 = base, semana 1 de 10, teste em 10/03 (${bc.nome} ${bc.semana}/${bc.semanas})`);
bc = D.blocoDoCiclo('2027-05-12');
ok(bc.nome === 'Específico 5–10 km' && bc.semana === 1 && bc.checkpoint.date === '2027-06-16', 'ciclo: 12/05 = específico, próximo teste 16/06');
ok(D.blocoDoCiclo('2026-12-23').nome === 'Retorno' && D.blocoDoCiclo('2026-12-23').pct === 0, 'ciclo: antes do início = retorno, 0%');
ok(D.blocoDoCiclo('2027-09-01').checkpoint === null && D.blocoDoCiclo('2027-09-01').pct === 100, 'ciclo: depois do fim = 100%, sem checkpoint');
ok(D.fase('2026-12-23') === 'manutencao', 'dieta: depois da prova de 2026 volta à manutenção (não fica em "prova")');
// regra dos 10%: nenhum longão do plano passa 10% do maior dos 30 dias anteriores
{
  const C = CORRIDAS.filter(([d]) => d >= '2027-01-11');
  const km = (n) => +((n.match(/(\d+(?:,\d)?) km/) || [])[1] || '0').replace(',', '.');
  const ruins = C.filter(([d, t, n]) => t === 'longo' && km(n) > 1.1 * Math.max(...CORRIDAS.filter(([x]) => x < d && x >= D.addDays(d, -30)).map(([, , m]) => km(m))) + 1e-9);
  ok(ruins.length === 0, `regra dos 10%: nenhum longão acima (${ruins.map((x) => x[0]).join(', ')})`);
}

// promessa (v7.39): 13 semanas sem doce, Natal liberado, deslize recomeça
{
  const P = (ev, hoje) => D.estadoPromessa(ev, hoje);
  const ts = (k, h = 15) => D.parseKey(k).getTime() + h * 3600000;
  let p = P([], '2026-11-06');
  ok(p.fase === 'ativa' && p.dia === 12 && p.faltam === 79 && p.semanaAtual === 2, `promessa: 06/11 é o dia 12, faltam 79 (${p.dia}/${p.faltam})`);
  ok(p.fim === '2027-01-24' && p.dias.length === 91 && p.natal === 2, 'promessa: fim 24/01, 91 células, 2 de Natal');
  ok(p.dias[11].estado === 'hoje' && p.dias[10].estado === 'limpo' && p.dias[12].estado === 'futuro', 'promessa: grade marca limpo/hoje/futuro');
  ok(P([], '2026-10-25').fase === 'inativa', 'promessa: antes do início fica inativa');
  ok(P([{ type: 'sweet', date: '2026-10-25', ts: ts('2026-10-25') }], '2026-11-06').dia === 12, 'promessa: o doce de 25/10 é anterior e não conta');
  const natal = [{ type: 'sweet', date: '2026-12-24', ts: ts('2026-12-24') }, { type: 'sweet', date: '2026-12-25', ts: ts('2026-12-25') }];
  p = P(natal, '2026-12-26');
  ok(p.fase === 'ativa' && p.ini === '2026-10-26' && p.tentativas.length === 0, 'promessa: doce no Natal não recomeça');
  const desl = [{ type: 'sweet', date: '2026-11-10', ts: ts('2026-11-10') }];
  p = P(desl, '2026-11-10');
  ok(p.fase === 'recomeca_amanha' && p.ini === '2026-11-11' && p.faltam === 91, 'promessa: no dia do deslize, recomeça amanhã');
  p = P(desl, '2026-11-12');
  ok(p.fase === 'ativa' && p.ini === '2026-11-11' && p.fim === '2027-02-09' && p.dia === 2, `promessa: deslize em 10/11 → 11/11 a 09/02 (${p.fim})`);
  ok(p.tentativas.length === 1 && p.tentativas[0].dias === 15, 'promessa: a tentativa anterior fica guardada com 15 dias');
  ok(p.desdeTs === ts('2026-11-10'), 'promessa: contador ao vivo parte do deslize');
  ok(P([{ type: 'sweet', date: '2026-11-10', ts: ts('2026-11-10'), planejado: true }], '2026-11-12').ini === '2026-11-11', 'promessa: doce PLANEJADO também recomeça');
  ok(P([{ type: 'sos', kind: 'doce', outcome: 'gave_in', date: '2026-11-10', ts: ts('2026-11-10') }], '2026-11-12').ini === '2026-11-11', 'promessa: SOS cedido recomeça');
  ok(P([{ type: 'sos', kind: 'doce', outcome: 'surfed', date: '2026-11-10', ts: ts('2026-11-10') }], '2026-11-12').ini === '2026-10-26', 'promessa: onda surfada não recomeça');
  const dois = [{ type: 'sweet', date: '2026-11-10', ts: ts('2026-11-10', 12) }, { type: 'sweet', date: '2026-11-10', ts: ts('2026-11-10', 20) }];
  p = P(dois, '2026-11-12');
  ok(p.tentativas.length === 1 && p.desdeTs === ts('2026-11-10', 20), 'promessa: dois doces no mesmo dia = um recomeço, contador do último');
  ok(P([], '2027-01-24').fase === 'ativa' && P([], '2027-01-24').dia === 91, 'promessa: 24/01 é o dia 91');
  p = P([{ type: 'sweet', date: '2027-01-25', ts: ts('2027-01-25') }], '2027-01-25');
  ok(p.fase === 'cumprida' && p.desbloqueados.length === 11, 'promessa: 25/01 cumprida, doce depois do fim não desfaz');
  ok(P([], '2027-01-27').fase === 'cumprida' && P([], '2027-01-28').fase === 'inativa', 'promessa: celebra 3 dias e sai da Hoje');
  p = P([], '2026-11-06');
  ok(p.desbloqueados.length === 4 && p.proximoBeneficio.dia === 14 && p.proximoBeneficio.emDias === 2, 'promessa: no dia 12, 4 benefícios e o próximo em 2d');
}

// ---- v9: personal trainer ----
{
  const f = D.parseFaixa('4 × 6-8');
  ok(f.series === 4 && f.min === 6 && f.max === 8 && !f.porTempo, 'parseFaixa 4 × 6-8');
  ok(D.parseFaixa('3 × 20-30 s/lado').porTempo, 'parseFaixa por tempo');
  ok(D.parseFaixa('2 × 10/perna').max === 10, 'parseFaixa sem intervalo');
  ok(D.ehPulado([{ reps: 0, kg: 0, s: 40 }, { reps: 0, kg: null, s: 30 }]), 'pulado: 0×0 mesmo com 40 s (não é por tempo)');
  ok(!D.ehPulado([{ reps: 0, kg: null, s: 30 }], true), 'prancha de 30 s não é pulada');
  ok(!D.ehPulado([{ reps: 10, kg: 0, s: 30 }]), 'peso do corpo com reps não é pulado');
  const an = [
    { date: '2026-12-23', sessao: { exercicios: [{ nome: 'LEG_PRESS', series: [{ reps: 0, kg: 0, s: 50 }] }, { nome: 'STANDING_CALF_RAISE', series: [{ reps: 12, kg: 52.5, s: 30 }, { reps: 12, kg: 46, s: 30 }] }, { nome: 'STANDING_CALF_RAISE', series: [{ reps: 10, kg: 10, s: 30 }] }] } },
    { date: '2026-12-16', sessao: { exercicios: [{ nome: 'LEG_PRESS', series: [{ reps: 8, kg: 100, s: 40 }, { reps: 7, kg: 100, s: 40 }] }] } },
  ];
  const lp = D.ultimaCarga(an, ['LEG_PRESS'], '2026-12-30');
  ok(lp.date === '2026-12-16' && lp.kg === 100 && lp.puladoNaUltima === '2026-12-23', 'ultimaCarga pula a sessão em que foi pulado e avisa');
  ok(D.ultimaCarga(an, ['STANDING_CALF_RAISE'], '2026-12-30').kg === 52.5, 'ultimaCarga: carga topo');
  ok(D.ultimaCarga(an, ['STANDING_CALF_RAISE'], '2026-12-30', { ocorrencia: 1 }).kg === 10, 'ultimaCarga: 2ª ocorrência do mesmo nome');
  ok(D.ultimaCarga(an, ['LEG_PRESS'], '2026-12-16') === null, 'ultimaCarga só olha antes da data');
  const sub = D.sugestaoCarga({ kg: 40, reps: [8, 8, 8] }, D.parseFaixa('3 × 6-8'));
  ok(sub.acao === 'subir' && sub.kg === 42.5 && sub.reps === 6, 'sugestão: topo em todas → +2,5 kg');
  ok(D.sugestaoCarga({ kg: 40, reps: [8, 7, 6] }, D.parseFaixa('3 × 6-8')).acao === 'reps', 'sugestão: dentro da faixa → +1 rep');
  ok(D.sugestaoCarga({ kg: 8, reps: [15, 15] }, D.parseFaixa('2 × 12-15')).kg === 9, 'sugestão: halter leve sobe 1 kg');
  ok(D.sugestaoCarga({ kg: 40, reps: [8, 8] }, D.parseFaixa('3 × 6-8'), { segurar: true }).acao === 'manter', 'sugestão: semana leve segura a carga');
  ok(D.sugestaoCarga({ kg: null, reps: [] }, D.parseFaixa('3 × 6-8')) === null, 'sugestão: sem carga, sem palpite');
  const ev = [
    { type: 'gym_set', date: '2027-01-06', idx: 0, n: 0, done: true },
    { type: 'gym_set', date: '2027-01-06', idx: 0, n: 1, done: true },
    { type: 'gym_set', date: '2027-01-06', idx: 0, n: 1, done: false },
    { type: 'gym_troca', date: '2027-01-06', idx: 2, para: 'step_up' },
  ];
  const sa = D.sessaoApp(ev, '2027-01-06');
  ok(sa.feitas(0) === 1 && sa.total === 1 && sa.iniciada && sa.trocas.get(2) === 'step_up', 'sessaoApp: último vence + trocas');
  const evx = [{ type: 'extra', date: '2027-01-08', tipo: 'natacao', min: 35, activityId: 9 }];
  ok(D.extrasDoPeriodo(evx, '2027-01-04', '2027-01-10').length === 1, 'extras da semana');
  const gx = [{ date: '2027-01-08', activityId: 9, tipo: 'natacao' }, { date: '2027-01-09', activityId: 10, tipo: 'pilates' }];
  ok(D.extraPendente(evx, gx, '2027-01-10').activityId === 10, 'extra pendente ignora o já confirmado');
  ok(D.extraPendente(evx, gx, '2027-01-10', { 10: true }) === null, 'extra pendente respeita o dispensado');
  ok(D.extraPendente(evx, gx, '2027-01-20') === null, 'extra pendente só olha 3 dias');
}

// ---- v9: catálogo de exercícios fecha com o plano e com as figuras ----
{
  const nomesPlano = [...Object.values(GYM_TREINOS).flat(), ...GYM_FASES.flatMap((f) => f[5] || [])].map((x) => x[0]);
  const semCatalogo = nomesPlano.filter((n) => !exercicioDoPlano(n));
  ok(semCatalogo.length === 0, `todo exercício do plano tem catálogo (${semCatalogo.join(', ') || 'ok'})`);
  ok(exercicioDoPlano('Panturrilha em pé, pesada').id === 'panturrilha_pe' && exercicioDoPlano('Panturrilha sentado (sóleo)').id === 'panturrilha_sentado', 'alias mais específico vence');
  ok(exercicioDoPlano('Elevação lateral na polia').id === 'elevacao_lateral_polia' && exercicioDoPlano('Elevação pélvica leve').id === 'elevacao_pelvica', 'elevação lateral ≠ pélvica');
  const semPose = EXERCICIOS.filter((e) => !POSES[e.pose]).map((e) => e.id);
  ok(semPose.length === 0, `todo exercício tem figura (${semPose.join(', ') || 'ok'})`);
  const subsQuebrados = EXERCICIOS.flatMap((e) => (e.subs || []).filter(([id]) => !POR_ID[id]).map(([id]) => `${e.id}→${id}`));
  ok(subsQuebrados.length === 0, `substitutos existem (${subsQuebrados.join(', ') || 'ok'})`);
  ok(EXERCICIOS.every((e) => e.passos?.length >= 2 && e.prim?.length), 'todo exercício tem passo a passo e músculo principal');
}

// ---- v10: figuras animadas — nada de articulação dobrando ao contrário (ele pegou um cotovelo "quebrado") ----
{
  const ruins = [], esticados = [], semCiclo = [];
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  for (const [id, P] of Object.entries(POSES)) {
    if (!(P.poses?.length >= 2) || !P.ciclo?.length || !P.ciclo.every((c) => P.poses[c.para] && c.s > 0)) { semCiclo.push(id); continue; }
    for (const erro of [false, true]) {
      const poses = posesDe(P, erro), T = duracao(P);
      for (let i = 0; i <= 120; i++) {
        const { pose } = estado(P, poses, (i / 120) * T);
        if (pose.ombroE) continue; // vista de frente: articulações desenhadas à mão
        const { J, K } = juntas(P, pose);
        for (const [nome, X] of [['perto', J], ['longe', K]]) {
          if (!flexaoOk(X.quadril, X.joelho, X.tornozelo, 1)) ruins.push(`${id}${erro ? '(erro)' : ''} joelho ${nome} t=${i}`);
          if (!flexaoOk(X.ombro, X.cotovelo, X.punho, -1)) ruins.push(`${id}${erro ? '(erro)' : ''} cotovelo ${nome} t=${i}`);
          if (Math.abs(dist(X.quadril, X.joelho) - OSSO.coxa) > 0.5 || Math.abs(dist(X.joelho, X.tornozelo) - OSSO.canela) > 0.5) esticados.push(`${id} perna ${nome}`);
        }
      }
    }
  }
  ok(semCiclo.length === 0, `toda figura tem ≥2 poses e ciclo válido (${semCiclo.join(', ') || 'ok'})`);
  ok(ruins.length === 0, `nenhum joelho/cotovelo dobra para o lado errado (${[...new Set(ruins.map((r) => r.replace(/ t=\d+/, '')))].join(', ') || 'ok'})`);
  ok(esticados.length === 0, `ossos da perna não esticam (${[...new Set(esticados)].join(', ') || 'ok'})`);
}

// ---- v9.2: relógio juntou dois exercícios de mesmo nome ----
{
  const an = [{ date: '2026-12-23', sessao: { exercicios: [{ nome: 'STANDING_CALF_RAISE', series: [{ reps: 12, kg: 52.5 }, { reps: 12, kg: 46 }, { reps: 12, kg: 46 }, { reps: 10, kg: 10 }, { reps: 10, kg: 10 }] }] } }];
  const a = D.ultimaCarga(an, ['STANDING_CALF_RAISE'], '2026-12-24', { ocorrencia: 0, nSeries: 3, garminRepete: true });
  const b = D.ultimaCarga(an, ['STANDING_CALF_RAISE'], '2026-12-24', { ocorrencia: 1, seriesAntes: 3, nSeries: 2, garminRepete: true });
  ok(a.reps.join() === '12,12,12' && a.kg === 52.5, 'séries juntadas: 1º exercício fica com as 3 primeiras');
  ok(b.reps.join() === '10,10' && b.kg === 10, 'séries juntadas: 2º exercício fica com as 2 últimas');
}

// ---- v9.4: outra academia ----
{
  const ev = [{ type: 'gym_local', date: '2026-12-24', outra: true }, { type: 'gym_local', date: '2026-12-20', outra: true }, { type: 'gym_local', date: '2026-12-20', outra: false }];
  const s = D.datasOutraAcademia(ev, [{ date: '2026-12-10', outraAcademia: true }, { date: '2026-12-20', outraAcademia: true }]);
  ok(s.has('2026-12-24') && s.has('2026-12-10') && !s.has('2026-12-20'), 'outra academia: app vence o relógio, último vence');
}

// ---- v9.1: sessão registrada no app ----
{
  const ev = [
    { type: 'gym_set', date: '2027-01-06', idx: 0, n: 0, done: true, g: 'LEG_PRESS', kg: 100, reps: 8 },
    { type: 'gym_set', date: '2027-01-06', idx: 0, n: 1, done: true, g: 'LEG_PRESS', kg: 100, reps: 7 },
    { type: 'gym_set', date: '2027-01-06', idx: 1, n: 0, done: true, g: 'APP_ponte_gluteo', kg: 20, reps: 12 },
    { type: 'gym_set', date: '2027-01-06', idx: 1, n: 0, done: false, g: 'APP_ponte_gluteo' },
    { type: 'gym_set', date: '2027-01-08', idx: 0, n: 0, done: true, g: 'LEG_PRESS', kg: 90, reps: 8 },
  ];
  const ss = D.sessoesDoApp(ev, new Set(['2027-01-08']));
  ok(ss.length === 1 && ss[0].date === '2027-01-06', 'sessoesDoApp: data com Garmin fica fora');
  ok(ss[0].sessao.exercicios.length === 1 && ss[0].sessao.exercicios[0].series.length === 2, 'sessoesDoApp: série desmarcada sai, exercício vazio some');
  const u = D.ultimaCarga(ss, ['LEG_PRESS'], '2027-01-13');
  ok(u.kg === 100 && u.reps.join() === '8,7', 'ultimaCarga lê a sessão registrada no app');
}

// ---- v9.10: treino de outro dia (sexta 25/12 feriado → sábado 26/12) ----
{
  const SEX = '2026-12-25', SAB = '2026-12-26';
  ok(D.treinoDoDia(SEX).gym && !D.treinoDoDia(SAB).gym, 'premissa: sexta tem academia, sábado não');
  ok(D.gymParaTrazer([], SAB) === SEX, 'sábado oferece trazer o treino de sexta');
  const rem = [{ type: 'gym_remarcado', date: SAB, de: SEX, ts: 1 }];
  ok(D.gymRemarcado(rem, SAB) === SEX && D.planoGym(rem, SAB) === SEX, 'trazido: sábado usa o plano de sexta');
  ok(D.dataRealGym(rem, SEX) === SAB, 'sexta sabe que vai ser feita no sábado');
  ok(D.gymParaTrazer(rem, SAB) === null, 'com treino trazido, não oferece outro');
  ok(D.gymParaTrazer(rem, '2026-12-27') !== SEX, 'domingo não oferece de novo a sexta já trazida');
  ok(D.gymParaTrazer([], SAB, new Set([SEX])) !== SEX, 'sexta com sessão no relógio não é oferecida (é para confirmar)');
  ok(D.gymParaTrazer([], '2026-12-28') === null, 'segunda não oferece treino da semana anterior');
  const desfeito = [...rem, { type: 'gym_remarcado', date: SAB, de: null, ts: 2 }];
  ok(D.gymRemarcado(desfeito, SAB) === null && D.planoGym(desfeito, SAB) === SAB && D.dataRealGym(desfeito, SEX) === SEX, 'desfazer volta ao normal');
  const vinc = [{ type: 'workout', date: SEX, kind: 'gym', done: true, origemData: SAB }];
  ok(D.planoGym(vinc, SAB) === SEX && D.dataRealGym(vinc, SEX) === SAB, 'vinculado depois pelo Garmin também vale');
  ok(D.gymParaTrazer(vinc, SAB) === null || D.gymParaTrazer(vinc, SAB) !== SEX, 'sexta feita não é oferecida');
  ok(D.gymParaTrazer([{ type: 'workout', date: SEX, kind: 'gym', done: false, pulado: true }], SAB) !== SEX, 'sexta pulada não é oferecida');
  ok(D.gymDoDia(D.planoGym(rem, SAB)).exercicios.length > 0, 'lista do dia trazido não é vazia');
  // "última vez": sessão de sábado que valeu como sexta conta como sexta
  const sess = (date, kg, planoDe) => ({ date, ...(planoDe ? { planoDe } : {}), sessao: { exercicios: [{ nome: 'LEG_CURL', series: [{ reps: 10, kg }] }] } });
  const u = D.ultimaCarga([sess('2026-12-31', 20), sess(SAB, 35, SEX)], ['LEG_CURL'], '2027-01-01', { preferirDow: 5 });
  ok(u.kg === 35, 'ultimaCarga prefere a sessão que valeu como sexta');
}

console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTODOS OS TESTES PASSARAM');
process.exit(falhas ? 1 : 0);
