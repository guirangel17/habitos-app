"""Todos os treinos de corrida do ciclo Pampulha (jul-dez/2026), com datas.

RECALIBRADO em 29/07/2026 pelo checkpoint "TESTE 5 km contrarrelógio": 5,03 km em
28:00 = 5:34/km, contra o 5:58/km submáximo que ancorava a tabela de 07/07. Os offsets
sobre o pace de 5 km foram preservados e só o ancoradouro mudou (-24 s/km) — mesmo
método e mesmos números do data.js do app, que é a referência que o usuário lê.

O que NÃO se move com o teste (e por isso ficou intacto): Z1/Z2/Z3 são governados por
FC (teto 152 no fácil) e a série do app confirma o Z2 real em 6:55; RP/RP_LARGADA vêm
da Meta A dos 18k (6:15-6:30), que a projeção nova (1h54 · 6:19) mantém válida.
"""
from garmin_api import treino_corrida, passo, repeticao, alvo_pace

Z2 = alvo_pace("7:15", "6:50")
Z3 = alvo_pace("6:45", "6:20")
RP = alvo_pace("6:30", "6:15")          # ritmo de prova
RP_LARGADA = alvo_pace("6:40", "6:30")  # primeiros km da prova (anti-ansiedade)
TEMPO = alvo_pace("5:56", "5:41")       # era 6:05-6:20 (pace de 5 km +7 a +22 s)
TEMPO_MOD = alvo_pace("6:06", "5:51")   # era 6:15-6:30 — deload, faixa própria +17 a +32
TEMPO_TAPER = alvo_pace("5:56", "5:46")  # era 6:10-6:20 — taper tem faixa própria (+12 a +22)
# PINADO de propósito: o checkpoint de 23/09 é ensaio de RITMO DE PROVA, não de limiar.
# Coincidia com a faixa antiga de TEMPO, então seguir a constante faria o relógio pedir
# 5:41-5:56 num dia que tem que ser 6:05-6:20 e travar a Meta A. Deriva de RP, não do teste.
TEMPO_CHECKPOINT = alvo_pace("6:20", "6:05")
TIRO_1K = alvo_pace("5:36", "5:21")     # era 5:45-6:00
TIRO_1K_F = alvo_pace("5:26", "5:16")   # era 5:40-5:50 (faixa forte, +/- 10 s mais rápida)
TIRO_15 = alvo_pace("5:41", "5:31")     # era 5:55-6:05
# NÃO recalibrado: só tem datas PASSADAS (15/07 e 22/07) e nenhuma futura — mexer aqui
# reescreveria o histórico do relógio sem benefício nenhum. A faixa nova de 400 m
# (5:11-5:26) está no data.js; se voltar a existir tiro de 400 m no plano, use ela.
TIRO_400 = alvo_pace("5:50", "5:35")
Z1 = alvo_pace("7:40", "7:10")

AQUECE = lambda: passo("warmup", "time", 900, Z2, "Aquecimento 15min + 4x100m progressivos")
DESAQ = lambda: passo("cooldown", "time", 600, Z1, "Desaquecimento trote leve")


def facil(nome, km, alvo=Z2, desc=None):
    return treino_corrida(nome, [passo("interval", "distance", km * 1000, alvo, desc)])


def facil_strides(nome, km):
    return treino_corrida(nome, [
        passo("interval", "distance", km * 1000, Z2, "Rodagem leve"),
        repeticao(4, [
            passo("interval", "distance", 100, None, "Stride: progressivo até ~90%"),
            passo("recovery", "time", 60, Z1, "Volta trotando"),
        ]),
    ])


def tiros(nome, n, dist_m, alvo, rec_s, desc_tiro):
    return treino_corrida(nome, [
        AQUECE(),
        repeticao(n, [
            passo("interval", "distance", dist_m, alvo, desc_tiro),
            passo("recovery", "time", rec_s, Z1, "Rec ATIVA: trote leve, nunca parado"),
        ]),
        DESAQ(),
    ])


def tempo_run(nome, km, alvo=TEMPO, desc="Contínuo, só frases curtas"):
    aquece10 = passo("warmup", "time", 600, Z2, "Aquecimento 10min + 4x100m progressivos")
    return treino_corrida(nome, [aquece10, passo("interval", "distance", km * 1000, alvo, desc), DESAQ()])


# v7.38 (06/11/2026): corre/anda 4:1 — o metodo da prova, com o objetivo so de completar dentro
# do corte de 2h30. Por TEMPO, nao distancia: o relogio apita a cada troca, e e isso que treina o
# habito. Ciclos ~ km x 7,4 min / 5 min (a ~7:26/km de media).
CORRE_4_1 = alvo_pace("7:20", "6:55")


def corre_anda(nome, ciclos, desc=None):
    return treino_corrida(nome, [
        repeticao(ciclos, [
            passo("interval", "time", 240, CORRE_4_1, "Correndo leve, passada curta"),
            passo("recovery", "time", 60, None, "Andando RAPIDO, braco ativo"),
        ]),
    ], desc)


def longao_blocos(nome, blocos, desc=None):
    """blocos = [(km, alvo, descricao), ...]"""
    return treino_corrida(
        nome, [passo("interval", "distance", km * 1000, alvo, d) for km, alvo, d in blocos], desc
    )


# ---------- catálogo (nome único -> builder) ----------

CATALOGO = {
    "Rodagem 5km leve": facil("Rodagem 5km leve", 5, Z2, "Cadência 165+ spm"),
    "Social Run 5km": facil("Social Run 5km", 5, Z2, "Regenerativo — FC até 152"),
    "Social Run 5km + strides": facil_strides("Social Run 5km + strides", 5),
    "Social Run 6km": facil("Social Run 6km", 6, Z2, "Regenerativo — FC até 152"),
    "Social Run 6km + strides": facil_strides("Social Run 6km + strides", 6),
    "Social Run 7km": facil("Social Run 7km", 7, Z2, "Regenerativo — FC até 152"),
    "Social Run 8km": facil("Social Run 8km", 8, Z2, "Regenerativo — FC até 152"),
    "Social Run 8km + strides": facil_strides("Social Run 8km + strides", 8),
    "Longao 10km Z2": facil("Longao 10km Z2", 10),
    "Longao 12km Z2": facil("Longao 12km Z2", 12),
    "Longao 10km DELOAD": facil("Longao 10km DELOAD", 10, Z2, "Semana de deload — academia: metade das séries"),
    "Longao 12km DELOAD": facil("Longao 12km DELOAD", 12, Z2, "Deload pós-tempo run"),
    "Tiros 6x400m": tiros("Tiros 6x400m", 6, 400, TIRO_400, 105, "Forte, não é sprint"),
    "TESTE 5km contrarrelogio": treino_corrida("TESTE 5km contrarrelogio", [
        AQUECE(),
        passo("interval", "distance", 5000, None, "5km MÁXIMOS bem distribuídos — pico de FC no final = FC máx real"),
        DESAQ(),
    ], "Árbitro dos paces do bloco seguinte. Não sair voando no km 1."),
    "Tiros 5x800m": tiros("Tiros 5x800m", 5, 800, TIRO_1K, 120, "Ritmo de 5km — 9/10 no último"),
    "Tiros 6x800m": tiros("Tiros 6x800m", 6, 800, TIRO_1K, 120, "Ritmo de 5km — 9/10 no último"),
    "Longao 12km final RP": longao_blocos("Longao 12km final RP",
        [(10, Z2, "Base confortável"), (2, RP, "Ritmo de prova")]),
    "Longao 13km final RP": longao_blocos("Longao 13km final RP",
        [(11, Z2, "Base confortável"), (2, RP, "Ritmo de prova")]),
    "Longao 14km final RP": longao_blocos("Longao 14km final RP",
        [(12, Z2, "Base confortável"), (2, RP, "Ritmo de prova")]),
    "Longao 14km final 3km RP": longao_blocos("Longao 14km final 3km RP",
        [(11, Z2, "Base confortável"), (3, RP, "Ritmo de prova")]),
    "Tempo Run 4km": tempo_run("Tempo Run 4km", 4),
    "Tempo Run 5km": tempo_run("Tempo Run 5km", 5),
    "Tempo Run 6km CHECKPOINT": tempo_run("Tempo Run 6km CHECKPOINT", 6, TEMPO_CHECKPOINT,
        "Teste de fogo: se sair confortável, alvo da prova = 6:15-6:25"),
    "Tempo Run 4km moderado": tempo_run("Tempo Run 4km moderado", 4, TEMPO_MOD, "Moderado — semana de deload"),

    # ---- Bloco de retorno da FASCITE PLANTAR (13/08/2026 — ver TODO v7.27) ----
    # Volume baixo e nenhum estímulo forte até 23/09. As zonas NÃO mudam: Z2 segue governado
    # por FC (teto 152) como no resto do catálogo — fascite muda quilometragem, não zona.
    "Retorno 5km facil": facil("Retorno 5km facil", 5, Z2, "1a corrida pós-fascite — run/walk 5:1 se incomodar"),
    "5km facil": facil("5km facil", 5, Z2, "Sem pace — cadência 170+"),
    "6km facil": facil("6km facil", 6, Z2, "Sem pace — cadência 170+"),
    "Longao 8km facil": facil("Longao 8km facil", 8, Z2, "Primeiro longo pós-fascite"),
    "Longao 10km facil": facil("Longao 10km facil", 10, Z2, "Ritmo constante, sem bloco final"),
    "Longao 12km": facil("Longao 12km", 12, Z2, "Ritmo constante, sem bloco final"),
    "Longao 14km constante": facil("Longao 14km constante", 14, Z2, "Ritmo o mais constante possível"),
    "Longao 15km cadencia": facil("Longao 15km cadencia", 15, Z2, "Passos curtos e rápidos — proteger a tíbia"),
    "Longao 14km cadencia": facil("Longao 14km cadencia", 14, Z2, "Passos curtos e rápidos — proteger a tíbia"),
    "Tempo Run 3km": tempo_run("Tempo Run 3km", 3, TEMPO_TAPER, "Primeiro estímulo forte pós-fascite"),
    "Tempo Run 5km CHECKPOINT": tempo_run("Tempo Run 5km CHECKPOINT", 5, TEMPO_CHECKPOINT,
        "Ensaio de RITMO DE PROVA, não de limiar — encurtado de 6 km (4a semana de volta)"),
    "Tempo Run 4km CHECKPOINT": tempo_run("Tempo Run 4km CHECKPOINT", 4, TEMPO_CHECKPOINT,
        "2a passada no RITMO DE PROVA - substituiu o contrarrelogio de 07/10 (ver TODO v7.32)"),
    "Longao 14km 5-5-4": longao_blocos("Longao 14km 5-5-4",
        [(5, Z2, "Entrada"), (5, Z3, "Bloco Z3"), (4, Z2, "Volta à calma")]),
    "Longao 15km 5-6-4": longao_blocos("Longao 15km 5-6-4",
        [(5, Z2, "Entrada"), (6, Z3, "Bloco Z3"), (4, Z2, "Volta à calma")]),
    "Longao 15km 4-7-4": longao_blocos("Longao 15km 4-7-4",
        [(4, Z2, "Entrada"), (7, Z3, "Bloco Z3"), (4, Z2, "Volta à calma")]),
    "Tiros 4x1km": tiros("Tiros 4x1km", 4, 1000, TIRO_1K, 150, "Rec: 1min caminhando + 1min30 trote"),
    "Tiros 5x1km forte": tiros("Tiros 5x1km forte", 5, 1000, TIRO_1K_F, 150, "Rec: 1min caminhando + 1min30 trote"),
    "Longao 15km constante": facil("Longao 15km constante", 15, Z2, "Ritmo o mais constante possível"),
    "Longao 16km cadencia": facil("Longao 16km cadencia", 16, Z2, "Passos curtos e rápidos — proteger a tíbia"),
    "Longao 16km progressivo": longao_blocos("Longao 16km progressivo",
        [(10, Z2, "Segura"), (4, Z3, "Aperta"), (2, RP, "Termina em ritmo de prova)")]),
    "Volta Completa 18km SIMULACAO": longao_blocos("Volta Completa 18km SIMULACAO",
        [(4, Z2, "Largada ensaiada: calmo, SEM olhar FC"),
         (8, Z2, "Percurso real — gel km 6 e 12 (pochete), água nos pontos dos postos"),
         (6, RP, "Últimos 6km em ritmo de prova — 'eu já fiz isso aqui'")],
        "Ensaio geral NO PERCURSO da Pampulha (~17,8km + trote = 18): café 3h antes, mesma roupa/tênis/horário da prova"),
    "Longao 15km 10+5RP": longao_blocos("Longao 15km 10+5RP",
        [(10, Z2, "Base"), (5, RP, "Travar o ritmo de prova")]),
    "Tiros 3x1500m": tiros("Tiros 3x1500m", 3, 1500, TIRO_15, 180, "Resiliência — rec 1min caminhando + 2min trote"),
    "Longao 14km Z2 taper": facil("Longao 14km Z2 taper", 14, Z2, "Início da redução"),
    "Tempo Run 5km taper": tempo_run("Tempo Run 5km taper", 5, TEMPO_TAPER, "Firme e controlado"),
    "Taper 12km c/ 5km RP": longao_blocos("Taper 12km c/ 5km RP",
        [(4, Z2, "Entrada"), (5, RP, "Ritmo de prova"), (3, Z2, "Solta")]),
    "Taper 10km c/ 3km RP": longao_blocos("Taper 10km c/ 3km RP",
        [(7, Z2, "Base"), (3, RP, "Ritmo de prova no final")]),
    "Rodagem 4km giro": facil("Rodagem 4km giro", 4, Z1, "Só giro articular"),
    "Ativacao pre-prova 3km": treino_corrida("Ativacao pre-prova 3km", [
        passo("interval", "distance", 3000, Z1, "Trote bem leve"),
        repeticao(3, [
            passo("interval", "distance", 50, None, "Aceleração curta"),
            passo("recovery", "time", 60, Z1, "Solta"),
        ]),
    ]),
    "Trote leve 4km": facil("Trote leve 4km", 4, Z1, "Tirar a ansiedade — pode caminhar"),
    # ---- Replanejamento de 06/11/2026: so completar (TODO v7.38) ----
    "Corre/anda 7km 4:1": corre_anda("Corre/anda 7km 4:1", 11,
        "Joelho: ate 3/10 de dor durante; manha seguinte nao pode piorar"),
    "Corre/anda 10km 4:1": corre_anda("Corre/anda 10km 4:1", 16, "Teste o gel no km 6, como na prova"),
    "Corre/anda 13km 4:1": corre_anda("Corre/anda 13km 4:1", 20,
        "ENSAIO GERAL: horario da largada, cafe 3h antes, gel km 6 e 12. Media ate ~7:40/km"),
    "Corre/anda 4km 4:1": corre_anda("Corre/anda 4km 4:1", 6,
        "TESTE fascite: so se o 1o passo da manha nao doeu. Manha seguinte nao pode piorar"),
    "Corre/anda 5km 4:1": corre_anda("Corre/anda 5km 4:1", 7, "Social em 4:1 - nao continuo (fascite)"),
    "Corre/anda 6km 4:1": corre_anda("Corre/anda 6km 4:1", 9, "Solto - ultimo treino com duracao"),
    "PROVA Pampulha 18km": longao_blocos("PROVA Pampulha 18km",
        [(4, RP_LARGADA, "SEM OLHAR FC — deixa todo mundo passar"),
         (6, RP, "Assenta no ritmo — FC vira guia (<=165)"),
         (8, RP, "Recolhe quem passou — libera progressivo")],
        "Meta A: 6:15-6:25/km (1h52-1h55). Café 3h antes, gel como treinado."),
}

# ---------- agenda (data -> nome do treino) ----------

AGENDA = [
    ("2026-07-08", "Rodagem 5km leve"),
    ("2026-07-09", "Social Run 5km"),
    ("2026-07-13", "Longao 10km Z2"),
    ("2026-07-15", "Tiros 6x400m"),
    ("2026-07-16", "Social Run 5km"),
    ("2026-07-20", "Longao 12km Z2"),
    ("2026-07-22", "Tiros 6x400m"),
    ("2026-07-23", "Social Run 5km"),
    ("2026-07-27", "Longao 12km Z2"),
    ("2026-07-29", "TESTE 5km contrarrelogio"),
    ("2026-07-30", "Social Run 5km"),
    ("2026-08-03", "Longao 12km final RP"),
    ("2026-08-05", "Tiros 5x800m"),
    ("2026-08-06", "Social Run 5km + strides"),
    ("2026-08-10", "Longao 13km final RP"),
    ("2026-08-12", "Tiros 5x800m"),
    ("2026-08-13", "Social Run 5km"),
    # Reestruturado em 13/08/2026 por fascite plantar (ver TODO v7.27). As datas de 17/08 a
    # 04/09 sao zero impacto (bike/piscina) e NAO tem treino no relogio -- ficam fora da lista.
    ("2026-09-07", "Retorno 5km facil"),
    ("2026-09-09", "5km facil"),
    ("2026-09-10", "Social Run 5km"),
    ("2026-09-14", "Longao 8km facil"),
    ("2026-09-16", "6km facil"),
    ("2026-09-17", "Social Run 5km"),
    # 16/09/2026: o longão de 8 km de 14/09 não aconteceu (ver TODO v7.29) -- os longões andam 1
    # semana (8 -> 10 -> 10 deload -> 12 -> 14 -> 16), sem mexer em 26/10, 02/11 nem na prova.
    ("2026-09-21", "Longao 8km facil"),
    ("2026-09-23", "Tempo Run 3km"),
    ("2026-09-24", "Social Run 6km"),
    ("2026-09-28", "Longao 8km facil"),
    ("2026-09-30", "Tempo Run 5km CHECKPOINT"),
    ("2026-10-01", "Social Run 6km"),
    ("2026-10-05", "Longao 10km DELOAD"),
    ("2026-10-07", "Tempo Run 4km CHECKPOINT"),
    ("2026-10-08", "Social Run 5km"),
    # 29/09/2026 (TODO v7.34): entraram 3 provas em outubro e o feriado de 12/10. O longao de
    # 12/10 foi para 14/10 (viagem 10-12, cansaco em 13) e o de 19/10 para 21/10 (dia seguinte
    # a prova de 10 km). Os dois tiros que ocupavam 14/10 e 21/10 SAEM -- as provas de 18/10
    # (10 km) e 24/10 (5 km) sao a qualidade dessas semanas. Provas nao entram nesta agenda
    # (mesma convencao da prova de 05/07): so treino com estrutura para o relogio.
    # 07/10/2026 (TODO v7.36): ortopedista mandou PARAR de correr ate a ressonancia, mantendo
    # so o social. Longoes, tiros e as duas provas de outubro saem do relogio. Zero impacto
    # (bike/natacao) nao vira treino estruturado, mesma convencao da janela da fascite.
    # O bloco de novembro so volta a ser agendado quando sair a liberacao medica.
    ("2026-10-15", "Social Run 5km"),
    ("2026-10-22", "Social Run 5km"),
    ("2026-10-29", "Social Run 5km"),
    ("2026-11-05", "Social Run 6km"),
    # 06/11/2026 (TODO v7.38): objetivo virou so COMPLETAR. Corre/anda 4:1 nas segundas, social de
    # quinta, bike na quarta (fora do relogio, como todo zero impacto). A prova NAO entra: ele vai
    # largar em corrida livre (alerta demais da ansiedade) -- o plano de prova mora so no app.
    ("2026-11-09", "Corre/anda 7km 4:1"),
    ("2026-11-12", "Social Run 5km"),
    ("2026-11-16", "Corre/anda 10km 4:1"),  # nao aconteceu (fascite) -- fica como historico
    # 17/11/2026 (TODO v7.40): fascite voltou nos dois pes. Sai o social de 19/11, entra o teste
    # de 4 km em 21/11 (sab), o 13 km de 23/11 vira o 10 km perdido e o social de 26/11 vira 4:1.
    ("2026-11-21", "Corre/anda 4km 4:1"),
    ("2026-11-23", "Corre/anda 10km 4:1"),
    ("2026-11-26", "Corre/anda 5km 4:1"),
    # 30/11/2026 (TODO v7.41): semana doente, nada desde 19/11. 30/11 vira teste de 4 km e a
    # ativacao de 02/12 da lugar ao social de quinta em 4:1 (checkpoint da prova).
    ("2026-12-01", "Corre/anda 4km 4:1"),  # era 30/11: sinusite, foi pra terca
    ("2026-12-03", "Corre/anda 5km 4:1"),
]
