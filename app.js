// Rotina v9 — personal trainer de bolso: academia, corrida e o semestre de 2027.
// Este arquivo só monta o app (navegação, voltar do Android, service worker). As telas moram em
// ui/*.js; as regras puras em derive.js; o catálogo de exercícios em exercicios.js; os desenhos em figuras.js.
const VERSAO_APP = '10.4'; // manter em sincronia com VERSAO do sw.js
const VAPID_PUBLIC_KEY = 'BL_iF6KiwVFtImwEIwv1ew0dDN1djLynA-IYKh_73TNft_74xUDhGiTLNIhYDyvSAaix-jU9Y9qj4Igf2yyTSgI';
import * as D from './derive.js';
import * as S from './store.js';
import { POSES, figuraCompleta } from './figuras.js';
import { EXERCICIOS } from './exercicios.js';
import { ctx, params, $, el, esc, hojeKey, fecharSheet, protegerVoltar, liberarSentinela, snackbar, IC } from './ui/base.js';
import { carregarAnalises, autoDisparar } from './ui/garmin.js';
import { renderHoje } from './ui/hoje.js';
import { renderAcademia } from './ui/academia.js';
import { renderCorrida } from './ui/corrida.js';
import { renderProgresso } from './ui/progresso.js';
import { renderAjustes, aplicarTema, atualizarBadgeSaude } from './ui/ajustes.js';
import { abrirModoTreino, fecharModoTreino, modoTreinoAberto, sessaoParaRetomar } from './ui/modo-treino.js';
import { retomarPendentes } from './ui/video.js';
import { retomarConversas } from './ui/chat.js';
import { pedirResumoSeFaltar } from './ui/semana.js';

ctx.versao = VERSAO_APP;
ctx.vapid = VAPID_PUBLIC_KEY;
const ABAS = ['hoje', 'academia', 'corrida', 'progresso'];
if ([...ABAS, 'ajustes'].includes(params.get('aba'))) ctx.aba = params.get('aba');
// links antigos (v8 e antes): treino → academia, evolução → progresso
if (params.get('aba') === 'treino') ctx.aba = 'academia';
if (params.get('aba') === 'evolucao') ctx.aba = 'progresso';
if (params.get('dia')) ctx.diaAcademia = params.get('dia');
aplicarTema();
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => aplicarTema());

// ---------- seed de demonstração (?seed=1 com store vazio) ----------
if (params.get('seed') && S.getState().events.length === 0) {
  const key = hojeKey();
  for (let i = 60; i >= 0; i -= 2) S.addEvent({ type: 'weight', date: D.addDays(key, -i), valor: Math.round((79.4 - i * 0.01 + ((i * 7) % 5 - 2) * 0.12) * 10) / 10 });
  for (let i = 40; i >= 1; i--) {
    const d = D.addDays(key, -i), p = D.treinoDoDia(d);
    if (p.corrida && i % 5) S.addEvent({ type: 'workout', date: d, kind: 'corrida', done: true });
    if (p.gym && i % 4) S.addEvent({ type: 'workout', date: d, kind: 'gym', done: true });
  }
  S.addEvent({ type: 'extra', date: D.addDays(key, -2), tipo: 'pilates', min: 50, fonte: 'manual' });
}

function render() {
  const root = $('#conteudo');
  root.innerHTML = '';
  root.dataset.aba = ctx.aba;
  if (ctx.aba === 'academia') renderAcademia(root);
  else if (ctx.aba === 'corrida') renderCorrida(root);
  else if (ctx.aba === 'progresso') renderProgresso(root);
  else if (ctx.aba === 'ajustes') renderAjustes(root);
  else renderHoje(root);
  document.querySelectorAll('nav.abas button').forEach((b) => {
    const ativa = b.dataset.aba === ctx.aba;
    b.classList.toggle('ativa', ativa);
    b.setAttribute('aria-current', ativa ? 'page' : 'false');
  });
  atualizarBadgeSaude();
  if (temCamadaAberta()) protegerVoltar();
}
ctx.render = render;

// ---------- navegação ----------
document.querySelector('nav.abas').innerHTML = [['hoje', 'Hoje'], ['academia', 'Academia'], ['corrida', 'Corrida'], ['progresso', 'Progresso']]
  .map(([id, rot]) => `<button data-aba="${id}">${IC[id]}<span>${rot}</span></button>`).join('');
document.querySelectorAll('nav.abas button').forEach((b) => {
  b.onclick = () => {
    if (b.dataset.aba === ctx.aba) { window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    if (b.dataset.aba !== 'academia') { ctx.diaAcademia = null; ctx.semAcademia = null; }
    if (b.dataset.aba !== 'corrida') ctx.semCorrida = null;
    ctx.aba = b.dataset.aba;
    render();
    window.scrollTo(0, 0);
  };
});

// voltar do Android: modo treino/sheet/galeria → dia selecionado → aba Hoje → sai do app
function temCamadaAberta() {
  return !!$('.sheet-fundo') || modoTreinoAberto() || !!$('.galeria') || ctx.diaAcademia !== null || ctx.semAcademia !== null || ctx.semCorrida !== null || ctx.aba !== 'hoje';
}
window.addEventListener('popstate', () => {
  liberarSentinela();
  if ($('.sheet-fundo')) fecharSheet();
  else if ($('.galeria')) $('.galeria').remove();
  else if (modoTreinoAberto()) fecharModoTreino();
  else if (ctx.diaAcademia !== null) { ctx.diaAcademia = null; render(); }
  else if (ctx.semAcademia !== null) { ctx.semAcademia = null; render(); }
  else if (ctx.semCorrida !== null) { ctx.semCorrida = null; render(); }
  else if (ctx.aba !== 'hoje') { ctx.aba = 'hoje'; render(); }
  if (temCamadaAberta()) protegerVoltar();
});

// ---------- galeria de desenhos (?figuras=1) — revisão de todas as ilustrações ----------
function galeria() {
  const g = el(`<div class="galeria"><header class="pagina-topo"><h1>Desenhos</h1><button class="icone-btn" aria-label="Fechar">${IC.fechar}</button></header>
    <p class="sub">${Object.keys(POSES).length} movimentos · ${EXERCICIOS.length} exercícios</p>
    <div class="galeria-grade">${Object.keys(POSES).map((id) => {
    const ex = EXERCICIOS.find((e) => e.pose === id);
    return `<figure class="card">${figuraCompleta(id, { prim: ex?.prim || [], sec: ex?.sec || [], rotulo: id })}<figcaption>${esc(ex?.nome || id)}</figcaption></figure>`;
  }).join('')}</div></div>`);
  g.querySelector('button').onclick = () => g.remove();
  document.body.append(g);
  protegerVoltar();
}

ctx.galeria = galeria;
S.onChange(render);
render();
carregarAnalises().then(() => {
  pedirResumoSeFaltar();
  if (params.get('modo') === 'treino') abrirModoTreino(hojeKey());
  else if (sessaoParaRetomar() && ctx.aba === 'hoje') { abrirModoTreino(hojeKey()); snackbar('Treino em andamento — voltei para onde você parou.'); }
});
autoDisparar();
retomarPendentes();
retomarConversas();
if (params.get('figuras')) galeria();
// v10.4: tocar no push abre o lugar certo (app fechado: pela URL; app aberto: mensagem do service worker)
function abrirDoAviso(qs) {
  if (qs.get('chat')) import('./ui/chat.js').then((m) => m.abrirChatPorId(qs.get('chat')));
  if (qs.get('avaliacao')) import('./ui/video.js').then((m) => { const av = m.avaliacoes().find((x) => x.id === qs.get('avaliacao')); if (av) m.sheetResultado(av); });
}
abrirDoAviso(params);
navigator.serviceWorker?.addEventListener('message', (ev) => {
  const u = ev.data?.abrir;
  if (typeof u !== 'string') return;
  const qs = new URLSearchParams(u.split('?')[1] || '');
  if (qs.get('aba')) { ctx.aba = qs.get('aba'); render(); }
  abrirDoAviso(qs);
});
if (params.get('ex')) import('./ui/exercicio.js').then((m) => m.sheetExercicio(EXERCICIOS.find((e) => e.id === params.get('ex')))); // dev: ?ex=elevacao_pelvica
if (params.get('extra')) import('./ui/extras.js').then((m) => m.sheetExtra());
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  carregarAnalises(true);
  autoDisparar();
});

// ---------- service worker: checa update ao voltar ao foco e recarrega quando o novo assume ----------
if ('serviceWorker' in navigator && location.protocol !== 'file:' && params.get('sw') !== '0') { // ?sw=0: screenshots headless
  navigator.serviceWorker.register('./sw.js');
  document.addEventListener('visibilitychange', async () => {
    if (document.visibilityState !== 'visible') return;
    try { (await navigator.serviceWorker.getRegistration())?.update(); } catch { /* offline */ }
  });
  let recarregou = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (recarregou) return; recarregou = true;
    if ($('.sheet-fundo') || modoTreinoAberto()) snackbar('Atualização pronta — feche e abra para aplicar.');
    else location.reload();
  });
}
