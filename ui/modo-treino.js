// Rotina v9 — Modo Treino: um exercício por vez, para usar no meio da academia com uma mão.
// O relógio continua sendo a fonte das cargas; aqui o app guarda só o que ajuda na hora:
// séries marcadas (gym_set) e trocas de aparelho (gym_troca). Esqueceu o Garmin? As séries
// marcadas aqui viram o registro do dia ("Concluir treino" marca o treino como feito).
import * as D from '../derive.js';
import * as S from '../store.js';
import { figuraCompleta } from '../figuras.js';
import { el, esc, num, hojeKey, snackbar, protegerVoltar, IC, $, fmtData } from './base.js';
import { itensDoDia, textoUltima, descansoS, sheetExercicio, nomeGravado, alternarOutraAcademia } from './exercicio.js';

let sess = null; // { date, i, inicioTs }
// rascunho do registro de cada exercício (carga e reps da PRÓXIMA série marcada): date|idx → {kg, reps}
const rascunho = new Map();
function rascunhoDe(it) {
  const k = `${sess.date}|${it.idx}`;
  if (rascunho.has(k)) return rascunho.get(k);
  const ultReg = [...it.registros].reverse().find(Boolean);
  const kg = ultReg?.kg ?? it.sugestao?.kg ?? it.ultima?.kg ?? null;
  const reps = ultReg?.reps ?? it.sugestao?.reps ?? (it.faixa.porTempo ? it.faixa.max : it.faixa.max || 10);
  const r = { kg, reps };
  rascunho.set(k, r);
  return r;
}
let tick = null, descansoFim = 0, descansoTotal = 0;
const reduzMovimento = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

const salvar = () => S.setSetting('modoTreino', { ...sess });
export const modoTreinoAberto = () => !!$('.modo-treino');

export function abrirModoTreino(date = hojeKey(), i = null) {
  const salvo = S.getState().settings.modoTreino;
  sess = salvo && salvo.date === date ? { ...salvo } : { date, i: 0, inicioTs: Date.now() };
  if (i !== null) sess.i = i;
  if (!sess.inicioTs) sess.inicioTs = Date.now();
  if (!itensDoDia(date).length) { snackbar('Sem treino de academia nesse dia.'); return; }
  salvar();
  $('.modo-treino')?.remove();
  document.body.append(el('<div class="modo-treino" role="dialog" aria-modal="true" aria-label="Modo treino"></div>'));
  document.body.classList.add('travado');
  protegerVoltar();
  desenhar();
  clearInterval(tick);
  tick = setInterval(atualizarRelogios, 1000);
}

export function fecharModoTreino() {
  clearInterval(tick);
  descansoFim = 0;
  $('.modo-treino')?.remove();
  document.body.classList.remove('travado');
}

// retomar ao abrir o app: série marcada hoje, treino não concluído e mexido nas últimas 2 h
export function sessaoParaRetomar() {
  const st = S.getState();
  const key = hojeKey();
  const m = st.settings.modoTreino;
  if (!m || m.date !== key || D.workoutsDoDia(st.events, D.planoGym(st.events, key)).gym) return null;
  const ultimo = [...st.events].reverse().find((e) => e.type === 'gym_set' && e.date === key);
  return ultimo && Date.now() - ultimo.ts < 2 * 3600e3 ? m : null;
}

function atualizarRelogios() {
  const tela = $('.modo-treino');
  if (!tela) { clearInterval(tick); return; }
  const min = Math.floor((Date.now() - sess.inicioTs) / 60000);
  const t = tela.querySelector('.mt-tempo');
  if (t) t.textContent = `${Math.floor(min / 60) ? `${Math.floor(min / 60)}h` : ''}${String(min % 60).padStart(Math.floor(min / 60) ? 2 : 1, '0')} min`;
  const d = tela.querySelector('.mt-descanso');
  if (!d) return;
  const falta = Math.max(0, Math.ceil((descansoFim - Date.now()) / 1000));
  if (descansoFim && falta === 0) {
    descansoFim = 0;
    try { navigator.vibrate?.([200, 100, 200]); } catch { /* sem vibração */ }
    d.classList.add('pronto');
    d.querySelector('.mt-d-num').textContent = 'Bora!';
    d.querySelector('.mt-d-rot').textContent = 'próxima série';
    return;
  }
  if (!descansoFim) return;
  d.classList.remove('oculto', 'pronto');
  d.querySelector('.mt-d-num').textContent = `${Math.floor(falta / 60)}:${String(falta % 60).padStart(2, '0')}`;
  d.querySelector('.mt-d-rot').textContent = 'descanso';
  d.querySelector('.mt-d-barra i').style.width = `${(falta / descansoTotal) * 100}%`;
}

function desenhar() {
  const tela = $('.modo-treino');
  if (!tela) return;
  const itens = itensDoDia(sess.date);
  sess.i = Math.min(Math.max(0, sess.i), itens.length - 1);
  const it = itens[sess.i];
  const ex = it.ex;
  const ult = textoUltima(it);
  const sug = it.sugestao;
  const ultimo = sess.i === itens.length - 1;
  const totalSeries = itens.reduce((t, x) => t + x.faixa.series, 0);
  const feitasTot = itens.reduce((t, x) => t + Math.min(x.feitas, x.faixa.series), 0);
  const plano = D.treinoDoDia(D.planoGym(S.getState().events, sess.date)).gym || 'Treino';
  const nomeFig = ex ? figuraCompleta(ex.pose, { prim: ex.prim, sec: ex.sec, rotulo: ex.nome, animar: !reduzMovimento(), comErro: false }) : '';

  tela.innerHTML = '';
  tela.append(el(`<div class="mt">
    <header class="mt-topo">
      <button class="icone-btn" id="mt-fechar" aria-label="Sair do modo treino (o progresso fica salvo)">${IC.fechar}</button>
      <div class="mt-prog">
        <p class="k">${esc(plano.split(' · ')[0])}${it.curto ? ' · versão curta' : ''} · ${sess.i + 1} de ${itens.length}</p>
        <div class="mt-segs">${itens.map((x, j) => `<i class="${x.feitas >= x.faixa.series ? 'cheio' : x.feitas ? 'meio' : ''} ${j === sess.i ? 'atual' : ''}"></i>`).join('')}</div>
      </div>
      <span class="mt-tempo">0 min</span>
    </header>
    <button class="chip mt-local ${it.outraAcademia ? 'sel' : ''}" id="mt-local" aria-pressed="${it.outraAcademia}">${it.outraAcademia ? 'Outra academia hoje — toque para desfazer' : 'Treinando em outra academia?'}</button>
    <div class="mt-fig">${nomeFig}</div>
    <div class="mt-nome">
      <h1>${esc(ex?.nome || it.nomePlano)}</h1>
      <p>${esc(it.sr)} · descanso ${Math.round(descansoS(it.faixa) / 60 * 10) / 10 >= 1 ? `${num(descansoS(it.faixa) / 60)} min` : `${descansoS(it.faixa)} s`}${it.trocado ? ` · <span class="tag">troca de ${esc(it.original.nome)}</span>` : ''}</p>
      ${it.obs ? `<p class="mt-obs">${esc(it.obs)}</p>` : ''}
    </div>
    <div class="mt-cargas">
      <div class="mt-carga"><p class="k">${it.outraAcademia ? 'Na sua academia' : 'Última vez'}${ult?.data ? ` · ${fmtData(ult.data)}` : ''}</p>
        ${ult?.tag === 'pulado' ? '<b>—</b><span>pulado na última</span>'
    : ult ? `<b>${ult.kg ? `${num(ult.kg)} kg` : 'peso do corpo'}</b><span>${esc(ult.reps)}${ult.pulado ? ' · pulado depois' : ''}</span>` : '<b>—</b><span>sem registro no relógio</span>'}</div>
      <div class="mt-carga hoje"><p class="k">Hoje</p>
        ${it.outraAcademia ? `<b>pelo esforço</b><span>${it.faixa.porTempo ? `${it.faixa.max} s` : `${it.faixa.min}–${it.faixa.max} reps`}, 2 na reserva</span>` : sug ? `<b>${num(sug.kg)} kg</b><span>${sug.acao === 'subir' ? 'sobe um degrau' : `buscar ${sug.reps} reps`}</span>` : `<b>${it.faixa.porTempo ? `${it.faixa.max} s` : `${it.faixa.min}–${it.faixa.max}`}</b><span>${it.faixa.porTempo ? 'por série' : 'reps, carga que deixe 2 na reserva'}</span>`}</div>
    </div>
    ${it.outraAcademia ? '<p class="mt-motivo">Equipamento diferente: a carga de casa é só referência. Escolha uma que deixe 2 reps na reserva. Esta sessão fica fora da comparação.</p>' : sug ? `<p class="mt-motivo">${esc(sug.motivo)}</p>` : ''}
    <div class="mt-registro" aria-label="Carga e repetições da próxima série">
      <div class="mt-passo"><button class="mt-pb" id="kgmenos" aria-label="Menos carga">−</button><span><b id="kgv"></b><small>carga</small></span><button class="mt-pb" id="kgmais" aria-label="Mais carga">+</button></div>
      <div class="mt-passo"><button class="mt-pb" id="rpmenos" aria-label="Menos">−</button><span><b id="rpv"></b><small>${it.faixa.porTempo ? 'segundos' : 'reps'}</small></span><button class="mt-pb" id="rpmais" aria-label="Mais">+</button></div>
    </div>
    <div class="mt-series" role="group" aria-label="Séries">
      ${Array.from({ length: it.faixa.series || 1 }, (_, n) => { const r = it.registros[n]; const feita = n < it.feitas; return `<button class="mt-serie ${feita ? 'feita' : ''}" data-n="${n}" aria-pressed="${feita}" aria-label="Série ${n + 1}${r ? `: ${r.kg ? `${num(r.kg)} kg, ` : ''}${r.reps ?? ''}` : ''}"><b>${n + 1}</b>${feita && r ? `<small>${r.kg ? num(r.kg) : 'pc'}×${r.reps ?? '–'}</small>` : ''}</button>`; }).join('')}
      <p class="mt-ajuda">toque quando terminar a série — grava a carga e as reps acima</p>
    </div>
    <div class="mt-baixo">
      <div class="mt-descanso oculto" aria-live="polite"><div><span class="mt-d-rot">descanso</span><b class="mt-d-num">0:00</b></div>
        <div class="mt-d-barra"><i></i></div><button class="btn sec peq" id="mt-mais30">+30 s</button><button class="btn sec peq" id="mt-pular">Pular</button></div>
      <div class="mt-acoes">
        <button class="btn sec col" id="mt-ant" ${sess.i === 0 ? 'disabled' : ''}>${IC.voltar}<span>Anterior</span></button>
        <button class="btn sec col" id="mt-como">${IC.info}<span>Como fazer</span></button>
        <button class="btn sec col" id="mt-trocar">${IC.trocar}<span>Trocar</span></button>
        <button class="btn pri col" id="mt-prox">${ultimo ? IC.check : IC.seta}<span>${ultimo ? 'Concluir' : 'Próximo'}</span></button>
      </div>
      <p class="mt-total">${feitasTot} de ${totalSeries} séries no total</p>
    </div>
  </div>`));

  const ir = (d) => { sess.i += d; salvar(); descansoFim = 0; desenhar(); window.scrollTo(0, 0); };
  tela.querySelector('#mt-fechar').onclick = () => fecharModoTreino();
  tela.querySelector('#mt-ant').onclick = () => ir(-1);
  tela.querySelector('#mt-local').onclick = () => { alternarOutraAcademia(sess.date); rascunho.clear(); desenhar(); };
  tela.querySelector('#mt-como').onclick = () => sheetExercicio(ex);
  tela.querySelector('#mt-trocar').onclick = () => sheetExercicio(it.original || ex, {
    item: it,
    onTrocar: (novo) => { S.addEvent({ type: 'gym_troca', date: sess.date, idx: it.idx, para: novo ? novo.id : null }); desenhar(); },
  });
  tela.querySelector('#mt-prox').onclick = () => {
    if (!ultimo) return ir(1);
    const st = S.getState();
    // treino de outro dia (v9.10): o feito vai para o dia do plano, com a data real como origem
    const pl = D.planoGym(st.events, sess.date);
    if (!D.workoutsDoDia(st.events, pl).gym) S.addEvent({ type: 'workout', date: pl, kind: 'gym', done: true, fonte: 'app', ...(pl !== sess.date ? { origemData: sess.date } : {}) });
    const n = D.sessaoApp(S.getState().events, sess.date).total;
    S.setSetting('modoTreino', null);
    fecharModoTreino();
    snackbar(`Treino concluído${n ? ` — ${n} ${n === 1 ? 'série' : 'séries'} marcadas` : ''}.`);
  };
  tela.querySelectorAll('.mt-serie').forEach((b) => {
    b.onclick = () => {
      const n = Number(b.dataset.n);
      const ligar = n >= it.feitas; // tocar numa feita desmarca dali pra frente
      if (ligar) {
        const r = rascunhoDe(it);
        const dados = it.faixa.porTempo ? { s: r.reps } : { kg: r.kg || 0, reps: r.reps };
        for (let k = it.feitas; k <= n; k++) S.addEvent({ type: 'gym_set', date: sess.date, idx: it.idx, n: k, done: true, ex: ex?.id, g: nomeGravado(ex), ...dados });
        const acabouExercicio = n + 1 >= it.faixa.series;
        if (!(acabouExercicio && ultimo)) { descansoTotal = descansoS(it.faixa); descansoFim = Date.now() + descansoTotal * 1000; }
      } else {
        for (let k = n; k < it.feitas; k++) S.addEvent({ type: 'gym_set', date: sess.date, idx: it.idx, n: k, done: false });
        descansoFim = 0;
      }
      desenhar();
      atualizarRelogios();
    };
  });
  // carga e reps da próxima série: degrau de carga conforme o peso; reps de 1 em 1 (tempo de 5 em 5 s)
  const r = rascunhoDe(it);
  const mostrar = () => {
    tela.querySelector('#kgv').textContent = r.kg ? `${num(r.kg)} kg` : 'corpo';
    tela.querySelector('#rpv').textContent = it.faixa.porTempo ? `${r.reps} s` : r.reps;
  };
  mostrar();
  tela.querySelector('#kgmenos').onclick = () => { r.kg = r.kg ? Math.max(0, Math.round((r.kg - D.degrauCarga(Math.max(0, r.kg - 0.01))) * 2) / 2) || null : null; mostrar(); };
  tela.querySelector('#kgmais').onclick = () => { r.kg = Math.round(((r.kg || 0) + D.degrauCarga(r.kg || 0)) * 2) / 2; mostrar(); };
  tela.querySelector('#rpmenos').onclick = () => { r.reps = Math.max(1, r.reps - (it.faixa.porTempo ? 5 : 1)); mostrar(); };
  tela.querySelector('#rpmais').onclick = () => { r.reps += it.faixa.porTempo ? 5 : 1; mostrar(); };
  tela.querySelector('#mt-mais30').onclick = () => { if (descansoFim) { descansoFim += 30000; descansoTotal += 30; atualizarRelogios(); } };
  tela.querySelector('#mt-pular').onclick = () => { descansoFim = 0; tela.querySelector('.mt-descanso').classList.add('oculto'); };
  atualizarRelogios();
}
