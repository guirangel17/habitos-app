// Rotina v9.8 — avaliação de execução por vídeo.
// O VÍDEO NUNCA SAI DO CELULAR: o app tira ~10 fotos do trecho escolhido (canvas), sobe só as fotos no
// repositório PRIVADO guirangel17/habitos-videos e dispara o workflow de lá, onde o Claude (assinatura
// Pro do atleta) avalia com a régua do catálogo (passos + erros + joelho/fascite). O resultado volta em
// resultados/<id>.json. Token: o mesmo garminPat do celular, com acesso também a habitos-videos
// (Contents RW + Actions RW). Nada disso passa pelo repo público.
import * as S from '../store.js';
import { el, esc, abrirSheet, fecharSheet, snackbar, hojeKey, fmtData, IC, ctx } from './base.js';

const REPO = 'https://api.github.com/repos/guirangel17/habitos-videos';
const N_FOTOS = 10;
const LADO_MAX = 720;
const pat = () => S.getState().settings.garminPat || null;
export const avaliacoes = () => S.getState().settings.avaliacoes || [];
const salvarAv = (lista) => S.setSetting('avaliacoes', lista.slice(-40));
const atualizarAv = (id, patch) => salvarAv(avaliacoes().map((a) => (a.id === id ? { ...a, ...patch } : a)));

// também usado pelo chat do treino (ui/chat.js): mesmo repo privado, mesmo token
export async function apiPrivado(caminho, opts = {}) { return api(caminho, opts); }
async function api(caminho, opts = {}) {
  const r = await fetch(`${REPO}${caminho}`, {
    ...opts,
    headers: { Authorization: `Bearer ${pat()}`, Accept: 'application/vnd.github+json', ...(opts.headers || {}) },
    cache: 'no-store',
  });
  return r;
}

// ---------- extrair fotos do vídeo (no aparelho) ----------
function esperar(video, evento) {
  return new Promise((ok, erro) => {
    const t = setTimeout(() => erro(new Error(`vídeo não respondeu (${evento})`)), 8000);
    video.addEventListener(evento, () => { clearTimeout(t); ok(); }, { once: true });
  });
}
async function extrairFotos(video, ini, fim) {
  const fotos = [];
  const esc = Math.min(1, LADO_MAX / Math.max(video.videoWidth, video.videoHeight));
  const cv = document.createElement('canvas');
  cv.width = Math.round(video.videoWidth * esc);
  cv.height = Math.round(video.videoHeight * esc);
  const g = cv.getContext('2d');
  for (let i = 0; i < N_FOTOS; i++) {
    const t = ini + ((fim - ini) * i) / (N_FOTOS - 1);
    video.currentTime = Math.min(t, video.duration - 0.05);
    await esperar(video, 'seeked');
    g.drawImage(video, 0, 0, cv.width, cv.height);
    fotos.push(cv.toDataURL('image/jpeg', 0.8));
  }
  return fotos;
}

// ---------- fluxo: escolher vídeo → trecho → fotos → enviar ----------
export function sheetAvaliarVideo(ex) {
  if (!pat()) {
    abrirSheet(el(`<div><h3>Avaliar execução por vídeo</h3><p class="sub">Precisa do token do GitHub salvo em Ajustes → Garmin (o mesmo da busca rápida), com acesso também ao repositório privado habitos-videos.</p></div>`));
    return;
  }
  let vista = ex.prim.some((m) => ['quadriceps', 'adutor', 'gluteo_medio'].includes(m)) ? 'frente' : 'lado';
  const box = el(`<div class="video-av"><h3>Avaliar: ${esc(ex.nome)}</h3>
    <p class="sub">Grave 3 a 5 repetições com o corpo inteiro no quadro e o celular parado na altura do quadril. O vídeo fica no celular: só ${N_FOTOS} fotos vão para a avaliação, num repositório privado.</p>
    <label class="btn pri largo" for="arq">${IC.play}Gravar ou escolher vídeo</label>
    <input type="file" id="arq" accept="video/*" hidden>
    <div id="etapa2" class="oculto">
      <video id="vd" playsinline muted preload="auto"></video>
      <p class="k">Trecho do movimento</p>
      <label class="faixa-rot">Começa em <b id="ri">0,0 s</b><input type="range" id="ini" min="0" step="0.1" value="0"></label>
      <label class="faixa-rot">Termina em <b id="rf">0,0 s</b><input type="range" id="fim" min="0" step="0.1" value="0"></label>
      <p class="k">De onde a câmera filmou</p>
      <div class="chips" id="vistas"></div>
      <input type="text" id="obs" class="data" placeholder="Algo a observar? (opcional)" maxlength="140" aria-label="Observação opcional">
      <button class="btn sec largo" id="gerar">Gerar as fotos</button>
    </div>
    <div id="etapa3" class="oculto"><p class="k">Fotos que vão para a avaliação</p><div class="fotos" id="fotos"></div>
      <button class="btn pri largo" id="enviar">Enviar para avaliação</button></div>
  </div>`);
  const vd = box.querySelector('#vd'), ini = box.querySelector('#ini'), fim = box.querySelector('#fim');
  const fmt = (s) => `${Number(s).toFixed(1).replace('.', ',')} s`;
  let fotos = [];
  const desenharVistas = () => {
    const w = box.querySelector('#vistas');
    w.innerHTML = '';
    for (const [v, r] of [['lado', 'De lado'], ['frente', 'De frente'], ['tras', 'De trás']]) {
      const b = el(`<button class="chip ${v === vista ? 'sel' : ''}" aria-pressed="${v === vista}">${r}</button>`);
      b.onclick = () => { vista = v; desenharVistas(); };
      w.append(b);
    }
  };
  desenharVistas();
  box.querySelector('#arq').onchange = async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    vd.src = URL.createObjectURL(f);
    try { await esperar(vd, 'loadedmetadata'); } catch { snackbar('Não consegui abrir esse vídeo.'); return; }
    const d = Math.max(0.5, vd.duration || 0);
    ini.max = fim.max = d.toFixed(1);
    ini.value = '0'; fim.value = d.toFixed(1);
    box.querySelector('#ri').textContent = fmt(0); box.querySelector('#rf').textContent = fmt(d);
    box.querySelector('#etapa2').classList.remove('oculto');
    box.querySelector('#etapa3').classList.add('oculto');
  };
  const mover = (campo, rot) => { vd.currentTime = Number(campo.value); box.querySelector(rot).textContent = fmt(campo.value); };
  ini.oninput = () => { if (+ini.value > +fim.value - 0.5) ini.value = Math.max(0, +fim.value - 0.5); mover(ini, '#ri'); };
  fim.oninput = () => { if (+fim.value < +ini.value + 0.5) fim.value = +ini.value + 0.5; mover(fim, '#rf'); };
  box.querySelector('#gerar').onclick = async (e) => {
    e.target.textContent = 'Gerando…';
    try {
      fotos = await extrairFotos(vd, +ini.value, +fim.value);
      box.querySelector('#fotos').innerHTML = fotos.map((f, i) => `<figure><img src="${f}" alt="foto ${i + 1}"><figcaption>${i + 1}</figcaption></figure>`).join('');
      box.querySelector('#etapa3').classList.remove('oculto');
      box.querySelector('#fotos').scrollIntoView({ behavior: 'smooth' });
    } catch (err) { snackbar(`Não consegui tirar as fotos: ${err.message}`); }
    e.target.textContent = 'Gerar as fotos de novo';
  };
  box.querySelector('#enviar').onclick = async (e) => {
    e.target.disabled = true;
    e.target.textContent = 'Enviando…';
    try {
      const id = await enviar(ex, fotos, vista, box.querySelector('#obs').value.trim());
      fecharSheet();
      snackbar('Enviado. A avaliação chega em 1 a 3 minutos — aparece no exercício.');
      acompanhar(id);
    } catch (err) {
      e.target.disabled = false;
      e.target.textContent = 'Tentar de novo';
      snackbar(`Falhou: ${err.message}`);
    }
  };
  abrirSheet(box, { classe: 'alta' });
}

async function enviar(ex, fotos, vista, obs) {
  const date = hojeKey();
  const id = `${date}-${ex.id}-${Math.random().toString(36).slice(2, 7)}`.replace(/[^A-Za-z0-9_-]/g, '-');
  const meta = { exercicio: ex.id, nome: ex.nome, passos: ex.passos, erros: ex.erros || [], joelho: ex.joelho || null, fascite: ex.fascite || null, vista, obs: obs || null, data: date };
  const arquivos = [
    ...fotos.map((f, i) => [`f${String(i + 1).padStart(2, '0')}.jpg`, f.split(',')[1]]),
    ['meta.json', btoa(unescape(encodeURIComponent(JSON.stringify(meta))))],
  ];
  // um arquivo por vez: escritas paralelas no mesmo branch dão conflito (409)
  for (const [nome, b64] of arquivos) {
    const r = await api(`/contents/pedidos/${id}/${nome}`, { method: 'PUT', body: JSON.stringify({ message: `pedido ${id}: ${nome}`, content: b64 }) });
    if (!r.ok) throw new Error(r.status === 404 || r.status === 403 ? 'o token não tem acesso ao habitos-videos (ver Ajustes)' : `upload ${r.status}`);
  }
  const d = await api('/actions/workflows/avaliar.yml/dispatches', { method: 'POST', body: JSON.stringify({ ref: 'main', inputs: { pedido: id } }) });
  if (d.status !== 204) throw new Error(`disparo ${d.status}`);
  salvarAv([...avaliacoes(), { id, ex: ex.id, nome: ex.nome, date, vista, status: 'avaliando', enviadoTs: Date.now() }]);
  return id;
}

// ---------- acompanhar até o resultado chegar ----------
const polls = new Map();
export function acompanhar(id) {
  if (polls.has(id) || !pat()) return;
  const fim = Date.now() + 10 * 60e3;
  const tick = async () => {
    const r = await api(`/contents/resultados/${id}.json?ref=main`, { headers: { Accept: 'application/vnd.github.raw+json' } }).catch(() => null);
    if (r?.ok) {
      const res = await r.json();
      clearInterval(polls.get(id)); polls.delete(id);
      atualizarAv(id, { status: res.erro ? 'erro' : 'pronta', resultado: res });
      snackbar(res.erro ? 'A avaliação do vídeo falhou — toque no exercício para ver.' : 'Avaliação da execução pronta ✓');
      ctx.render();
    } else if (Date.now() > fim) {
      clearInterval(polls.get(id)); polls.delete(id);
      atualizarAv(id, { status: 'atrasada' });
    }
  };
  polls.set(id, setInterval(tick, 20e3));
  setTimeout(tick, 45e3);
}
// ao abrir o app: retoma as que ainda não voltaram (até 1 dia)
export function retomarPendentes() {
  for (const a of avaliacoes()) if (['avaliando', 'atrasada'].includes(a.status) && Date.now() - a.enviadoTs < 864e5) acompanhar(a.id);
}

// ---------- mostrar ----------
const ICO_ST = { ok: IC.check, atencao: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 8v5M12 16.5v.5"/><circle cx="12" cy="12" r="9"/></svg>', nao_visivel: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="8" stroke-dasharray="3 3"/></svg>' };
const ROT_ST = { ok: 'ok', atencao: 'atenção', nao_visivel: 'não deu para ver' };

export function listaAvaliacoes(exId) {
  const lista = avaliacoes().filter((a) => a.ex === exId).reverse();
  if (!lista.length) return null;
  const w = el('<div class="av-lista"></div>');
  for (const a of lista) {
    const res = a.resultado;
    const b = el(`<button class="av-item"><span><b>${fmtData(a.date)}</b><small>${a.status === 'pronta' ? esc(res.resumo).slice(0, 70) + '…' : a.status === 'erro' ? 'falhou — toque para ver' : 'avaliando…'}</small></span>
      ${a.status === 'pronta' && res.nota != null ? `<span class="ia-nota">${res.nota}<small>/10</small></span>` : ''}</button>`);
    b.onclick = () => sheetResultado(a);
    w.append(b);
  }
  return w;
}

export function sheetResultado(a) {
  const res = a.resultado || {};
  const box = el(`<div class="video-res"><p class="k">${fmtData(a.date)} · vídeo ${a.vista === 'frente' ? 'de frente' : a.vista === 'tras' ? 'de trás' : 'de lado'}</p>
    <h3>${esc(a.nome)}</h3>
    ${a.status !== 'pronta' ? `<p class="sub">${a.status === 'erro' ? `A avaliação falhou: ${esc(res.erro || '')}` : 'Ainda avaliando — costuma levar de 1 a 3 minutos.'}</p>` : `
    <div class="ia-cab"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/></svg>
      <span><b>Avaliação da execução</b><small>${esc(res.modelo || 'Claude')} · ${res.fotos || ''} fotos do seu vídeo</small></span>${res.nota != null ? `<span class="ia-nota">${res.nota}<small>/10</small></span>` : ''}</div>
    <div class="ia-corpo"><p>${esc(res.resumo)}</p>
      <ul class="av-check">${(res.checklist || []).map((c) => `<li class="st-${esc(c.status)}"><span class="st">${ICO_ST[c.status] || ''}</span><span><b>${esc(c.item)}</b> <small>${ROT_ST[c.status] || ''}${c.foto ? ` · foto ${c.foto}` : ''}</small><br>${esc(c.comentario)}</span></li>`).join('')}</ul>
      <p class="ia-dica"><b>Para a próxima série:</b> ${esc(res.dica)}</p>
      ${res.camera ? `<p class="sub">Câmera: ${esc(res.camera)}</p>` : ''}</div>`}
    <p class="k">As fotos avaliadas</p><div class="fotos" id="fotos"><p class="sub">carregando…</p></div></div>`);
  abrirSheet(box, { classe: 'alta' });
  carregarFotos(a.id, box.querySelector('#fotos'));
}

async function carregarFotos(id, alvo) {
  try {
    const r = await api(`/contents/pedidos/${id}?ref=main`);
    if (!r.ok) throw new Error(r.status);
    const itens = (await r.json()).filter((x) => x.name.endsWith('.jpg')).sort((x, y) => (x.name < y.name ? -1 : 1));
    alvo.innerHTML = '';
    for (const [i, it] of itens.entries()) {
      const b = await (await api(`/contents/${it.path}?ref=main`, { headers: { Accept: 'application/vnd.github.raw+json' } })).blob();
      alvo.append(el(`<figure><img src="${URL.createObjectURL(b)}" alt="foto ${i + 1}"><figcaption>${i + 1}</figcaption></figure>`));
    }
  } catch { alvo.innerHTML = '<p class="sub">As fotos não estão disponíveis (apagadas depois de 120 dias ou sem acesso).</p>'; }
}
