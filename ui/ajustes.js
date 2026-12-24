// Rotina v9 — Ajustes: tema, saúde do sistema, Garmin, notificação, viagens, backup, versão.
import * as D from '../derive.js';
import * as S from '../store.js';
import { el, esc, params, fmtData, hojeKey, snackbar, abrirSheet, fecharSheet, IC, ctx, irPara, viagensCfg } from './base.js';
import { dados, fetchDados, carregarAnalises, patGarmin } from './garmin.js';

export const PALETAS = [
  ['ciano', 'Azul-noite + ciano', 'calmo e técnico', '#0b1220', '#22d3ee', '#f59e0b'],
  ['lima', 'Grafite + verde-limão', 'esporte, performance', '#0f1112', '#c6f432', '#38bdf8'],
  ['laranja', 'Grafite + laranja', 'energia, calor', '#111111', '#ff6b2c', '#2dd4bf'],
];
const COR_FUNDO = { ciano: ['#0b1220', '#f3f6fb'], lima: ['#0f1112', '#f4f6f1'], laranja: ['#111111', '#f7f4f1'] };

export function aplicarTema(st = S.getState()) {
  const paleta = params.get('paleta') || st.settings.paleta || 'ciano'; // dev: ?paleta=lima&tema=light
  const modo = params.get('tema') || st.settings.tema || 'dark'; // v9: escuro é o padrão (ele prefere); 'auto' segue o sistema
  const r = document.documentElement;
  r.dataset.paleta = paleta;
  const escuro = modo === 'dark' || (modo === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  r.dataset.tema = escuro ? 'dark' : 'light';
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', COR_FUNDO[paleta][escuro ? 0 : 1]));
}

const ROT = {
  ok: 'ok', garmin_auth: 'conexão com a Garmin expirou', gemini_quota: 'IA sem quota — o próximo ciclo tenta sozinho',
  gemini_timeout: 'IA demorou demais — o próximo ciclo tenta sozinho', erro: 'erro na última execução', garmin_bloqueio: 'Garmin bloqueou o último ciclo — passa sozinho',
};
function checarSaude(st, sp) {
  const horas = (iso) => (iso ? Math.round((Date.now() - new Date(iso).getTime()) / 36e5) : null);
  const itens = [];
  if (!sp?.ultimaExecucao) itens.push(['warn', 'Pipeline do Garmin sem execuções']);
  else {
    const h = horas(sp.ultimaExecucao);
    if (sp.status === 'garmin_bloqueio' && sp.sustentado) itens.push(['warn', `Garmin bloqueado há ~${sp.horasSemSucesso || '24+'}h — a renovação do token no notebook parou. Abra e ligue o notebook na tomada.`]);
    else if (sp.status === 'garmin_bloqueio') itens.push(['info', 'O Garmin bloqueou o último ciclo — passa sozinho']);
    else if (sp.status !== 'ok') itens.push(['warn', `Pipeline: ${ROT[sp.status] || sp.status}`]);
    else if (h > 26) itens.push(['warn', `Pipeline parado há ${Math.round(h / 24)} dia(s)`]);
    else itens.push(['ok', `Pipeline do Garmin rodou há ${h < 1 ? 'menos de 1h' : `${h}h`}${sp.modeloIA ? ` · ${sp.modeloTrocou || sp.modeloIA}` : ''}`]);
    if (sp.claudeFalhou) itens.push(['info', `Claude indisponível no último ciclo — a análise saiu pelo Gemini (${sp.claudeFalhou.slice(0, 90)})`]);
    if (sp.pushErro) itens.push(['warn', 'A notificação falhou no último envio — desligue e ligue o toggle abaixo e recole o Secret PUSH_SUBSCRIPTION']);
  }
  const seteD = D.addDays(hojeKey(), -7);
  const sem = (dados.historico?.corridas || []).filter((c) => c.date >= seteD && (c.distanciaKm || 0) >= 1 && !(dados.analises?.porData?.[c.date] || []).some((a) => a.activityId === c.activityId));
  itens.push(sem.length ? ['warn', `${sem.length} corrida(s) da semana sem análise`] : ['ok', 'Análises de corrida em dia']);
  itens.push(patGarmin() ? ['ok', 'Token do GitHub salvo — busca rápida ativa'] : ['info', 'Sem token do GitHub — o app só atualiza nos horários automáticos']);
  const bk = st.settings.lastBackupTs ? D.diffDays(D.dateKey(new Date(st.settings.lastBackupTs)), hojeKey()) : null;
  itens.push(bk === null ? ['warn', 'Nenhum backup ainda — os dados vivem só neste aparelho'] : bk > 30 ? ['warn', `Último backup há ${bk} dias`] : ['ok', `Backup em dia (${bk === 0 ? 'hoje' : `há ${bk}d`})`]);
  return itens;
}
export async function atualizarBadgeSaude() {
  const sp = dados.status || await fetchDados('pipeline-status.json');
  dados.status = sp;
  const h = sp?.ultimaExecucao ? (Date.now() - new Date(sp.ultimaExecucao).getTime()) / 36e5 : Infinity;
  const alerta = !sp || (sp.status !== 'ok' && sp.status !== 'garmin_bloqueio') || (sp.status === 'garmin_bloqueio' && !!sp.sustentado) || h > 48 || !!sp.pushErro;
  document.querySelectorAll('#btn-ajustes').forEach((b) => b.classList.toggle('alerta', alerta));
}

function urlB64(s) { const b = (s + '='.repeat((4 - s.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/'); return Uint8Array.from([...atob(b)].map((c) => c.charCodeAt(0))); }

export async function exportarBackup() {
  const json = S.exportJSON();
  const nome = `rotina-backup-${hojeKey()}.json`;
  const file = new File([json], nome, { type: 'application/json' });
  try {
    if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: nome });
    else throw new Error('sem share');
  } catch {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    a.download = nome; a.click(); URL.revokeObjectURL(a.href);
  }
  S.setSetting('lastBackupTs', Date.now());
}

export function renderAjustes(root) {
  const st = S.getState();
  const key = hojeKey();
  const topo = el(`<header class="pagina-topo esq"><button class="icone-btn" id="v" aria-label="Voltar">${IC.voltar}</button><h1>Ajustes</h1></header>`);
  topo.querySelector('#v').onclick = () => irPara('hoje');
  root.append(topo);

  // tema
  const pal = st.settings.paleta || 'ciano', modo = st.settings.tema || 'dark';
  const cardT = el(`<section><p class="k">Tema de cores</p><div class="paletas">${PALETAS.map(([id, nome, desc, f, a, b]) => `
    <button class="paleta ${id === pal ? 'sel' : ''}" data-p="${id}" aria-pressed="${id === pal}"><span class="amostra" style="background:${f}"><i style="background:${a}"></i><i style="background:${b}"></i></span><span><b>${nome}</b><small>${desc}</small></span></button>`).join('')}</div>
    <p class="k">Claro ou escuro</p><div class="chips">${[['dark', 'Escuro'], ['light', 'Claro'], ['auto', 'Igual ao sistema']].map(([v, r]) => `<button class="chip ${v === modo ? 'sel' : ''}" data-m="${v}" aria-pressed="${v === modo}">${r}</button>`).join('')}</div></section>`);
  cardT.querySelectorAll('[data-p]').forEach((b) => { b.onclick = () => { S.setSetting('paleta', b.dataset.p); aplicarTema(); }; });
  cardT.querySelectorAll('[data-m]').forEach((b) => { b.onclick = () => { S.setSetting('tema', b.dataset.m); aplicarTema(); }; });
  root.append(cardT);

  // saúde
  const cardS = el(`<section><p class="k">Saúde do sistema</p><div class="card"><div class="saude"><p class="sub">verificando…</p></div></div></section>`);
  root.append(cardS);
  Promise.all([fetchDados('pipeline-status.json'), carregarAnalises()]).then(([sp]) => {
    dados.status = sp;
    const box = cardS.querySelector('.saude');
    if (!box.isConnected) return;
    box.innerHTML = checarSaude(S.getState(), sp).map(([n, t]) => `<p class="saude-item ${n}"><i></i><span>${esc(t)}</span></p>`).join('');
    atualizarBadgeSaude();
  });

  // Garmin / GitHub
  const tem = !!st.settings.garminPat;
  const cardG = el(`<section><p class="k">Garmin</p><div class="card">
    <p class="sub">Token do GitHub (fine-grained, só o repo habitos-app: Actions RW + Contents R). Ativa a busca rápida depois do treino. Fica só neste aparelho.</p>
    <div class="campo"><input type="password" id="pat" placeholder="${tem ? '•••••••• token salvo' : 'github_pat_…'}" aria-label="Token do GitHub"><button class="btn pri peq" id="sv">Salvar</button></div>
    ${tem ? '<button class="link" id="rm">remover o token deste aparelho</button>' : ''}</div></section>`);
  cardG.querySelector('#sv').onclick = () => { const v = cardG.querySelector('#pat').value.trim(); if (!v) return snackbar('Cole o token antes de salvar.'); S.setSetting('garminPat', v); snackbar('Token salvo.'); };
  cardG.querySelector('#rm')?.addEventListener('click', () => { S.setSetting('garminPat', null); snackbar('Token removido.'); });
  root.append(cardG);

  // notificação push
  const cardP = el(`<section><p class="k">Notificação</p><div class="card">
    <div class="linha-toggle"><span><b>Avisar quando o Garmin trouxer treino novo</b><small>funciona com o app fechado</small></span><button class="toggle ${st.settings.pushAtivo ? 'on' : ''}" id="tp" aria-pressed="${!!st.settings.pushAtivo}" aria-label="Notificação de atividade"><span></span></button></div>
    <div id="ps"></div></div></section>`);
  const ps = cardP.querySelector('#ps');
  const mostrar = (sub) => {
    ps.innerHTML = '<p class="sub">Cole isto no Secret <b>PUSH_SUBSCRIPTION</b> do repo (Settings → Secrets → Actions). Só uma vez.</p><textarea readonly class="json"></textarea><button class="btn sec peq" id="cp">Copiar</button>';
    ps.querySelector('textarea').value = JSON.stringify(sub);
    ps.querySelector('#cp').onclick = async () => { try { await navigator.clipboard.writeText(JSON.stringify(sub)); snackbar('Copiado.'); } catch { snackbar('Não consegui copiar — selecione o texto.'); } };
  };
  if (st.settings.pushAtivo && st.settings.pushSubscription) mostrar(st.settings.pushSubscription);
  cardP.querySelector('#tp').onclick = async () => {
    if (S.getState().settings.pushAtivo) {
      S.setSetting('pushAtivo', false);
      try { await (await (await navigator.serviceWorker?.getRegistration())?.pushManager.getSubscription())?.unsubscribe(); } catch { /* ok */ }
      return;
    }
    if (!('PushManager' in window)) return snackbar('Este navegador não tem notificação push.');
    if (Notification.permission !== 'granted' && await Notification.requestPermission() !== 'granted') return snackbar('Sem permissão de notificação.');
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlB64(ctx.vapid) })).toJSON();
      S.setSetting('pushSubscription', sub);
      S.setSetting('pushAtivo', true);
      snackbar('Inscrição criada — falta colar no Secret do GitHub.');
    } catch { snackbar('Não consegui criar a inscrição neste aparelho.'); }
  };
  root.append(cardP);

  // viagens
  const vgs = [...viagensCfg()].sort((a, b) => (a.ini < b.ini ? -1 : 1)).filter((v) => v.fim >= D.addDays(key, -60));
  const cardV = el(`<section><p class="k">Viagens</p><div class="card"><p class="sub">Nos dias de viagem os treinos saem da cobrança da semana.</p><div id="vl"></div><button class="btn sec peq" id="va">${IC.mais}Adicionar viagem</button></div></section>`);
  for (const v of vgs) {
    const r = el(`<div class="linha-k"><span>${fmtData(v.ini)} – ${fmtData(v.fim)}${D.emViagem(key, [v]) ? ' · agora' : ''}</span><button class="link" aria-label="remover viagem">remover</button></div>`);
    r.querySelector('button').onclick = () => { S.setSetting('viagens', viagensCfg().filter((x) => !(x.ini === v.ini && x.fim === v.fim))); snackbar('Viagem removida.', () => S.setSetting('viagens', [...viagensCfg(), v])); };
    cardV.querySelector('#vl').append(r);
  }
  cardV.querySelector('#va').onclick = () => {
    const box = el(`<div><h3>Nova viagem</h3><label class="k" for="i">Primeiro dia</label><input type="date" id="i" class="data" value="${key}"><label class="k" for="f">Último dia</label><input type="date" id="f" class="data" value="${key}"><button class="btn pri largo" id="ok">Adicionar</button></div>`);
    box.querySelector('#ok').onclick = () => {
      const ini = box.querySelector('#i').value, fim = box.querySelector('#f').value;
      if (!ini || !fim || fim < ini) return snackbar('O último dia vem depois do primeiro.');
      S.setSetting('viagens', [...viagensCfg(), { ini, fim }]); fecharSheet(); snackbar('Viagem cadastrada.');
    };
    abrirSheet(box);
  };
  root.append(cardV);

  // backup
  const bk = st.settings.lastBackupTs ? D.diffDays(D.dateKey(new Date(st.settings.lastBackupTs)), key) : null;
  const cardB = el(`<section><p class="k">Backup</p><div class="card"><p class="sub">${st.events.length} registros · ${bk === null ? 'nenhum backup ainda' : bk === 0 ? 'backup hoje' : `último backup há ${bk} dias`}. Os dados ficam só neste aparelho — inclusive os antigos de dieta, que continuam no backup.</p>
    <div class="botoes"><button class="btn pri" id="ex">Exportar</button><button class="btn sec" id="im">Importar</button></div><input type="file" accept="application/json,.json" id="arq" hidden></div></section>`);
  cardB.querySelector('#ex').onclick = exportarBackup;
  cardB.querySelector('#im').onclick = () => cardB.querySelector('#arq').click();
  cardB.querySelector('#arq').onchange = async (e) => { try { snackbar(`Backup importado: ${S.importJSON(await e.target.files[0].text())} registros novos.`); } catch (err) { snackbar(`Erro ao importar: ${err.message}`); } };
  root.append(cardB);

  const cardU = el(`<section><div class="card linha-k"><span><b>Rotina v${ctx.versao}</b><small class="sub"> · ${st.settings.tema === 'light' ? 'claro' : 'escuro'}</small></span><button class="btn sec peq" id="up">Buscar atualização</button></div>
    <button class="linha-acao" id="gal">Ver todos os desenhos de exercício<span class="seta">›</span></button></section>`);
  cardU.querySelector('#up').onclick = async (e) => { e.target.textContent = 'Buscando…'; try { await (await navigator.serviceWorker?.getRegistration())?.update(); } catch { /* offline */ } setTimeout(() => location.reload(), 1200); };
  cardU.querySelector('#gal').onclick = () => ctx.galeria?.();
  root.append(cardU);
}
