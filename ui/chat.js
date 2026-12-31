// Rotina v10.1 — chat com a IA sobre UM treino (corrida ou musculação), aberto do "Parecer da IA".
// Pedido dele (28/12/2026): contar o que o relógio leu errado, uma dor, uma troca de exercício.
//
// Caminho (igual à avaliação por vídeo, ui/video.js): o app sobe conversas/<activityId>/<n>.json no repo
// PRIVADO habitos-videos e dispara conversar.yml; o Claude (assinatura) responde em respostas/<aid>/<n>.json
// em ~1–2 min. A CONVERSA NUNCA VAI PARA O REPO PÚBLICO.
// A IA só PROPÕE a correção. Ele aplica com 1 toque → input `correcao` do workflow do habitos-app, que grava
// data/correcoes.json e refaz o parecer (princípio 3: os dados nunca mudam sozinhos).
import * as S from '../store.js';
import { el, esc, abrirSheet, snackbar, fmtData, num } from './base.js';
import { dispararAnalise } from './garmin.js';
import { apiPrivado } from './video.js';
import { EXERCICIOS } from '../exercicios.js';
import { GYM_TREINOS, CORRIDAS } from '../data.js';

const MAX_MSGS = 40, MAX_CONVERSAS = 30, ESPERA_MS = 6 * 60e3;
const pat = () => S.getState().settings.garminPat || null;
const todas = () => S.getState().settings.conversas || {};
function salvar(conv) {
  const lista = { ...todas(), [conv.aid]: { ...conv, msgs: conv.msgs.slice(-MAX_MSGS), ts: Date.now() } };
  const manter = Object.values(lista).sort((a, b) => b.ts - a.ts).slice(0, MAX_CONVERSAS);
  S.setSetting('conversas', Object.fromEntries(manter.map((c) => [c.aid, c])));
}
const conversaDe = (aid) => todas()[aid] || null;
const b64 = (txt) => btoa(unescape(encodeURIComponent(txt)));

// ---------- nomes: Garmin → catálogo ----------
const PELO_GARMIN = Object.fromEntries(EXERCICIOS.flatMap((e) => (e.garmin || []).map((g) => [g, e.nome])));
const nomeEx = (g) => PELO_GARMIN[g] || (g || 'exercício').replaceAll('_', ' ').toLowerCase().replace(/^./, (c) => c.toUpperCase());
const seriesTxt = (ss) => {
  if (!ss?.length) return '—';
  if (ss.every((s) => s.s && !s.reps)) return `${ss.length} × ${ss[0].s} s`;
  const kg = Math.max(0, ...ss.map((s) => s.kg || 0));
  const reps = ss.map((s) => s.reps);
  return `${reps.every((r) => r === reps[0]) ? `${ss.length} × ${reps[0]}` : reps.join(' · ')}${kg ? ` · ${num(kg)} kg` : ''}`;
};

// ---------- o que a IA precisa saber do treino ----------
function contexto(a, tipo) {
  if (tipo === 'forca') {
    const dia = new Date(`${a.planoDe || a.date}T12:00:00`).getDay();
    return {
      sessao: { minutos: a.sessao?.minutos, exercicios: (a.sessao?.exercicios || []).map((e, i) => ({ indice: i, nome_garmin: e.nome || e.categoria, nome: nomeEx(e.nome),
        series: e.series.map((s) => (s.s && !s.reps ? { s: s.s } : { kg: s.kg ?? null, reps: s.reps })), status: e.status })) },
      plano: GYM_TREINOS[dia] || null, catalogo: PELO_GARMIN,
      marcacoes: { outraAcademia: !!a.outraAcademia, versaoCurta: !!a.versaoCurta, planoDe: a.planoDe || null },
    };
  }
  if (tipo === 'extra') return { extra: a.garmin, plano: null };
  const plano = CORRIDAS.find((c) => c[0] === a.date);
  return { corrida: a.garmin, plano: a.plano || (plano ? { tipo: plano[1], nome: plano[2] } : null) };
}
const MOD = { natacao: 'Natação', pilates: 'Pilates', bike: 'Bike', caminhada: 'Caminhada', yoga: 'Yoga', funcional: 'Funcional', cardio: 'Cardio', outro: 'Treino extra' };
const tituloDe = (a, tipo) => (tipo === 'forca' ? `Musculação · ${fmtData(a.date)}` : tipo === 'extra' ? `${MOD[a.tipo] || 'Treino extra'} · ${fmtData(a.date)}`
  : `Corrida ${a.garmin?.distanciaKm ? `${num(a.garmin.distanciaKm, 1)} km ` : ''}· ${fmtData(a.date)}`);

// ---------- enviar e acompanhar ----------
async function enviar(a, tipo, texto) {
  const aid = a.activityId;
  const conv = conversaDe(aid) || { aid, tipo, date: a.date, titulo: tituloDe(a, tipo), msgs: [] };
  const n = Date.now();
  const pedido = { aid, n, tipo, data: a.date, mensagem: texto, parecer: a.ia || null,
    historico: conv.msgs.filter((m) => m.texto).map((m) => ({ de: m.de, texto: m.texto })), ...contexto(a, tipo) };
  const r = await apiPrivado(`/contents/conversas/${aid}/${n}.json`, { method: 'PUT', body: JSON.stringify({ message: `conversa ${aid}/${n}`, content: b64(JSON.stringify(pedido)) }) });
  if (!r.ok) throw new Error(r.status === 404 || r.status === 403 ? 'o token não tem acesso ao habitos-videos (ver Ajustes)' : `envio ${r.status}`);
  const d = await apiPrivado('/actions/workflows/conversar.yml/dispatches', { method: 'POST', body: JSON.stringify({ ref: 'main', inputs: { conversa: `${aid}/${n}` } }) });
  if (d.status !== 204) throw new Error(`disparo ${d.status}`);
  conv.msgs.push({ de: 'eu', texto, ts: n }, { de: 'ia', n, status: 'aguardando', ts: n });
  salvar(conv);
  acompanhar(aid, n);
}

const polls = new Map();
const ticks = new Map(); // k → tick, para conferir na hora (abrir o chat, voltar ao app)
let aberto = null; // { aid, render } do chat na tela
function atualizarMsg(aid, n, patch) {
  const conv = conversaDe(aid);
  if (!conv) return;
  conv.msgs = conv.msgs.map((m) => (m.de === 'ia' && m.n === n ? { ...m, ...patch } : m));
  salvar(conv);
  if (aberto?.aid === aid) aberto.render();
}
export function acompanhar(aid, n) {
  const k = `${aid}/${n}`;
  if (polls.has(k) || !pat()) return;
  const tick = async () => {
    if (!polls.has(k)) return; // já resolvida por outra conferência
    const r = await apiPrivado(`/contents/respostas/${aid}/${n}.json?ref=main`, { headers: { Accept: 'application/vnd.github.raw+json' } }).catch(() => null);
    if (r?.ok) {
      const res = await r.json().catch(() => null);
      if (!res || !polls.has(k)) return;
      clearInterval(polls.get(k)); polls.delete(k); ticks.delete(k);
      atualizarMsg(aid, n, res.erro ? { status: 'erro', erro: res.erro } : { status: 'pronta', texto: res.resposta, correcao: res.correcao || null, refazer: !!res.refazer_parecer, nota: res.nota_parecer || null, modelo: res.modelo });
      if (aberto?.aid !== aid) snackbar(res.erro ? 'A IA não conseguiu responder — abra o chat do treino.' : 'A IA respondeu sobre o seu treino.');
    } else if (Date.now() - n > ESPERA_MS) {
      clearInterval(polls.get(k)); polls.delete(k); ticks.delete(k);
      atualizarMsg(aid, n, { status: 'atrasada' });
    }
  };
  polls.set(k, setInterval(tick, 15e3));
  ticks.set(k, tick);
  // 1ª conferência ~40 s depois do ENVIO, não da abertura do app. Até a v10.4 era sempre +40 s: ao reabrir o app
  // (ou tocar no push) a resposta já pronta só aparecia 40 s depois — e saindo antes disso, nunca (31/12/2026).
  setTimeout(tick, Math.max(0, n + 40e3 - Date.now()));
}
// confere na hora as respostas pendentes (abrir o chat, voltar ao app)
export function conferirConversas(aid = null) {
  for (const [k, tick] of ticks) if (!aid || k.startsWith(`${aid}/`)) tick();
}
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') conferirConversas(); });
// ao abrir o app: retoma respostas que ainda não chegaram (até 1 dia)
export function retomarConversas() {
  for (const c of Object.values(todas())) for (const m of c.msgs) if (m.de === 'ia' && ['aguardando', 'atrasada'].includes(m.status) && Date.now() - m.n < 864e5) acompanhar(c.aid, m.n);
}

// ---------- correção proposta ----------
function descreverCorrecao(corr, a) {
  const exs = a.sessao?.exercicios || [];
  return (corr?.exercicios || []).map((op) => {
    if (op.novo) return `+ ${nomeEx(op.nome_garmin)}: ${seriesTxt(op.series)}`;
    const atual = exs[op.indice];
    const nome = nomeEx(atual?.nome || atual?.categoria);
    if (op.remover) return `${nome}: não foi feito (sai da sessão)`;
    const novoNome = op.nome_garmin && op.nome_garmin !== atual?.nome ? `${nomeEx(op.nome_garmin)} (o relógio registrou ${nome})` : nome;
    return `${novoNome}: ${seriesTxt(op.series)}${atual ? ` · era ${seriesTxt(atual.series)}` : ''}`;
  });
}
async function aplicar(a, m) {
  const ok = await dispararAnalise('manual', { correcao: JSON.stringify({ aid: a.activityId, exercicios: m.correcao?.exercicios || [], nota: m.nota || m.correcao?.resumo || null }) });
  if (!ok) return;
  atualizarMsg(a.activityId, m.n, { aplicada: 'sim', aplicadaTs: Date.now() });
  snackbar(m.correcao ? 'Corrigindo — o parecer novo chega em 2 a 4 min.' : 'Refazendo o parecer — chega em 2 a 4 min.');
}

// ---------- tela ----------
const SUGESTOES = ['O relógio registrou a carga errada', 'Troquei um exercício', 'Senti dor durante o treino', 'O que melhorar na próxima?'];
export function abrirChat(a, tipo) {
  const aid = a.activityId;
  const box = el(`<div class="chat"><h3>Conversar sobre o treino</h3><p class="sub">${esc(tituloDe(a, tipo))}</p>
    <div class="chat-msgs" aria-live="polite"></div>
    <form class="chat-form"><textarea id="chat-txt" rows="2" maxlength="800" placeholder="Ex.: o relógio leu 0 kg no stiff, fiz 3 × 8 com 60 kg"></textarea>
      <button class="btn pri" type="submit">Enviar</button></form>
    <p class="nota chat-nota">A IA responde em 1–2 min; pode fechar o app e voltar depois. A conversa fica só no seu repositório privado.</p></div>`);
  const lista = box.querySelector('.chat-msgs'), form = box.querySelector('form'), txt = box.querySelector('textarea'), btn = form.querySelector('button');
  const render = () => {
    const conv = conversaDe(aid);
    const msgs = conv?.msgs || [];
    const esperando = msgs.some((m) => m.status === 'aguardando');
    btn.disabled = esperando || !pat();
    lista.innerHTML = '';
    if (!pat()) lista.append(el('<p class="nota">Para conversar, configure o token do GitHub em Ajustes (o mesmo da análise do Garmin).</p>'));
    else if (!msgs.length) {
      lista.append(el(`<p class="nota">Conte o que aconteceu: o relógio leu algo errado, você trocou um exercício, sentiu alguma dor. Se for dado errado, a IA propõe a correção e você aplica com um toque.</p>`));
      const sug = el(`<div class="chat-sug">${SUGESTOES.map((s) => `<button type="button" class="chip">${esc(s)}</button>`).join('')}</div>`);
      sug.querySelectorAll('button').forEach((b) => { b.onclick = () => { txt.value = `${b.textContent}: `; txt.focus(); }; });
      lista.append(sug);
    }
    for (const m of msgs) {
      if (m.de === 'eu') { lista.append(el(`<div class="balao eu">${esc(m.texto)}</div>`)); continue; }
      if (m.status === 'aguardando') { lista.append(el('<div class="balao ia digitando"><span></span><span></span><span></span><small>respondendo… (1–2 min)</small></div>')); continue; }
      if (m.status === 'atrasada') {
        const b = el('<div class="balao ia nota">A resposta está demorando. Ela ainda pode chegar; toque para conferir de novo.</div>');
        b.onclick = () => { atualizarMsg(aid, m.n, { status: 'aguardando' }); polls.delete(`${aid}/${m.n}`); acompanhar(aid, m.n); };
        lista.append(b); continue;
      }
      if (m.status === 'erro') { lista.append(el(`<div class="balao ia nota">Não consegui responder agora (${esc(m.erro || 'erro')}). Tente mandar de novo.</div>`)); continue; }
      const bal = el(`<div class="balao ia"><p>${esc(m.texto)}</p><small>${esc(m.modelo || 'IA')}</small></div>`);
      if ((m.correcao || m.refazer) && m.aplicada !== 'nao') {
        const linhas = m.correcao ? descreverCorrecao(m.correcao, a) : [];
        const card = el(`<div class="chat-corr">
          <p class="k">${m.correcao ? 'Correção proposta' : 'Refazer o parecer'}</p>
          ${linhas.map((l) => `<p>${esc(l)}</p>`).join('')}${!m.correcao && m.nota ? `<p>${esc(m.nota)}</p>` : ''}
          ${m.aplicada === 'sim' ? `<p class="ok">${m.correcao ? 'Aplicada' : 'Pedido'} — o parecer novo chega em 2 a 4 min.</p>`
    : `<div class="acoes"><button type="button" class="btn pri peq" data-a="sim">${m.correcao ? 'Aplicar e refazer o parecer' : 'Refazer o parecer com isso'}</button><button type="button" class="btn peq" data-a="nao">Agora não</button></div>`}</div>`);
        card.querySelector('[data-a="sim"]')?.addEventListener('click', () => aplicar(a, m));
        card.querySelector('[data-a="nao"]')?.addEventListener('click', () => atualizarMsg(aid, m.n, { aplicada: 'nao' }));
        bal.append(card);
      }
      lista.append(bal);
    }
    lista.scrollTop = lista.scrollHeight;
  };
  form.onsubmit = async (ev) => {
    ev.preventDefault();
    const texto = txt.value.trim();
    if (!texto || btn.disabled) return;
    btn.disabled = true;
    try { await enviar(a, tipo, texto); txt.value = ''; } catch (e) { snackbar(`Não consegui enviar: ${e.message}`); }
    render();
  };
  aberto = { aid, render };
  const fundo = abrirSheet(box, { classe: 'sheet-chat' });
  new MutationObserver((_, o) => { if (!fundo.isConnected) { if (aberto?.aid === aid) aberto = null; o.disconnect(); } }).observe(document.body, { childList: true });
  render();
  conferirConversas(aid);
}
// v10.4: o push "a IA respondeu" abre o chat daquele treino (./?chat=<activityId>)
export async function abrirChatPorId(aid) {
  const { carregarAnalises, dados } = await import('./garmin.js');
  await carregarAnalises();
  const id = Number(aid);
  const acha = (doc) => (doc?.doc?.analises || []).find((x) => x.activityId === id);
  const a = acha(dados.forca) || acha(dados.analises) || acha(dados.extras);
  if (!a) { snackbar('Não achei esse treino — ele pode ter saído da lista de análises.'); return; }
  abrirChat(a, dados.forca && acha(dados.forca) ? 'forca' : acha(dados.extras) ? 'extra' : 'corrida');
}
export const temConversa = (aid) => !!conversaDe(aid)?.msgs?.length;
