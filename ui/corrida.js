// Rotina v9 — aba Corrida: o plano da semana, a regra dos 10%, análises e gráficos.
import * as D from '../derive.js';
import * as S from '../store.js';
import { CORRIDAS, CORRIDA_GUIA, CHECKPOINTS, CICLO } from '../data.js';
import { el, esc, fmtData, hojeKey, snackbar, abrirSheet, fecharSheet, IC, DIA_CURTO, num, ctx, viagensCfg, MESES } from './base.js';
import { dados, analisesDoDia, climaProximaJanela, blocoAnalise, acoesDiaSemCheck, dispararAnalise, patGarmin, estado, carregarAnalises } from './garmin.js';
import { graficoTendencia, graficoBarras, fmtPace } from './graficos.js';

export const TIPO_NOME = { prova: 'Prova', longo: 'Longão', tiros: 'Tiros', tempo: 'Limiar', social: 'Social', leve: 'Fácil' };
export const kmDoNome = (nome) => { const m = String(nome).match(/(\d+(?:[.,]\d+)?)\s*km/i); return m ? Number(m[1].replace(',', '.')) : null; };
// título curto: "LONGÃO 5,5 km fácil — FC até 152…" → "Longão 5,5 km"
export function tituloCorrida(c) {
  const km = kmDoNome(c.nome);
  if (!c.nome || ['longo', 'leve', 'social'].includes(c.tipo)) return `${TIPO_NOME[c.tipo] || 'Corrida'}${km ? ` ${num(km)} km` : ''}`;
  // qualidade, teste e prova: a primeira parte do nome do plano, em caixa normal ("Tiros 6 × 800 m no ritmo de 5 km")
  const p = c.nome.split(' — ')[0].toLowerCase();
  return p.charAt(0).toUpperCase() + p.slice(1);
}
const detalheNome = (nome) => { const i = nome.indexOf(' — '); return i > 0 ? nome.slice(i + 3) : ''; };

// regra dos 10% (Frandsen 2025): nenhuma corrida mais de 10% acima da maior dos últimos 30 dias
export function regra10(key) {
  const ult = (dados.historico?.corridas || []).filter((c) => c.date > D.addDays(key, -30) && c.date <= key && (c.distanciaKm || 0) > 0);
  if (!ult.length) return null;
  const maior = ult.reduce((a, b) => (b.distanciaKm > a.distanciaKm ? b : a));
  return { maior: maior.distanciaKm, data: maior.date, teto: Math.round(maior.distanciaKm * 1.1 * 10) / 10, ate: D.addDays(maior.date, 30) };
}

export function marcarCorrida(date, feito) {
  const e = S.addEvent({ type: 'workout', date, kind: 'corrida', done: !feito });
  if (!feito) snackbar('Corrida marcada.', () => S.removeEvent(e.id));
}

export function sheetCheckpoint(cp) {
  abrirSheet(el(`<div><h3>${esc(cp.titulo)}</h3><p class="sub">${esc(cp.porque)}</p>
    <ol class="passos-cp">${cp.passos.map(([, t, d]) => `<li><b>${esc(t)}</b><span>${esc(d)}</span></li>`).join('')}</ol>
    <p class="sub">${esc(cp.rodape || `A análise chega sozinha e ${cp.define} se recalibram a partir do resultado.`)}</p></div>`), { classe: 'alta' });
}

// "como fazer" de cada corrida: objetivo, passo a passo, alvos e dicas — montado do tipo + do nome
// do plano (sem inventar número: ritmos vêm do CORRIDA_GUIA, que recalibra depois de cada teste)
export function comoCorrer(c, date) {
  const g = CORRIDA_GUIA[c.tipo] || {};
  const n = c.nome || '';
  const km = kmDoNome(n);
  const cp = CHECKPOINTS.find((x) => x.date === date);
  const deload = /DELOAD/i.test(n);
  const educ = /educativ/i.test(n);
  const blocos = n.split(' — ')[0];
  const paceZ2 = dados.historico?.tendencias?.paceZ2Atual; // "7:05"
  const seg = paceZ2 ? (([m, s]) => m * 60 + s)(paceZ2.split(':').map(Number)) : null;
  const facil = ['longo', 'leve', 'social'].includes(c.tipo);
  const duracao = facil && km && seg ? `~${Math.round((km * seg) / 60 / 5) * 5} min no seu ritmo de Z2 atual (${paceZ2}/km)` : null;
  const OBJ = {
    longo: 'Construir a base aeróbica: coração, mitocôndrias e tendões se adaptam ao volume. É o treino mais importante da semana — e o que mais lesiona se passar do ponto.',
    leve: 'Somar volume fácil sem cansar: o corpo se adapta no descanso, e corrida leve é quase descanso ativo.',
    social: 'Correr com o grupo sem virar prova. O ganho vem da constância; acelerar com o grupo transforma treino fácil em treino duro sem você ter planejado.',
    tempo: 'Subir o limiar: o ritmo que você aguenta por muito tempo sem "estourar". É o treino que mais move o tempo dos 10 km.',
    tiros: 'Velocidade e economia de corrida: ensinar o corpo a correr mais rápido com menos esforço. Pouco volume, qualidade alta.',
    prova: 'O dia de mostrar o trabalho. Larga controlado; a prova se ganha na segunda metade.',
  };
  const passos = [];
  if (facil) {
    passos.push(['Aquecimento', '5 min andando rápido ou trotando bem devagar. Nos primeiros 10 min a FC sobe sozinha — deixa assentar.']);
    passos.push(['Parte principal', `${km ? `${num(km)} km` : 'O treino'} com FC até 152 (Z2). Tem que dar para conversar em frases inteiras. Subiu a FC? Diminui o ritmo ou anda 1 min — é o certo, não é falha.`]);
    if (educ) passos.push(['Educativos', '4 × 20 s acelerando solto até uns 90% (não é sprint), voltando andando 1 min entre eles. Ensinam a passada rápida sem cansar.']);
    passos.push(['Final', '3–5 min andando. Alongue panturrilha e posterior de leve.']);
  } else if (c.tipo === 'tempo' || c.tipo === 'tiros') {
    passos.push(['Aquecimento', '15 min fácil + 4 acelerações de 20 s. Inegociável: treino de qualidade sem aquecer é o caminho mais curto para lesão.']);
    passos.push(['Parte principal', `${blocos}. ${c.tipo === 'tiros' ? 'Mande pelo ritmo (o relógio mostra), não pela FC — ela atrasa nos tiros curtos.' : 'Ritmo de limiar: só dá para falar frases curtas.'} Recuperação sempre trotando, nunca parado.`]);
    passos.push(['Desaquecimento', '10 min bem fácil. Ajuda a FC baixar e a recuperar para amanhã.']);
  } else if (c.tipo === 'prova') {
    passos.push(['Véspera', 'Jantar com carboidrato, dormir cedo, roupa e número separados.']);
    passos.push(['Aquecimento', '10–15 min fácil + 4 acelerações, terminando uns 10 min antes da largada.']);
    passos.push(['Prova', g.sensacao ? `${g.sensacao}. ${g.fc || ''}` : 'Controlado no início, aperta no fim.']);
  }
  const dicas = [];
  if (facil) dicas.push('Cadência de 165–170 passos por minuto: passos curtos e rápidos tiram carga do joelho (Heiderscheit, 2011).');
  if (c.tipo === 'longo') dicas.push('Regra dos 10%: nunca mais que 10% acima da maior corrida dos últimos 30 dias. Semana furou? A escada para, não se repõe.');
  if (c.tipo === 'social') dicas.push('Se o grupo acelerar, deixa ir. Corrida social é para ser fácil de verdade.');
  if (c.tipo === 'tiros') dicas.push('Primeiro tiro é o mais fácil de errar: comece no ritmo, não acima dele. O último tem que sair tão bom quanto o primeiro.');
  if (c.tipo === 'tempo') dicas.push('Limiar parece fácil no começo e pesa no fim de cada bloco — é assim mesmo. Se no último bloco não segurar o ritmo, está rápido demais.');
  if (deload) dicas.push('Semana de descarga: menos volume de propósito. É aqui que o corpo absorve as semanas anteriores.');
  if (/TESTE/i.test(n)) dicas.push('Teste não é para morrer: é para medir. O resultado recalibra os ritmos dos próximos treinos.');
  dicas.push('Joelho esquerdo é o porteiro: dor acima de 3/10 → para e anda. E a manhã seguinte não pode estar pior.');
  dicas.push('Calor ou subida fazem a FC subir: o ritmo é consequência, a FC manda.');
  return { objetivo: deload ? `${OBJ[c.tipo] || ''} Semana de descarga: mais leve de propósito.` : OBJ[c.tipo], passos, dicas, duracao, g, cp };
}

export function sheetCorridaDetalhe(date, c) {
  const st = S.getState();
  const feito = !!D.workoutsDoDia(st.events, date).corrida;
  const box = el(`<div class="corrida-det"><p class="k">${DIA_CURTO[D.parseKey(date).getDay()]} · ${fmtData(date)}${c ? ` · ${TIPO_NOME[c.tipo] || ''}` : ''}</p>
    <h3>${c ? esc(tituloCorrida(c)) : 'Corrida extra'}</h3>
    ${c && detalheNome(c.nome) ? `<p class="sub">${esc(detalheNome(c.nome))}</p>` : ''}<div id="parecer"></div><div id="corpo"></div><div id="acoes"></div></div>`);
  if (c) {
    const m = comoCorrer(c, date);
    box.querySelector('#corpo').append(el(`<div>
      ${m.objetivo ? `<p class="nota"><b>Para que serve:</b> ${esc(m.objetivo)}</p>` : ''}
      <div class="guia trio"><div><span>Ritmo</span><b>${esc(m.cp?.alvo || (/sem pace/.test(m.g.pace || '') ? 'pela FC' : m.g.pace) || '—')}</b></div>
        <div><span>FC</span><b>${esc(m.g.fc || '—')}</b></div><div><span>Sensação</span><b>${esc(m.g.sensacao || '—')}</b></div></div>
      ${m.duracao ? `<p class="sub">${IC.relogio} ${esc(m.duracao)}</p>` : ''}
      ${m.passos.length ? `<p class="k">Como fazer</p><ol class="passos-cp">${m.passos.map(([t, d]) => `<li><b>${esc(t)}</b><span>${esc(d)}</span></li>`).join('')}</ol>` : ''}
      <p class="k">Dicas</p><ul class="erros">${m.dicas.map((d) => `<li>${esc(d)}</li>`).join('')}</ul>
    </div>`));
    if (m.cp) { const b = el('<button class="btn sec largo">Plano completo do teste</button>'); b.onclick = () => sheetCheckpoint(m.cp); box.querySelector('#acoes').append(b); }
  }
  if (date <= hojeKey() && c) {
    const b = el(`<button class="btn ${feito ? 'sec' : 'pri'} largo">${IC.check}${feito ? 'Feita — desmarcar' : 'Marcar como feita'}</button>`);
    b.onclick = () => { marcarCorrida(date, feito); fecharSheet(); };
    box.querySelector('#acoes').append(b, acoesDiaSemCheck(st, 'corrida', date));
  }
  const pareceres = analisesDoDia(D.origemAtividade(st.events, date, 'corrida'));
  for (const a of pareceres) box.querySelector('#parecer').append(blocoAnalise(a));
  if (pareceres.length) {
    // v10.2: com parecer pronto, o plano da corrida fica recolhido para o parecer aparecer sem rolar
    const corpo = box.querySelector('#corpo');
    if (corpo.children.length) {
      const det = el('<details class="colapsa"><summary><span>O plano desta corrida</span><small class="ao-fechar">toque para ver</small><small class="ao-abrir">toque para recolher</small></summary></details>');
      det.append(...corpo.childNodes);
      corpo.append(det);
    }
  }
  abrirSheet(box, { classe: 'alta' });
}

function subabas(root, atual, itens, onTroca) {
  const t = el(`<div class="subabas" role="tablist">${itens.map(([v, r]) => `<button role="tab" aria-selected="${v === atual}" data-v="${v}">${r}</button>`).join('')}</div>`);
  t.querySelectorAll('button').forEach((b) => { b.onclick = () => onTroca(b.dataset.v); });
  root.append(t);
}
export { subabas };

export function renderCorrida(root) {
  carregarAnalises();
  root.append(el('<header class="pagina-topo"><h1>Corrida</h1></header>'));
  subabas(root, ctx.sub.corrida, [['plano', 'Plano'], ['analises', 'Análises'], ['graficos', 'Gráficos']], (v) => { ctx.sub.corrida = v; ctx.render(); });
  if (ctx.sub.corrida === 'analises') return renderAnalises(root);
  if (ctx.sub.corrida === 'graficos') return renderGraficos(root);
  renderPlano(root);
}

function renderPlano(root) {
  const st = S.getState();
  const key = hojeKey();
  const prox = CORRIDAS.find(([d]) => d >= key);
  if (prox) {
    const [data, tipo, nome] = prox;
    const c = { tipo, nome };
    const g = CORRIDA_GUIA[tipo] || {};
    const feito = !!D.workoutsDoDia(st.events, data).corrida;
    const cli = data === key ? climaProximaJanela(key) : null;
    const quando = data === key ? 'Hoje' : data === D.addDays(key, 1) ? 'Amanhã' : `${DIA_CURTO[D.parseKey(data).getDay()]} ${fmtData(data)}`;
    const card = el(`<div class="card hero">
      <p class="k acento">${quando}${cli ? ` · ${cli.rotulo} · ${cli.temp}°${(cli.chuvaPct ?? 0) >= 50 ? ' · chuva' : ''}` : ''}</p>
      <h2>${esc(tituloCorrida(c))}</h2>
      ${detalheNome(nome) ? `<p class="sub">${esc(detalheNome(nome))}</p>` : ''}
      <div class="guia trio"><div><span>Ritmo</span><b>${esc(/sem pace/.test(g.pace || '') ? 'pela FC' : (g.pace || '—').split(' (')[0])}</b></div>
        <div><span>FC</span><b>${esc((g.fc || '—').replace(' (Z2)', ''))}</b></div><div><span>Sensação</span><b>${esc((g.sensacao || '—').split(' —')[0])}</b></div></div>
      <div class="botoes"><button class="btn sec" id="det">Detalhes</button>${data <= key ? `<button class="btn ${feito ? 'sec' : 'pri'}" id="ok">${IC.check}${feito ? 'Feita' : 'Já fiz'}</button>` : ''}</div>
    </div>`);
    card.querySelector('#det').onclick = () => sheetCorridaDetalhe(data, c);
    card.querySelector('#ok')?.addEventListener('click', () => marcarCorrida(data, feito));
    root.append(card);
  }

  const r10 = regra10(key);
  if (r10) {
    const proxLonga = CORRIDAS.filter(([d]) => d >= key).map(([d, , n]) => [d, kmDoNome(n)]).find(([, km]) => km);
    const pct = proxLonga ? Math.min(100, (proxLonga[1] / r10.teto) * 100) : 0;
    root.append(el(`<div class="card">
      <p class="k">Regra dos 10%</p>
      <p class="txt">Maior corrida dos últimos 30 dias: <b>${num(r10.maior)} km</b> (${fmtData(r10.data)}). Nenhuma corrida passa de <b class="acento">${num(r10.teto)} km</b> até ${fmtData(r10.ate)}.</p>
      ${proxLonga ? `<div class="regua"><i style="width:${pct.toFixed(0)}%" class="${proxLonga[1] > r10.teto ? 'acima' : ''}"></i></div>
      <div class="regua-leg"><span>próxima maior: ${num(proxLonga[1])} km (${fmtData(proxLonga[0])})</span><span>teto ${num(r10.teto)}</span></div>` : ''}
      ${proxLonga && proxLonga[1] > r10.teto ? '<p class="nota">A próxima maior corrida passa do teto: se uma semana furou, a escada para — encurte para o teto em vez de repor.</p>' : ''}
    </div>`));
  }

  // a semana — com ‹ › para ver as anteriores (e as próximas, até o fim do semestre)
  const semAtual = D.inicioSemana(key);
  const semIni = ctx.semCorrida || semAtual;
  const sem = D.semanaTreino(st.events, semIni, viagensCfg());
  const fimSem = D.addDays(semIni, 6);
  const corridasSem = sem.dias.filter((d) => d.plano.corrida);
  const doGarmin = (dados.historico?.corridas || []).filter((c) => c.date >= semIni && c.date <= fimSem);
  const kmPlan = corridasSem.reduce((t, d) => t + (kmDoNome(d.plano.corrida.nome) || 0), 0);
  const kmFeito = doGarmin.reduce((t, c) => t + (c.distanciaKm || 0), 0);
  const primeira = [st.settings.startKey, (dados.historico?.corridas || [])[0]?.date, CICLO.ini].filter(Boolean).reduce((x, y) => (x < y ? x : y));
  const limite = D.inicioSemana(primeira), limiteFim = D.inicioSemana(CICLO.fim);
  const rotulo = semIni === semAtual ? 'Esta semana' : semIni === D.addDays(semAtual, -7) ? 'Semana passada' : semIni === D.addDays(semAtual, 7) ? 'Próxima semana' : `Semana de ${fmtData(semIni)}`;
  const cardSem = el(`<div class="card">
    <div class="sem-nav dentro"><button class="icone-btn" id="ant" aria-label="Semana anterior" ${semIni <= limite ? 'disabled' : ''}>${IC.voltar}</button>
      <div><b>${rotulo}</b><small>${fmtData(semIni)} – ${fmtData(fimSem)} · ${sem.corridaFeita} de ${sem.corridaPlan} · ${num(kmFeito)}${kmPlan ? ` de ${num(kmPlan)}` : ''} km</small></div>
      <button class="icone-btn" id="prox" aria-label="Próxima semana" ${semIni >= limiteFim ? 'disabled' : ''}><span style="transform:rotate(180deg);display:inline-flex">${IC.voltar}</span></button></div>
    ${semIni !== semAtual ? '<button class="chip voltar-sem" id="atual">Voltar para esta semana</button>' : ''}
    <div class="dias"></div></div>`);
  const irSemana = (d) => { const nn = D.addDays(semIni, 7 * d); ctx.semCorrida = nn === semAtual ? null : nn; ctx.render(); };
  cardSem.querySelector('#ant').onclick = () => irSemana(-1);
  cardSem.querySelector('#prox').onclick = () => irSemana(1);
  cardSem.querySelector('#atual')?.addEventListener('click', () => { ctx.semCorrida = null; ctx.render(); });
  if (!corridasSem.length && !doGarmin.length) cardSem.querySelector('.dias').append(el('<p class="sub">Sem corrida nesta semana.</p>'));
  for (const d of corridasSem) {
    const c = d.plano.corrida;
    const feito = !!d.feito.corrida;
    const pulado = !feito && D.foiPulado(st.events, d.date, 'corrida');
    const an = analisesDoDia(D.origemAtividade(st.events, d.date, 'corrida'))[0];
    const row = el(`<div class="dia-linha ${d.date === key ? 'hoje' : ''}">
      <span class="dia-rot">${DIA_CURTO[D.parseKey(d.date).getDay()]}<small>${fmtData(d.date)}</small></span>
      <button class="dia-info"><b>${esc(tituloCorrida(c))}</b><small>${an ? `feita · ${num(an.garmin.distanciaKm)} km · ${an.garmin.paceMedio || '–'}/km${an.ia ? ' · <span class="acento">parecer da IA ›</span>' : ''}` : pulado ? 'não vai fazer' : d.date === key ? 'hoje · toque para ver como fazer' : 'toque para ver como fazer'}</small></button>
      ${d.date <= key ? `<button class="check ${feito ? 'on' : ''}" aria-pressed="${feito}" aria-label="Marcar ${esc(tituloCorrida(c))} como feita">${IC.check}</button>` : '<span class="check futuro" aria-hidden="true"></span>'}
    </div>`);
    row.querySelector('.dia-info').onclick = () => sheetCorridaDetalhe(d.date, c);
    row.querySelector('button.check')?.addEventListener('click', () => marcarCorrida(d.date, feito));
    cardSem.querySelector('.dias').append(row);
  }
  // corridas do relógio em dia SEM corrida no plano (extra/remanejada) — para a semana passada fazer sentido
  for (const r of doGarmin.filter((x) => !D.treinoDoDia(x.date).corrida)) {
    const row = el(`<div class="dia-linha"><span class="dia-rot">${DIA_CURTO[D.parseKey(r.date).getDay()]}<small>${fmtData(r.date)}</small></span>
      <button class="dia-info"><b>Corrida fora do plano</b><small>${num(r.distanciaKm, 1)} km · ${r.paceMedio || '–'}/km · FC ${r.fcMedia ?? '–'}</small></button><span class="check on" aria-hidden="true">${IC.check}</span></div>`);
    row.querySelector('.dia-info').onclick = () => sheetCorridaDetalhe(r.date, null);
    cardSem.querySelector('.dias').append(row);
  }
  root.append(cardSem);

  // o semestre
  const bc = D.blocoDoCiclo(key);
  const total = D.diffDays(CICLO.ini, CICLO.fim) + 1;
  root.append(el(`<div class="card"><p class="k">Semestre</p>
    <div class="blocos">${CICLO.blocos.map(([i, f], n) => `<span class="${n < bc.idx ? 'feito' : n === bc.idx ? 'atual' : ''}" style="flex:${D.diffDays(i, f) + 1}">${n === bc.idx ? `<i style="width:${Math.max(6, ((D.diffDays(i, key) + 1) / (D.diffDays(i, f) + 1)) * 100).toFixed(0)}%"></i>` : ''}</span>`).join('')}</div>
    <div class="blocos-nomes">${CICLO.blocos.map(([i, f, nome], n) => `<span class="${n === bc.idx ? 'atual' : ''}" style="flex:${D.diffDays(i, f) + 1}">${(D.diffDays(i, f) + 1) / total > 0.1 ? esc(nome.split(' ')[0]) : ''}</span>`).join('')}</div>
    <p class="txt">${CHECKPOINTS.map((c) => `<b class="${c.date >= key ? '' : 'passado'}">${esc(c.titulo.split(' — ')[0].replace('TESTE', 'Teste').replace('PROVA', 'Prova'))} ${fmtData(c.date)}</b>`).join(' · ')}</p>
  </div>`));

  // cronograma completo (fechado por padrão)
  const det = el('<details class="card cronograma"><summary><span><span class="k">Cronograma até julho</span><small class="sub">todas as corridas, com o como fazer de cada uma</small></span><span class="seta">›</span></summary><div class="cron"></div></details>');
  const cron = det.querySelector('.cron');
  let mes = '';
  for (const [data, tipo, nome] of CORRIDAS.filter(([d]) => d >= CICLO.ini)) {
    const m = MESES[D.parseKey(data).getMonth()];
    if (m !== mes) { mes = m; cron.append(el(`<p class="cron-mes">${m}</p>`)); }
    const feito = !!D.workoutsDoDia(st.events, data).corrida;
    const b = el(`<div class="cron-item ${feito ? 'feito' : ''} ${data === key ? 'hoje' : ''} ${data < key && !feito ? 'passado' : ''}">
      <span>${DIA_CURTO[D.parseKey(data).getDay()]} ${fmtData(data)}</span><b>${esc(tituloCorrida({ tipo, nome }))}${analisesDoDia(data).length ? ' <i class="pt"></i>' : ''}</b>
      <button class="btn sec peq cron-det" aria-label="Como fazer: ${esc(tituloCorrida({ tipo, nome }))} de ${fmtData(data)}">${IC.info}<span>Como fazer</span></button></div>`);
    b.querySelector('.cron-det').onclick = () => sheetCorridaDetalhe(data, { tipo, nome });
    cron.append(b);
  }
  root.append(det);
}

function renderAnalises(root) {
  const lista = [...(dados.analises?.doc?.analises || [])].filter((a) => a.date >= D.addDays(CICLO.ini, -60)).sort((a, b) => (a.date < b.date ? 1 : -1));
  if (patGarmin()) {
    const b = el(`<button class="linha-acao destaque">${IC.satelite}<span>${estado.aguardando ? 'Buscando no Garmin… (2 a 4 min)' : 'Buscar treinos novos no Garmin'}</span></button>`);
    if (!estado.aguardando) b.onclick = () => dispararAnalise('manual');
    root.append(b);
  }
  if (!lista.length) { root.append(el('<div class="card vazio"><p>As análises aparecem aqui depois de cada corrida gravada no relógio.</p></div>')); return; }
  for (const a of lista.slice(0, 30)) {
    const g = a.garmin;
    const c = CORRIDAS.find(([d]) => d === a.date);
    const b = el(`<button class="card analise-item">
      <span class="data"><b>${D.parseKey(a.date).getDate()}</b><small>${MESES[D.parseKey(a.date).getMonth()].slice(0, 3)}</small></span>
      <span class="corpo"><b>${c ? esc(tituloCorrida({ tipo: c[1], nome: c[2] })) : 'Corrida'}</b><small>${num(g.distanciaKm, 2)} km · ${g.paceMedio || '–'}/km · FC ${g.fcMedia ?? '–'}</small></span>
      ${a.ia?.nota_execucao ? `<span class="nota-ex">${a.ia.nota_execucao}<small>/10</small></span>` : ''}</button>`);
    b.onclick = () => sheetCorridaDetalhe(a.date, c ? { tipo: c[1], nome: c[2] } : null);
    root.append(b);
  }
}

function renderGraficos(root) {
  const key = hojeKey();
  const t = dados.historico?.tendencias;
  if (!t) { root.append(el('<div class="card vazio"><p>Os gráficos aparecem quando o pipeline do Garmin tiver corridas suficientes.</p></div>')); return; }
  if (t.paceZ2Serie?.length >= 3) {
    root.append(el(`<div class="card"><p class="k">Pace em Z2 · o motor aeróbico</p>
      <div class="tiles"><div><span>agora</span><b>${t.paceZ2Atual || '–'}</b></div><div><span>há 8 semanas</span><b>${t.paceZ2Ha8Sem || '–'}</b></div><div><span>VO2max</span><b>${t.vo2max?.atual ?? '–'}</b></div></div>
      ${graficoTendencia(t.paceZ2Serie.map((p) => ({ date: p.date, valor: p.seg })), key, { fmt: fmtPace, passo: 15, folgaMin: 8, cor: 'var(--serie-2)', checkpoints: true })}
      <p class="sub">Corridas com FC até 152. Linha descendo = mais rápido no mesmo esforço.</p></div>`));
  }
  if (t.efSerie?.length >= 3) {
    root.append(el(`<div class="card"><p class="k">Eficiência aeróbica · metros por batimento</p>
      ${graficoTendencia(t.efSerie.map((p) => ({ date: p.date, valor: p.ef })), key, { fmt: (v) => v.toFixed(2).replace('.', ','), passo: 0.05, folgaMin: 0.02, checkpoints: true })}
      <p class="sub">Sobe quando você corre mais rápido com a mesma FC. Tiros e provas ficam fora.</p></div>`));
  }
  if (t.kmSemanas?.length) {
    root.append(el(`<div class="card"><p class="k">Volume semanal · 12 semanas</p>${graficoBarras(t.kmSemanas, { rotulo: (s) => fmtData(s.semana).slice(0, 2), valor: (s) => s.km })}
      <p class="sub">Média de 4 semanas: <b>${num(t.kmPorSemana4Sem)} km</b>. Base se constrói com semanas parecidas, não com picos.</p></div>`));
  }
  if (t.longaoMes?.length >= 2) {
    root.append(el(`<div class="card"><p class="k">Maior corrida de cada mês</p>${graficoBarras(t.longaoMes, { rotulo: (m) => MESES[+m.mes.slice(5) - 1].slice(0, 3), valor: (m) => m.km, destacarUltimo: false, teto: 13 })}
      <p class="sub">Linha tracejada: 13 km, o maior longão do semestre.</p></div>`));
  }
  const cps = CHECKPOINTS.map((cp) => ({ cp, run: (dados.historico?.corridas || []).filter((c) => c.date === cp.date && (c.distanciaKm || 0) >= 4)[0] }));
  root.append(el(`<div class="card"><p class="k">Testes · alvo × feito</p>${cps.map(({ cp, run }) => `<div class="linha-k"><span>${esc(cp.titulo.split(' — ')[0])} · ${fmtData(cp.date)}</span><b>${run ? `${run.paceMedio}/km` : `<small>${esc(cp.alvo)}</small>`}</b></div>`).join('')}</div>`));
}
