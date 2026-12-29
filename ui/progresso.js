// Rotina v9 — Progresso: o semestre de longe. Metas, constância, corpo e extras.
import * as D from '../derive.js';
import * as S from '../store.js';
import { CICLO } from '../data.js';
import { el, esc, fmtData, hojeKey, snackbar, abrirSheet, fecharSheet, IC, num, viagensCfg, irPara, MESES, NOME_MODALIDADE } from './base.js';
import { dados, carregarAnalises } from './garmin.js';
import { graficoTendencia } from './graficos.js';
import { sheetExtra, sheetDetalheExtra } from './extras.js';
import { listaResumos } from './semana.js';

const fmtTempo = (s) => { const m = Math.floor(s / 60); return `${m}:${String(Math.round(s % 60)).padStart(2, '0')}`; };
// melhor esforço numa distância (±8%) dentro do semestre, pelo pace médio
function melhor(km) {
  const c = (dados.historico?.corridas || []).filter((x) => x.date >= CICLO.ini && x.paceSeg && Math.abs(x.distanciaKm - km) / km <= 0.08);
  if (!c.length) return null;
  const b = c.reduce((a, x) => (x.paceSeg < a.paceSeg ? x : a));
  return { tempo: fmtTempo(b.paceSeg * km), date: b.date };
}

export function renderProgresso(root) {
  carregarAnalises();
  const st = S.getState();
  const key = hojeKey();
  const topo = el(`<header class="pagina-topo"><h1>Progresso</h1><div class="topo-botoes"><button class="icone-btn" id="aj" aria-label="Ajustes">${IC.ajustes}</button></div></header>`);
  topo.querySelector('#aj').onclick = () => irPara('ajustes');
  root.append(topo);

  // metas do semestre
  const m5 = melhor(5), m10 = melhor(10);
  const semanasPassadas = [];
  for (let s = D.inicioSemana(CICLO.ini); s <= D.inicioSemana(CICLO.fim); s = D.addDays(s, 7)) semanasPassadas.push(s);
  const fechadas = semanasPassadas.filter((s) => D.addDays(s, 6) < key);
  const comPiso = fechadas.filter((s) => { const t = D.semanaTreino(st.events, s, viagensCfg()); return !t.gymPlan || t.gymFeito >= Math.min(3, t.gymPlan); });
  root.append(el(`<div class="metas">
    <div class="card meta"><p class="k">5 km</p><b>${m5 ? m5.tempo : '—'}</b><small>meta ${esc(CICLO.metas[0][1].replace('abaixo de ', '< '))}${m5 ? ` · ${fmtData(m5.date)}` : ''}</small></div>
    <div class="card meta"><p class="k">10 km</p><b>${m10 ? m10.tempo : '—'}</b><small>meta ${esc(CICLO.metas[1][1].replace('abaixo de ', '< '))}${m10 ? ` · ${fmtData(m10.date)}` : ''}</small></div>
    <div class="card meta"><p class="k">Constância</p><b class="acento">${fechadas.length ? `${comPiso.length}/${fechadas.length}` : '—'}</b><small>semanas com piso</small></div>
  </div>`));

  // constância do semestre: um quadrado por semana
  const cel = semanasPassadas.map((s) => {
    const t = D.semanaTreino(st.events, s, viagensCfg());
    const atual = s === D.inicioSemana(key);
    const est = s > key ? '' : t.gymPlan && t.gymFeito >= t.gymPlan ? 'cheio' : t.gymPlan && t.gymFeito >= Math.min(3, t.gymPlan) ? 'piso' : D.addDays(s, 6) < key ? 'baixo' : '';
    return `<i class="${est} ${atual ? 'atual' : ''}" title="${fmtData(s)}: ${t.gymFeito}/${t.gymPlan}"></i>`;
  }).join('');
  root.append(el(`<div class="card"><div class="linha-k"><p class="k">Academia por semana · semestre</p><span class="sub">${fechadas.length} de ${semanasPassadas.length}</span></div>
    <div class="constancia">${cel}</div>
    <p class="legenda-mini"><span><i class="q cheio"></i>4 de 4</span><span><i class="q piso"></i>piso (3)</span><span><i class="q baixo"></i>abaixo</span><span><i class="q"></i>a vir</span></p></div>`));

  // resumos das semanas pela IA (v9.9)
  const lr = listaResumos();
  if (lr) root.append(lr);

  // extras do mês
  const iniMes = key.slice(0, 8) + '01';
  const ex = D.extrasDoPeriodo(st.events, iniMes, key);
  const porTipo = {};
  for (const x of ex) { porTipo[x.tipo] = porTipo[x.tipo] || { n: 0, min: 0 }; porTipo[x.tipo].n++; porTipo[x.tipo].min += x.min || 0; }
  const cardEx = el(`<div class="card"><div class="linha-k"><p class="k">Extras · ${MESES[D.parseKey(key).getMonth()]}</p><button class="link" id="add">+ lançar</button></div>
    ${ex.length ? `<div class="extras-mes">${Object.entries(porTipo).map(([t, v]) => `<span>${IC.extra[t] || ''}<b>${v.n}×</b> ${esc((NOME_MODALIDADE[t] || t).toLowerCase())}<small>${v.min} min</small></span>`).join('')}</div>
      <div class="extras-lista">${[...ex].reverse().slice(0, 6).map((x) => `<button class="extra-item" data-id="${x.id}"><span>${fmtData(x.date)}</span><b>${esc(NOME_MODALIDADE[x.tipo] || x.tipo)}</b><small>${x.min} min${x.fonte === 'garmin' ? ' · relógio' : ''}</small></button>`).join('')}</div>`
    : '<p class="sub">Pilates, natação, bike… o que não é academia nem corrida do plano entra aqui.</p>'}</div>`);
  cardEx.querySelector('#add').onclick = () => sheetExtra();
  cardEx.querySelectorAll('.extra-item').forEach((b) => { b.onclick = () => sheetDetalheExtra({ ...ex.find((x) => x.id === b.dataset.id), contado: true }); });
  root.append(cardEx);

  // corpo: peso e cintura (gráficos separados — nunca dois eixos)
  const pesos = D.serie(st.events, 'weight'), cint = D.serie(st.events, 'waist');
  const card = el(`<div class="card"><div class="linha-k"><p class="k">Corpo · média de 7 dias</p><button class="link" id="reg">+ registrar</button></div><div id="corpo"></div></div>`);
  const corpo = card.querySelector('#corpo');
  if (pesos.length >= 2) {
    const mm = D.mediaMovel7(pesos);
    const fim = mm[mm.length - 1];
    const ref = mm.filter((p) => p.date <= D.addDays(key, -30)).pop() || mm[0];
    const d = fim.valor - ref.valor;
    corpo.append(el(`<div><div class="tiles"><div><span>peso</span><b>${num(fim.valor)} kg</b></div><div><span>30 dias</span><b>${d > 0 ? '+' : ''}${num(d)}</b></div>${cint.length ? `<div><span>cintura</span><b>${num(cint[cint.length - 1].valor)} cm</b></div>` : ''}</div>
      ${graficoTendencia(pesos.filter((p) => p.date >= D.addDays(key, -120)), key, { fmt: (v) => num(v), passo: 1 })}</div>`));
    if (cint.length >= 2) corpo.append(el(`<div><p class="sub">Cintura</p>${graficoTendencia(cint.filter((p) => p.date >= D.addDays(key, -180)), key, { fmt: (v) => num(v), passo: 1, cor: 'var(--serie-2)', h: 130 })}</div>`));
  } else corpo.append(el('<p class="sub">Registre o peso algumas vezes para ver a tendência. O valor do dia é ruído; a média de 7 dias é o sinal.</p>'));
  card.querySelector('#reg').onclick = () => sheetPeso(key);
  root.append(card);
}

export function sheetPeso(key) {
  const st = S.getState();
  const pesos = D.serie(st.events, 'weight'), cint = D.serie(st.events, 'waist');
  let kg = pesos.length ? pesos[pesos.length - 1].valor : 80, cm = cint.length ? cint[cint.length - 1].valor : 90, comCm = false;
  const box = el(`<div><h3>Peso e cintura</h3>
    <div class="stepper"><button aria-label="menos 100 g" id="km">−</button><b id="kv"></b><button aria-label="mais 100 g" id="kM">+</button></div>
    <button class="link centro" id="tc">+ cintura também</button>
    <div class="stepper oculto" id="cb"><button aria-label="menos meio centímetro" id="cm">−</button><b id="cv"></b><button aria-label="mais meio centímetro" id="cM">+</button></div>
    <button class="btn pri largo" id="ok">Salvar</button></div>`);
  const kv = box.querySelector('#kv'), cv = box.querySelector('#cv');
  const show = () => { kv.textContent = `${num(kg)} kg`; cv.textContent = `${num(cm)} cm`; };
  show();
  box.querySelector('#km').onclick = () => { kg = Math.round((kg - 0.1) * 10) / 10; show(); };
  box.querySelector('#kM').onclick = () => { kg = Math.round((kg + 0.1) * 10) / 10; show(); };
  box.querySelector('#cm').onclick = () => { cm = Math.round((cm - 0.5) * 10) / 10; show(); };
  box.querySelector('#cM').onclick = () => { cm = Math.round((cm + 0.5) * 10) / 10; show(); };
  box.querySelector('#tc').onclick = (e) => { comCm = true; e.target.remove(); box.querySelector('#cb').classList.remove('oculto'); };
  box.querySelector('#ok').onclick = () => {
    const a = S.addEvent({ type: 'weight', date: key, valor: kg });
    const b = comCm ? S.addEvent({ type: 'waist', date: key, valor: cm }) : null;
    fecharSheet();
    snackbar('Registrado.', () => { S.removeEvent(a.id); if (b) S.removeEvent(b.id); });
  };
  abrirSheet(box);
}
