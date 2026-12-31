# Rotina — contexto completo para manutenção e novas funcionalidades

> **Nome**: o app se chama **Rotina**. Os identificadores internos continuam `pampulha` de propósito
> (localStorage `pampulha.v1`, `app: 'pampulha'` no export JSON, sentinela do history). NÃO renomeie:
> a chave do storage carrega todos os dados do usuário.

> Leia este arquivo INTEIRO antes de mexer. Várias coisas que parecem "faltando" ou "estranhas" são
> decisões documentadas aqui.

## O que é (v9, dez/2026 — "personal trainer de bolso")

PWA pessoal (usuário único: Guilherme, BH) focado em TREINO: academia 4×/semana (Upper/Lower, meta 4,
piso 3) e corrida para baixar 5 e 10 km sem lesão nova, no **1º semestre de 2027** (`CICLO` em data.js).
O plano explicado com fontes: https://claude.ai/artifact/DQwsHciCvVy6XM5Qm9JZn8. A Pampulha de dez/2027 só
volta ao app no 2º semestre — não reintroduza contagem até ela antes disso.

**v9 (23/12/2026) foi um redesign completo pedido por ele**: saiu tudo de dieta e hábitos (refeições,
tipos de dia, iFood, álcool/contrato, ressaca, SOS, jardim, Relatório, leitura semanal por IA). **Ficaram
só a promessa do doce (até 24/01/2027), o peso e a cintura.** Os eventos antigos continuam no localStorage
e no backup — nada foi apagado; o app só não lê mais. As funções puras antigas de hábito seguem em
derive.js (com testes) mas a UI não usa — não é bug. Protótipo aprovado: https://claude.ai/artifact/V9f7GG6mMjhLwxeQjTE25g

Fonte da verdade do plano: os MDs do usuário + o artifact acima, transcritos em `data.js` (corridas,
treinos, fases, checkpoints). Mudou o plano? Atualize data.js E o relógio (`garmin/`).

## Stack e arquivos

Vanilla JS com ES modules. **Zero build, zero dependências, zero backend.** pt-BR em toda a UI.

| Arquivo | Papel |
|---|---|
| `index.html` | shell mínimo: `#conteudo` + `nav.abas` (4 abas, montadas pelo app.js) |
| `app.js` | monta o app: render por aba, voltar do Android, service worker, galeria, parâmetros de dev. `VERSAO_APP` no topo |
| `ui/base.js` | utilidades: `el`, `esc`, `agora()/hojeKey()`, sheet, snackbar, ícones SVG (`IC`), `ctx` (aba atual + render), modalidades de extra |
| `ui/hoje.js` · `ui/academia.js` · `ui/corrida.js` · `ui/progresso.js` · `ui/ajustes.js` | uma tela por arquivo |
| `ui/modo-treino.js` | Modo Treino (tela cheia, um exercício por vez) |
| `ui/exercicio.js` | lista do dia com trocas e carga da última vez (`itensDoDia`), sheet "Como fazer" |
| `ui/garmin.js` | leitura de `data/*.json`, disparo rápido, confirmações de 1 toque, pareceres da IA |
| `ui/extras.js` · `ui/promessa.js` · `ui/graficos.js` | extras (natação, pilates…), promessa, gráficos SVG |
| `exercicios.js` | **catálogo**: nome, músculos, passo a passo, erros, joelho/fascite, substitutos, `garmin` (exerciseName do relógio), `pose`, `planos` (aliases que casam com os nomes do data.js) |
| `figuras.js` | **ilustrações próprias** em SVG gerado por código: `figura`/`figuraCompleta` (pessoa animada por interpolação + fases + erro) e `mapa({prim, sec})` (corpo frente/costas). Ver seção abaixo |
| `data.js` · `derive.js` · `store.js` | plano · regras puras (testadas) · localStorage |
| `sw.js` | service worker cache-first; `VERSAO` versiona o cache. **Todo arquivo novo entra no `SHELL`** |
| `test/test-derive.mjs` | testes das regras + coerência catálogo×plano×figuras — `node test/test-derive.mjs` |
| `tools/figuras/` | protótipo v10 (`prototipo-v10.html`, com editor de poses), fichas (`referencia.md`), folha de contato (`folha.html`) e os geradores antigos da v9 |
| `garmin/` | scripts LOCAIS: renovar token do pipeline + criar treinos no relógio (`garmin/README.md`) |

## Modelo de dados (localStorage `pampulha.v1`)

`{ schema: 1, createdAt, events: [...], settings: {...} }`. Eventos append-only com `id` e `ts`;
**qualquer leitura que decide algo por data reduz ao ÚLTIMO evento primeiro** (nunca `some()` direto).

- `workout {date, kind: corrida|gym, done, origemData?, pulado?, fonte?}` — último vence. `date` = dia do
  PLANO cumprido; `origemData` = data real da atividade do Garmin em remanejamento; `pulado:true` = "não
  vou fazer" de propósito (só o botão explícito grava). Ver a história dos gates na seção do pipeline.
- `gym_set {date, idx, n, done, ex, g, kg, reps | s}` (v9/v9.1) — série `n` do exercício `idx` do treino do
  dia marcada no Modo Treino, com a carga e as reps (ou segundos) do registro acima das séries. `g` = nome
  gravado (exerciseName do Garmin ou `APP_<id>`), `ex` = id do catálogo. Último vence. **É o plano B de
  quando ele esquece o Garmin** (pedido dele): `D.sessoesDoApp` transforma isso em sessão no mesmo formato
  do `forca-analises.json` (só nos dias SEM sessão do relógio), e a "última vez", o histórico do exercício
  e a evolução de carga leem as duas fontes (`todasSessoes` em ui/exercicio.js). "Concluir treino" marca o
  `workout` como feito com `fonte:'app'`.
- `gym_troca {date, idx, para}` (v9) — aparelho ocupado: o exercício `idx` do dia virou o `para` (id do
  catálogo; `null` desfaz). Vale só naquele dia.
- `extra {date, tipo, min, esforco?, fonte: manual|garmin, activityId?}` (v9) — natação, pilates, bike,
  caminhada, yoga, funcional, cardio, outro. Garmin vira extra só com 1 toque de confirmação.
- `weight {date, valor}` · `waist {date, valor}` — último do dia vence.
- `sweet {date, planejado?}` — só para a promessa (o Natal grava `planejado:true` e não recomeça).
- Legados de dieta/hábito (`meal`, `delivery`, `sos`, `night_out`, `contract*`, `hangover*`, `review`…)
  continuam nos dados e no export; a UI v9 não lê.

`settings`: `paleta` (`ciano`|`lima`|`laranja`), `tema` (`dark` padrão|`light`|`auto`), `viagens [{ini,fim}]`,
`garminPat`, `pushAtivo`/`pushSubscription`, `modoTreino {date, i, inicioTs}` (retomar a sessão),
`extrasDispensados {activityId:true}`, `garminDispensado_{date}`/`garminDispensadoGym_{date}`,
`lastBackupTs`, `startKey`.

## Regras de negócio (derive.js, cobertas por testes)

- **Semana começa na SEGUNDA** (longão de segunda). Academia Ter–Sex; meta 4, **piso 3** (3 não é semana perdida).
- **Fases da academia** (`GYM_FASES`): joelho pós-infiltração, adaptação, descarga → lista do dia com 2
  séries; nessas semanas a sugestão de carga SEGURA a carga (`sugestaoCarga(..., {segurar})`).
- **Carga da última vez** (`ultimaCarga`): sessões do `forca-analises.json` ANTES do dia, mesmo dia da
  semana primeiro, casando pelo `exerciseName` do catálogo (`garmin`) e pela ocorrência (o plano pode repetir
  um nome do Garmin). Exercício pulado na última → avisa e busca a carga numa anterior.
- **Pulado no relógio = TODAS as séries com 0 kg × 0 reps** (convenção dele). Só exercício por TEMPO
  (prancha/Copenhagen) usa duração (≥15 s = feito). Mesma regra no app (`ehPulado`) e no pipeline
  (`forca.eh_pulado(series, categoria)`, categoria PLANK = por tempo). Até a v8 a regra exigia série <15 s
  em todo exercício e falhava quando ele demorava para editar no relógio.
- **Card da lista do dia (Academia)**: à direita mostra o que foi FEITO naquele dia (relógio ou app, rótulo
  "feito"); sem treino no dia, a ÚLTIMA VEZ antes dele, com a data. Até a v9.1 mostrava sempre a anterior e ele
  achou que era bug (abdução 32 kg de novembro no dia em que fez 39).
- **Séries juntadas pelo relógio**: o Garmin às vezes funde dois exercícios de mesmo exerciseName (panturrilha
  em pé + calcanhar = 5 séries de STANDING_CALF_RAISE). `ultimaCarga` reparte pela contagem de séries do plano
  (`seriesAntes`/`nSeries`/`garminRepete`).
- **"Como fazer" de cada corrida** (`comoCorrer` em ui/corrida.js): objetivo, passo a passo, alvos, duração
  estimada pelo pace de Z2 atual e dicas — montado do TIPO + nome do plano; os ritmos vêm do `CORRIDA_GUIA`
  (recalibra após cada teste). Abre pela semana e pelo botão "Como fazer" de cada linha do cronograma.
- **Outra academia** (v9.4): equipamento diferente = cargas não comparáveis. Marcado no app (evento
  `gym_local {date, outra}`, na Hoje, no Modo Treino ou na Academia) ou no relógio — o pipeline lê "outra
  academia" no NOME da atividade (`forca.eh_outra_academia`), grava `outraAcademia:true`, tira a sessão do
  baseline e avisa a IA. `D.datasOutraAcademia` junta as duas fontes; essas datas saem da "última vez", da
  sugestão de carga e da evolução. No Modo Treino a meta vira "pelo esforço, 2 na reserva".
  **O jeito principal (v9.5, pedido dele: marcar DEPOIS, sem renomear nada)**: o card de confirmação do Garmin
  tem "Foi em outra academia". Com token, o app dispara o workflow com o input `outra_academia` (activityIds;
  `!id` = voltar ao normal) — `forca.aplicar_marcacoes` tira a entrada do JSON e o mesmo run reanalisa a sessão
  sem comparar cargas (só dentro da janela de análise, senão o parecer se perderia).
- **Progressão dupla** (`sugestaoCarga`): topo da faixa em todas as séries → +1 degrau (halter <12 kg: +1;
  <45: +2,5; acima: +5); abaixo da faixa → mantém; no meio → mesma carga, +1 rep.
- **Regra dos 10%** (`regra10` em ui/corrida.js): nenhuma corrida acima de 110% da maior dos últimos 30
  dias. Aparece na aba Corrida e como aviso na Hoje quando a corrida do dia passa do teto.
- **Promessa de 13 semanas sem doce** (`D.estadoPromessa`, temporária até 24/01/2027 + 3 dias): qualquer doce
  fora do Natal recomeça; tentativas anteriores ficam guardadas. Benefícios só com fonte revisada.
- **Modo viagem**: dias em `settings.viagens` saem da cobrança da semana (a não ser que ele treine).

## Princípios de design — NÃO REGREDIR

1. **Zero linguagem punitiva.** Nada de vermelho, "falhou", "perdido". Treino não feito fica neutro/cinza;
   "não vou fazer" é escolha, não falha.
2. **A Hoje responde "o que eu faço hoje" em 2 segundos**: as sessões do dia (com Começar e Já fiz), a
   semana e **UM card contextual por vez** (prioridade: checkpoint > corrida do Garmin a confirmar > força do
   Garmin > extra do Garmin). Nada novo ganha card fixo na Hoje sem pensar nisso.
3. **Sempre dá para marcar à mão** (treino inteiro e série por série). O Garmin confirma com 1 toque,
   **nunca sozinho** — a sincronização dele falha às vezes.
4. **Sem gestos escondidos.** Sheets fecham pelo **X** (o tracinho de arrastar saiu na v9.2: arrastar não
   fechava e disparava o "puxar para atualizar" do Chrome — `overscroll-behavior: contain` segura isso). Toda ação tem botão visível. Alvos ≥ 44 px (Modo Treino: séries de 70 px,
   botões de 58 px, ações na zona do polegar).
5. **Custo de registro mínimo**: zero digitação obrigatória (extras e peso em chips/stepper).
6. **Gráficos**: um eixo Y; um matiz por série; texto em cor de texto; tendência (média 7d) > ponto cru.
   `--serie-1/--serie-2` de cada paleta foram validadas (dataviz `validate_palette.js`, 6 combinações).
   Trocou cor de série? Rode o validador de novo. `--acento` é cor de INTERFACE, não de gráfico.
7. **Ilustrações próprias, nunca foto de banco sem licença** (o repo é público; o free-exercise-db tem
   fotos de origem desconhecida). Exercício novo = entrada no catálogo + `SERVE` + pose em `figuras.js` (ou reusa a
   do movimento parecido). O teste falha se faltar figura, substituto ou catálogo para nome do plano, ou se uma
   articulação dobrar para o lado errado em qualquer momento da animação.
8. **O voltar do Android fecha uma camada por vez**: sheet/galeria → Modo Treino → dia selecionado na
   Academia → aba Hoje → sai. Toda camada nova chama `protegerVoltar()` ao abrir e entra no `popstate` do app.js.
9. **Escuro é o padrão** (ele prefere); 3 paletas trocáveis em Ajustes porque ele enjoa das cores.

## Versão curta e resumo da semana (v9.9)

- **Versão curta** ("hoje não dá o treino inteiro"): evento `gym_curto {date, curto}`; `indicesCurtos` (ui/exercicio.js)
  mantém os 2 primeiros exercícios do dia + até 2 de proteção (abdução, panturrilhas, calcanhar, tibial,
  Copenhagen) — ou os 4 primeiros nos dias de superior —, todos com 2 séries; conta como treino feito (piso).
  As contagens de ocorrência/séries do Garmin continuam sobre o plano COMPLETO (é o que o relógio grava).
- **Marcações que a IA precisa saber** (versão curta, outra academia) normalmente são feitas ANTES do treino.
  `sincronizarMarcacoes` (ui/garmin.js), depois de carregar os dados, pede UMA reanálise (inputs `versao_curta` /
  `outra_academia`) para cada sessão analisada sem a marcação (guarda em `settings.marcacoesPedidas`).
- **Resumo da semana** (`pipeline/semana.py` → `data/semanas.json`): Claude (Opus, assinatura) com Gemini de
  reserva. Gera sozinho domingo ≥19h / segunda <14h (BRT) se faltar, ou quando o app pede (input `resumo_semana`
  com os números que só o app sabe). Só dados de TREINO — o repo é público, peso/cintura nunca entram.
  No app: card no slot da Hoje (domingo ≥18h e segunda, prioridade mais baixa) e lista em Progresso.

## Treino de outro dia (v9.10) — "sexta foi feriado, fiz no sábado"

- Pedido dele em 27/12/2026: no sábado não havia treino no plano, então não dava para abrir a versão curta nem o
  Modo Treino. Antes só existia o remanejamento DEPOIS do Garmin (card "Foi o treino de sexta?", v7.10).
- Evento `gym_remarcado {date: dia REAL, de: dia do PLANO | null}` (último vence). `D.planoGym(events, real)` = dia do
  plano por trás da academia daquele dia (trazido antes OU vinculado depois via `workout.origemData`);
  `D.dataRealGym(events, plano)` = o inverso. `itensDoDia(real)` usa a lista do dia do plano.
- **Séries, versão curta, outra academia e a sessão do relógio ficam na data REAL**; o `workout` feito vai para o dia do
  plano com `origemData` = data real (o mesmo formato da v7.10 — semana, grade e cronograma não mudaram).
- Oferta: a Hoje, num dia SEM academia no plano, mostra "O treino de sexta ficou para trás — Fazer hoje"
  (`D.gymParaTrazer`: até 4 dias, mesma semana, sem decisão, sem sessão no relógio). A Academia tem "Fazer hoje" no dia
  passado da semana. Trazer para um dia que já tinha o seu = trocar (a Hoje mostra só o trazido).
- Pipeline: o app manda `remanejado` = `activityId:AAAA-MM-DD` (`id:` vazio = desfazer) por `sincronizarMarcacoes`, inclusive
  para sessão ainda sem parecer. `forca.py` grava `planoDe`, usa o plano/fase e a baseline do dia do plano
  (`dia_do_plano`), e avisa a IA (`feito_em_outro_dia`). A "última vez" no app também lê `planoDe`.
- Junto: o pipeline passou a mandar à IA a lista da FASE (`treino_planejado`, espelho de `gymDoDia`, via `GYM_FASES` no
  plano.json). Até a v9.9 ia a lista base mesmo na fase pós-infiltração.
- `forcaPendente` deixou de oferecer de novo uma sessão já vinculada a outro dia (antes, depois do "Foi esse", a mesma
  sessão podia ser sugerida para um dia ainda mais antigo).

## Avaliação da execução por vídeo (v9.8, `ui/video.js`)

- **O vídeo nunca sai do celular.** O app tira 10 fotos do trecho escolhido (canvas, lado maior 720 px, JPEG 0,8)
  e sobe SÓ as fotos no repositório **PRIVADO `guirangel17/habitos-videos`** (`pedidos/<id>/f01..f10.jpg` + `meta.json`
  com a régua do catálogo: passos, erros, joelho/fascite, vista da câmera), um arquivo por vez (escrita paralela dá 409).
- Dispara `avaliar.yml` lá; `avaliar.py` roda o Claude Code (Opus, assinatura Pro, Secret `CLAUDE_CODE_OAUTH_TOKEN`
  DAQUELE repo) com `--tools Read --allowedTools Read` para ler as fotos e grava `resultados/<id>.json`
  (`nota`, `resumo`, `checklist[{item,status ok|atencao|nao_visivel,comentario,foto}]`, `dica`, `camera`, `modelo`).
- O app acompanha a cada 20 s (até 10 min; retoma pendentes ao abrir) e guarda o resultado em `settings.avaliacoes`
  (as fotos são buscadas do repo privado na hora de mostrar). Fotos com mais de 120 dias são apagadas lá.
- Token: o mesmo `garminPat` do celular, com acesso também a habitos-videos (Contents RW + Actions RW).
- **Nunca** mova isso para o repo público nem para o pipeline do habitos-app: são fotos dele treinando.
- Entradas: "Avaliar minha execução por vídeo" no Como fazer de qualquer exercício (o Modo Treino chega por lá) e a
  lista das últimas avaliações no topo de Academia → Exercícios.

## Treinos extras com parecer + seções recolhíveis (v10.2)

- Pedido dele (28/12/2026): "o treino extra eu não consigo ver detalhes, avaliação da IA, nada". Agora:
  `pipeline/extras.py` (puras + `SYSTEM_PROMPT_EXTRA`) → `data/extras-analises.json` (até 60). O pipeline pega os extras
  de `historico.extras` na janela de 7 dias (ou o `corr_aid` do chat), busca `/activity/{id}` (natação: ritmo/100 m,
  piscinas, braçadas/piscina, tempo parado; bike/caminhada: velocidade/ritmo) + zonas de FC, e pede o parecer no MESMO
  schema da corrida, com `nota_execucao` sempre null. Contexto: treinos do plano de 2 dias antes a 2 depois. Orçamento:
  o que sobra do `MAX_POR_RUN` depois de corrida e força. Extras antigos (antes da v10.2) ficam sem parecer.
- App: `analiseExtra(x)` (por activityId; lançado à mão, por dia + modalidade), `blocoAnaliseExtra` (com chat, tipo
  `extra` → só `nota_parecer`), `sheetDetalheExtra` (ui/extras.js), `extrasDoPeriodoCompleto` (contados + do relógio
  ainda não contados, com "Contar na semana"). Aparece: Hoje (card "Treino extra" + toque no dia da semana), Academia →
  Treinos ("Extras desta semana", com ‹ › nas semanas passadas) e Progresso.
- `details.colapsa`: na Academia a lista de exercícios do dia vem RECOLHIDA quando já há parecer da IA (senão aberta);
  no detalhe da corrida, "O plano desta corrida" recolhe quando há parecer. Pedido dele: ler o parecer sem rolar.

## Chat com a IA sobre um treino (v10.1, `ui/chat.js`)

- Pedido dele (28/12/2026): responder ao parecer ("o relógio leu 0 kg no stiff", "troquei a remada", "senti o joelho").
  Botão "Conversar sobre este treino" logo abaixo de todo "Parecer da IA" (`comChat` em ui/garmin.js; import dinâmico).
- **A conversa fica SÓ no repo PRIVADO `habitos-videos`** (`conversas/<activityId>/<n>.json` → `conversar.yml` →
  `respostas/<aid>/<n>.json`, `n` = timestamp). Mesmo token e mesmo `api()` da avaliação por vídeo (`apiPrivado`).
  Resposta em ~1–2 min (Claude Code pela assinatura, sem ferramentas); o app acompanha a cada 15 s até 6 min e
  `retomarConversas()` retoma ao abrir. Histórico em `settings.conversas` (30 treinos × 40 mensagens).
- A IA **só propõe** correção (`correcao` validada em `conversar.py:validar_correcao`). Ele aplica com 1 toque
  ("Aplicar e refazer o parecer") → `dispararAnalise('manual', {correcao})` → input `correcao` do workflow daqui.
- Pipeline: `forca.ler_correcao` → `data/correcoes.json` (por activityId, em ORDEM: cada correção foi feita olhando
  a sessão já corrigida) → `aplicar_correcoes` sobre o `normalizar_sets` em TODA reanálise (refetch do Garmin não
  desfaz) → `observacao_do_atleta` no digest/contexto → entrada com `corrigido: true` (tag "corrigido por você").
  A sessão corrigida é refeita mesmo fora da janela de reanálise (`corr_aid`). Corrida: só `nota` (esteira, GPS…).
- Ao repo público vai só a correção + `nota_parecer` (1 frase de fato de treino, escrita pela IA). Nunca o texto da conversa.
- **Conferência da resposta (v10.5)**: a 1ª checagem é 40 s depois do ENVIO (`n`), não da abertura do app; abrir o chat e
  voltar ao app (`visibilitychange`) conferem na hora (`conferirConversas`). Até a v10.4 cada abertura esperava 40 s de novo
  e, saindo antes, a mensagem ficava em "respondendo…" para sempre com a resposta já pronta no repo (31/12/2026).
- Testes: `pipeline/test_analisar.py` (TestCorrecaoDoChat) e `habitos-videos/test_conversar.py`.
- **Push quando a resposta chega (v10.4)**: os Secrets do push só existem AQUI, então o `habitos-videos` (Secret
  `HABITOS_APP_PAT` = o mesmo token do app, criado pela API em 31/12/2026) dispara `avisar.yml` → `pipeline/avisar.py`.
  REPO PÚBLICO: os inputs aparecem no run, então o texto é genérico ("Sobre a musculação de 29/12"), nunca a conversa.
  O `url` (só `./?chat=<aid>`, `./?avaliacao=<id>` ou `./?aba=`) abre o chat/avaliação: app fechado pela URL, aberto
  pelo `postMessage` do sw.js. Vale também para a avaliação por vídeo. Inscrição morta (410) derruba os dois avisos.
- **Texto do push do pipeline por caso (31/12/2026)**: `analisar.mensagem_push` (pura, TestMensagemPush). Sessão nova =
  "🛰️ Atividade identificada"; parecer refeito por correção do chat = "✏️ Parecer refeito com a sua correção" (abre a aba
  do treino); reanálise = "🔁 Parecer atualizado". Antes tudo saía como "Atividade identificada" e ele estranhou.
- **Baseline só da ficha atual (31/12/2026)**: `GYM_PLANO_DESDE` (data.js → plano.json) = início da ficha de 2027
  (23/12/2026). `baseline_mesmo_dia(..., desde)` ignora sessões anteriores: a terça de 29/12 (Superior A) comparava
  com a terça de 17/11 (outra ficha) → "42 dias sem este treino" e +42 kg na remada. Sem baseline na ficha atual, o
  digest leva `primeira_vez_deste_treino_na_ficha_atual`. **Trocar a ficha = atualizar `GYM_PLANO_DESDE`.**

## Ilustrações (figuras.js) — v10, animação de verdade

- **v10 (28/12/2026), pedido dele**: o desenho era "tosco", havia poses erradas, faltava instrução visual e a
  animação era só um fade entre 2 poses. Protótipo aprovado: https://claude.ai/artifact/EQr7tqTR7Kj1uxoJnfoqDB
  (fonte `tools/figuras/prototipo-v10.html`, com editor de poses). Ele escolheu o estilo **Anatômico**.
- `POSES[id] = { vb, poses: [...], ciclo, rastro, rastroOff, atras(J,K), meio(J,K), frente(J,K), erro?, profBraco? }`.
  Pose de LADO (olha para a direita; graus no SVG, 0 = direita, 90 = baixo): raiz `q` (quadril) ou `o` (ombro),
  `t` tronco, `cab`; pernas por **IK** (`tz` = alvo do tornozelo, fica parado no chão/plataforma) ou ângulos `c/k/p`;
  braços por IK (`tm`, `tmQ` relativo ao quadril, `tmO` relativo ao ombro) ou `b/a`; `sb/sa` = escorço (movimento
  "para dentro da tela"). Pose de FRENTE = articulações explícitas com sufixo E/D (interpoladas igual).
- **Animação**: as poses são interpoladas quadro a quadro (requestAnimationFrame único em `laco`, só figuras visíveis,
  pausa com a aba escondida). `ciclo` = fases com duração e "força" (o músculo principal acende na concêntrica);
  `EXC()` (empurrar/agachar: desce 2 s, sobe 1 s) e `PUX()` (puxar/contrair). `via` = quadro do meio para trajetória
  curva. Reduzir movimento → pose do pico parada + "fantasma" da outra.
- `figuraCompleta(id)` = figura + fases que acendem junto + "Ver o erro comum" (âmbar, nunca vermelho; `erro.poses`
  sobrescreve campos das poses). Usada no Como fazer, no Modo Treino (`comErro:false`) e na galeria.
- **Regras que ele ensinou (testadas em test-derive.mjs, varrendo o ciclo inteiro, inclusive o erro)**:
  1. Cotovelo e joelho só dobram para o lado de verdade (`ikAnat`/`flexaoOk`). Ele pegou um cotovelo dobrando para
     cima na elevação pélvica.
  2. Braço de perto na FRENTE do corpo. No supino com o braço atrás do tronco parecia "deitado com um braço pra
     baixo". Use escorço, não esconda o braço.
  3. Barra ou 2 halteres: o braço de longe aparece deslocado (`profBraco`), senão "parece que só um braço sobe".
- Campo ausente numa pose = padrão (`PADRAO`: sb/sa 1, cab/p 0), não o valor da outra pose (era o bug que
  encolhia o braço do crucifixo inverso nas duas poses).
- Revisão visual: `?figuras=1` (galeria) ou **`tools/figuras/folha.html?ids=a,b&erro=1`** (4 momentos de cada pose,
  servir a raiz com `python -m http.server`). `?figt=1.5` congela o relógio (screenshots headless sem travar).
- "Para que serve" (Como fazer): `fraseMusculos(ex)` (prim/sec) + `SERVE[id]` (papel no treino) + `noPlano(ex)` (dia e
  séries no plano, ou "substituto de"). Exercício novo = entrada no catálogo + `SERVE` + pose (o teste cobra pose).
- `mapa({prim, sec, so})` (corpo frente/costas) não mudou.

## Deploy e ambiente — PEGADINHAS IMPORTANTES

- **Hospedagem**: GitHub Pages do repo público `guirangel17/habitos-app` (conta PESSOAL
  guirangel17 — nunca usar contas/servidores GitHub corporativos para este projeto).
  URL: `https://guirangel17.github.io/habitos-app/`. Branch `main`, raiz.
- **Atenção à rede** (se o ambiente for restritivo — a VM original bloqueava `api.github.com`,
  SSH e `*.github.io`): com connection reset nesses hosts, o caminho que funciona é git puro
  via HTTPS para `github.com`, e a verificação da URL publicada é feita no celular do usuário
  (ou via WebFetch nas páginas web de `github.com`, que rendem status de Actions/deploy).
  Em rede normal, nada disso se aplica e o `gh` pode ser usado à vontade.
- **Push**: o usuário gera um fine-grained PAT no navegador (Settings → Developer settings →
  fine-grained, repo `habitos-app`, Contents: RW) e configura:
  `printf "https://guirangel17:TOKEN@github.com\n" > ~/.git-credentials` +
  `git config --global credential.helper store`. Em máquina temporária, prefira token de
  validade curta e revogue depois.
- **Commits**: `git -c user.name="Guilherme Moura" -c user.email="guirangel17@users.noreply.github.com" commit`.
- **A CADA DEPLOY que muda arquivos do shell: bumpar `VERSAO` em `sw.js` E `VERSAO_APP` em
  `app.js` (mantêm-se em sincronia).** Sem isso o service worker cache-first nunca entrega a
  versão nova. O CDN do Pages segura ~10 min. Desde a v6.3 o app checa update ao voltar ao
  foco (`visibilitychange` → `reg.update()`) e **recarrega sozinho** quando o SW novo assume
  (`controllerchange` → `location.reload()`; com sheet/overlay aberto, avisa por snackbar) —
  antes disso, "fechar e abrir" NÃO atualizava: PWA standalone no Android não morre ao fechar
  e a página continuava rodando o shell velho. Fallback manual: Ajustes → Buscar atualização.
  A versão instalada aparece em Ajustes.
- Dados do usuário ficam SÓ no aparelho dele (localStorage) — deploy nunca afeta dados. Backup =
  export JSON em Ajustes.
- **Debug de "app preso na versão velha" (aprendido na v7.1)**: (1) da rede restritiva dá para
  verificar o deploy SEM acessar *.github.io: as páginas web de `github.com` funcionam via
  WebFetch — `…/actions/workflows/pages/pages-build-deployment` lista os builds e a página de
  um run individual mostra o commit deployado. (2) Pedir ao usuário para CLICAR num link do
  escopo do app não testa nada: o Android abre o link dentro do PWA instalado (service worker
  velho responde) — o teste válido é **guia anônima** no Chrome (não usa SW) abrindo
  `…/habitos-app/sw.js`. (3) Se o SW travar mesmo com o servidor certo:
  `chrome://serviceworker-internals` → Unregister no escopo do app é seguro (não toca no
  localStorage); fechar e reabrir o app com internet reconstrói tudo. NUNCA "limpar dados do
  site" — apaga os dados do usuário. (4) Lembrar que o update chegando com sheet/overlay
  aberto não recarrega sozinho (só snackbar) — testar atualização parado na aba Hoje.

## Pipeline de análise de corridas (v7) — Garmin → Gemini → data/*.json

Terminou a corrida → GitHub Actions busca no Garmin, o Gemini analisa e o app exibe.

- **Arquivos**: `pipeline/analisar.py` (o pipeline; funções puras testadas em
  `pipeline/test_analisar.py` — `python3 pipeline/test_analisar.py`), `pipeline/dump-plano.mjs`
  (data.js → plano.json, fonte única do calendário), `.github/workflows/analisar-corridas.yml`
  (dispatch + crons nas janelas de treino BRT: 7h15–9h45, 14h, 18h15–22h45). Saídas commitadas: `data/analises.json`,
  `data/historico.json` (+ tendências), `data/pipeline-status.json` (Ajustes lê).
- **Auth Garmin**: garth 0.8.0 (pinado; deprecado — Garmin mudou o auth em mar/2026 e o
  projeto parou, mas 0.8.0 segue sendo a última versão) via Secret `GARMIN_TOKEN` — o garth
  auto-autentica pela env `GARTH_TOKEN`. O dump tem DOIS tokens: OAuth2 (Bearer das chamadas,
  vive **24h**) e OAuth1 (~1 ano), usado para renovar o OAuth2 via exchange a cada run.
  **Pegadinha aprendida em 08–10/07/2026**: o Cloudflare da Garmin bloqueia (429, TLS
  fingerprint) os User-Agents do app mobile do garth — o exchange falhava nos runners, o
  token "morria" a cada 24h (vida do OAuth2) e o status acusava `garmin_auth` sem o OAuth1
  ter expirado; renovar o Secret todo dia não resolvia nada. Só trocar o User-Agent NÃO
  bastou; curl_cffi impersonando Chrome (`_exchange_navegador` no analisar.py, com retry
  de 42s) TAMBÉM levou 429 no runner (run #44) — o bloqueio aparenta ser por IP de
  datacenter no caminho `/oauth-service/*` (as chamadas de DADOS passam dos mesmos IPs).
  Solução definitiva: **`garmin/renovar-token.py` agendado no notebook do usuário** (IP
  residencial) renova o OAuth2 diariamente e atualiza o Secret via API do GitHub (PAT com
  Secrets RW em `~/.habitos-pat`) — setup no `garmin/README.md`. `garmin_auth` = só 401
  real (renovar de verdade); bloqueio 429/403 vira status `garmin_bloqueio` (v7.18) com o
  detalhe da resposta (server/cf-ray/corpo) na mensagem — o pipeline sai com **exit 0 de
  propósito** (run verde no Actions: condição transiente que nenhuma ação resolve; decisão
  de 18/07/2026 depois de 4 runs "falhados" num único dia só por bloqueio diurno) e o
  exchange tenta com backoff progressivo (pausas de 42s e 90s) antes de desistir. No app,
  `garmin_bloqueio` é item INFO na saúde e NÃO acende o âmbar do ⚙️ (senão passaria o dia
  aceso); análise atrasada de verdade é pega pelo check "corrida(s) da semana sem análise".
  **Se TODOS os runs do dia terminam com `garmin_bloqueio`** (aprendido em 14/07/2026, na
  época como falha de run): não é transiente — significa que o OAuth2 do Secret venceu e o
  runner está tentando o exchange bloqueado; a causa raiz mora no NOTEBOOK: `schtasks /Query /TN RenovarGarmin /V`
  e olhe o Last Result (0x80070002 = tarefa apontava para o alias `py` da Store, que o
  Agendador não executa — usar o python.exe real; ver garmin/README.md). Rodar
  `renovar-token.py` na mão destrava na hora. **Segunda causa raiz aprendida em 22/07/2026
  (treino não detectado o dia todo em 20-21/07)**: a tarefa `RenovarGarmin` estava com
  bateria NÃO liberada (o `-AllowStartIfOnBatteries` do README não tinha pego — confira
  `(Get-ScheduledTask RenovarGarmin).Settings | fl DisallowStartIfOnBatteries,StopIfGoingOnBatteries`,
  os dois têm que ser `False`) e com gatilho único diário: num notebook desplugado às 08:30
  a tarefa não roda e só tenta no dia seguinte — o OAuth2 vence e o dia inteiro vira bloqueio.
  Fix aplicado: tarefa endurecida (bateria liberada + repetição a cada 2h + gatilho de acordar
  do sleep via evento Kernel-Power 107 + logon) — comando novo no garmin/README.md.
  **Defesa em software (v7.19)**: bloqueio >20h sem NENHUM run "ok" deixa de ser tratado como
  transiente — `avaliar_bloqueio()` (pura, testada) marca `status.sustentado`/`horasSemSucesso`,
  acende o âmbar do ⚙️ e dispara 1 push de aviso (máx 1/12h) "Renovação do Garmin parou —
  abra/pluge o notebook". `status.ultimoSucesso` (timestamp do último run ok, carregado run a
  run) é a âncora do cálculo; um run "ok" reseta tudo. Bloqueio curto continua quieto (INFO).
  **Runbook quando status=garmin_auth**:
  (1) confirmar que não é transiente — redisparar pelo 🛰️ do app e conferir o status;
  (2) se persistir, seguir o **`garmin/README.md` deste repo**: em qualquer máquina com
  internet aberta (o notebook do usuário serve), clonar o repo, `pip install garth`,
  `python3 garmin/login-garmin.py` (INTERATIVO — precisa de terminal com stdin; nunca pelo `!`
  da conversa, que dá EOFError), gerar o dump e colar no Secret `GARMIN_TOKEN` no navegador;
  (3) redisparar e conferir `data/pipeline-status.json` no remoto. Cuidado de higiene: o dump
  é credencial — nunca imprimir no chat; gravar em arquivo e o usuário copia do terminal dele.
  Secret `GEMINI_API_KEY` = chave do AI Studio. O guia de problemas em Ajustes (app) resume
  isso em linguagem de usuário. Secrets `PUSH_SUBSCRIPTION`/`VAPID_PRIVATE_KEY` (v7.10,
  opcionais) = notificação push — setup fica em Ajustes → Notificação de atividade no app
  (o toggle mostra o JSON pra colar em `PUSH_SUBSCRIPTION`); comentário no topo do
  `analisar-corridas.yml` lista os quatro secrets.
- **Zonas de FC CANÔNICAS** (nunca usar as do Garmin/Connect — variam com a config do relógio):
  FCmax 190 → Z1 <133 · Z2 133–152 · Z3 153–165 · Z4 166–177 · Z5 178+ (const `ZONAS_FC` no
  analisar.py, espelha plano-hibrido-pampulha.md). Calculadas da série temporal de FC
  (endpoint `details`); **lat/lon são descartados na leitura e NUNCA entram nos JSONs**.
- **Falha da IA (v7.33)**: `codigo_da_falha()` traduz a exceção da chamada no "code" que as
  decisões do módulo entendem. O pulo do gato: o timeout de LEITURA sobe como `TimeoutError`
  CRU, não como `URLError` (que só embrulha falha de CONEXÃO) — ficava fora do `except` de
  `chamar_gemini`, e por isso um hiccup de 90 s do Gemini derrubava o run sem gastar nenhuma
  das 3 tentativas nem acionar o fallback de modelo (que depende de código HTTP). Timeout agora
  segue a régua da quota em `trocar_de_modelo` (insiste 1x, depois cai pro `MODELO_FALLBACK`),
  mas **sem** os 30 s de `sleep` do 429 — a tentativa já gastou `TIMEOUT_GEMINI` s. E o status
  deixou de mentir: `status_das_falhas()` separa `gemini_timeout` de `gemini_quota` de `erro`
  (antes QUALQUER falha virava `gemini_quota` e os Ajustes mandavam conferir uma chave que
  estava boa). Rótulo novo tem que existir nos TRÊS lugares do app.js: `ROTULO_PIPE`, o guia
  de problemas e o mapa `rot` da linha de status. **Cuidado ao mexer**: as pernas Garmin e IA
  moram no mesmo `try` por atividade, então rótulo de IA só sai de uma `FalhaIA` (que
  `chamar_gemini` levanta ao desistir, carregando `code` e a exceção original) — classificar
  pelo `.code` solto faria um 429 do Garmin virar `gemini_quota`.
- **Claude pela assinatura Pro (v9.6)** — `chamar_ia` tenta o **Claude Code headless** primeiro (`claude -p … --tools ""
  --max-turns 1 --model opus`, `CLAUDE_MODELO` muda o alias; Opus 5.5 testado no Pro) com o token da ASSINATURA do usuário
  (`claude setup-token` → Secret `CLAUDE_CODE_OAUTH_TOKEN`; vale 1 ano — **renovar antes de dez/2027**). Conta no
  limite de uso do Pro, sem cobrança por análise (uso pessoal no próprio repo é o caso documentado). O workflow
  instala o CLI com `npm i -g @anthropic-ai/claude-code`. Qualquer falha (sem Secret, limite de uso, JSON fora do
  formato) cai no Gemini e não insiste no resto do run; o status grava `modeloIA` = quem escreveu e
  `claudeFalhou` (vira item INFO na saúde). NUNCA ponha `ANTHROPIC_API_KEY` no job: ela passa na frente do token.
  Testado localmente em 24/12/2026 (Sonnet 5.5, 26 s, JSON válido). Cada parecer grava `ia.modelo` (v9.7) e o app mostra
  "Parecer da IA · <modelo> · data" no topo do bloco; parecer sem `modelo` = Gemini (tudo antes de 24/12/2026).
- **Modelo (v7.24)**: `MODELO_GEMINI` vem da env `GEMINI_MODELO` (input `modelo` do workflow), padrão
  `gemini-3.5-flash`, com **fallback automático** pro `gemini-2.5-flash` (`MODELO_FALLBACK`). As duas
  funções que decidem são puras e testadas: `modelo_indisponivel` (403/404 sim; 400 só quando a
  mensagem cita o modelo — 400 genérico é payload NOSSO e trocar esconderia o bug) e
  `trocar_de_modelo` (429 só troca depois dos retries, porque quota costuma passar sozinha e o
  modelo melhor vale a espera; 500/503 nunca troca). A troca é UMA vez e vale pro resto do run.
  `pipeline-status.json` grava `modeloIA` (+ `modeloTrocou` quando caiu), que aparece na linha de
  status em Ajustes. Regra: modelo indisponível degrada a QUALIDADE, nunca derruba a análise —
  "o app não analisou meu treino" é o sintoma mais caro deste projeto.
- **Tom da IA**: system prompt com as regras do plano (Z2 por FC manda nos fáceis; tiros por
  splits, nunca pace médio) e zero linguagem punitiva — mesma regra do app (princípio 1).
- **Disparo rápido**: o app dispara `workflow_dispatch` e lê os JSONs pela API do GitHub usando
  um PAT fine-grained (repo habitos-app, Actions RW + Contents R) salvo em `settings.garminPat`
  (SÓ no aparelho, nunca commitado). Sem PAT, tudo degrada pros crons + fetch via Pages.
- **Pegadinha**: `sw.js` faz network-first para `/data/` (cache-first congelaria as análises).
- **v7.3**: `tendencias.projecao18k` = Riegel (k 1.06–1.10) do melhor esforço de prova das
  últimas 12 semanas (limpa, ≥4 km, FC média ≥155) — recalibra sozinha quando teste/prova nova
  chega; `pipeline/clima.py` (open-meteo BH, sem chave) grava `data/clima.json` com as janelas
  6h/19h de hoje+amanhã no mesmo workflow — o app mostra a PRÓXIMA janela na linha do treino.
- **`derivaCardiacaPct` NÃO vale em longão com bloco de qualidade no fim** (v7.25): a métrica
  compara as duas METADES do treino, então 2 km finais em ritmo de prova (pace muito mais rápido
  com FC parecida) derrubam o custo por metro da 2ª metade e mascaram a deriva real da parte fácil.
  No longão de 03/08 ela marcou +3,0% enquanto os km fáceis subiam ~15 bpm — e a IA elogiou o
  número. O cálculo segue igual de propósito (achar onde o bloco começa exigiria adivinhação; o
  nome do treino no plano já diz isso à IA); a ressalva mora no SYSTEM_PROMPT e na docstring de
  `deriva_cardiaca`. Regra geral: métrica de metades só é honesta em esforço LISO.
- Confirmação de treino feito é SEMPRE 1 toque (slot contextual, prioridade mais baixa) — nunca
  automática. Vale para corrida (via analises.json; dispensa em `settings.garminDispensado_{date}`)
  e, desde a v7.6, para FORÇA: o pipeline também busca `strength_training` e grava o campo
  `forcas` no historico.json (só date/activityId/minutos/nome); dispensa em
  `settings.garminDispensadoGym_{date}`.
- **v7.10 — remanejamento de treino pro dia certo do plano**: o pipeline analisa QUALQUER corrida
  do Garmin, não só as dos dias planejados — mas antes disso o app só reconhecia a atividade se a
  data real batesse exatamente com um dia de plano. Se o longão de segunda foi feito na quarta,
  o card de Hoje agora detecta isso (`D.sugestaoRemanejamento`) e oferece "Sim, foi esse" (grava
  `workout {date: segunda, origemData: quarta}`), "treino extra" (grava no próprio dia, sem vínculo
  com o plano) ou "agora não". Se a sugestão for dispensada ou passar da janela de 4 dias, a aba
  Treino ganha um link "🔗 vincular a uma corrida/treino de força do Garmin" no dia planejado sem
  check, com uma lista curta das atividades recentes sem vínculo (sem digitar nada). Cronograma,
  ✨ e o bloco "SUA CORRIDA/SESSÃO" em `sheetTreinoDetalhe` sempre resolvem a análise via
  `D.origemAtividade` — nunca direto pela data do dia exibido. Treino extra (sem nenhum dia do
  plano) agora aparece em "Treino do dia" mesmo sem plano, contanto que tenha check ou análise —
  antes ficava invisível mesmo com o parecer da IA pronto.
  **Pegadinha corrigida em 15/07/2026 (duas rodadas)**: (1) os gates de "vincular"/
  `sugestaoRemanejamento` inicialmente checavam `=== undefined`, tratando um `done:false`
  ACIDENTAL (checkbox tocado e destocado) como "já decidido" — sumia da lista de candidatos pra
  vincular e nunca mais era sugerido; corrigido pra `!feito`/`!done`. (2) `usadas()` (o "já foi
  usada essa atividade do Garmin nalgum vínculo?" da lista de candidatos) tinha o MESMO problema
  de raiz por outro ângulo: olhava se um `done:true` já existiu EM QUALQUER PONTO da história de
  eventos daquela data, em vez do estado ATUAL (último vence) — um toque seguido de destoque no
  checkbox (`done:true` → `done:false` na sequência) deixava a atividade "usada" pra sempre,
  mesmo com o dia visivelmente sem check. Corrigido agrupando por data e pegando só o último
  evento antes de checar `done`, igual todo o resto do arquivo já fazia (`workoutsDoDia`,
  `origemAtividade`, `foiPulado`). Regra geral: QUALQUER leitura de `events` que decide algo por
  data tem que reduzir ao último evento primeiro — nunca testar `some()`/filtrar direto no loop.
  **Terceira rodada (v7.17, 17/07/2026)**: os gates dos CARDS DE CONFIRMAÇÃO
  (`analisePendenteConfirmacao`/`forcaPendenteConfirmacao`) e do checkpoint tinham ficado de
  fora das duas primeiras — testavam `!== undefined`, então um `done:false` acidental
  suprimia o card de confirmar o treino do Garmin PRA SEMPRE naquele dia (foi por isso que a
  Social Run de 16/07 nunca ganhou card). Semântica certa: suprimir só com `done:true` OU
  `foiPulado`. Ao mexer em qualquer gate novo de treino, correr atrás dos CINCO lugares:
  vincular, sugestão de remanejamento, cards de confirmação, checkpoint do plano e o card
  "🎯 Hoje: <checkpoint>" do slot contextual.
  **Quarta rodada (v7.20, 29/07/2026)** — o card do checkpoint no slot era o quinto lugar e
  tinha os DOIS defeitos: ignorava `foiPulado` e, pior, não cedia o slot para o card de
  confirmação. Como o slot é único e o checkpoint sai com `return`, no dia do teste de 5 km a
  corrida analisada não apareceu na Hoje o dia inteiro — e o gate do próprio checkpoint só
  liberava com a corrida marcada, cujo caminho de 1 toque era justo o card suprimido. Regra:
  um card que ENSINA a executar algo tem que ceder assim que esse algo aconteceu. A guarda olha
  `dadosAnalises.porData[key]` direto e não o retorno de `analisePendenteConfirmacao` (que varre
  4 dias e pode devolver outra data) — senão uma análise pendente antiga rouba o guia de
  execução na manhã do checkpoint, que é exatamente quando ele serve.
- **v7.12 — pular treino de propósito**: 3ª ação (junto de "vincular") na aba Treino pro dia
  planejado sem check — "– Pular essa corrida/esse treino (não vou fazer)" grava
  `workout {date, kind, done:false, pulado:true}`. Diferente de simplesmente não marcar: sinaliza
  decisão consciente ("não fiz e não vou fazer", ex.: trocou o treino do dia por outro — ver
  v7.10 remanejamento pra "não fiz ainda mas vou fazer noutro dia"). `D.foiPulado` esconde
  "vincular"/"pular" pro mesmo dia depois de marcado, tira o dia do `sugestaoRemanejamento` e o
  cronograma troca a classe `perdida` (opacidade, nunca vermelho) por um badge "– pulado" — seguindo
  o princípio 1 (zero linguagem punitiva): não é uma corrida perdida, foi uma escolha.
- **v7.7 — análise de MUSCULAÇÃO** (`pipeline/forca.py`, funções puras testadas + prompt):
  para cada sessão de força nova o pipeline busca `/activity-service/activity/{id}/exerciseSets`,
  normaliza (kg vem em GRAMAS; sets REST descartados), compara com a sessão anterior do MESMO
  dia da semana (baseline vive no próprio JSON — sem refetch) e calcula a **Progressão Dupla**
  por exercício (status: carga_up/reps_up/igual/ajuste/novo/pulado). **Convenção do atleta:
  set 0×0 = exercício PULADO de propósito** (exercícios por TEMPO, prancha/Copenhagen, têm
  0 reps mas ≥15s — executados). Deload derivado das CORRIDAS com "DELOAD" no nome; fase do
  mês via GYM_FASE_POR_MES (dump-plano.mjs exporta o plano de gym também). 1 chamada Gemini
  por sessão (SYSTEM_PROMPT_FORCA, mesmo SCHEMA_IA) com orçamento compartilhado MAX_POR_RUN —
  corridas primeiro. Saída: `data/forca-analises.json` (últimas 60). A análise de força NUNCA
  derruba a de corrida (try/except no orquestrador). No app: sheet do treino de gym ganha
  "SUA SESSÃO · GARMIN" (volume/séries/tempo + tabela com badges + parecer) e ✨ na linha do
  treino; sessão livre sem sets estruturados vira entrada compacta sem parecer (render tolera).
- **v7.10 — notificação push real** (opt-in, Ajustes → "Notificação de atividade"): até aqui o
  único lembrete local (`agendarLembretes`) era best-effort e só funcionava com o app aberto ou
  recente — não resolvia "preciso abrir o app pra saber se a análise chegou". Web Push de verdade
  não precisa de backend: o par de chaves VAPID é gerado uma vez (pública embutida em `app.js`
  como `VAPID_PUBLIC_KEY`; privada SÓ no Secret `VAPID_PRIVATE_KEY`), o toggle em Ajustes assina
  o navegador (`pushManager.subscribe`) e mostra a inscrição resultante pro usuário colar 1x no
  Secret `PUSH_SUBSCRIPTION` (mesmo padrão manual de `GARMIN_TOKEN`/`GEMINI_API_KEY` — sem lib de
  criptografia nova no app). Ao final do `main()` do pipeline, se saiu análise de corrida ou força
  nova, `notificar_push()` (usa `pywebpush`) envia um push curto; `sw.js` mostra a notificação
  (`push`) e ao tocar foca/abre o app em `?aba=hoje` (`notificationclick`) — cai direto no mesmo
  card de confirmação de sempre. Sem os Secrets configurados, ou se o envio falhar, `notificar_push`
  só loga e segue — **nunca é uma dependência**: o card de Hoje funciona igual na próxima abertura.
  **Pegadinha aprendida em 16-17/07/2026 (v7.16)**: a inscrição de push morre sem aviso (o
  toggle OFF chama `unsubscribe()`, e o navegador também pode cancelar sozinho) — o Secret fica
  apontando pra uma inscrição morta, o push falha com `410 Gone` a cada run e NINGUÉM fica
  sabendo, porque a falha era só um log. Desde a v7.16 a falha de envio vira `pushErro` no
  `pipeline-status.json` (a saúde em Ajustes acusa e o ⚙️ acende âmbar) e o card de Ajustes
  compara `pushManager.getSubscription()` com `settings.pushSubscription` ao renderizar —
  inscrição sumida ou trocada ganha aviso pra recolar o Secret. Runbook: desligar/ligar o
  toggle **no aparelho que vai receber** (a inscrição é por navegador e só cabe UMA no Secret),
  colar o JSON novo no Secret e validar com o input `push_teste` do workflow.
  **Pegadinha aprendida em 29/07/2026 (v7.20)**: a v7.16 gravava `pushErro` no status, mas o
  status é remontado do zero a cada run e a chave só era escrita quando havia push a enviar —
  então o run SEGUINTE, sem análise nova, não tentava push, não reescrevia a chave e o erro
  evaporava. O 410 Gone das 18:58 sumiu no cron das 19:22 e a saúde voltou a ficar verde com a
  inscrição morta: a mesma falha silenciosa que a v7.16 tinha ido consertar, por outro ângulo.
  Agora `notificar_push` devolve `(enviou, erro)` — três estados, porque "nem tentou" (Secrets
  ausentes) NÃO pode limpar um erro anterior — e `resolver_push_erro()` (pura, testada) só
  limpa numa entrega de fato. Regra geral: status derivado de I/O intermitente tem que ser
  carregado do run anterior, nunca remontado do zero (mesma lição de `avaliar_bloqueio`).

## Fluxo de desenvolvimento e verificação

```bash
cd ~/habitos-app
python -m http.server 8741          # servir local
node test/test-derive.mjs           # regras + catálogo × plano × figuras
python pipeline/test_analisar.py    # pipeline
```

**Parâmetros de dev**: `?hoje=2027-01-13&agora=09:00` (TODA lógica de tempo passa por `agora()`/`hojeKey()`),
`?seed=1` (dados demo em store vazio), `?aba=hoje|academia|corrida|progresso|ajustes`, `?dia=YYYY-MM-DD`
(dia na Academia; Academia e Corrida têm ‹ › por semana — `ctx.semAcademia`/`ctx.semCorrida`, o voltar do Android volta à semana atual), `?modo=treino`, `?ex=<id do catálogo>` (sheet Como fazer), `?figuras=1` (galeria),
`?extra=1`, `?paleta=ciano|lima|laranja&tema=dark|light`, `?promessa=0`, **`?sw=0` (não registra o service
worker — obrigatório nos screenshots headless: com SW o Chrome headless trava na troca de controller)**.

**Screenshots headless** (Windows): sem rodar em paralelo, com `--force-prefers-reduced-motion` (animação
infinita + virtual time trava a captura):
```bash
"/c/Program Files/Google/Chrome/Application/chrome.exe" --headless=new --disable-gpu --hide-scrollbars \
  --force-prefers-reduced-motion --window-size=600,1500 --virtual-time-budget=3000 \
  --user-data-dir=<pasta nova> --screenshot=out.png "http://localhost:8741/?sw=0&hoje=2027-01-13&aba=academia"
```
Para fluxos com clique, um script Node falando CDP (porta `--remote-debugging-port`) funciona bem — Node 24
tem `WebSocket` nativo; foi assim que a v9 foi testada (26 passos, zero exceção).

## Sobre o usuário

Fala português; é dev sênior — prefere explicação técnica honesta. Gosta de plan mode + protótipo antes de
codar algo grande. Teste real: Android (Chrome), no dia a dia — a prova final é no aparelho dele.
