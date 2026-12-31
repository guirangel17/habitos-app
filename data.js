// Dados estáticos do plano — transcritos de ~/dieta/Dieta-Resumo-Rapido.md
// e ~/habitos/Protocolo-Habitos.md. Fonte da verdade são os MDs; aqui é execução.

export const PROVA = '2026-12-06'; // Volta da Pampulha 18k de 2026 (histórico — o app não mira mais nela)

// Ciclo atual (v8.0): 1º semestre de 2027 — baixar o ritmo de 5 e 10 km sem lesão nova.
// A Pampulha de dez/2027 só volta ao app no 2º semestre (decisão dele, 23/12/2026).
// Cada bloco: [início (segunda), fim (domingo), nome, objetivo].
export const CICLO = {
  ini: '2026-12-28',
  fim: '2027-08-01',
  nome: '1º semestre 2027',
  metas: [
    ['5 km', 'abaixo de 26:30', 'hoje 28:00 (29/07/26)'],
    ['10 km', 'abaixo de 57:00', 'melhor registro ~62:30'],
    ['Lesão', 'zero semanas perdidas', '3 lesões em 2026'],
  ],
  blocos: [
    ['2026-12-28', '2027-01-03', 'Retorno', 'Fisio terminando; perna leve, sem corrida'],
    ['2027-01-04', '2027-03-14', 'Base aeróbica', 'Tudo fácil, longão de 4 a 8,5 km — termina no teste de 5 km'],
    ['2027-03-15', '2027-05-09', 'Desenvolvimento', '1 sessão de qualidade por semana — termina no teste de 10 km'],
    ['2027-05-10', '2027-07-04', 'Específico 5–10 km', 'Tiros e ritmo de 10 km — termina na prova de 10 km'],
    ['2027-07-05', '2027-08-01', 'Transição', 'Recupera e recomeça a escada rumo ao 2º semestre'],
  ],
};
// Musculação: os treinos do plano de 2027 começaram em 23/12/2026. Sessões antes disso eram de outra ficha
// (o ciclo de 2026) e não servem de comparação de carga — o pipeline ignora como baseline (v10.5).
export const GYM_PLANO_DESDE = '2026-12-23';
export const FIM_DEFICIT = '2026-10-04'; // a partir de 05/10: manutenção
export const CARGA_CARBO = ['2026-12-04', '2026-12-05'];

// 0=Dom 1=Seg 2=Ter 3=Qua 4=Qui 5=Sex 6=Sáb
export const TIPO_POR_DIA_SEMANA = [
  'DESCANSO', 'INTENSO', 'MODERADO', 'INTENSO', 'INTENSO', 'MODERADO', 'LEVE',
];

export const METAS_DIA = {
  deficit: {
    INTENSO:  { kcal: '~2.550', p: '170–180 g', c: '~320 g', g: '~60 g' },
    MODERADO: { kcal: '~2.350', p: '170–180 g', c: '~250 g', g: '~70 g' },
    LEVE:     { kcal: '~2.200', p: '170–180 g', c: '~210 g', g: '~70 g' },
    DESCANSO: { kcal: '~2.100', p: '170–180 g', c: '~175 g', g: '~80 g' },
  },
  manutencao: {
    INTENSO:  { kcal: '~2.700–2.800', p: '170–180 g', c: 'alto', g: '~60 g' },
    MODERADO: { kcal: '~2.500–2.600', p: '170–180 g', c: 'médio', g: '~70 g' },
    LEVE:     { kcal: '~2.500–2.600', p: '170–180 g', c: 'médio', g: '~70 g' },
    DESCANSO: { kcal: '~2.400', p: '170–180 g', c: 'moderado', g: '~80 g' },
  },
};

export const TREINO_POR_DIA = [
  'Descanso (jantar = pré-carga do Longão)', 'Longão', 'Superior A — força',
  'Corrida + Inferior A', 'Social + Superior B', 'Inferior B — hipertrofia + pé', 'Livre (pilates a partir de fev)',
];

// Refeições do cardápio base (dia MODERADO) com ajustes por tipo de dia.
export const REFEICOES = [
  {
    id: 'cafe', nome: 'Café da manhã', hora: '07:00', horaFim: '09:30',
    kcal: '~470 kcal · P30 C50 G15',
    principal: '3 ovos mexidos + 2 fatias de pão integral + 1 banana + café s/ açúcar',
    subs: [
      'Mingau proteico: 40 g aveia + 1 scoop whey + 200 ml leite desnatado + canela + ½ banana',
      'Crepioca (2 ovos + 30 g goma) + 30 g queijo minas light + 1 fruta',
    ],
    ajuste: { DESCANSO: 'Corta o pão — troca por +1 ovo ou 50 g de abacate.' },
  },
  {
    id: 'lanche1', nome: 'Lanche da manhã', hora: '10:00', horaFim: '11:30',
    kcal: '~300 kcal · P30 C30 G6',
    principal: 'Iogurte natural desnatado (170 g) + 1 scoop whey + 1 maçã',
    subs: [
      'Shake: 1 scoop whey + 1 banana + 15 g aveia, batido com água e gelo',
      '1 iogurte proteico pronto + 1 fruta + 3 castanhas',
    ],
    ajuste: {},
  },
  {
    id: 'almoco', nome: 'Almoço', hora: '12:30', horaFim: '14:30',
    kcal: '~620 kcal · P50 C65 G14',
    principal: '140 g frango grelhado + 150 g arroz + 80 g feijão + salada + azeite',
    subs: [
      'Proteína: 140 g patinho moído OU 180 g tilápia (mesmos acompanhamentos)',
      'Carbo: troque o arroz por 250 g batata-doce OU 180 g macarrão',
    ],
    ajuste: {
      INTENSO: 'Arroz 150 → 250 g (ou batata-doce 250 → 400 g).',
      LEVE: 'Arroz 150 → 100 g (ou batata-doce 250 → 150 g).',
      DESCANSO: 'Arroz 150 → 100 g.',
    },
  },
  {
    id: 'lanche2', nome: 'Lanche da tarde', hora: '16:00', horaFim: '18:00',
    kcal: '~380 kcal · P30 C45 G9', preTreino: true,
    principal: 'Sanduíche: 2 fatias pão integral + 100 g frango desfiado c/ requeijão light + 1 fruta',
    subs: [
      '“Sobremesa fit”: 1 banana + 20 g pasta de amendoim + 1 scoop whey com água',
      'Tapioca (50 g goma) + 1 ovo + 2 fatias peito de peru',
    ],
    ajuste: { DESCANSO: 'Corta a fruta.' },
  },
  {
    id: 'jantar', nome: 'Jantar', hora: '20:30', horaFim: '22:30',
    kcal: '~580 kcal · P45 C55 G16',
    principal: '140 g patinho/alcatra + 200 g batata-doce + legumes + 20 g chocolate 70%',
    subs: [
      'Omelete de forno (3 ovos + 2 claras + queijo minas + tomate) + 150 g arroz + salada',
      '170 g tilápia ou salmão + 250 g purê de batata + legumes no vapor',
    ],
    ajuste: {
      INTENSO: 'Batata-doce 200 → 300 g.',
      DESCANSO: '★ NÃO CORTA — carbo ALTO: 200 g arroz ou 300 g batata-doce (pré-carga do Longão).',
    },
  },
];

export const MEAL_IDS = REFEICOES.map((r) => r.id);

// Tags de gatilho (Protocolo 2C — o post-it digital)
export const GATILHOS = ['bug', 'call tensa', 'tédio', '15h', 'preguiça', 'social', 'outro'];

// Scripts do cartão de emergência (Protocolo §5) — um passo por tela
export const SOS_SCRIPTS = {
  ifood: {
    titulo: 'Vontade de iFood',
    nomeacao: 'Não é fome — é fadiga de decisão. O jantar bom está a 5 minutos.',
    passos: [
      { t: 'Coma 1 iogurte com whey AGORA', d: 'Antes de qualquer decisão. Proteína no estômago tira ~80% da força do craving.' },
      { t: 'Ligue o micro-ondas com a porção de frango congelada', d: 'Prateleira de emergência: frango + arroz congelados, 3 minutos. Zero decisões.' },
      { t: 'Agora surfe a onda — 10 minutos', d: 'Ainda quiser depois de comer? Pode pedir. O protocolo permite — de propósito, não por impulso.' },
    ],
  },
  doce: {
    titulo: 'Ansiedade + vontade de doce',
    nomeacao: 'Diga em voz baixa: “isso é ansiedade, não fome”.',
    passos: [
      { t: 'Suspiro fisiológico — 5 ciclos', d: '2 inspirações pelo nariz (longa + curta em cima) e expiração looonga pela boca. É o freio mais rápido do sistema nervoso.', breathing: true },
      { t: 'Um copo d’água', d: 'Resposta oral/motora que o gatilho de ansiedade pede — sem o crash do açúcar.' },
      { t: 'Opcional: 15 agachamentos ou 5 min longe da tela', d: 'Contração curta e intensa descarrega cortisol de verdade. Você é atleta — use isso.' },
      { t: 'Agora surfe a onda — 10 minutos', d: 'A vontade sobe, faz pico e desce sozinha. Você não resiste para sempre; espera 10 minutos.' },
    ],
  },
};

export const RESSACA_PASSOS = [
  { id: 'agua', t: '500–700 ml de água + eletrólitos', d: 'Isotônico ou água com pitada de sal e limão. Beba sem negociar. Depois, café.' },
  { id: 'cafe', t: 'Café da manhã fixo: ovos mexidos + pão + fruta + sal normal', d: 'Salgado, proteico, carbo simples — exatamente o que a ressaca pede quando pede junk. Você entrega de forma controlada.' },
  { id: 'caminhada', t: 'Caminhada leve de 20–30 min no sol', d: 'Sem pace, sem culpa — não é treino. Luz + movimento tiram você do sofá, e o sofá é onde a ressaca vira delivery.' },
];

// Metas do sistema de acompanhamento (Protocolo §4)
export const METAS_30D = { delivery: 0.5, sweet: 0.5, drinks: 3 }; // -50%, -50%, ≤3

// Frase de identidade (Clear: hábito é identidade — Protocolo §4/3A)
export const FRASE_IDENTIDADE = 'Sou um atleta que sai com os amigos e treina bem.';

// Ajustes de AMBIENTE para a revisão de domingo (§4: ajuste o ambiente, não a força de vontade)
export const AJUSTES_AMBIENTE = [
  'Repor a prateleira de emergência (frango + arroz congelados em porções)',
  'Tirar doce do alcance do braço (mesa, gaveta, mochila)',
  'Deixar o kit 2-minutos visível (crepioca / iogurte+whey no balcão)',
  'Bloquear 10 min de buffer entre calls na agenda',
  'Desinstalar o app de delivery de novo / apagar cartão salvo',
  'Trocar um bar da semana por social run / almoço / churrasco',
  'Garrafa de água sempre cheia na mesa de trabalho',
];

// Opções de horário-limite do Contrato da Noite (Protocolo 3A)
export const HORARIOS_SAIDA = ['23:00', '00:30', '02:00', 'sem limite'];

// ---- TREINO (de ~/treino-pampulha/plano-hibrido-pampulha.md) ----

// Musculação por dia da semana (0=Dom … 6=Sáb)
export const GYM_POR_DIA = [
  null,
  null,
  'Superior A — força',
  'Inferior A — força + joelho',
  'Superior B — hipertrofia',
  'Inferior B — hipertrofia + pé',
  null,
];

// Calendário de corrida consolidado (Seção 7 do plano) — [data, tipo, descrição]
// tipo: prova | longo | tiros | tempo | social | leve
export const CORRIDAS = [
  ['2026-07-05', 'prova', 'PROVA 5 km ⚡ — soltar o corpo, sem cobrança de pace'],
  ['2026-07-08', 'leve', '5 km leve — cadência 165+ spm'],
  ['2026-07-09', 'social', 'Social Run 5 km regenerativo'],
  ['2026-07-13', 'longo', 'LONGO 10 km (Z2)'],
  ['2026-07-15', 'tiros', 'Fartlek 6 × 400 m a 5:35–5:50 — rec. trote leve'],
  ['2026-07-16', 'social', 'Social Run 5 km leve'],
  ['2026-07-20', 'longo', 'LONGO 12 km (Z2)'],
  ['2026-07-22', 'tiros', 'Fartlek 6 × 400 m a 5:35–5:50 — rec. trote leve'],
  ['2026-07-23', 'social', 'Social Run 5 km leve'],
  ['2026-07-27', 'longo', 'LONGO 12 km (Z2)'],
  ['2026-07-29', 'tiros', 'TESTE 5 km contrarrelógio — define os paces de agosto'],
  ['2026-07-30', 'social', 'Social Run 5 km leve'],
  ['2026-08-03', 'longo', 'LONGO 12 km — últimos 2 km em ritmo de prova'],
  ['2026-08-05', 'tiros', '5 × 800 m em ritmo de 5 km — rec. 2 min ativa'],
  ['2026-08-06', 'social', 'Social Run 5 km Z1 + 4 strides de 100 m'],
  ['2026-08-10', 'longo', 'LONGO 13 km — últimos 2 km em ritmo de prova'],
  ['2026-08-12', 'tiros', '5 × 800 m ritmo de 5 km — rec. 2 min ativa'],
  ['2026-08-13', 'social', 'Social Run 5 km regenerativo'],
  // ---- Reestruturado em 13/08/2026 por FASCITE PLANTAR (diagnóstico 12/08). Ver TODO v7.27. ----
  // Janela sem impacto de 17/08 a 04/09 (cai em cima das viagens, que já furavam o bloco),
  // retorno gradual a partir de 07/09 e TESTE de 5 km empurrado de 30/09 para 07/10.
  ['2026-08-17', 'leve', 'SEM CORRIDA — fascite: caminhada 30–40 min ou bike leve'],
  ['2026-08-19', 'leve', 'Zero impacto — bike ou corrida na água funda 30 min'],
  ['2026-08-20', 'leve', 'Zero impacto — bike/piscina + reabilitação da fáscia'],
  ['2026-08-24', 'leve', 'Zero impacto — bike ou água funda 40 min'],
  ['2026-08-26', 'leve', 'Zero impacto — bike/piscina + reabilitação da fáscia'],
  ['2026-08-27', 'leve', 'Zero impacto — bike ou água funda 30 min'],
  ['2026-08-31', 'leve', 'Zero impacto — bike/piscina + reabilitação da fáscia'],
  ['2026-09-02', 'leve', 'Zero impacto — bike ou água funda 40 min'],
  ['2026-09-03', 'leve', 'Zero impacto — último dia da janela sem corrida'],
  ['2026-09-07', 'leve', 'RETORNO 5 km em run/walk (5 min corre / 1 min anda) — regra das 24h: o placar é a dor do PRIMEIRO PASSO de amanhã de manhã, não a de hoje'],
  ['2026-09-09', 'leve', '5 km fácil contínuo — sem pace, cadência 170+ (volta pro run/walk se a manhã de terça acordou pior)'],
  ['2026-09-10', 'social', 'Social Run 5 km regenerativo — sem strides'],
  ['2026-09-14', 'longo', 'LONGO 8 km fácil — primeiro longo pós-fascite'],
  ['2026-09-16', 'leve', '6 km fácil'],
  ['2026-09-17', 'social', 'Social Run 5 km leve — sem strides'],
  ['2026-09-21', 'longo', 'LONGO 8 km fácil — repõe o de 14/09, que não aconteceu (longões andaram 1 semana)'],
  ['2026-09-23', 'tempo', 'Tempo Run 3 km a 5:46–5:56 — primeiro estímulo forte pós-fascite. Só se o longão de 21/09 saiu sem dor no primeiro passo de 22/09; senão, 5 km fácil'],
  ['2026-09-24', 'social', 'Social Run 6 km regenerativo + 4 strides de 100 m — 1ª exposição gradual ao antepé rápido'],
  ['2026-09-28', 'longo', 'LONGO 8 km fácil — o de 21/09 não aconteceu; a escada de longões recomeça aqui (maior treino desde 03/08: 6,1 km)'],
  ['2026-09-30', 'tempo', 'Tempo Run 5 km a 6:05–6:20 — checkpoint do RITMO DE PROVA (não é limiar: ignore a faixa 5:41–5:56 do guia de tempo). Se esse ritmo sair duro, os tiros de outubro calibram 10–15 s/km mais lentos'],
  ['2026-10-01', 'social', 'Social Run 6 km leve + 6 strides de 100 m — mantém o antepé exposto antes do tempo run de 07/10'],
  ['2026-10-05', 'longo', 'LONGO 10 km (academia: metade das séries) — segundo degrau da escada'],
  ['2026-10-07', 'tempo', 'Tempo Run 4 km a 6:05–6:20 — CALIBRA A PROVA DE 10 KM de 18/10: o pace que sair aqui é o que você leva para os primeiros 5 km de lá. Se sair duro, desce 10–15 s/km na prova e nos tiros de outubro'],
  ['2026-10-08', 'social', 'Social Run 4-5 km CONTÍNUO, sem strides — o único que o médico liberou (07/10). Contínuo importa: o formato social normal tem ~27% do tempo parado e cada re-arranque é trabalho concentrado de quadríceps'],
  // ---- Reestruturado em 07/10/2026 pelo ORTOPEDISTA (joelho). Ver TODO v7.36. ----
  // Hipótese dele: síndrome da dor patelofemoral OU condromalácia patelar — a ressonância
  // decide (a 2ª implica infiltração além do fortalecimento). Conduta até o resultado:
  // PARAR de correr, mantendo só o social (negociado na consulta), e manter perna na academia
  // com AMPLITUDE REDUZIDA. A escada de longões e as duas provas de outubro saem.
  ['2026-10-12', 'leve', 'Zero impacto — bike ou natação 30-40 min. Corrida parada por ordem médica até a ressonância'],
  ['2026-10-14', 'leve', 'Zero impacto — bike/natação 40 min. Aqui era o LONGO 12 km'],
  ['2026-10-15', 'social', 'Social Run — o ÚNICO que o médico liberou. Curto (4-5 km) e CONTÍNUO: o formato social normal tem ~27% do tempo parado, e cada re-arranque é trabalho concentrado de quadríceps. Sem strides'],
  ['2026-10-18', 'leve', 'PROVA DE 10 KM CANCELADA — corrida parada por ordem médica. Zero impacto no lugar'],
  ['2026-10-19', 'leve', 'Zero impacto — bike ou natação 30 min'],
  ['2026-10-21', 'leve', 'Zero impacto — bike/natação 40 min. Aqui era o LONGO 14 km'],
  ['2026-10-22', 'social', 'Social Run 4-5 km contínuo, sem strides'],
  ['2026-10-24', 'leve', 'PROVA DE 5 KM CANCELADA — corrida parada por ordem médica'],
  ['2026-10-26', 'leve', 'Zero impacto — bike/natação 40 min. Aqui era o LONGO 16 km'],
  ['2026-10-28', 'leve', 'Zero impacto — bike ou natação 30-40 min. Aqui eram os 5 × 1 km'],
  ['2026-10-29', 'social', 'Social Run 4-5 km contínuo, sem strides'],
  ['2026-11-02', 'leve', 'Zero impacto — corrida parada por ordem médica (a Volta Completa de 18 km saiu)'],
  ['2026-11-04', 'leve', 'Zero impacto — bike ou natação 30-40 min'],
  ['2026-11-05', 'social', 'Social Run 4-5 km contínuo, sem strides'],
  // ---- Replanejado em 06/11/2026: objetivo virou só COMPLETAR os 18 km. Ver TODO v7.38. ----
  // Joelho melhorando, fisio terminando. O corte da prova é 2h30 (regulamento 2026, item 5.c)
  // e vale em qualquer ponto do percurso (5.d) — andar grande parte não cabe. Método: corre/anda
  // 4:1 desde o km 0, longões de segunda 7 → 10 → 13, social de quinta e bike na quarta.
  ['2026-11-09', 'longo', 'LONGÃO 7 km CORRE/ANDA 4:1 — 4 min correndo a ~7:00 + 1 min andando rápido, desde o km 0. Regra do joelho: até 3/10 de dor durante, e a manhã seguinte não pode estar pior. Se piorar, repete este degrau na semana que vem'],
  ['2026-11-11', 'leve', 'Zero impacto — bike 30-40 min'],
  ['2026-11-12', 'social', 'Social Run 5 km contínuo, sem strides'],
  ['2026-11-16', 'longo', 'LONGÃO 10 km CORRE/ANDA 4:1 — NÃO ACONTECEU: a fascite plantar voltou nos dois pés (ortopedista em 16/11, Betatrinta de novo). Ver TODO v7.40'],
  // ---- Replanejado em 17/11/2026 (TODO v7.40): fascite de volta nos dois pés. O Betatrinta tira a
  // dor por ~2–4 semanas sem curar a fáscia, e essa janela cobre a prova, então "sem dor" deixou de
  // ser sinal confiável. O critério de liberação é a dor do PRIMEIRO PASSO da manhã, não a da corrida.
  // A escada encurta: o 13 km sai e o 10 km perdido entra no lugar (7 → 13 seria quase o dobro).
  ['2026-11-18', 'leve', 'Zero impacto — bike 30-40 min, SÓ se não doer no pé. Doeu, troca por alongamento e exercícios de fáscia em casa'],
  ['2026-11-19', 'leve', 'Zero impacto — o social sai esta semana (fascite). Exercícios de fáscia em casa'],
  ['2026-11-21', 'leve', 'TESTE 4 km CORRE/ANDA 4:1 — só se: primeiro passo da manhã sem dor, andando normal o dia todo e 10 elevações de panturrilha numa perna só sem dor, nos dois pés. Não passou? Não corre. O que vale é a manhã de domingo: o primeiro passo não pode estar pior'],
  ['2026-11-23', 'longo', 'LONGÃO 10 km CORRE/ANDA 4:1 — o maior do ciclo e o ensaio geral: café 3h antes, gel no km 6. Só se o teste de 21/11 passou e a manhã seguinte estava igual ou melhor. Não passou? Repete o teste de 4 km'],
  ['2026-11-25', 'leve', 'Zero impacto — bike 30 min'],
  ['2026-11-26', 'social', 'Social 5 km CORRE/ANDA 4:1 — não contínuo, por causa da fáscia'],
  // ---- 30/11/2026 (TODO v7.41): passou mal a semana de 23–29/11 (sem febre) e nada saiu desde o
  // social de 19/11. Hoje vira teste curto e a ativação de quarta dá lugar ao social de quinta.
  ['2026-12-01', 'leve', 'TESTE 4 km CORRE/ANDA 4:1 bem leve (~7:30 correndo) — 11 dias parado e semana doente: é teste, não volume. Sem sprint no final'],
  ['2026-12-03', 'social', 'Social ATÉ 5 km CORRE/ANDA 4:1 — é o checkpoint da prova. Sem sprint no final, e se o grupo acelerar deixa ir. Sexta de manhã: primeiro passo igual ou melhor = larga no domingo'],
  ['2026-12-06', 'prova', '🏅 VOLTA INTERNACIONAL DA PAMPULHA — 18 KM — objetivo: COMPLETAR. Corre/anda 4:1, alvo ~2h15 (corte 2h30)'],
  // ---- 2027 (plano de 23/12/2026, TODO v8.0): 3 corridas/sem — longão SEG, quarta, social QUI. ----
  // Espelha garmin/treinos_corrida_2027.py (gerado de lá). Regra: nenhuma corrida >10% maior que a maior
  // dos 30 dias anteriores (Frandsen 2025). Semanas com DELOAD no longão = descarga (a força lê daqui).
  ['2027-01-04', 'longo', 'LONGÃO 4 km TESTE — primeira corrida pós-infiltração, bem leve. Joelho esquerdo: até 3/10, e a manhã seguinte não pode estar pior'],
  ['2027-01-06', 'leve', '4 km fácil'],
  ['2027-01-07', 'social', 'Social 5 km fácil — se o grupo acelerar, deixa ir'],
  ['2027-01-11', 'longo', 'LONGÃO 5,5 km fácil — FC até 152, cadência 165–170'],
  ['2027-01-13', 'leve', '4,5 km fácil'],
  ['2027-01-14', 'social', 'Social 5 km fácil — se o grupo acelerar, deixa ir'],
  ['2027-01-18', 'longo', 'LONGÃO 6 km fácil — FC até 152, cadência 165–170'],
  ['2027-01-20', 'leve', '5 km fácil + 4 educativos de 20 s (acelera solto, não é tiro)'],
  ['2027-01-21', 'social', 'Social 5 km fácil — se o grupo acelerar, deixa ir'],
  ['2027-01-25', 'longo', 'LONGÃO 6,5 km fácil — FC até 152, cadência 165–170'],
  ['2027-01-27', 'leve', '5 km fácil + 4 educativos de 20 s (acelera solto, não é tiro)'],
  ['2027-01-28', 'social', 'Social 5 km fácil — se o grupo acelerar, deixa ir'],
  ['2027-02-01', 'longo', 'LONGÃO 7 km fácil — FC até 152, cadência 165–170'],
  ['2027-02-03', 'leve', '5 km fácil + 4 educativos de 20 s (acelera solto, não é tiro)'],
  ['2027-02-04', 'social', 'Social 5 km fácil — se o grupo acelerar, deixa ir'],
  ['2027-02-08', 'longo', 'LONGÃO 5 km fácil — semana de DELOAD (Carnaval)'],
  ['2027-02-10', 'leve', '4 km fácil'],
  ['2027-02-11', 'social', 'Social 4 km fácil — se o grupo acelerar, deixa ir'],
  ['2027-02-15', 'longo', 'LONGÃO 7,5 km fácil — FC até 152, cadência 165–170'],
  ['2027-02-17', 'leve', '5,5 km fácil + 4 educativos de 20 s (acelera solto, não é tiro)'],
  ['2027-02-18', 'social', 'Social 5 km fácil — se o grupo acelerar, deixa ir'],
  ['2027-02-22', 'longo', 'LONGÃO 8 km fácil — FC até 152, cadência 165–170'],
  ['2027-02-24', 'leve', '6 km fácil + 4 educativos de 20 s (acelera solto, não é tiro)'],
  ['2027-02-25', 'social', 'Social 5 km fácil — se o grupo acelerar, deixa ir'],
  ['2027-03-01', 'longo', 'LONGÃO 8,5 km fácil — FC até 152, cadência 165–170'],
  ['2027-03-03', 'tiros', 'FARTLEK leve 6 × 1 min forte e solto — rec. 2 min trotando. Primeiro toque de velocidade do ano'],
  ['2027-03-04', 'social', 'Social 5 km fácil — se o grupo acelerar, deixa ir'],
  ['2027-03-08', 'longo', 'LONGÃO 7 km fácil — FC até 152, cadência 165–170'],
  ['2027-03-10', 'tiros', 'TESTE 5 km contrarrelógio — define os ritmos do bloco'],
  ['2027-03-11', 'social', 'Social 5 km fácil — se o grupo acelerar, deixa ir'],
  ['2027-03-15', 'longo', 'LONGÃO 9 km fácil — FC até 152, cadência 165–170'],
  ['2027-03-17', 'tempo', 'LIMIAR 3 × 8 min — rec. 2 min trotando'],
  ['2027-03-18', 'social', 'Social 5 km fácil + 4 educativos de 20 s — se o grupo acelerar, deixa ir'],
  ['2027-03-22', 'longo', 'LONGÃO 9,5 km fácil — FC até 152, cadência 165–170'],
  ['2027-03-24', 'tiros', 'TIROS 6 × 800 m no ritmo de 5 km — rec. 2 min trotando'],
  ['2027-03-25', 'social', 'Social 5 km fácil — se o grupo acelerar, deixa ir'],
  ['2027-03-29', 'longo', 'LONGÃO 10 km fácil — FC até 152, cadência 165–170'],
  ['2027-03-31', 'tempo', 'LIMIAR 4 × 6 min — rec. 2 min trotando'],
  ['2027-04-01', 'social', 'Social 6 km fácil — se o grupo acelerar, deixa ir'],
  ['2027-04-05', 'longo', 'LONGÃO 8 km fácil — semana de DELOAD'],
  ['2027-04-07', 'leve', '5 km fácil + 4 educativos de 20 s (acelera solto, não é tiro)'],
  ['2027-04-08', 'social', 'Social 5 km fácil — se o grupo acelerar, deixa ir'],
  ['2027-04-12', 'longo', 'LONGÃO 10,5 km fácil — FC até 152, cadência 165–170'],
  ['2027-04-14', 'tiros', 'TIROS 6 × 800 m no ritmo de 5 km — rec. 2 min trotando'],
  ['2027-04-15', 'social', 'Social 6 km fácil — se o grupo acelerar, deixa ir'],
  ['2027-04-19', 'longo', 'LONGÃO 11 km fácil — FC até 152, cadência 165–170'],
  ['2027-04-21', 'tempo', 'LIMIAR 3 × 10 min — rec. 2 min trotando'],
  ['2027-04-22', 'social', 'Social 6 km fácil — se o grupo acelerar, deixa ir'],
  ['2027-04-26', 'longo', 'LONGÃO 11,5 km fácil — FC até 152, cadência 165–170'],
  ['2027-04-28', 'tiros', 'TIROS 5 × 1 km no ritmo de 5 km — rec. 2 min trotando'],
  ['2027-04-29', 'social', 'Social 6 km fácil — se o grupo acelerar, deixa ir'],
  ['2027-05-03', 'longo', 'LONGÃO 8 km fácil — FC até 152, cadência 165–170'],
  ['2027-05-05', 'tiros', 'TESTE 10 km — recalibra os ritmos (meta parcial: abaixo de 60 min)'],
  ['2027-05-06', 'social', 'Social 5 km fácil — se o grupo acelerar, deixa ir'],
  ['2027-05-10', 'longo', 'LONGÃO 12 km fácil — FC até 152, cadência 165–170'],
  ['2027-05-12', 'tiros', 'TIROS 5 × 1 km no ritmo de 5 km — rec. 2 min trotando'],
  ['2027-05-13', 'social', 'Social 6 km fácil — se o grupo acelerar, deixa ir'],
  ['2027-05-17', 'longo', 'LONGÃO 12 km fácil — FC até 152, cadência 165–170'],
  ['2027-05-19', 'tempo', 'TEMPO 25 min contínuos no ritmo de 10 km'],
  ['2027-05-20', 'social', 'Social 6 km fácil — se o grupo acelerar, deixa ir'],
  ['2027-05-24', 'longo', 'LONGÃO 12,5 km fácil — FC até 152, cadência 165–170'],
  ['2027-05-26', 'tiros', 'TIROS 6 × 1 km no ritmo de 5 km — rec. 2 min trotando'],
  ['2027-05-27', 'social', 'Social 5 km fácil + 4 educativos de 20 s — se o grupo acelerar, deixa ir'],
  ['2027-05-31', 'longo', 'LONGÃO 9 km fácil — semana de DELOAD'],
  ['2027-06-02', 'tiros', '4 × 1 km leve (ritmo de limiar) — semana de DELOAD, só lembrar o ritmo'],
  ['2027-06-03', 'social', 'Social 5 km fácil — se o grupo acelerar, deixa ir'],
  ['2027-06-07', 'longo', 'LONGÃO 13 km fácil — FC até 152, cadência 165–170'],
  ['2027-06-09', 'tempo', '3 × 2 km no ritmo de 10 km — rec. 2 min'],
  ['2027-06-10', 'social', 'Social 6 km fácil — se o grupo acelerar, deixa ir'],
  ['2027-06-14', 'longo', 'LONGÃO 12 km fácil — FC até 152, cadência 165–170'],
  ['2027-06-16', 'tiros', 'TESTE 5 km contrarrelógio — define os ritmos do bloco'],
  ['2027-06-17', 'social', 'Social 6 km fácil — se o grupo acelerar, deixa ir'],
  ['2027-06-21', 'longo', 'LONGÃO 10 km fácil — FC até 152, cadência 165–170'],
  ['2027-06-23', 'tempo', 'Polimento: 4 × 1 km no ritmo de 10 km — rec. 90 s'],
  ['2027-06-24', 'social', 'Social 5 km fácil — se o grupo acelerar, deixa ir'],
  ['2027-06-28', 'longo', 'LONGÃO 8 km fácil — FC até 152, cadência 165–170'],
  ['2027-06-30', 'tiros', '3 × 1 km leve — véspera da prova, só soltar'],
  ['2027-07-03', 'prova', 'PROVA 10 km 🏅 — prova-alvo do semestre, meta abaixo de 57:00 (troque pela data de uma prova real)'],
  ['2027-07-07', 'leve', '5 km fácil — semana de DELOAD pós-prova'],
  ['2027-07-08', 'social', 'Social 5 km fácil — se o grupo acelerar, deixa ir'],
  ['2027-07-12', 'longo', 'LONGÃO 10 km fácil — FC até 152, cadência 165–170'],
  ['2027-07-14', 'leve', '6 km fácil'],
  ['2027-07-15', 'social', 'Social 5 km fácil — se o grupo acelerar, deixa ir'],
  ['2027-07-19', 'longo', 'LONGÃO 11 km fácil — FC até 152, cadência 165–170'],
  ['2027-07-21', 'tempo', 'LIMIAR 3 × 8 min — rec. 2 min trotando'],
  ['2027-07-22', 'social', 'Social 5 km fácil — se o grupo acelerar, deixa ir'],
  ['2027-07-26', 'longo', 'LONGÃO 12 km fácil — FC até 152, cadência 165–170'],
  ['2027-07-28', 'tiros', 'TIROS 6 × 800 m no ritmo de 5 km — rec. 2 min trotando'],
  ['2027-07-29', 'social', 'Social 6 km fácil — se o grupo acelerar, deixa ir'],
];

export const TIPO_CORRIDA_ICONE = { prova: '🏅', longo: '🏃', tiros: '⚡', tempo: '⏱️', social: '👥', leve: '🌤️' };

// Marcos dos contadores (estilo SugarCut: próximo marco vira a meta do anel)
export const MARCOS_DIAS = [1, 3, 7, 14, 21, 30, 45, 60, 90, 120, 150];

// Treinos de musculação completos (Seção 2 do plano) — por dia da semana
export const GYM_TREINOS = {
  // 2027 (v8.0): Superior/Inferior 2× por semana. Meta 4, piso 3 — se cair um dia, os INFERIORES
  // nunca saem. Bíceps e tríceps SEMPRE em séries separadas (academia cheia, conjugar não rola).
  // Espelha garmin/treinos_forca.py (_sup_a/_inf_a/_sup_b/_inf_b) — mexeu num, mexa no outro.
  2: [
    ['Supino reto com barra', '4 × 6-8', 'RIR 1-2'],
    ['Remada curvada ou cavalinho', '4 × 6-8'],
    ['Barra fixa ou puxada pesada', '3 × 6-10'],
    ['Desenvolvimento com halteres', '3 × 8-10'],
    ['Rosca direta', '3 × 8-10'],
    ['Tríceps testa', '3 × 8-10'],
    ['Prancha', '3 × 45 s', 'no lugar do Pallof (31/12/2026); sai quando o pilates entrar'],
  ],
  3: [
    ['Leg press 45° ou V-squat', '4 × 6-8', 'joelho até ~90°, sem dor — regra: até 3/10'],
    ['Elevação pélvica', '4 × 6-8'],
    ['Stiff', '3 × 6-8'],
    ['Panturrilha em pé, pesada', '4 × 6-10', 'sobe em 1 s, desce em 3 s'],
    ['Abdução de quadril (máquina)', '3 × 12-15', 'glúteo médio protege o joelho'],
    ['Tibial anterior', '2 × 15-20'],
  ],
  4: [
    ['Supino inclinado com halteres', '3 × 10-12'],
    ['Puxada alta, pegada neutra', '3 × 10-12'],
    ['Remada baixa (triângulo)', '3 × 10-12'],
    ['Crucifixo ou crossover', '2 × 12-15'],
    ['Elevação lateral na polia', '4 × 12-15'],
    ['Face pull', '2 × 15'],
    ['Tríceps corda', '3 × 12-15'],
    ['Rosca martelo', '3 × 12-15'],
  ],
  5: [
    ['Búlgaro (ou step-up se o joelho reclamar)', '3 × 8-10/perna', 'o mais transferível para a corrida'],
    ['Cadeira flexora', '3 × 10-12'],
    ['Cadeira extensora de 90° a 45°', '3 × 12-15', 'só essa faixa, que menos carrega a patela — pule se doer'],
    ['Panturrilha sentado (sóleo)', '4 × 10-15', 'o músculo mais exigido na corrida'],
    ['Elevação de calcanhar com anilha sob os dedos', '3 × 8-12/perna', 'dedos em cima de uma anilha fina; 3 s sobe, 2 s parado, 3 s desce'],
    ['Copenhagen (joelho apoiado)', '3 × 20-30 s/lado'],
    ['Prancha lateral com abdução', '3 × 30 s/lado', 'sai quando o pilates entrar'],
  ],
};

// Fases da academia por DATA (v8.0, generaliza as antigas fases da quinta): [início, fim, dias da
// semana, rótulo, nota, exercícios | null]. exercícios null = mesma lista do dia, com 2 séries
// (variante "leve" do relógio). Espelha AGENDA_FORCA_2027/SEMANAS_LEVES_2027 em
// garmin/treinos_forca.py — mexeu num, mexa no outro.
const JOELHO_POS_INFILTRACAO = [
  ['Abdução de quadril (máquina)', '3 × 15', 'vem primeiro de propósito — é o tratamento'],
  ['Elevação pélvica leve', '2 × 12', 'quadril trabalha, joelho parado'],
  ['Cadeira flexora', '2 × 12'],
  ['Stiff leve (halteres)', '2 × 10'],
  ['Panturrilha em pé', '3 × 12', 'desce em 3 s'],
  ['Elevação de calcanhar com anilha sob os dedos', '2 × 10/perna', 'protocolo da fascite'],
  ['Tibial anterior', '2 × 18'],
  ['Copenhagen (joelho apoiado)', '2 × 20 s/lado'],
];
const LEVE_NOTA = 'Todos os exercícios com 2 séries e RIR 3-4. Mesma carga de sempre; o que cai é o volume.';
export const GYM_FASES = [
  ['2026-12-23', '2027-01-03', [3, 5], 'Joelho — pós-infiltração', 'Ácido hialurônico no joelho esquerdo (~16/12). Até a corrida voltar, perna só com o que não carrega a patela: sem leg press, búlgaro nem extensora. RIR 3-4. Fisio tem precedência. Sexta 01/01 é feriado: pode ir no sábado.', JOELHO_POS_INFILTRACAO],
  ['2026-12-28', '2027-01-03', [2, 4], 'adaptação', LEVE_NOTA, null],
  ['2027-01-04', '2027-01-17', [2, 3, 4, 5], 'adaptação', 'Primeiras semanas de volta: a dor muscular tardia é o que mais derruba a constância. ' + LEVE_NOTA + ' No leg press, amplitude rasa.', null],
  ['2027-02-08', '2027-02-14', [2, 3, 4, 5], 'descarga', 'Semana de DESCARGA (Carnaval), junto com a da corrida. ' + LEVE_NOTA, null],
  ['2027-04-05', '2027-04-11', [2, 3, 4, 5], 'descarga', 'Semana de DESCARGA, junto com a da corrida. ' + LEVE_NOTA, null],
  ['2027-05-31', '2027-06-06', [2, 3, 4, 5], 'descarga', 'Semana de DESCARGA, junto com a da corrida. ' + LEVE_NOTA, null],
  ['2027-07-05', '2027-07-11', [2, 3, 4, 5], 'descarga', 'Semana pós-prova. ' + LEVE_NOTA, null],
];

// Periodização da musculação (Seção 3) — nota por mês
export const GYM_FASE_POR_MES = {
  1: 'Progressão dupla: fechou o topo da faixa em todas as séries com o RIR pedido? Sobe a carga e volta pro começo da faixa.',
  2: 'Progressão dupla. Pilates entra este mês (1×/sem) se janeiro fechou com média de 3+ academias.',
  3: 'Progressão dupla. A corrida ganha qualidade na quarta: Inferior A vai em outro turno (≥6 h).',
  4: 'Progressão dupla. Semana de 05/04 é descarga.',
  5: 'Progressão dupla. Semana de 31/05 é descarga.',
  6: 'Progressão dupla. Semana da prova (28/06): Inferior B leve, nada novo.',
  7: 'Semana de 05/07 é descarga pós-prova; depois, progressão normal.',
  12: 'Retorno: superiores leves, perna só a versão do joelho.',
};

// Paces e execução por tipo de corrida (Seções 4 e 5 do plano)
export const CORRIDA_GUIA = {
  // 2027 (v8.0): sem pace até o teste de 10/03 — FC e conversa mandam. Os ritmos de qualidade saem
  // do ritmo de 5 km (R5) do teste: tiros = R5 · limiar = R5 + 15-25 s · ritmo de 10 km = R5 + 10-15 s.
  // Placeholder até lá: R5 = 5:34 (29/07/2026).
  longo: { pace: 'sem pace — FC manda', fc: '≤ 152 bpm (Z2)', sensacao: 'Conversa completa possível', extra: 'Cadência 165–170 (passos curtos). Regra dos 10%: nunca mais que 10% acima do maior treino dos últimos 30 dias — se uma semana furar, a escada para, não se repõe.' },
  social: { pace: 'sem pace — FC manda', fc: '≤ 152 bpm', sensacao: 'Conversa completa — é social de verdade', extra: 'Se o grupo acelerar, deixa ir. Educativos (quando indicados): 20 s acelerando solto até ~90%, sem sprint.' },
  leve: { pace: 'sem pace — FC manda', fc: '≤ 152 bpm', sensacao: 'Fácil — errar para baixo', extra: 'Educativos (quando indicados): 4 × 20 s acelerando solto, volta andando.' },
  tempo: { pace: 'limiar 5:49–5:59 · ritmo de 10 km 5:42–5:49 (até o teste de 10/03)', fc: '~163–172', sensacao: 'Só frases curtas', extra: 'Aquecimento 15 min fácil + 4 acelerações. Desaquecimento 10 min. Recalibra depois do teste de 10/03.' },
  tiros: { pace: 'ritmo de 5 km: 5:28–5:40 (até o teste de 10/03)', fc: 'Mande pelo pace (a FC atrasa no tiro)', sensacao: 'Forte, mas não é sprint', extra: 'Aquecimento INEGOCIÁVEL: 15 min fácil + 4 acelerações. Recuperação trotando, nunca parado. Desaquecimento 10 min.' },
  prova: { pace: 'meta: abaixo de 5:42/km (57:00)', fc: 'Nos 2 primeiros km não olhe a FC', sensacao: 'Controlado até o km 6, depois aperta', extra: 'O plano completo está no botão abaixo.' },
};

// Checkpoints do plano (plano-hibrido-pampulha.md, seção de paces): os dias que recalibram tudo.
// O app trata como evento especial — slot na véspera/dia + guia de execução + marcador nos gráficos.
export const CHECKPOINTS = [
  {
    date: '2027-03-10',
    titulo: 'TESTE 5 km contrarrelógio',
    define: 'os ritmos de março a maio',
    alvo: 'largue a ~5:45 e feche forte',
    porque: 'Fim da base aeróbica. O resultado vira o ritmo de 5 km (R5) de onde saem todos os treinos de qualidade: tiros = R5, limiar = R5 + 15–25 s. Âncora honesta vale mais que âncora otimista: tiro rápido demais é o caminho mais curto para a próxima lesão.',
    passos: [
      ['🔥', 'Aquecimento inegociável', '15 min fácil + 4 acelerações curtas. Contrarrelógio sem aquecer mente no km 1.'],
      ['🐢', 'Km 1: o difícil é SEGURAR', 'Comece a ~5:45, mesmo parecendo fácil. Teste se perde no km 1.'],
      ['⚙️', 'Km 2–3: firme e constante', 'Frases curtas impossíveis — é assim mesmo.'],
      ['🚀', 'Km 4–5: aperta', 'Se ainda tem perna, desce 5–10 s por km. Os últimos 400 m são tudo.'],
      ['🦵', 'Joelho é o porteiro', 'Doeu acima de 3/10? Para, sem drama. Um teste não vale uma recaída.'],
    ],
    vespera: 'Hoje: jantar com carbo e dormir 7–8 h. O teste de amanhã define os ritmos de dois meses.',
  },
  {
    date: '2027-05-05',
    titulo: 'TESTE 10 km',
    define: 'os ritmos do bloco específico',
    alvo: 'abaixo de 60:00',
    porque: 'Fim do desenvolvimento. Mostra se a resistência acompanhou a velocidade e recalibra os tiros e o ritmo de 10 km para maio e junho.',
    passos: [
      ['🔥', 'Aquecimento', '15 min fácil + 4 acelerações.'],
      ['🎯', 'Km 1–5: no ritmo, sem heroísmo', 'Mire 5:55–6:00. Tem que parecer controlado.'],
      ['📈', 'Km 6–10: livre', 'Sobrou perna? Desce aos poucos. Não sobrou? Manter já é o dado certo.'],
      ['🧊', 'Desaquecimento', '10 min muito leve.'],
    ],
    vespera: 'Hoje: jantar com carbo e sono em dia.',
  },
  {
    date: '2027-06-16',
    titulo: 'TESTE 5 km — meta do semestre',
    define: 'o ritmo da prova de 10 km',
    alvo: 'abaixo de 26:30 (5:18/km)',
    porque: 'É a meta de 5 km do semestre e define o ritmo da prova de 10 km de 03/07.',
    passos: [
      ['🔥', 'Aquecimento inegociável', '15 min fácil + 4 acelerações.'],
      ['🐢', 'Km 1 controlado', 'Comece ~5 s/km mais lento que o alvo.'],
      ['🚀', 'Km 3 em diante: aperta', 'O teste se ganha na segunda metade.'],
    ],
    vespera: 'Hoje: jantar com carbo e dormir 7–8 h.',
  },
  {
    date: '2027-07-03',
    titulo: 'PROVA 10 km — alvo do semestre',
    define: 'o ponto de partida do 2º semestre',
    alvo: 'abaixo de 57:00 (5:42/km)',
    chamada: 'Plano de prova — 2 min de leitura antes de largar',
    porque: 'A prova que fecha o semestre. Troque a data pela de uma prova real em BH quando se inscrever.',
    passos: [
      ['☕', 'Antes da largada', 'Café 3 h antes, nada novo. Chegue cedo e aqueça 15 min — em 2026 você chegou atrasado e largou com a FC no teto.'],
      ['🐢', 'Km 1–2 controlados', 'Mire ~5:45. A adrenalina vai pedir 5:20.'],
      ['🎯', 'Km 3–7 no ritmo', '5:40–5:45, firme.'],
      ['🚀', 'Km 8–10: aperta', 'Tudo que sobrou.'],
    ],
    vespera: 'Amanhã é dia de prova. Jantar com carbo, roupa separada, despertador cedo.',
    rodape: 'Terminou? A análise chega sozinha no app. Em julho a gente monta o 2º semestre com esse número.',
  },
];

// ---- Guia de viagem (v7.9) — modo manutenção, evidência sem sermão ----
// Cada item [título, texto]. A dica do slot da Hoje rotaciona pelo dia da viagem (determinístico).
export const VIAGEM_GUIA = [
  ['Meta de viagem = manutenção', 'Pausa planejada não é retrocesso: breaks de dieta programados não pioram o resultado final (estudo MATADOR). O ganho típico de uma viagem é 0,3–0,5 kg — e boa parte é água, não gordura.'],
  ['Proteína primeiro no café', 'SE tiver buffet, ENTÃO prato único e proteína primeiro. Segura a fome até a tarde e protege o resto do dia sem precisar pensar.'],
  ['Caminhar conta como treino', 'Turismo costuma passar de 10 mil passos — isso é um dia LEVE honesto. Não existe dívida de treino em viagem.'],
  ['Álcool é o maior driver de ganho', 'O 1×1 do contrato vale em qualquer cidade: um copo de água por drink. É a única regra de bar que sobrevive a férias.'],
  ['Treino é bônus, não dívida', 'Duas corridas curtas na semana seguram o aeróbico (menos de 2 semanas parado = perda mínima). Força aguenta 3–4 semanas sozinha. Se der, ótimo; se não der, o plano absorve.'],
  ['Never miss twice — em qualquer fuso', 'Um dia ruim de viagem não vira a viagem inteira. A PRÓXIMA refeição volta ao razoável — a regra de casa viaja com você.'],
  ['Planeje a volta antes de ir', 'Fresh start: mercado no 1º dia, corrida leve no 2º. Quem volta com a geladeira vazia decide com fome — e fome decide mal.'],
];

// ---- Promessa (v7.39): 13 semanas sem doce — momentânea, liga/desliga só por estas datas ----
// Último doce em 25/10/2026 (dom) → dia 1 = 26/10 (seg), dia 91 = 24/01/2027 (dom). Natal (24–25/12)
// é a única exceção, DENTRO das 13 semanas. Decisão dele: deslize fora do Natal RECOMEÇA as 13
// semanas (mais rígido que o never-miss-twice do resto do app — é uma promessa, escolhida por ele).
// Depois do fim + posFimDias de celebração, a Hoje volta sozinha ao card Tempo limpo.
export const PROMESSA = { ini: '2026-10-26', semanas: 13, excecoes: ['2026-12-24', '2026-12-25'], posFimDias: 3 };

// Benefícios por dia da tentativa vigente. SÓ o que tem ciência por trás, com a força da evidência e
// a população do estudo à vista (pesquisa de 06/11/2026). Ficaram de fora DE PROPÓSITO, por falta de
// evidência ou por ser outra intervenção/população: insulina/glicemia/HbA1c em não diabéticos (Hengist
// 2024: efeito mínimo), microbiota (idem), PCR/inflamação, sono e "mais energia" no longo prazo, acne
// (Smith 2007 é dieta de baixa carga glicêmica), "vício"/abstinência tipo droga (Avena 2008 = ratos),
// "paladar recalibra em 2 semanas" e "hábito em 21 dias". Não adicione item sem fonte revisada.
export const PROMESSA_BENEFICIOS = [
  { dia: 1, icone: '🦷', titulo: 'Menos ataques ácidos nos dentes',
    texto: 'Depois de cada doce, o pH da placa fica abaixo do nível crítico por ~20–60 min (curva de Stephan). Menos vezes de açúcar livre = menos cárie — a frequência pesa tanto quanto a quantidade.',
    forca: 'forte', populacao: 'revisão sistemática da OMS, várias populações',
    fonte: 'Moynihan PJ, Kelly SA. J Dent Res 2014;93(1):8-18', url: 'https://pubmed.ncbi.nlm.nih.gov/24323509/' },
  { dia: 1, icone: '⚡', titulo: 'Você não perde "pique" nenhum',
    texto: 'O "sugar rush" não existe: açúcar não melhora o humor e, na primeira hora depois, deixa as pessoas mais cansadas e menos alertas. O doce das 15h não estava te dando energia.',
    forca: 'moderada', populacao: 'meta-análise, 31 estudos, 1.259 adultos (efeito agudo)',
    fonte: 'Mantantzis K et al. Neurosci Biobehav Rev 2019;101:45-67', url: 'https://doi.org/10.1016/j.neubiorev.2019.03.016' },
  { dia: 3, icone: '🌊', titulo: 'O pior costuma ser o começo',
    texto: 'Aviso honesto, não benefício: algumas pessoas relatam vontade forte, dor de cabeça e menos concentração nos primeiros dias, e isso diminui depois. A evidência é fraca — se não sentiu nada, normal.',
    forca: 'fraca', populacao: 'estudo pequeno, sem controle: adolescentes, 3 dias sem refrigerante',
    fonte: 'Falbe J et al. Appetite 2019;133:130-137', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6488513/' },
  { dia: 10, icone: '🫀', titulo: 'Gordura no fígado pode cair rápido',
    texto: 'Trocar açúcar por amido, sem perder peso, baixou a gordura no fígado de ~7,2% para ~3,8% em 9 dias. O fígado é o primeiro órgão a responder ao açúcar — e também o primeiro a responder à falta dele.',
    forca: 'moderada', populacao: 'CRIANÇAS e adolescentes com obesidade, sem grupo controle',
    fonte: 'Schwarz JM et al. Gastroenterology 2017;153(3):743-752', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5813289/' },
  { dia: 14, icone: '🩸', titulo: 'Triglicerídeos e colesterol em queda',
    texto: 'Ensaios de 2 semanas ou mais mostram que mais açúcar sobe triglicerídeos e colesterol total/LDL — e menos açúcar faz o caminho inverso. Efeito modesto (TG ~0,11 mmol/L), mas real.',
    forca: 'moderada', populacao: 'meta-análise de ensaios em adultos (≥2 semanas)',
    fonte: 'Te Morenga LA et al. Am J Clin Nutr 2014;100(1):65-79', url: 'https://doi.org/10.3945/ajcn.113.081521' },
  { dia: 42, icone: '🫀', titulo: 'Fígado: agora em adultos',
    texto: 'Em 6 semanas cortando frutose, adultos com fígado gorduroso reduziram a gordura hepática em ~0,7 ponto percentual. Efeito pequeno, mas de ensaio randomizado duplo-cego.',
    forca: 'moderada', populacao: '44 adultos com sobrepeso e fígado gorduroso (restrição de frutose)',
    fonte: 'Simons N et al. Am J Clin Nutr 2021;113(2):391-400', url: 'https://pubmed.ncbi.nlm.nih.gov/33381794/' },
  { dia: 56, icone: '💓', titulo: 'Possível queda leve da pressão',
    texto: 'O efeito do açúcar na pressão apareceu mais nos ensaios de 8 semanas ou mais. É "possível", não garantido: quase toda a evidência vem de estudos que ADICIONARAM açúcar.',
    forca: 'fraca', populacao: 'meta-análise, 12 ensaios de pressão em adultos',
    fonte: 'Te Morenga LA et al. Am J Clin Nutr 2014;100(1):65-79', url: 'https://doi.org/10.3945/ajcn.113.081521' },
  { dia: 60, icone: '👅', titulo: 'Paladar: talvez o doce fique mais intenso',
    texto: 'Um estudo viu doces parecerem MAIS DOCES a partir do 2º–3º mês de pouco açúcar — mas o quanto as pessoas gostavam não mudou. Um ensaio maior, de 6 meses, não achou mudança nenhuma. Honesto: talvez fique mais intenso; não espere deixar de gostar.',
    forca: 'fraca', populacao: '29 adultos, 3 meses (financiado pela PepsiCo) × 180 adultos, 6 meses (com financiamento da indústria)',
    fonte: 'Wise PM et al. AJCN 2016;103(1):50-60 · Čad EM et al. AJCN 2026;123(1):101073', url: 'https://doi.org/10.1016/j.ajcnut.2025.09.041' },
  { dia: 66, icone: '🔁', titulo: 'Ponto típico do hábito automático',
    texto: 'A mediana para um comportamento novo ficar automático é ~59–66 dias — mas varia de 18 a 254 (até 335) dias entre pessoas. Os "21 dias" são mito. Repetição no mesmo contexto é o que mais acelera.',
    forca: 'moderada', populacao: '96 voluntários (Lally) · revisão de 20 estudos, 2.601 adultos (Singh)',
    fonte: 'Lally P et al. Eur J Soc Psychol 2010;40:998-1009 · Singh B et al. Healthcare 2024;12(23):2488', url: 'https://doi.org/10.3390/healthcare12232488' },
  { dia: 84, icone: '🧠', titulo: 'Menos vontade de doce',
    texto: 'A vontade de um alimento parece cair quando você o come MENOS VEZES — não só em menor quantidade. É exatamente o que a promessa faz.',
    forca: 'fraca', populacao: 'meta-análise de dietas hipocalóricas em pessoas com obesidade (outra intervenção)',
    fonte: 'Kahathuduwa CN et al. Obes Rev 2017;18(10):1090-1101', url: 'https://doi.org/10.1111/obr.12566' },
  { dia: 91, icone: '🏁', titulo: 'LDL e gordura corporal menores',
    texto: 'Em 12 semanas com menos de 5% das calorias de açúcar livre, adultos saudáveis baixaram LDL e gordura corporal. No peso, a média é ~0,8 kg a menos — mas só se as calorias do doce não voltarem por outro caminho.',
    forca: 'moderada', populacao: 'ensaio randomizado em adultos saudáveis · meta-análise de ensaios em adultos',
    fonte: 'Hengist A et al. Cell Rep Med 2024;5(8):101667 · Te Morenga L et al. BMJ 2013;346:e7492', url: 'https://doi.org/10.1016/j.xcrm.2024.101667' },
];
