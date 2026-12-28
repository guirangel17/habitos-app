# Feito na v2 (jul/2026)

- ✅ Redesign da tela Hoje: hero único com a refeição da vez (progressive disclosure), trilha compacta de 5 marcadores, linha de streaks, slot contextual único (máx. 1 card condicional por vez), "+ Registrar" consolidado.
- ✅ Revisão de domingo guiada (wizard de 5 passos, tela cheia).
- ✅ Contrato da Noite: pré-decisão + share WhatsApp + placar 1x1 no slot contextual + fechamento na manhã seguinte.
- ✅ Mapa gatilho × período do dia (substitui as barras quando há ≥2 semanas de dados).
- ✅ Rota até a Pampulha (timeline com marcos e semanas pintadas — absorveu o hero de contagem).
- ✅ Painel de identidade com frase que "assina" após 4 domingos de revisão (absorveu o capital acumulado).
- ✅ Lembretes locais opt-in em Ajustes (best-effort, sem push server).

# Feito na v3 (jul/2026)

- ✅ Aba Treino: treino de hoje (corrida + academia com check), visão da semana (academia X/5 · corrida X/3) e o cronograma completo das 67 corridas do plano, tickável, com auto-scroll para a próxima.
- ✅ Contadores estilo SugarCut: overlay com anéis em gradiente, dias + hh:mm:ss ao vivo, próximo marco (1/3/7/14/21/30…), aberto pela linha de tempo limpo da home.
- ✅ Constância redesenhada: uma linha por semana com total e ✓ verde ao bater 28/35.
- ✅ Tiles de resumo do peso (média 7d atual, Δ30d, Δ total) acima do gráfico.
- ✅ Polimento visual: gradiente azul→aqua nos botões primários/SOS/anéis, hero com wash, raio 16px.

# Feito na v4 (jul/2026)

- ✅ Aba Treino reordenada (Semana → Treino de hoje → Cronograma) com botão › em cada treino abrindo o treino completo: exercícios com séries × reps + fase da periodização (academia) ou pace/FC/sensação/execução do plano (corrida).
- ✅ Jardim do tempo limpo: SVG generativo e determinístico — cada dia limpo cresce a planta, cada marco vira flor, cada onda surfada vira estrela piscando. Vive no overlay de contadores e como card na Evolução.
- ✅ Redesign da Evolução: hero com gradiente (rota dentro), rótulos de seção (IDENTIDADE/CORPO/HÁBITOS/CONSTÂNCIA/PADRÕES), card de identidade com borda em gradiente quando assinada, títulos de card em small caps em todo o app.

# Feito na v5 (jul/2026)

- ✅ Aba Relatório: placar do período (30/90/tudo) com deltas vs período anterior; insights automáticos com guarda de amostra mínima que testam o protocolo com os dados reais (escudo das 16h × doce, dominó pós-saída, taxa de sucesso do SOS, semana verde × balança, R$ economizados vs baseline); deslizes por dia da semana; totais desde o início.

# Feito na v6 (jul/2026)

- ✅ Aba Dieta: contexto do dia (tipo + kcal/macros + porquê), trilha das 5 refeições (migrada da Hoje), cardápio do dia inteiro com ajustes do tipo, semana em números (métricas §4 movidas da Evolução + X/35 verde a 28).
- ✅ Hoje redesenhada como dashboard: hero mantém a refeição da vez (+ placar X/5), linha de treino com check por modalidade, anel do marco mais próximo (goal gradient — substitui a linha de tempo limpo; celebra marco batido <24h), peso matinal, slot contextual intacto.
- ✅ Colheita do dia (peak-end rule): o hero da noite com jantar fechado mostra refeições, treino, dia limpo → folha no jardim e distância do marco.
- ✅ Abertura de semana (fresh start effect): linha na segunda de manhã — recomeço 0 a 0 ou momentum de semanas verdes seguidas, ancorada no Longão.
- ✅ Ajustes saiu da nav para o ⚙️ do header; a nav ganhou a aba Dieta (5 abas mantidas — 6 não cabem bem em 360px).
- ✅ Semana da aba Treino clicável: cada dia é botão; card vira "Treino de {dia}" com chip "‹ voltar para hoje"; passado = check retroativo, futuro = read-only.
- ✅ derive.js: `marcoDashboard` e `aberturaSemana` (+12 asserts novos); `proximoMarco` expõe o marco anterior. Dev param novo: `?dia=YYYY-MM-DD`.

# Feito na v6.1 (jul/2026) — feedback: "a Hoje ainda não parece um dashboard"

- ✅ Anéis de tempo limpo AO VIVO no dashboard (dias + hh:mm:ss + arco do marco, ticker 1s) no lugar da linha pequena de marco; toque abre o overlay.
- ✅ Strip da Pampulha em gradiente no dashboard (semanas restantes + % do caminho) — o countdown não fica mais só no header.
- ✅ Hero da refeição compactado (h1 menor, botões lado a lado) — dieta vira um bloco entre iguais.
- ✅ Legenda do jardim com miniaturas SVG (folha/flor/estrela) + "próxima flor: marco de N — faltam Xd" por planta, no overlay e no card da Evolução; o marco agora DIZ o que entrega ("→ flor nova no jardim").

# Feito na v6.2 (jul/2026)

- ✅ Countdown "N sem até a Pampulha" removido do header — redundante com a strip da prova no dashboard; o header ficou só chip do dia + ⚙️.

# Feito na v6.3 (jul/2026)

- ✅ Botão voltar do Android: fecha uma camada por vez (sheet/overlay → dia do Treino → aba Hoje → sai) via sentinela no history, em vez de fechar o app direto.
- ✅ Atualização confiável: `reg.update()` quando o app volta ao foco + `location.reload()` quando o SW novo assume (o snackbar antigo não recarregava o shell — era por isso que a versão "não subia" mesmo fechando e abrindo).

# Feito na v7 (jul/2026) — análise automática de corridas

- ✅ Pipeline Garmin → Gemini no GitHub Actions: corrida termina → stats (pace, FC, cadência, splits, training effect) + zonas de FC CANÔNICAS (FCmax 190, calculadas da série — nunca as do Connect) → análise da IA no tom do protocolo (zero punição) → data/analises.json publicado no Pages.
- ✅ Disparo quase-imediato (~2-4 min): o app dispara o workflow e lê os JSONs pela API do GitHub com PAT fine-grained salvo só no aparelho (Ajustes); crons como rede de segurança; polling com snackbar "análise pronta ✨".
- ✅ Aba Treino: ✨ no cronograma, seção SUA CORRIDA no sheet (stats + zonas + splits + parecer), botão "Buscar análise".
- ✅ Slot contextual: confirmação de 1 toque "O Garmin registrou sua corrida — marcar feito?" (nunca automático).
- ✅ Evolução: seção CORRIDA com pace-em-Z2 ao longo do tempo (historico.json + tendências determinísticas), VO2max, cadência e volume.
- ✅ Ajustes: campo do PAT + status do pipeline; sw.js network-first para /data/.
- Riscos documentados no CLAUDE.md (garth deprecado, token ~1 ano com runbook, quota Gemini).

# Feito na v7.1 (jul/2026) — rename + polish

- ✅ Hero da refeição: "✓ Feita" agora ocupa a largura toda e "substituições / pulei" virou linha discreta embaixo (feedback: lado a lado ficava feio).

- ✅ App renomeado **Pampulha → Rotina** (feedback: "Pampulha não expressa o que o app faz"). Mudou só o nome voltado ao usuário: manifest (name/short_name), `<title>`, rodapé de Ajustes, nome do arquivo de backup. Menções à Volta da Pampulha (prova) ficam. Identificadores internos NÃO mudam: localStorage `pampulha.v1`, `app: 'pampulha'` no export, classe `.card-pampulha`, sentinela do history — renomear a chave do storage arriscaria os dados do usuário sem ganho.

# Feito na v7.2 (jul/2026) — evolução real da corrida + feedback de UX

- ✅ Corrida social (>10% de tempo parado) fora das tendências de pace Z2 e cadência — continua contando no volume (feito na prática junto com a v7.1).
- ✅ Evolução → CORRIDA: **eficiência aeróbica** (metros/batimento, corridas limpas até Z3 — tiro/prova inflam, longão longo derruba), **volume semanal** (12 semanas em barras, semana atual translúcida), **longão do mês** (barras com régua tracejada dos 18 km da prova).
- ✅ Pipeline: **deriva cardíaca** (decoupling FC×pace, 2ª metade vs 1ª pelos splits) nos longões ≥8 km — stat "deriva FC" no sheet + interpretação no prompt do Gemini (<5% sólido, >8% calibrar).
- ✅ Sheet (bottom-sheet): alça visual no topo + respiro — o texto da análise estava colado na borda.
- ✅ Barra de zonas de FC: cores por matiz (`--zona-1..5`: cinza→azul→aqua→âmbar→laranja; Z2 = azul protagonista de propósito) e legenda com chips e espaço — era tudo azul e apertado.
- ✅ **Escudo pós-almoço**: 90 min após registrar o almoço, o hero ganha borda âmbar + botão de 1 toque pro SOS doce (mesmo botão aparece no escudo das 15h). Dev: `?posalmoco=1`.

# Feito na v7.3 (jul/2026) — checkpoint, projeção, clima e resumo

- ✅ **Checkpoint como evento especial** (`CHECKPOINTS` em data.js: TESTE 29/07 + Tempo Run 23/09): slot contextual na véspera ≥17h (acima da revisão — a véspera cai sempre em terça) e no dia; sheet de ensino com a distribuição do esforço ("o teste se perde no km 1"); botão do guia no sheet do treino do dia; linha tracejada 🎯 nos gráficos de pace Z2 e EF. Dev: `?checkpoint=1`.
- ✅ **Projeção Pampulha 18k** (pedido dele, ciente da margem pré-teste): Riegel k=1.06–1.10 sobre o melhor esforço de prova das últimas 12 semanas (limpa, ≥4 km, FC ≥155) → faixa 1h56–2h02 hoje; recalibra sozinha a cada teste. Card fecha a seção CORRIDA.
- ✅ **Clima das janelas de treino**: `pipeline/clima.py` (open-meteo, sem chave, janelas 6h/19h hoje+amanhã) → `data/clima.json`; linha do treino no Hoje mostra a próxima janela com dica de calor (≥28°C: "FC infla, pace é consequência") e chuva (≥50%).
- ✅ **Resumo do mês compartilhável** no Relatório (adesão, deslizes vs baseline, treinos, corridas/km do historico, EF, peso, semanas até a prova) — navigator.share com fallback de clipboard.

# Feito na v7.4 (jul/2026) — revisão completa + proteção de dados

- ✅ Wizard de domingo agora tem 6 passos: novo **PASSO 2 · O ATLETA** (corridas feitas×planejadas + km da semana via historico.json, longão com pace/FC, academia X/Y, EF da semana) — o ritual passou a revisar o atleta inteiro. Dev: `?wizard=revisao&passo=N`.
- ✅ **Lembrete mensal de backup** no fechamento do wizard (>30 dias ou nunca): botão âmbar de export direto; função `exportarBackup()` unificada com Ajustes.
- ✅ **História dos checkpoints** na Evolução: card alvo × executado (pace/FC real do historico) para 29/07 → 23/09 → prova; só acende quando o primeiro teste rodar. Campo `alvo` em CHECKPOINTS.

# Feito na v7.5 (jul/2026) — confiabilidade e conforto

- ✅ **Toggle de tema** em Ajustes (Automático/Claro/Escuro): `settings.tema` + `aplicarTema()` (ajusta também os meta theme-color); `?tema=` de dev continua com precedência.
- ✅ **Saúde do sistema** (primeiro card de Ajustes): pipeline (status + idade da execução, alerta >26h), análises pendentes da semana, clima, token, backup — `checarSaude()`. **Bolinha âmbar no ⚙️** quando o pipeline está quebrado/parado >48h (`atualizarBadgeSaude()` no boot e no foco) — métrica velha nunca mais passa despercebida.
- ✅ **Guia de problemas** (sheet em Ajustes): o que fazer em cada falha em linguagem de usuário — garmin_auth (chamar o Claude, runbook no repo), quota da IA, análise que não chegou, app preso em versão velha (e o alerta de NUNCA limpar dados do site), métricas desatualizadas, troca de celular.

# Feito na v7.5.1 (jul/2026) — repo autossuficiente

- ✅ Pasta `garmin/` no repo: scripts locais de renovação do token (login-garmin.py + garmin_api.py) e de criação dos treinos estruturados (criar.py + treinos_*.py + garmin-criados.json), com README de uso no notebook. A VM onde o app nasceu foi descomissionada — o repo agora carrega tudo que o app precisa pra viver. Fora do repo de propósito: dados brutos de atividade (saúde pessoal, repo é público) e a CA corporativa (o garmin_api.py a detecta como opcional).

# Feito na v7.6 (jul/2026) — pipeline sobrevive ao Cloudflare + força no radar

- ✅ Troca OAuth1→OAuth2 do garth reimplementada com curl_cffi (TLS de Chrome): o Cloudflare da Garmin passou a bloquear o fingerprint do python-requests nos runners (429) e o pipeline "perdia o token" a cada 24h — a vida do OAuth2 — mesmo com o OAuth1 de 1 ano válido. Só trocar o User-Agent não bastou (testado 10/07). Classificação de erro agora separa 401 real (`garmin_auth`, renovar) de bloqueio 429/403 (`erro` transiente).
- ✅ Confirmação de 1 toque para treino de FORÇA, igual à de corrida: o pipeline também busca `strength_training` (campo `forcas` no historico.json, só data/duração — sem análise de IA) e o slot contextual oferece "marcar feito" quando o Garmin registrou força em dia com gym planejado sem check (dispensa em `settings.garminDispensadoGym_{date}`).
- ✅ Backup em dias de CALENDÁRIO: backup de ontem à noite aparecia como "backup hoje ✓" (floor de 24h) na saúde do sistema, no card de backup e no wizard — agora conta virada de dia (hoje/ontem/há Xd).

# Feito na v7.7 (jul/2026) — o treinador chegou na academia

- ✅ Análise de musculação fim-a-fim: pipeline busca as séries executadas (`/exerciseSets`), valida a **Progressão Dupla** por exercício (carga_up/reps_up/igual/ajuste/novo/pulado — fatos em funções puras `pipeline/forca.py`, 9 testes), detecta estagnação (≥3 sessões iguais) e skips recorrentes, respeita deload (derivado do "DELOAD" nas CORRIDAS) e a fase do mês, e gera 1 parecer Gemini por sessão (`SYSTEM_PROMPT_FORCA`: canelite/tibial, 0×0 = pulado de propósito, musculação serve à corrida, zero punição) em `data/forca-analises.json` (últimas 60; orçamento de quota compartilhado, corridas primeiro; força nunca derruba corrida).
- ✅ App: sheet do treino de gym ganha "SUA SESSÃO · GARMIN" (volume/séries/tempo, tabela de exercícios com badges de progressão, parecer da IA) + ✨ na linha do treino; botão 🛰️ virou "Buscar análise do último treino".

# Feito na v7.8 (jul/2026) — o passado da musculação visível

- ✅ Navegação de semanas na aba Treino: setas ‹ › no card Semana (+ chip "voltar para esta semana"); limite para trás = min(startKey, 1ª sessão de força do Garmin). Dias de semanas passadas continuam checáveis retroativamente; dia com sessão no Garmin sem check ganha contorno + ✨ no dot (EVIDÊNCIA — nunca marca feito sozinho) e o sheet mostra a sessão crua do historico.json quando não há parecer. Estado `semTreinoIni` entrou na cadeia do voltar (sheet → dia → semana → Hoje) e o auto-scroll do cronograma só roda sem seleção/navegação ativa.
- ✅ Grade FORÇA na Evolução (entre CORRIDA e CONSTÂNCIA): musculação por semana (até 16), colunas Ter–Sáb, célula feito/evidência/perdido/aberto, total X/5 com ✓ verde na semana completa — evidência não soma no total (confirmação é sempre manual). Toque numa semana abre a aba Treino já naquela semana. `gradeForca` pura em derive.js com 8 asserts novos.

# Feito na v7.9 (jul/2026) — flexível não é frouxo: doce planejado + modo viagem

- ✅ **Doce planejado** (pré-compromisso, molde do contrato da noite): declarado ANTES pelo sheet do doce (bifurcação planejar/registrar — registro retroativo NUNCA vira planejado, sem racionalização), evento `sweet {planejado: true}` sem gatilho. Não reseta anéis/jardim, não conta para never-miss-twice nem para os insights de deslize — mas CONTA no consumo do §4 (`metricasSemana.sweetPlanejado` anotado nos tiles). Teto de 1/semana com guarda suave (nunca bloqueia registrar a verdade). Badge no hero das 15h e linha na Dieta quando há um planejado. Base: deviações hedônicas planejadas (Coelho do Vale 2016), restrição flexível (Westenhoefer), prevenção do efeito violação da abstinência (Marlatt).
- ✅ **Modo viagem** (`settings.viagens = [{ini, fim}]`, card em Ajustes, liga/desliga sozinho): deslize em viagem não reseta anéis/streak (vira só dado de Relatório); dias de viagem saem da cobrança de treino (dots ✈️, grade FORÇA e cronograma neutros, planos descontados — treinou mesmo assim, conta) e da meta de refeições (CONSTÂNCIA/semana verde com meta ajustada 80%×dias cobrados); chip do header vira ✈️; Dieta vira modo manutenção com regras de sobrevivência; slot contextual mostra dica do dia (rotação determinística por dia da viagem) + guia completo (`VIAGEM_GUIA` em data.js — MATADOR, detraining, 1×1, fresh start); slot de volta com plano de reentrada; nota pós-viagem no gráfico de peso. Centralização: `ehDeslize`/`emViagem` em derive.js (o pattern sweet||gave_in estava repetido em 6 funções).

# Feito na v7.20 (jul/2026) — o checkpoint cede o slot + paces de agosto

- ✅ **Tiros recalibrados pelo teste de 5 km de 29/07** (5,03 km em 28:00 = 5:34/km, contra o 5:58/km submáximo que ancorava a tabela): 400 m `5:11–5:26` · 800 m–1 km `5:21–5:36` · 1,5 km `5:31–5:41`. Método: os offsets da tabela antiga sobre o pace de 5 km foram preservados e só o ancoradouro mudou (−24 s/km) — é a previsão escrita no próprio checkpoint ("vindo em 5:30–5:44/km, os tiros descem um degrau inteiro"). Os títulos das corridas de out/nov no calendário foram alinhados junto (senão o guia dizia um pace e o treino do dia outro); os tiros já corridos (15/07, 22/07) ficaram intactos como histórico. **Tempo Run ficou fora do escopo desta recalibragem** — feito logo em seguida, na v7.21.
- 🐛 **Checkpoint segurava o slot contextual o dia inteiro.** No dia do checkpoint o card "como executar" tinha prioridade sobre o card de confirmar a corrida do Garmin e saía com `return` — então, justo no dia mais importante do plano, a corrida analisada NUNCA aparecia na Hoje, e o único jeito de 1 toque de confirmar era exatamente o card suprimido (o gate só liberava com a corrida já marcada). Agora o card cede quando a análise do próprio dia está no ar, e também respeita `foiPulado` — era o QUINTO lugar da família de gates documentada no CLAUDE.md.
- 🐛 **`pushErro` evaporava no run seguinte.** O status é remontado a cada run e a chave só era escrita quando havia push a enviar: o 410 Gone gravado às 18:58 de 29/07 sumiu no cron das 19:22, que rodou sem análise nova — a saúde em Ajustes voltou a ficar limpa com a inscrição morta, o mesmo modo de falha silenciosa que a v7.16 tinha ido consertar. `notificar_push` agora devolve `(enviou, erro)` e `resolver_push_erro()` (pura, 6 testes) só limpa o erro numa ENTREGA de fato — run que não tentou carrega o diagnóstico.

# Feito na v7.21 (jul/2026) — limiar recalibrado junto

- ✅ **Tempo Run recalibrado** pelo mesmo teste de 5 km e o mesmo método da v7.20: a faixa era pace de 5 km +7 a +22 s (6:05–6:20 sobre o 5:58 submáximo) → **5:41–5:56** sobre o 5:34 real. Segue ~15-20 s/km mais lento que o pace de 5 km, que é onde o limiar deve cair; a FC (~163–170) manda e não mudou. Títulos alinhados: 02/09, 09/09 e 16/09 (`5:41–5:56`) e 18/11 (`5:46–5:56`, que tinha faixa própria +12 a +22). Os Tempo Run sem pace cravado (23/09 "checkpoint do alvo da prova", 30/09 "moderado") seguem relativos de propósito. Com isso o plano inteiro passa a falar do 5:34 — não sobrou pace ancorado no 5:58 em treino futuro.

# Feito na v7.22 (jul/2026) — o relógio falando a mesma língua do app

- ✅ **Alvo do checkpoint tem precedência no sheet do treino** (`cp?.alvo || g.pace`, com rótulo "· alvo do checkpoint"): dia de checkpoint tem alvo próprio que nem sempre é a faixa do tipo de corrida. O de 23/09 é ensaio de RITMO DE PROVA num dia tipado `tempo`, cuja faixa é de LIMIAR — o sheet mostrava 5:41–5:56 enquanto o card do checkpoint dizia 6:05–6:20, com o número errado em destaque.
- ✅ **Treinos estruturados do Garmin recalibrados** (16 datas futuras, 10 treinos) via `criar.py --atualizar`, modo novo: `atualizar_workout()` faz PUT preservando o `workoutId`, então todas as datas agendadas herdam o conteúdo novo — sem `--limpar`, sem apagar, sem reagendar. Tem `--dry-run` (não precisa nem de login) que imprime as faixas por passo e as datas futuras afetadas. Fora de propósito: `Tiros 6x400m` (só datas passadas — atualizar reescreveria histórico do relógio sem beneficiar nada) e `Tempo Run 6km CHECKPOINT`, que virou a constante pinada `TEMPO_CHECKPOINT` (usava `TEMPO` só porque a faixa antiga coincidia). Z1/Z2/Z3 (governados por FC) e RP/RP_LARGADA (Meta A dos 18k) intactos — não derivam do teste.

# Feito na v7.23 (jul/2026) — a semana até aqui + o histórico de todas elas

- ✅ **Balanço semanal no topo do Relatório** (`D.balancoSemana`, pura, 25 asserts novos): manchete +
  3 barras com **marca de ritmo** (onde a meta parcial está HOJE, não onde a semana termina) +
  UMA alavanca acionável pros dias que faltam. Duas regras que o card impõe: **maçã com maçã**
  (semana em curso só se compara com o MESMO PONTO da semana anterior — seg→qui vs seg→qui) e
  **nada é "perdido" antes do dia acabar** (o treino de hoje fica em `hojePendente`).
  Deslize vira **orçamento da semana** (§4: −50% do baseline), nunca "erro"; a manchete NUNCA é
  negativa (o que falta é papel da alavanca); quando a semana verde sai de alcance o alvo MUDA
  ("3 dias limpos fecham a semana") em vez de virar derrota.
- ✅ **Histórico de semanas** com uma linha por semana (números + ✍️ revisada + ✨ com leitura da IA)
  → sheet com o retrato inteiro: os números, o atleta (corridas/km/longão/força/EF), o comparativo
  no mesmo ponto e **a nota + o ajuste que você escolheu no domingo** — até aqui o `review` era
  gravado pelo wizard e nunca mais lido. Semana fechada sem revisão ganha atalho pro wizard.
- ✅ **Leitura da semana por IA** (opt-in, `settings.geminiKey` em Ajustes): chamada DIRETO do
  aparelho pro Gemini, com os números derivados da semana (sem nome, sem localização, sem evento
  bruto), cache em `settings.iaSemana` (12 semanas) e assinatura pra avisar "os números mudaram
  desde esta leitura". Não passa pelo pipeline de propósito — o repo é público e a semana carrega
  peso e deslizes. Roda sozinha ao fechar o wizard de domingo. Nunca é dependência: sem chave ou
  com erro, o balanço segue inteiro no narrador determinístico.
- ✅ Dev: `?semana=YYYY-MM-DD` abre o sheet do balanço daquela semana.

# Feito na v7.24 (jul/2026) — a leitura da semana ficou inteligente de verdade

- ✅ **Modelo escolhível** em Ajustes (`settings.iaModelo`), padrão **`gemini-3.5-flash`**: é o mais
  capaz da linha e, ao contrário do `gemini-2.5-pro`, TEM free tier (o Pro exige faturamento ativo
  no projeto — $1,25/M entrada, $10/M saída). Onde a família aceita, vai `thinkingConfig.thinkingLevel`;
  se a API reclamar do campo, a chamada repete sem ele em vez de falhar. Erro agora vira mensagem
  acionável por código (400 chave, 403 acesso ao modelo, 404 modelo inexistente, 429 quota).
- ✅ **Contexto muito mais rico** — modelo bom com contexto pobre continua pobre. Além da semana vão:
  as **6 semanas anteriores** em resumo (com o ajuste escolhido em cada domingo, pra ele ver se pegou),
  os **pareceres que a IA do pipeline já escreveu** sobre cada corrida/sessão da semana (pra cruzar com
  hábito, não repetir), **o que o plano cobra no resto da semana e na próxima**, o próximo checkpoint e
  os escalares de tendência (pace Z2, EF, cadência, projeção 18k — as séries ficam fora de propósito).
- ✅ Campo novo **`padrao`** no schema: a leitura que só aparece olhando várias semanas. Com instrução
  explícita de devolver vazio quando a amostra não sustenta — inventar padrão é pior que calar.
- ✅ A leitura guarda qual modelo a gerou (aparece no rodapé do bloco).
- ✅ **O pipeline de corrida/força também subiu de modelo**: `MODELO_GEMINI` agora sai da env
  `GEMINI_MODELO` (input novo do workflow) com padrão `gemini-3.5-flash` e **fallback automático**
  pro `gemini-2.5-flash` — `modelo_indisponivel` e `trocar_de_modelo` são puras e testadas (6 asserts):
  403/404 troca na hora, 400 só troca se a mensagem citar o modelo (400 genérico é payload nosso e
  trocar esconderia o bug), 429 troca só depois dos retries (costuma passar sozinho), 500/503 nunca.
  A troca acontece uma vez e vale pro resto do run. `pipeline-status.json` ganhou `modeloIA` e
  `modeloTrocou`, visíveis na linha de status em Ajustes.

# Feito na v7.25 (ago/2026) — a deriva cardíaca não vale em longão com bloco final

- ✅ **Ressalva da `derivaCardiacaPct` no prompt da IA + docstring da função.** Achado no longão de
  03/08 (12 km com 2 km finais em ritmo de prova, 30 °C): a métrica marcou **+3,0%** e a IA celebrou
  como "base aeróbica extremamente sólida" — mas a parte fácil tinha derivado de **134 bpm no km 1
  (6:42/km) para 149 bpm no km 8 (7:12/km)**, ou seja ~15 bpm mais lento E mais alto. A deriva compara
  METADES, e os 2 km de ritmo de prova (6:12/6:15 com FC quase igual) derrubam o custo por metro da
  2ª metade e mascaram a deriva real. Agora o prompt manda não celebrar o número quando o plano
  indicar bloco de qualidade no fim, e ler a deriva pelos splits fáceis (1º km vs o último antes do
  bloco). **Não filtramos o bloco no cálculo de propósito**: exigiria adivinhar onde ele começa, e
  quem sabe isso é o nome do treino no plano, que a IA já recebe.
- Contexto do mesmo dia, sem mudança de código: a FC de 149 bpm nos 2 km de ritmo de prova NÃO era
  erro de sensor (era cinta XOSS X2, e o histórico tem 6:05/km a 149 bpm em 20/05) — e os 190 de
  FCmax do modelo canônico estão certos, com 188 bpm registrados em 08/03, 28/06 e no teste de 29/07.

# Feito na v7.26 (ago/2026) — teste de 5 km em 30/09 pra recalibrar o bloco de outubro

- ✅ **Novo checkpoint "TESTE 5 km contrarrelógio" em 30/09**, no lugar do "Tempo Run 4 km moderado"
  (`data.js` CORRIDAS + CHECKPOINTS, `garmin/treinos_corrida.py` AGENDA). Motivo: os 5 × 800 de
  05/08 saíram **inteiros** dentro da faixa (5:22/5:22/5:27/5:31/5:26) a **32 °C**, com FC em Z3,
  só **4% de Z4**, TE anaeróbico **0,0**, e o atleta confirmou que aguentaria mais uma repetição —
  ou seja, o âncora de 5:34/km (teste de 29/07, a 30 °C e com os km do meio segurados) está
  conservador. Como o bloco de 1 km de outubro **reusa a mesma faixa** `TIRO_1K` (5:21–5:36), sem
  âncora nova ele nasce folgado.
- **Por que 30/09 e não meio de setembro** (a ideia inicial): setembro **não tem nenhum tiro** — o
  bloco acaba em 26/08 e só volta em 07/10, então o prazo real é "antes de 07/10". Somando as
  viagens de 18–26/08 e 31/08–04/09, um teste em 09 ou 16/09 mediria a viagem e não o preparo, e
  **âncora ruim é pior que âncora velho** (travaria outubro num pace pior que o de hoje). 30/09 dá
  4 semanas de treino consistente, cai em semana de DELOAD (perna fresca), não amassa o checkpoint
  de 23/09 — que é pinado como ensaio de ritmo de prova e não recalibra tiro — e pega BH seca.
- Descrição do treino no catálogo do relógio generalizada ("Define os paces de agosto" → "Árbitro
  dos paces do bloco seguinte"), já que o mesmo `workoutId` agora serve duas datas.
- ⏳ **Pendente pós-teste**: recalibrar `CORRIDA_GUIA.tiros`/`tempo` (data.js) e as constantes
  `TIRO_*`/`TEMPO*` (treinos_corrida.py) pelo mesmo método de 29/07 — offsets fixos preservados,
  só o âncora muda — e rodar `criar.py atualizar` nos nomes de `RECALIBRADOS`.

# Feito na v7.27 (ago/2026) — calendário reestruturado por fascite plantar

- **Contexto**: diagnóstico de fascite plantar em 12/08/2026, tratado com Betatrinta
  intramuscular. Corticoide depot tira a dor por ~2–4 semanas **sem curar a fáscia**, então o
  corte de treino tem que ser por calendário e não por sensação — é exatamente na janela sem dor
  que se rompe a fáscia.
- **Janela sem impacto: 17/08 a 04/09.** As datas viram tipo `leve` com bike / corrida na água
  funda. O custo real é baixíssimo: 19, 20, 24, 26/08 e 31/08, 02, 03/09 **já caíam** pelas
  viagens de 18–26/08 e 31/08–04/09. A lesão custa 1 treino de verdade — o longão de 17/08.
- **Retorno gradual a partir de 07/09**, com o longão subindo 8 → 10 → 12 → 10 (deload) → 14 →
  15 → 16 → 18 (a Volta Completa de 02/11 fica intacta). Setembro perde os tempo runs de 5 km:
  o primeiro estímulo forte é um tempo de 3 km em 23/09.
- **TESTE de 5 km: 30/09 → 07/10.** Contrarrelógio é carga máxima de antepé; em 30/09 cairia 3
  semanas depois de voltar a correr. O DELOAD acompanha (28/09 → 05/10) pra manter perna fresca
  no teste. O bloco de tiros anda 1 semana (14/10) e ainda cabem 5 sessões antes de 02/11.
- **Checkpoint de ritmo de prova: 23/09 → 30/09**, e encurtado de 6 para 5 km (4ª semana de volta).
- Reabilitação entra no lugar do volume: protocolo de alta carga (elevação de panturrilha com
  toalha sob os dedos, 3s/2s/3s, dia sim dia não) ancorado em Pernas A (qui) e Pernas B (sáb) —
  na viagem, versão com mochila. Alongamento de gastrocnêmio **e** sóleo, e o alongamento
  específico da fáscia antes do primeiro passo da manhã.
- **A prova de 06/12 não está em risco**: são 16 semanas e novembro fica inteiro.
- ⏳ **Pendente**: `criar.py` precisa desagendar do relógio as datas de 17/08 a 04/09 e reagendar
  o bloco novo — `garmin-criados.json` ainda aponta os treinos antigos (inclusive o TESTE em
  30/09). Cadastrar as viagens em Ajustes → modo viagem ANTES de sair (retroativo mexe em streak
  e jardim pra trás).
- ⏳ **Rever se a fascite não ceder até 07/09**: o retorno inteiro escorrega 1 semana e aí o teste
  de 5 km sai de outubro — nesse caso calibrar outubro por tempo run, sem contrarrelógio.

# Feito na v7.28 (set/2026) — auditoria do retorno + a IA passa a saber que houve layoff

Revisão do calendário no 1º dia de volta (07/09), com o histórico REAL do Garmin na mão. Achado
principal: **o retorno de setembro está bem construído e não foi mexido** — 15 → 19 → 22 → 26 km
com longão 8 → 10 → 12 é conservador contra a base dele (weeks de 28-36 km em mai/jun e meia de
21 km em 28/06). O risco não está onde parecia:

- **Julho/agosto foi um bloco BAIXO** (média real 14,3 km/sem, pico 23 km na semana de 03/08),
  não o platô que o plano assume. Outubro pede 32-35 km/sem — ~2,3× a média pré-lesão. Setembro
  é seguro; **o degrau de verdade é 05/10 → 12/10 (+28%, o maior do calendário)**, com o longão
  de 14 km (o mais longo desde 08/06) e a volta dos tiros de 1 km na mesma semana, 5 dias depois
  de um contrarrelógio máximo. Não mexemos ainda de propósito: os dois gates que decidem isso
  (longão de 12 km em 28/09 e o teste de 07/10) vêm antes. **Reavaliar 12/10 depois de 28/09.**

Mudanças aplicadas (todas baratas, nenhuma mexe no arco até 06/12):

- **07/09 vira run/walk por PADRÃO**, não como plano B ("se incomodar"). Protocolos de volta pós-
  fascite começam em run/walk por padrão; 5 km contínuos são ~5.000 impactos seguidos na fáscia
  logo depois de 25 dias sem correr. O custo aeróbico de fracionar é ~zero para quem já correu
  21 km. A descrição de 09/09 carrega o critério de voltar ao contínuo.
- **Regra das 24h visível no calendário** (07/09 e véspera/passo do teste): o placar de um treino
  na volta da fascite é a dor do PRIMEIRO PASSO da manhã seguinte, não a sensação durante a
  corrida — a fáscia dói depois, não durante. Era conhecimento que só existia na cabeça do
  treinador, em lugar nenhum do app.
- **Strides voltam antes do teste** (4 × 100 m em 24/09, 6 × 100 m em 01/10). Buraco real do
  calendário: o último tiro foi 05/08 e o contrarrelógio de 07/10 pedia esforço supralimiar
  depois de **9 semanas** sem nenhuma passada rápida — os dois tempo runs de setembro são
  sublimiares. Strides dão exposição graduada de antepé com custo metabólico desprezível.
- **Gate do pé no checkpoint de 07/10.** A regra "se o pé não estiver 100%, vira tempo run e
  calibra por baixo" existia só como COMENTÁRIO em data.js — invisível pro app e pra IA. Virou
  o 1º passo do checkpoint e entrou na véspera.
- **30/09 estava com dois paces conflitantes**: o CHECKPOINT dizia 6:05–6:20 (ritmo de prova) e o
  tipo `tempo` puxava a faixa de limiar 5:41–5:56 do CORRIDA_GUIA — que é o que o app mostrava e
  o que a IA receberia como `paceAlvo`. O relógio já estava certo (TEMPO_CHECKPOINT). Alvo agora
  explícito na descrição, que é o campo que chega nos três lugares.
- **Musculação: setembro não pode abrir com Força Máxima.** `GYM_FASE_POR_MES[9]` mandava
  4-6 reps a 80-87% na 1ª semana de volta de ~3 semanas parado — carga de um 1RM que ele não tem
  hoje, e a DOMS da 1ª sessão pesada de perna cairia justo no Longão de segunda. Agora: re-entrada
  em 07/09 e 14/09 (~70-75% da carga de agosto, 8-10 reps, RIR 3, sem falha), força máxima de
  21/09 em diante. Outubro ganhou o deload de 05/10, que a v7.27 tinha movido no plano de corrida
  e esquecido no texto de academia (dizia "semana de 28/09").

**A IA não sabia de nada disso** — era o furo maior, e é o que estragaria as duas primeiras
semanas de parecer:

- `SYSTEM_PROMPT` (corrida) ainda descrevia a proteção estrutural como canelite + coxa, **sem
  mencionar a fascite** (diagnóstico de 12/08, um mês atrás). Corrigido, com a cadência promovida
  a métrica-guarda da fáscia também.
- Bloco novo **BLOCO DE RETORNO (07/09 a 05/10)** no prompt: pace em Z2 15-40 s/km mais lento, FC
  mais alta no mesmo pace, VO2max e cadência abaixo, deriva maior e km semanais baixos são
  ESPERADOS e proibidos de virar "piora". Inclui a instrução de não promover carga mesmo com dados
  excelentes no dia — sem isso, a `proxima_dica` de uma volta boa vira "pode subir".
- **`contexto_de_retorno(date, compactas)`** (pura, 5 testes): `dias_desde_ultima_corrida` e
  `km_ultimas_2_semanas` entram no `hist_ctx`. Existiam só médias MÓVEIS (`paceZ2Atual`,
  `kmPorSemana4Sem`), que depois de um layoff ainda descrevem o atleta de antes — a IA ia comparar
  a corrida de volta com a régua de agosto (6:47/km) e chamar de queda o que é o plano.
- **Datas de recalibragem no prompt estavam velhas** ("29/07 e 23/09" — 23/09 deixou de ser
  checkpoint na v7.27) e a **faixa do tempo run era a PRÉ-recalibragem de 29/07** (6:05–6:20 em
  vez de 5:41–5:56, que o `CORRIDA_GUIA` já usava desde então). Ambas corrigidas, com a exceção
  do checkpoint de 30/09 escrita no prompt.
- **Musculação**: `dias_desde_a_sessao_anterior_deste_treino` entra no digest
  (`F.dias_desde_baseline`, pura, testada). Sem ele, o baseline da 1ª terça de volta é **04/08** —
  5 semanas atrás — e todo exercício com carga menor vira status `ajuste`, que a IA leria como
  queda a corrigir, pedindo volta de carga na `proxima_dica`. Agora: baseline com mais de ~14 dias
  = re-entrada planejada, tratada como deload (nota alta), sem pedir volta de carga, e repetir
  carga nas primeiras sessões não conta como estagnação (efeito de sessão repetida protegendo
  contra DOMS que custaria o Longão).
- Regra nova de perna: nunca sugerir subir carga de perna e volume de corrida na mesma semana.
- **Cadência virou leitura por pace, não número fixo** (achado no 1º parecer real, 07/09). A regra
  antiga era "alvo 165+ spm nos leves/longos", e a IA usou isso pra chamar os **154 spm a 7:18/km**
  de overstriding com risco pra fáscia. Está errado nos dois sentidos: cadência escala com a
  velocidade, e o passo daquele dia foi de **0,89 m — MAIS CURTO** que os 0,93 m do 5 km leve de
  08/07 a 6:48/km. Na curva dele, 154 a 7:18 é exatamente o normal (em 22/06, a 7:11, foram 153).
  Agora o prompt recebe **`cadencia_de_referencia`** (pura, 5 testes): a cadência que ele teve em
  corridas LIMPAS de pace parecido (±15 s/km), com piso de 120 spm e `paradoPct` < 8 pra descartar
  social run com caminhada na média — é de lá que vêm os 90-94 spm bizarros do histórico. Dentro da
  faixa = não comente. A ordem de julgamento ficou explícita: (1) referência do pace, (2)
  comprimento de passo, que é o que define overstriding, (3) cadência CAINDO nos splits finais com
  pace estável, que é o único alerta real de fadiga, (4) o 165+ como meta de longo prazo medida
  entre meses, nunca como nota de uma corrida. Motivo escrito no prompt: cobrar 165 num
  regenerativo é ruído que ensina o atleta a ignorar o aviso. `cadencia` também passou a viajar em
  `ultimas_do_mesmo_tipo`.
- **Canelite e coxa foram rebaixadas a histórico controlado** (feedback dele no mesmo dia): os dois
  prompts tratavam canelite crônica e sensibilidade na coxa esquerda no mesmo nível da fascite, e ele
  está há bastante tempo sem sentir nenhuma das duas. Agora os três históricos têm pesos declarados —
  fascite governa carga, canelite/coxa são contexto — com **regra de menção explícita: só citar quando
  o DADO pedir** (cadência caindo nos splits finais, descida longa, salto de volume; na academia,
  Tibial/preventivos pulados de novo). Motivo escrito no prompt: lembrar lesão que não dói há meses
  todo treino desgasta a confiança no parecer e faz o atleta ignorar o aviso no dia em que ele importa.

- ⚠️ **Pipeline estava parado há 12 dias** (último run "ok" em 25/08 20:56; 293 h de
  `garmin_bloqueio` seguido — 60+ runs). O `~/.garth` local estava fresco mas o **Secret**
  `GARMIN_TOKEN` não, o que casa com o notebook fechado nas férias: sem renovação, todo run cai no
  exchange bloqueado. Destravado na mão em 07/09 (`renovar-token.py` → ✅). **`pushErro` = 410 Gone**
  desde então: a inscrição de push morreu e precisa do toggle desligado/ligado no aparelho + JSON
  novo no Secret `PUSH_SUBSCRIPTION` (runbook da v7.16/v7.20).
- ✅ **Auditoria do relógio (07/09)**: o calendário do Garmin de 07/09 a 06/12 está agora 100%
  igual ao plano (130 agendamentos). O bloco 17/08–04/09 da v7.27 já tinha sido reagendado — não
  sobrou nada velho. Mas havia **7 buracos** que nada tinha a ver com a v7.27 nem com as mudanças
  de hoje: 24/09 Social Run 6km, 14/10 e 04/11 Tiros 4x1km, 05/11 e 12/11 Social Run 6km, 19/11 e
  26/11 Social Run 5km. Os treinos existiam no catálogo; só os agendamentos tinham sumido do lado
  da Garmin. **Causa estrutural**: `agendar()` faz curto-circuito na chave `workoutId:data` do
  `garmin-criados.json`, então o registro local é a verdade sobre "já agendado" e um agendamento
  apagado do lado da Garmin fica invisível pra sempre — rodar `--corrida` de novo pula a data.
  Repostos removendo as entradas fantasma antes de reagendar; método de auditoria documentado no
  `garmin/README.md`.
- ✅ Fecha o pendente da v7.27 ("`criar.py` reagendar o relógio"): a auditoria acima mostrou que o
  bloco 17/08–04/09 já estava correto no Garmin. E as descrições novas de 07/09, 24/09 e 01/10 NÃO
  pedem reagendamento — não mudam workout do catálogo (strides em social run são livres, e o alvo
  do checkpoint de 30/09 já estava certo no relógio via `TEMPO_CHECKPOINT`).

# Feito na v7.29 (set/2026) — longão de 8 km furado: os longões andam 1 semana

O longão de 8 km de 14/09 não aconteceu (fim de semana de álcool, passou mal). Ele tentou repor
em 16/09 e fez 5,5 km a 6:55/km (FC 144, 29,5 °C) mais uma caminhada: pernas pesadas. O cardio
não confirma perda de forma: EF de 1,00, o melhor desde a volta (0,99 / 0,91 / 0,86). A deriva
136 → 150 com pace estável/caindo é calor + ressaca + déficit calórico, não preparo.

O problema é outro: o maior treino desde 07/09 continua sendo 6 km, e 21/09 pedia 10 km
(+66%) numa fáscia recém-curada. A decisão foi **não recuperar o treino perdido, e sim empurrar a
progressão**:

| data | antes | agora |
|---|---|---|
| 21/09 | 10 km | **8 km** |
| 28/09 | 12 km | **10 km** |
| 05/10 (deload) | 10 km | 10 km |
| 12/10 | 14 km | **12 km** |
| 19/10 | 15 km | **14 km** (treino novo `Longao 14km cadencia` no catálogo) |
| 26/10 | 16 km | 16 km |

- **Efeito colateral bom:** resolve o "degrau de verdade" que a v7.28 deixou para reavaliar
  depois de 28/09. O salto 05/10 → 12/10 era 10 → 14 km e virou 10 → 12, na semana dos tiros de 1 km.
- Nada muda em 26/10, na Volta Completa (02/11), no teste (07/10) nem na prova. O maior degrau
  novo é 14 → 16 → 18, de 2 km por semana.
- 23/09 (Tempo Run 3 km) ganhou o gate no texto: só se o longão de 21/09 saiu sem dor no primeiro
  passo de 22/09; senão, 5 km fácil.
- Relógio: 21/09, 28/09, 12/10 e 19/10 desagendados e reagendados via `criar.py`, conferidos no
  calendário real da Garmin (deduplicado por id).

# Feito na v7.30 (set/2026) — o dia de perna tinha duas verdades

Ele perguntou por que as repeticoes do treino de perna caiaram na quinta de 17/09. A resposta
curta e a periodizacao (forca maxima: menos reps, mais carga, longe da falha, pra ganhar economia
de corrida sem DOMS entre o longao e o fim de semana). A resposta longa e que **o app e o relogio
discordavam**: `treinos_forca.py` entrou em `QUI Pernas FORCA MAX (set)` em **03/09**, enquanto
`GYM_FASE_POR_MES[9]` (v7.28) dizia re-entrada nas semanas de 07/09 e 14/09 e forca maxima so a
partir de 21/09 — e `GYM_TREINOS[4]`, que e o que o sheet do app mostrava, seguia fixo na
hipertrofia (4 × 8-10) o plano inteiro, em qualquer mes.

Duas listas para a mesma quinta-feira, em arquivos diferentes, sem nada que as obrigasse a
concordar. O relogio deu 5 × 5 a 80-87%, o app mostrou 4 × 8-10.

- **`GYM_PERNA_FASES` (data.js) vira a fonte unica das fases da perna** — janelas por DATA, com os
  exercicios de cada uma. `FASES_PERNA` no `treinos_forca.py` espelha as mesmas datas, e as duas
  carregam o aviso de mexer nas duas.
- **`D.gymDoDia(key)`** (pura, 6 asserts): quinta dentro de uma janela usa a fase; qualquer outro
  dia segue em `GYM_TREINOS`. O sheet do app passa a mostrar a fase pela data — o deload e de UMA
  quinta so, e nota por mes nao consegue representar isso.
- **Bug achado de quebra, esse no futuro:** a agenda do relogio ia de forca maxima direto pra
  manutencao em 08/10, contrariando o proprio data.js ("Semana de 05/10 e DELOAD, metade das
  series"). Criado `QUI Pernas DELOAD (semana do teste)` e agendado em 08/10; manutencao comeca
  em 15/10. Reagendado no relogio e conferido.
- **Novembro tambem discordava**: o texto do mes dizia "ultima sessao pesada de perna: 23-24/11",
  mas a agenda so vai ate 19/11 (e o proprio treino de polimento diz 19/11). Texto corrigido.

Nao foi tocado: as quintas de 03/09 a 17/09 ficam como foram executadas de fato — 10/09 nao teve
treino de perna e 17/09 ele fez a sessao pesada e correu bem no sabado seguinte (EF 0,97).

# Feito na v7.31 (set/2026) — fechando a v7.30 pelo screenshot

Conferido no app de verdade (headless, `?hoje=2026-09-24&detalhe=gym`) antes de dizer que estava
pronto — e nao estava:

- **Bug meu na v7.30**: a janela de forca maxima em `GYM_PERNA_FASES` acabava em 17/09 em vez de
  01/10, entao a quinta de 24/09 caía no fallback e o app mostrava de novo 4 × 8-10. Os testes da
  v7.30 checavam 17/09 e 15/10 e passavam por cima do buraco. Corrigido, com assert nas duas
  bordas da janela (24/09 e 01/10). Licao: testar as BORDAS da janela, nao um ponto dentro dela.
- **O titulo do dia tambem mentia**: `GYM_POR_DIA[4]` dizia "Pernas A - dia pesado unico" em todas
  as quintas do plano, inclusive no polimento de novembro. `treinoDoDia` passa a usar o nome da
  fase ("Pernas - Forca Maxima"), e o subtitulo do sheet virou a prescricao da fase em vez de
  repetir o nome.

# Feito na v7.32 (set/2026) — revisao de 2 meses: o longao sumiu, o contrarrelogio sai

Revisao dos ultimos 2 meses pedida em 24/09. O diagnostico nao e perda de forma:

- **O motor esta la.** EF dos tres ultimos faceis: 1,01 / 0,97 / 0,97 (FC media 133 no ultimo),
  dentro da faixa pre-lesao (0,91-1,04). A fascite nao deu sinal em 6 corridas desde 07/09.
- **O que sumiu foi o longao.** Maior treino desde 03/08 (12 km): **6,1 km**. Os longoes de 14/09,
  21/09 e 22/09 furaram e o tempo run de 23/09 virou social. As ultimas 4 semanas sao so sociais
  de 5-6 km, que ainda por cima tem ~30% do tempo parado (ritmo medio 10:34 x 7:45 em movimento).
- **Volume**: media de 8 km/sem nas ultimas 8 semanas, 11,5 nas ultimas 4. Outubro pedia 28-33.

Decisoes dele (perguntado, nao assumido):

- **Longao fica na segunda.** Furou 3 vezes seguidas, mas a alternativa (sabado/domingo de manha)
  foi recusada. Entao a escada recomeca de 8 km e cada degrau vale: 28/09 8 -> 05/10 10 ->
  12/10 12 -> 19/10 14 -> 26/10 16 -> 02/11 Volta Completa 18. Nao sobra semana de folga.
- **O TESTE de 5 km de 07/10 saiu** e virou `Tempo Run 4km CHECKPOINT` (6:05-6:20), a mesma faixa
  de 30/09 — duas exposicoes ao ritmo de prova valem mais que um maximo isolado depois de 7
  semanas sem estimulo forte. O ancora de 29/07 (5:34/km) segue valendo para os tiros de outubro,
  com a ressalva nova em 30/09: se aquele ritmo sair duro, outubro calibra 10-15 s/km mais lento.
  Quem decide o alvo da prova passa a ser a Volta Completa de 02/11.
- **A meta de 6:15-6:30/km foi construida sobre 30 km/sem que nao estao acontecendo.** Com o
  volume atual o realista e 6:40-7:00 (2h00-2h06). Terminar os 18 km segue provavel (21 km em
  28/06, 12 km em 03/08) SE a escada acontecer.

Checkpoint de 07/10 reescrito no data.js (titulo, alvo, porque, passos, vespera) e reagendado no
relogio junto com o longao de 28/09.

# Feito na v7.33 (set/2026) — o timeout do Gemini que derrubava o run inteiro

O longão de 28/09 ficou 3 dias sem análise. Três causas empilhadas, e a que aparecia no app
era a errada:

- **Garmin não era o problema.** O Secret `GARMIN_TOKEN` renovou às 10:30 de 29/09 e o último
  run tinha sido às 02:46, antes disso — com OAuth2 válido o runner nem chega no exchange que
  o Cloudflare bloqueia. Destravou no primeiro disparo, sem tocar em nada.
- **BUG 1 — o `except` não pegava timeout.** `urlopen(timeout=90)` estourando na LEITURA da
  resposta sobe `TimeoutError` cru; `chamar_gemini` só capturava `(HTTPError, URLError)`, então
  a exceção escapava do laço e **nenhuma das 3 tentativas acontecia**. O fallback automático
  pro `gemini-2.5-flash` também não, porque ele depende de um código HTTP. Resultado real:
  `gemini-3.5-flash` estourou os 90 s duas vezes seguidas na mesma corrida e o run inteiro caiu;
  o mesmo prompt no 2.5-flash respondeu em segundos. Fix: `codigo_da_falha()` (pura) traduz a
  exceção no "code" que as decisões entendem — `COD_TIMEOUT` para `TimeoutError` cru E para o
  embrulhado em `URLError.reason` (timeout de conexão) — e `trocar_de_modelo` passa a tratar
  timeout com a mesma régua da quota: insiste uma vez, depois cai pro fallback. Timeout **não**
  dorme os 30 s do 429 (a tentativa já gastou 90 s; dormir de novo estouraria o job de 10 min).
- **BUG 2 — o rótulo mentia.** `main` jogava QUALQUER falha de análise em `status="gemini_quota"`
  (o ternário `"gemini_quota" if falhas else "erro"` era código morto: o `if` de fora já garantia
  `falhas`). Nos Ajustes aparecia "IA sem quota — conferir a GEMINI_API_KEY", mandando investigar
  uma chave que estava boa. Fix: `status_das_falhas()` (pura) separa `gemini_timeout` de
  `gemini_quota` de `erro`, motivos misturados no mesmo run viram `erro` (não há rótulo único
  honesto), e cada status tem sua mensagem em `MSG_FALHA`. Rótulo novo espelhado no app nos três
  lugares: card de saúde, guia de problemas e linha de status dos Ajustes.
- **Buraco do próprio fix, fechado antes de subir.** As pernas Garmin e IA moram no MESMO `try`
  por atividade, então classificar a exceção pelo `.code` deixava um 429 do **Garmin** virar
  `gemini_quota` — o mesmo erro, de outro lado. `chamar_gemini` agora desiste levantando
  `FalhaIA(code, original)` e o `main` só aceita rótulo de IA de quem é `FalhaIA`; Garmin e bugs
  nossos caem em `erro`. Rotular de menos é seguro, rotular errado manda investigar a coisa errada.
- **Testes**: 58 → 72. O que protege de verdade é `TestChamarGeminiRetentaTimeout` — se
  `TimeoutError` sair da tupla do `except`, as 3 tentativas voltam a não acontecer e só ele pega.

Pendente que NÃO é bug: o push segue `410 Gone` desde ~07/09 (inscrição expirada). Só resolve
no aparelho — Ajustes → Notificação de atividade, desligar e ligar, e colar o JSON novo no
Secret `PUSH_SUBSCRIPTION`.

# Feito na v7.34 (set/2026) — tres provas em outubro entram na escada de longoes

Pedido em 29/09: mover o longao de 12/10 (feriado + viagem 10-12/10, e 13/10 e dia de cansaco
da volta) e alocar tres provas que ele nao tinha mencionado antes.

- **Longao de 12 km: 12/10 -> 14/10 (qua)**, e os 4 x 1 km que moravam nesse dia SAEM. Longao +
  prova de 10 km na mesma semana de viagem ja sao dois esforcos; um terceiro e caminho de lesao.
- **18/10 (dom) PROVA 10 KM** — decidido com ele: **progressiva**, primeiros 5 km no ritmo-alvo
  (6:05–6:20, calibrado pelo tempo run de 07/10) e ultimos 5 livres. Os 5 primeiros respondem se
  o ritmo-alvo e real; os 5 finais sao o melhor teste de forma ate 06/12. O gate do primeiro 5 km
  e o treino em si: em 28/09 o km 1 foi o mais rapido da corrida (6:40, passada 96,5 cm, cadencia
  155) e foi o que botou a FC em Z3 no km 4.
- **LONGO 14: 19/10 -> 21/10 (qua)**. 19/10 virou dia seguinte de prova (regenerativo 4-5 km ou
  folga). Os 5 x 1 km de 21/10 tambem saem — a prova de 18/10 ja foi a qualidade da semana.
- **24/10 (sab) PROVA 5 KM** — a unica que encaixou sem mexer em nada, 2 dias antes do LONGO 16.
- **01/11 (dom) prova de 5 km: NAO entrou.** Ele ainda nao sabe se corre, e 02/11 e a VOLTA
  COMPLETA 18 km — a sessao mais importante do bloco. Se confirmar, a Volta Completa move para
  04/11 (qua) e os tiros/social da semana andam junto. **Decisao ate ~25/10.**
- Sociais encurtados nas semanas pesadas (15/10 7-8 km -> 16/10 5-6 km; 22/10 7-8 -> 5 km).
- **LONGO 16 de 26/10 ficou CONDICIONAL**: vira 14 km se a prova de 24/10 sair no talo ou se o
  joelho falar na semana de 19-25/10.

**O alerta que fica registrado (ele foi avisado e nao cortou degrau):** o problema nao sao as
datas, e o volume. Ultimas 4 semanas reais: 14,1 / 10,5 / 9,9 / 8,0 km. Melhor semana de 2026:
23,0 km (semana de 03/08, pre-fascite). As semanas de outubro propostas dao ~31 / ~30 / ~32 km —
cerca de 3x a base atual e acima de qualquer semana do ano, com um joelho que inflamou em 28/09.
Ofereci cortar um degrau da escada (o 14 de 21/10, deixando a prova de 10 km ocupar o lugar);
ele manteve. O condicional do 26/10 e a valvula que sobrou.

Provas NAO entram em garmin/treinos_corrida.py (mesma convencao da prova de 05/07): aquela
agenda so leva treino com estrutura para o relogio.

# Feito na v7.35 (out/2026) — o plano mandava 80-87% sem dizer em quantas semanas

Ele levantou a hipotese em 06/10 de que o gatilho do joelho nao foi a corrida, e sim o treino de
perna de 24/09. Conferido no Garmin (`exerciseSets`), e ele estava certo:

| sessao | leg press |
|---|---|
| 30/07 | 30 / 35 / 40 / 40 kg |
| 06/08 | 40 / 40 / 40 / 40 kg |
| 27/08 | 30 / 30 / 30 / 30 kg |
| 17/09 | 30 / 30 / 30 / 30 kg |
| **24/09** | 40 / 50 / 60 / **70** / **70 kg** |

**+133% de carga em 7 dias**, e 70 kg e 75% acima do recorde do ano inteiro (40 kg). O longao de
28/09, que eu vinha tratando como gatilho principal, foi um salto de +31% — quatro vezes menor.
Correcao de leitura: o leg press e o outlier dominante, e mecanicamente faz mais sentido (flexao
profunda sob carga alta comprime a articulacao femoropatelar direto). A corrida de 28/09 nao criou
o problema, revelou um joelho ja sensibilizado. Isso tambem explica por que um social de 5 km a
FC 135, em 01/10, provocou de novo — se a origem fosse corrida, 5 km faceis nao deveriam.

**Ele seguiu o plano.** A fase 03/09-01/10 diz literalmente "V-Squat ou Leg Press PESADO 80-87% ·
5 x 5 · RIR 2", e ele fez 5 series subindo 40->50->60->70->70. Execucao correta da instrucao. O
defeito e do PLANO: ele nomeia uma porcentagem de 1RM sem estabelecer qual e o 1RM nem em quantas
semanas chegar la. Depois de meses em 30-40 kg, "80-87%" aplicado ao pe da letra vira +133% num dia.

Fix: **TETO DE RAMPA de +10% de carga por semana** escrito na descricao do exercicio nas TRES fases
que pedem carga pesada — a atual (03/09-01/10), o deload de 08/10 e a de Manutencao + Potencia de
15/10-29/10, que pedia "3 x 4 pesado" e repetiria a armadilha. O texto cita a data e os numeros de
propósito: regra sem o caso que a gerou vira regra que alguem apaga depois.

Pendente: o calendario de corrida NAO foi tocado. Ortopedista em 07/10; qualquer remanejamento de
outubro/novembro espera o diagnostico.

# Feito na v7.36 (out/2026) — ordem médica: corrida parada ate a ressonancia

Consulta em 07/10. Hipotese do ortopedista: **sindrome da dor patelofemoral OU condromalacia
patelar** — a ressonancia decide, e a diferenca importa (condromalacia = cartilagem comprometida,
tratamento vira fortalecimento + infiltracao; SDPF pura = so fortalecimento). Conduta ate o exame:

- **PARAR de correr.** Ele negociou e o medico liberou **apenas o social**.
- **Perna na academia PODE, com amplitude reduzida.**

Aplicado no calendario (mesma convencao da janela da fascite: `tipo: 'leve'` + "Zero impacto",
sem treino estruturado no relogio):

- Outubro inteiro virou zero impacto (bike/natacao) nas segundas e quartas, mantendo so os
  sociais de quinta — encurtados para 4-5 km, **continuos e sem strides**. O social normal dele
  tem ~27% do tempo parado e cada re-arranque e trabalho concentrado de quadriceps; o medico
  liberou "o social" sem saber desse detalhe de formato.
- **As duas provas de outubro SAIRAM**: 10 km de 18/10 e 5 km de 24/10.
- **Volta Completa de 02/11 SUSPENSA**, com os limiares escritos na propria descricao: liberacao
  ate ~20/10 ainda permite a escada inteira ate 06/12; ate ~03/11, versao reduzida com longao
  maximo de 13 km; depois de ~17/11, 18 km deixa de ser decisao sensata.
- Novembro ganhou prefixo ⏸ "depende da ressonancia" nos longoes e tiros. **Nao refiz a escada**:
  sem a data de liberacao, qualquer versao seria chute — mesma regra que valeu na v7.27.
- `garmin/treinos_corrida.py`: outubro saiu do relogio, sobraram os sociais.
- Academia: nota de **amplitude reduzida** nas duas fases de perna pesada que ainda vem (deload
  de 08/10 e Manutencao + Potencia de 15/10-29/10), ao lado do teto de rampa da v7.35. A forca
  na articulacao femoropatelar dispara depois de ~60-70 graus de flexao — meia-amplitude com
  carga menor vale mais que amplitude cheia dolorida.

**O caminho critico agora e a RESSONANCIA, nao o joelho.** Sao 60 dias ate 06/12 e o tratamento
so comeca quando o exame sair; cada semana de espera de autorizacao sai direto do tempo de
reconstrucao. Se vier condromalacia, pedir o GRAU (I-IV) no laudo — muda o prognostico.

# Feito na v7.37 (out/2026) — a quinta de perna virou a sessao do joelho

Ele cobrou em 08/10: a v7.36 anotou rampa e amplitude nas DESCRICOES dos exercicios, mas nao
refez a sessao. E a de 08/10 era o "Deload da semana do teste" — desenhado pra deixar perna
fresca pro teste de 5 km de 07/10, **que ja tinha saido do calendario na v7.32**. Ou seja,
estava obsoleto por dois motivos independentes, e o joelho so foi o segundo.

Fase nova **"Joelho — amplitude reduzida"**, de 08/10 a 29/10 (absorve o deload E a manutencao
de outubro, que tinha Bulgaro e leg press pesado). Montada so com exercicios que JA existiam no
programa — o mapeamento pro catalogo da Garmin ja estava validado, entao nada de nome novo
sendo rejeitado pela API:

| | |
|---|---|
| Abducao de Quadril / Monster Walk | 3 x 15 — **primeiro de proposito** |
| Prancha Lateral c/ Abducao | 3 x 30 s/lado |
| Elevacao Pelvica | 3 x 10 |
| Cadeira Flexora | 3 x 12 |
| Leg Press AMPLITUDE PARCIAL | 3 x 10 a ~30 kg |
| Panturrilha Sentado | 3 x 13 |
| Tibial Anterior | 3 x 18 |

A ordem e a mensagem: **gluteo medio e abdutores vem primeiro porque sao o TRATAMENTO** dos dois
diagnosticos na mesa (SDPF e condromalacia), nao aquecimento. FORA de proposito: Bulgaro e afundo
(flexao profunda unilateral sob carga), cadeira extensora (cadeia aberta — e o movimento que doi)
e leg press pesado. O leg press fica em ~30 kg, o patamar estavel de jul-set, nao os 70 kg de
24/09 que abriram isso tudo.

Detalhe que entrou na nota da fase: **ele esta tomando diclofenaco (Bexai 35 mg, 12/12h, 5 dias)**,
entao a dor esta mascarada e o limite tem que ser a amplitude combinada, nao a sensacao.

Tambem alinhado: o social de 08/10 ainda dizia "6 km regenerativo" enquanto 15/10 em diante ja
tinha virado "4-5 km continuo sem strides" na v7.36 — incoerencia de um dia so, corrigida nos
dois lugares.

Mandado pro relogio: desagendados o DELOAD de 08/10 e as tres MANUTENCAO de 15, 22 e 29/10;
criada e agendada a sessao de joelho nas quatro datas (workoutId 1723608714), e o social de
hoje trocado de 6 km para 5 km. Conferido pelo `/calendar-service` — 08/10 tem exatamente dois
itens e nenhum duplicado.

Testes de perna atualizados (os tres que travavam no deload/manutencao), mais dois novos que
travam o que importa: gluteo medio em primeiro e ausencia de Bulgaro/afundo/extensora na fase.

# Feito na v7.38 (nov/2026) — objetivo virou COMPLETAR: corre/anda 4:1 e plano de prova no app

Contexto (06/11): joelho melhorando, 4 sessoes de fisio restantes. Desde 15/10 o Garmin so tem
corridas de ~5 km — os sociais e duas continuas (24/10; 01/11 a 6:55 com 31 °C, FC 149). Media de
~6 km/sem, maior treino ainda o de 8 km de 28/09. Ele definiu: o objetivo e so completar, andando
se precisar.

**O corte manda no plano.** Regulamento 2026 (atualizado em 28/10): 18K com duracao maxima de
**2h30** (5.c), e quem estiver fora do tempo em qualquer ponto do percurso e retirado (5.d). Ele
achava que eram 3h. 2h30 = 8:18/km de media o tempo TODO — "andar grande parte" estoura (1:1 da
~2h36). O regulamento nao diz se o corte conta das 06h00 ou da onda; no pior caso (2a onda 06h07 +
tempo pra cruzar o tapete) a janela real e ~2h15–2h18. Por isso o alvo e ~2h15.

- **Metodo corre/anda 4:1** desde o km 0: 4 min correndo a ~7:00 + 1 min andando rapido
  (≈7:26/km, 2h15). Reservas: 3:1, depois 2:1, se o joelho apertar.
- **Calendario**: longoes de segunda 7 → 10 → 13 km (09, 16, 23/11) em 4:1, social de quinta de
  5 km continuo, bike na quarta, 6 km 4:1 em 30/11, ativacao de 3 km em 02/12. Saem o tiro, o
  tempo run e os taper com bloco em ritmo de prova (que era 6:15–6:30, sem sentido agora) e o
  trote de 03/12. Regra do joelho nas descricoes: ate 3/10 durante; manha seguinte nao pode
  piorar, senao repete o degrau.
- **Perna**: o Polimento (leg press pesado 3 × 5 em novembro) saiu. A fase de joelho vai ate
  26/11, e o que a fisio passar tem precedencia.
- **Prova no relogio: corrida LIVRE**, de proposito — ele disse que alerta demais da ansiedade.
  O plano mora so no app: a prova virou CHECKPOINT (slot da vespera + guia de execucao) com dois
  campos opcionais novos, `chamada` (texto do card do dia) e `rodape` (fim do guia), porque os
  textos padrao falavam em "recalibrar paces". Sem alerta, o corre/anda vai pelo cronometro: anda
  nos minutos que terminam em 4 e 9. Na Evolucao, a prova ficou fora da lista de checkpoints (ja
  tem a linha 🏁 propria, agora com "completar · ~2h15").
- Relogio: longoes 4:1 como repeticao de [4 min correndo com pace 6:55–7:20 + 1 min andando],
  em numero de ciclos (7 km = 11, 10 km = 16, 13 km = 20, 6 km = 9). Desagendados: 09/11 Longao
  15km, 11/11 Tiros 3x1500, 12/11 Social 6km, 16/11 Longao 14km, 18/11 Tempo taper, 23/11 Taper
  12km, 25/11 Rodagem giro, 30/11 Taper 10km, 03/12 Trote, 06/12 PROVA, e o POLIMENTO de 12 e 19/11.

# v8 — ideias futuras

- Sincronizar peso automaticamente do Garmin (o FR165 já pesa via app? avaliar export).
- Gráfico de aderência semanal × ritmo de perda (correlação visível).
- Modo semana da prova (04–05/12): checklist de carga de carbo no slot contextual.
- Exportar resumo mensal em texto para compartilhar.

# Descartado de propósito (não ressuscitar sem motivo)

- Streak clássica que zera no 1º erro — contradiz o protocolo (3B.6, §4).
- Níveis/XP/badges/mascotes — recompensa aqui é evidência de dados, não decoração.
- Editor de cardápio no app — o plano é estático nos MDs; isso viraria app genérico de dieta.
- Inventário da prateleira de emergência — chore diária que desatualiza e mina a confiança do SOS.
- Ativação automática do Modo Ressaca — sempre oferta de 1 toque, nunca automática.
- Cards permanentes novos na tela Hoje — tudo condicional disputa o slot contextual único.

# Feito na v7.39 (nov/2026) — promessa: 13 semanas sem doce

Pedido em 06/11: acompanhar uma promessa de 13 semanas sem doce. Último doce em 25/10 (dom), então
dia 1 = 26/10 (seg) e dia 91 = 24/01/2027 (dom). Exceção única: Natal, 24 e 25/12, DENTRO das 13
semanas (89 dias efetivos). Momentânea: tudo liga/desliga por `PROMESSA` em data.js.

- **Hoje**: o card Tempo limpo dá lugar ao card da Promessa enquanto ela vale (anel dia/91 + tempo
  sem doce ao vivo, "dia X de 91 · semana S/13", barra das 13 semanas, faltam/termina, próximo
  benefício nomeado). Os anéis 🛵/🍫 seguem a 1 toque pelo overlay. Depois do fim, 3 dias de
  "cumprida" e a Hoje volta sozinha ao Tempo limpo. Nenhum card novo — princípio 2 respeitado.
- **Overlay** (`promessaOverlay`): contador, **canteiro** (o jardim reaproveitado: 1 muda por semana,
  semana completa vira flor, futuras são semente, 🎄 na semana do Natal), grade 13×7, linha do tempo
  de benefícios com fonte e tentativas anteriores.
- **Deslize RECOMEÇA as 13 semanas — escolha dele**, apesar do never-miss-twice do resto do app.
  O que mantém o princípio 1: texto factual, sem culpa, e as tentativas anteriores ficam guardadas
  com os dias feitos ("o corpo não desconta"). Doce PLANEJADO também recomeça (é zero doce);
  `D.estadoPromessa` tem regra própria em vez do `ehDeslize`. Durante a promessa: "planejar doce"
  some do sheet, o aviso never-miss-twice do doce não aparece, o SOS doce mostra o dia e o próximo
  benefício. No Natal o sheet vira "🎄 liberado" e grava `planejado: true` (não reseta anel/jardim).
- **Benefícios** (`PROMESSA_BENEFICIOS`): só com estudo revisado, força da evidência e população à
  vista (dentes, sem "pique" perdido, aviso dos primeiros dias, fígado em crianças → adultos, TG/
  colesterol, pressão possível, paladar contraditório, hábito ~66d, menos vontade, LDL/gordura em 12
  sem). **Descartados de propósito**: insulina/glicemia, microbiota, PCR, sono/energia de longo
  prazo, acne, "vício" (ratos), "paladar em 2 semanas", "hábito em 21 dias". Lista no data.js.
- Dev: `?promessa=0` (Hoje sem a promessa), `?promessa=abrir` (abre o overlay).

# Feito na v7.40 (nov/2026) — fascite plantar de volta, nos dois pés

Contado em 17/11: o longão de 10 km de 16/11 não aconteceu, a fascite voltou nos dois pés a ponto
de ele mal andar. Ortopedista em 16/11 passou **Betatrinta de novo** (corticoide de depósito: tira a
dor por ~2–4 semanas sem curar a fáscia). A janela vai de ~30/11 a 14/12 e **cobre a prova**, então
"sem dor" deixou de ser um sinal confiável. Em agosto a volta se sustentou porque a janela já tinha
fechado; desta vez esse teste não existe. Joelho ~100%, deixou de ser o limitante.

- **Critério de liberação**: dor do PRIMEIRO PASSO da manhã (o sinal da fascite), andar normal o
  dia todo e 10 elevações de panturrilha numa perna só sem dor, nos dois pés.
- **Calendário**: 18/11 bike só se não doer; 19/11 o social SAI (zero impacto); entra **21/11 (sáb)
  TESTE 4 km 4:1**, condicional; **23/11 vira o 10 km perdido** (o 13 km sai: 7 → 13 seria quase o
  dobro sem a dor como alarme) e passa a ser o ensaio geral; 26/11 social em 4:1, não contínuo.
  30/11, 02/12 e a prova ficam iguais. Teste não passou: 23/11 repete o teste em vez do 10 km.
- **Pendente com ele**: perguntar ao ortopedista se pode correr os 18 km em 06/12 com o corticoide.
- Relógio: desagendados 19/11 Social Run 5km, 23/11 Corre/anda 13km 4:1 e 26/11 Social Run 5km;
  criados "Corre/anda 4km 4:1" (6 ciclos, 21/11) e "Corre/anda 5km 4:1" (7 ciclos, 26/11);
  "Corre/anda 10km 4:1" reagendado em 23/11. O 16/11 fica no relógio como histórico.
- Teste: total de corridas 68 → 69 (entrou o teste de 21/11).

# Feito na v7.41 (nov/2026) — semana doente, última semana antes da prova

Contado em 30/11: passou mal a semana de 23–29/11, **sem febre**, e não treinou. Pés e joelho bons.
No Garmin, o último treino é o social de 19/11 (5,3 km a 7:33). O teste de 21/11, os 10 km de 23/11
e o 5 km de 26/11 não aconteceram, então o maior treino do ciclo continua sendo o de 8 km de 28/09.
Fisio de segunda a quinta nesta semana (fortalecimento).

- **30/11**: os 6 km viram **teste de 4 km 4:1** bem leve. Nesta semana não dá pra ganhar
  condicionamento, só chegar descansado e sem dor.
- **02/12**: a ativação de 3 km sai (pedido dele: prefere o social de quinta).
- **03/12**: **social de até 5 km em 4:1**, sem sprint no final (em 12/11 fechou a FC 186). Vira o
  checkpoint: primeiro passo da sexta igual ou melhor = larga no domingo.
- **Prova**: 4:1 desde o km 0 correndo a 7:15–7:30 (~2h18–2h22). Abandona se a dor no pé passar
  de 3/10 ou se chegar no km 9 com mais de 1h12. Ainda pendentes: o corte de 2h30 conta de qual
  largada (Yescom) e se pode correr 18 km com o Betatrinta de 16/11 (ortopedista).
- Relógio: desagendados 30/11 "Corre/anda 6km 4:1" e 02/12 "Ativacao pre-prova 3km"; agendados
  "Corre/anda 4km 4:1" em 30/11 e "Corre/anda 5km 4:1" em 03/12.
- Teste: o total de corridas continua 69 (sai 02/12, entra 03/12).
- **Ainda em 30/11**: com sinusite (congestão, sem febre), o teste de 4 km foi pra **terça 01/12** e o
  Empurrar veio pra segunda. Academia da semana: só a parte de cima e leve (60–70% da carga, 2 séries).
  Pernas de quinta e Upper C de sexta saem.

# Feito na v8.0 (dez/2026) — 2027: academia 4×, corrida até julho, cara nova

Pedido em 23/12/2026: academia de 5 para 4 dias (faltou muito em 2026: 92 sessões jan–nov ≈ 1,9/sem),
foco em hipertrofia + prevenção de lesão; sem meia em 2027; meta do semestre = baixar 5 e 10 km sem lesão;
Pampulha (dez/2027, abaixo de 2h) só volta ao app no 2º semestre. Plano explicado em
https://claude.ai/artifact/DQwsHciCvVy6XM5Qm9JZn8 (fontes lá).

- **Academia** (`GYM_POR_DIA`/`GYM_TREINOS`): Superior A (ter, força 6-8) · Inferior A (qua, força +
  joelho, em outro turno da corrida) · Superior B (qui, hipertrofia, antes do social das 20:30) ·
  Inferior B (sex, hipertrofia + pé, 72 h antes do longão). **Meta 4, piso 3** — os inferiores nunca
  saem. **Bíceps e tríceps sempre em séries separadas** (academia cheia — pedido dele).
- **`GYM_FASES`** substitui `GYM_PERNA_FASES`: fases por data E dia da semana. "Joelho —
  pós-infiltração" (ácido hialurônico no joelho esquerdo ~16/12, corrida liberada em janeiro) até 03/01;
  adaptação (2 séries) até 17/01; descargas 08/02, 05/04, 31/05, 05/07. `exercicios: null` = lista do dia
  com 2 séries (mesma variante "leve" do relógio).
- **`CICLO`** (data.js) + `D.blocoDoCiclo`: Retorno → Base aeróbica → Desenvolvimento → Específico 5–10 km
  → Transição. Checkpoints novos: TESTE 5 km 10/03, TESTE 10 km 05/05, TESTE 5 km 16/06, PROVA 10 km 03/07.
- **Corridas 2027** (89): longão seg, quarta, social qui. Gerado de `garmin/treinos_corrida_2027.py`.
  Teste novo garante a **regra dos 10%** (nenhum longão >10% do maior dos 30 dias anteriores).
  Cronograma e `corridasStats` mostram só o ciclo; 2026 continua em `CORRIDAS` como histórico.
- **Sem Pampulha**: strip da Hoje virou o **card da Semana** (bloco + 7 dias com quadradinho de corrida e
  bolinha de academia + placar "X/4 · piso 3" + próximo teste + % do semestre). Hero da Evolução virou o
  semestre em blocos + metas. Projeção 18k some até 05/07/2027. `fase()` parou de ficar presa em "prova".
  Prompts da IA (semana, corrida e força) reescritos para 2027.
- **Grade FORÇA**: 4 colunas (Ter–Sex) e estado `piso` (3/4 = "·").
- **Repaginação**: paleta índigo `#5146e0`/`#8b85f5` + verde-azulado `#0f9488`/`#22b39c` (validada para
  daltonismo nos dois temas com o validador da skill dataviz), marca = gradiente índigo → framboesa,
  fonte Outfit self-hosted (`fonts/outfit.woff2`, OFL) nos títulos, cards com raio 20, títulos de card
  em caixa normal, nav em doca flutuante com ícones SVG, engrenagem em SVG.
- **Relógio**: `garmin/criar_2027.py` criou 9 treinos de força + 44 de corrida e agendou 125 + 89 datas
  (23/12/2026 → 30/07/2027). Fácil por FC (120–152), qualidade com pace placeholder (R5 = 5:34) —
  depois do teste de 10/03: editar R5 em `treinos_corrida_2027.py` + `CORRIDA_GUIA` e rodar
  `python criar_2027.py --atualizar`.

# Feito na v9.0 (23/12/2026) — redesign: personal trainer de bolso

Pedido dele depois de achar a v8.0 "preguiçosa": mudança real no modo de usar, app focado em treino.
Plano em plan mode + protótipo aprovado (https://claude.ai/artifact/V9f7GG6mMjhLwxeQjTE25g).

- **Saiu** (de propósito, decisão dele): aba Dieta, refeições/cardápio/tipos de dia, iFood, álcool e contrato
  da noite, ressaca, SOS, jardim, Relatório e leitura semanal por IA, revisão de domingo, lembretes de lanche.
  **Ficaram**: promessa do doce (até 24/01/2027), peso e cintura. Dados antigos intactos no storage/backup.
- **4 abas**: Hoje (briefing do dia, semana com extras, 1 card contextual) · Academia (treinos da semana com
  check, lista do dia com carga da última vez, biblioteca com busca, evolução de carga) · Corrida (próxima
  corrida, regra dos 10%, semana, semestre, cronograma; análises; gráficos) · Progresso (metas, constância do
  semestre, extras do mês, corpo). Ajustes pela engrenagem.
- **Modo Treino**: um exercício por vez, figura animada, última vez × hoje (progressão dupla), séries de 1
  toque com descanso automático e vibração, Como fazer, Trocar (substitutos), Concluir. Retoma sozinho se
  o app reabrir no meio. Séries marcadas = plano B de quando ele esquece o Garmin.
- **Catálogo** (`exercicios.js`, 55 exercícios) com passo a passo, erros, joelho/fascite e substitutos.
- **Ilustrações próprias** (`figuras.js`): 34 movimentos (lado e frente) + mapa muscular. Ele aprovou o estilo.
- **Extras**: lançar à mão (chips) ou confirmar do Garmin — o pipeline agora grava `extras` no historico.json.
- **Pulado no relógio** (0 kg × 0 reps) não depende mais da duração da série (só prancha/Copenhagen).
- **3 paletas** em Ajustes (azul-noite + ciano padrão, grafite + lima, grafite + laranja), claro/escuro;
  séries de gráfico validadas para daltonismo nas 6 combinações.

## Feito na v9.1 (23/12/2026)
- Modo Treino registra carga e reps (ou segundos) de cada série, com − e + — sem relógio, vira a sessão do dia.
- 12 poses novas para os substitutos.
- Academia → Treinos navega pelas semanas (‹ ›, "voltar para esta semana", voltar do Android).

## Ideias para depois
- Limpar de derive.js/data.js as funções e constantes de dieta/hábito que a UI não usa mais (com os testes).
- Pampulha 2027 volta no 2º semestre (julho): metas e projeção de 18 km.

## Ideias do chat com a IA (v10.1, 28/12/2026)
- Push quando a resposta chegar com o app fechado: exige `PUSH_SUBSCRIPTION`/`VAPID_PRIVATE_KEY` também no `habitos-videos` + pywebpush no `conversar.yml`.
- Chat também no resumo da semana e na avaliação por vídeo (mesmo `conversar.py`, outro "tipo").
- Desfazer uma correção aplicada (hoje: mandar outra correção pelo chat).
