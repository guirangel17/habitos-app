// Rotina v9 — utilidades de interface compartilhadas por todas as telas.
import * as D from '../derive.js';
import * as S from '../store.js';

export const params = new URLSearchParams(location.search);

// TODA lógica de tempo passa por agora()/hojeKey() — dev: ?hoje=YYYY-MM-DD&agora=HH:MM
export function agora() {
  const base = params.get('hoje') ? D.parseKey(params.get('hoje')) : new Date();
  if (params.get('agora')) {
    const [h, m] = params.get('agora').split(':').map(Number);
    base.setHours(h, m, 0, 0);
  } else if (params.get('hoje')) {
    const real = new Date();
    base.setHours(real.getHours(), real.getMinutes(), real.getSeconds());
  }
  return base;
}
export const hojeKey = () => D.dateKey(agora());

export const $ = (sel) => document.querySelector(sel);
export function el(html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}
export const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const DIA_NOME = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
export const DIA_CURTO = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'];
export const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const plural = (n, um, varios) => (n === 1 ? um : varios);
export const num = (x, casas = 1) => (x == null ? '–' : Number(x).toFixed(casas).replace('.', ',').replace(/,0$/, ''));
export function fmtData(key) {
  const d = D.parseKey(key);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
}
export const fmtDiaLongo = (key) => { const d = D.parseKey(key); return `${DIA_NOME[d.getDay()]}, ${d.getDate()} de ${MESES[d.getMonth()]}`; };
export const viagensCfg = () => S.getState().settings.viagens || [];

// contexto de navegação: a tela que está aberta e o render global (app.js preenche)
export const ctx = {
  aba: 'hoje',
  sub: { academia: 'treinos', corrida: 'plano', progresso: 'geral' },
  diaAcademia: null, // dia selecionado na Academia (null = treino de hoje ou o próximo)
  semAcademia: null,
  semCorrida: null, // segunda da semana exibida na Corrida (null = semana atual) // segunda da semana exibida na Academia (null = semana atual)
  render: () => {},
};
export function irPara(aba, extra = {}) {
  ctx.aba = aba;
  Object.assign(ctx, extra);
  ctx.render();
  window.scrollTo(0, 0);
}

// ---------- botão voltar do Android: fecha UMA camada por vez ----------
// Mecânica: uma entrada-sentinela no history; o popstate desfaz a camada do topo. Toda camada
// nova (sheet, overlay) chama protegerVoltar() ao abrir — senão o voltar fecha o app no meio.
let sentinela = false;
export function protegerVoltar() {
  if (!sentinela) { sentinela = true; history.pushState({ pampulha: 1 }, ''); }
}
export function liberarSentinela() { sentinela = false; }

// ---------- snackbar com desfazer ----------
let snackTimer = null;
export function snackbar(msg, undoFn) {
  $('.snackbar')?.remove();
  clearTimeout(snackTimer);
  const sb = el(`<div class="snackbar" role="status"><span>${esc(msg)}</span>${undoFn ? '<button>Desfazer</button>' : ''}</div>`);
  if (undoFn) sb.querySelector('button').onclick = () => { undoFn(); sb.remove(); };
  document.body.appendChild(sb);
  snackTimer = setTimeout(() => sb.remove(), 6000);
}

// ---------- sheet (gaveta de baixo) ----------
export function abrirSheet(conteudo, { classe = '' } = {}) {
  fecharSheet();
  // fecha pelo X, tocando fora ou no voltar do Android (o arrastar para baixo não existe: ele confundia
  // com o "puxar para atualizar" do navegador — pedido dele, v9.2)
  const fundo = el(`<div class="sheet-fundo"><div class="sheet ${classe}" role="dialog" aria-modal="true"><button class="sheet-x" aria-label="Fechar">${IC.fechar}</button></div></div>`);
  fundo.querySelector('.sheet').appendChild(conteudo);
  fundo.querySelector('.sheet-x').onclick = () => history.back();
  fundo.addEventListener('click', (e) => { if (e.target === fundo) fecharSheet(); });
  document.body.appendChild(fundo);
  protegerVoltar();
  return fundo;
}
export function fecharSheet() { $('.sheet-fundo')?.remove(); }

// ---------- ícones (traço, herdam a cor do texto) ----------
const svg = (d, w = 22) => `<svg width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const IC = {
  hoje: svg('<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>'),
  academia: svg('<path d="M6 7v10M18 7v10M3 10v4M21 10v4M6 12h12"/>'),
  corrida: svg('<circle cx="14" cy="4" r="2"/><path d="M8 21l3-6 3 2v4M6 12l3-4 4 1 3 3 3 1"/>'),
  progresso: svg('<path d="M3 20h18M6 16l4-5 3 3 5-7"/>'),
  ajustes: svg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
  mais: svg('<path d="M12 5v14M5 12h14"/>'),
  check: svg('<path d="M5 12l5 5 9-10"/>', 18),
  play: '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4v16l13-8z"/></svg>',
  seta: svg('<path d="M9 6l6 6-6 6"/>', 18),
  voltar: svg('<path d="M15 6l-6 6 6 6"/>', 20),
  fechar: svg('<path d="M6 6l12 12M18 6L6 18"/>', 20),
  info: svg('<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>', 18),
  trocar: svg('<path d="M4 8h14l-3-3M20 16H6l3 3"/>', 18),
  relogio: svg('<path d="M12 7v5l3 2"/><circle cx="12" cy="12" r="9"/>', 18),
  satelite: svg('<path d="M4 10a8 8 0 0 1 8-8M4 14a12 12 0 0 1 12-12"/><circle cx="16" cy="16" r="5"/>', 18),
  busca: svg('<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>', 18),
  alvo: svg('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>', 18),
  joelho: svg('<path d="M9 3v7l2 3v8M15 3v6l-2 4"/>', 16),
  pe: svg('<path d="M8 3c2 0 3 3 3 7s1 7 4 9-7 2-8-2 0-6-1-9 0-5 2-5z"/>', 16),
  extra: {
    natacao: svg('<path d="M2 18c2 0 2-1.5 4-1.5S8 18 10 18s2-1.5 4-1.5 2 1.5 4 1.5 2-1.5 4-1.5M8 14l4-6 4 3 3-2"/><circle cx="17" cy="5" r="2"/>'),
    pilates: svg('<circle cx="12" cy="4" r="2"/><path d="M4 20h16M12 6v6l-5 4M12 12l5 4"/>'),
    yoga: svg('<circle cx="12" cy="4" r="2"/><path d="M12 6v7M5 9l7 2 7-2M8 20l4-7 4 7"/>'),
    bike: svg('<circle cx="6" cy="17" r="3.5"/><circle cx="18" cy="17" r="3.5"/><path d="M6 17l4-7h5l3 7M10 10l-1-3h3"/>'),
    caminhada: svg('<circle cx="13" cy="4" r="2"/><path d="M10 21l2-6-2-3 1-4 3 3 3 1M8 12l2-4"/>'),
    cardio: svg('<path d="M3 12h4l2-5 4 10 2-5h6"/>'),
    funcional: svg('<path d="M4 12h16M7 8v8M17 8v8"/>'),
    outro: svg('<circle cx="12" cy="12" r="8"/><path d="M12 8v8M8 12h8"/>'),
  },
};

// modalidades de treino extra (mesmas chaves do pipeline: TIPOS_EXTRA em analisar.py)
export const MODALIDADES = [
  ['pilates', 'Pilates'], ['natacao', 'Natação'], ['bike', 'Bike'], ['caminhada', 'Caminhada'],
  ['yoga', 'Yoga'], ['funcional', 'Funcional'], ['cardio', 'Cardio'], ['outro', 'Outro'],
];
export const NOME_MODALIDADE = Object.fromEntries(MODALIDADES);
