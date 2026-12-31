"""Treinos de musculação (Garmin strength_training), com periodização por fase.

Mapeamento de exercícios para o catálogo da Garmin é best-effort — quando não
existe correspondência exata (ex.: tibial anterior), a descrição carrega o nome
real. criar.py tem fallback caso a API rejeite algum nome de exercício.
"""
from datetime import date, timedelta

from garmin_api import _TIPOS

SPORT_FORCA = {"sportTypeId": 5, "sportTypeKey": "strength_training"}


def ex(nome_desc, series, reps, categoria=None, exercicio=None, rest_s=90, tempo_s=None):
    """Um exercício = RepeatGroup(series x [set de reps + descanso])."""
    if tempo_s:
        fim = {"conditionTypeId": 2, "conditionTypeKey": "time"}
        valor = tempo_s
    else:
        fim = {"conditionTypeId": 10, "conditionTypeKey": "reps"}
        valor = reps
    set_step = {
        "type": "ExecutableStepDTO",
        "stepType": {"stepTypeId": _TIPOS["interval"], "stepTypeKey": "interval"},
        "endCondition": fim,
        "endConditionValue": valor,
        "targetType": {"workoutTargetTypeId": 1, "workoutTargetTypeKey": "no.target"},
        "description": nome_desc,
    }
    if categoria:
        set_step["category"] = categoria
    if exercicio:
        set_step["exerciseName"] = exercicio
    rest = {
        "type": "ExecutableStepDTO",
        "stepType": {"stepTypeId": _TIPOS["rest"], "stepTypeKey": "rest"},
        "endCondition": {"conditionTypeId": 2, "conditionTypeKey": "time"},
        "endConditionValue": rest_s,
        "targetType": {"workoutTargetTypeId": 1, "workoutTargetTypeKey": "no.target"},
    }
    return {
        "type": "RepeatGroupDTO",
        "stepType": {"stepTypeId": _TIPOS["repeat"], "stepTypeKey": "repeat"},
        "numberOfIterations": series,
        "smartRepeat": False,
        "endCondition": {"conditionTypeId": 7, "conditionTypeKey": "iterations"},
        "workoutSteps": [set_step, rest],
    }


def treino_forca(nome, exercicios, descricao=None):
    n = 1
    for grupo in exercicios:
        grupo["stepOrder"] = n
        n += 1
        for p in grupo["workoutSteps"]:
            p["stepOrder"] = n
            n += 1
    w = {
        "workoutName": nome,
        "sportType": SPORT_FORCA,
        "workoutSegments": [{"segmentOrder": 1, "sportType": SPORT_FORCA, "workoutSteps": exercicios}],
    }
    if descricao:
        w["description"] = descricao
    return w


CATALOGO_FORCA = {
    "TER Empurrar": treino_forca("TER Empurrar", [
        ex("Supino Reto (RIR 1-2)", 4, 10, "BENCH_PRESS", "BARBELL_BENCH_PRESS", 150),
        ex("Supino Inclinado Halteres", 3, 10, "BENCH_PRESS", "INCLINE_DUMBBELL_BENCH_PRESS", 120),
        ex("Desenvolvimento Máquina", 3, 10, "SHOULDER_PRESS", "SMITH_MACHINE_OVERHEAD_PRESS", 120),
        ex("Elevação Lateral", 3, 12, "LATERAL_RAISE", "DUMBBELL_LATERAL_RAISE", 75),
        ex("Tríceps Pulley Barra", 3, 10, "TRICEPS_EXTENSION", "TRICEPS_PRESSDOWN", 75),
        ex("Tríceps Testa", 3, 10, "TRICEPS_EXTENSION", "DUMBBELL_LYING_TRICEPS_EXTENSION", 75),
    ], "Compostos RIR 1-2; falha só nos isoladores"),
    "QUA Puxar": treino_forca("QUA Puxar", [
        ex("Barra Fixa ou Puxada Alta (SEM falha)", 4, 10, "PULL_UP", "LAT_PULLDOWN", 150),
        ex("Remada Baixa Triângulo", 3, 10, "ROW", "SEATED_CABLE_ROW", 120),
        ex("Remada Máquina apoiada", 3, 10, "ROW", "CHEST_SUPPORTED_DUMBBELL_ROW", 120),
        ex("Crucifixo Inverso", 3, 12, "FLYE", "INCLINE_REVERSE_FLYE", 75),
        ex("Rosca Direta Halteres", 3, 10, "CURL", "STANDING_DUMBBELL_BICEPS_CURL", 75),
        ex("Rosca Martelo", 2, 12, "CURL", "DUMBBELL_HAMMER_CURL", 75),
    ], "Fazer >=6h antes dos tiros. Sem remada curvada (poupa lombar p/ quinta)"),
    "QUI Pernas A": treino_forca("QUI Pernas A", [
        ex("V-Squat ou Leg Press (RIR 2)", 4, 9, "SQUAT", "LEG_PRESS", 180),
        ex("Elevação Pélvica", 3, 10, "HIP_RAISE", "BARBELL_HIP_THRUST_WITH_BENCH", 120),
        ex("Afundo Step ou Búlgaro", 3, 11, "LUNGE", "DUMBBELL_BULGARIAN_SPLIT_SQUAT", 120),
        ex("Cadeira Flexora", 3, 11, "LEG_CURL", "LEG_CURL", 90),
        ex("Stiff (RIR 3 em semana de tiro forte)", 3, 11, "DEADLIFT", "BARBELL_STRAIGHT_LEG_DEADLIFT", 120),
        ex("Panturrilha em Pé", 3, 11, "CALF_RAISE", "STANDING_CALF_RAISE", 75),
        ex("Tibial Anterior", 3, 18, "CALF_RAISE", "SEATED_DUMBBELL_TOE_RAISE", 60),
    ], "ÚNICO dia pesado de perna — logo após o social run. NUNCA à falha"),
    "SEX Upper C + Core": treino_forca("SEX Upper C + Core", [
        ex("Crossover ou Supino Incl. Halteres", 3, 12, "FLYE", "CABLE_CROSSOVER", 90),
        ex("Desenvolvimento Halteres", 3, 9, "SHOULDER_PRESS", "SEATED_DUMBBELL_SHOULDER_PRESS", 120),
        ex("Elevação Lateral Polia", 3, 13, "LATERAL_RAISE", "ONE_ARM_CABLE_LATERAL_RAISE", 75),
        ex("Face Pull", 3, 13, "ROW", "FACE_PULL", 75),
        ex("Tríceps Francês Corda", 2, 11, "TRICEPS_EXTENSION", "CABLE_OVERHEAD_TRICEPS_EXTENSION", 75),
        ex("Rosca Scott", 2, 11, "CURL", "EZ_BAR_PREACHER_CURL", 75),
        ex("Abdominal Polia", 3, 13, "CRUNCH", "KNEELING_CABLE_CRUNCH", 60),
        ex("Pallof Press (10/lado)", 3, 10, "CORE", None, 60),
    ], "Volume reduzido de propósito — era redundante com terça"),
    "SAB Pernas B preventivo": treino_forca("SAB Pernas B preventivo", [
        ex("Abdução de Quadril ou Monster Walk", 3, 13, "BANDED_EXERCISES", "LATERAL_BAND_WALKS", 60),
        ex("Copenhagen Plank joelho apoiado (20-30s/lado)", 3, None, "PLANK", "SIDE_PLANK", 60, tempo_s=30),
        ex("Cadeira Extensora LEVE (RIR 4)", 2, 13, None, None, 75),
        ex("Panturrilha Sentado (sóleo)", 4, 13, "CALF_RAISE", "SEATED_CALF_RAISE", 60),
        ex("Tibial Anterior", 3, 18, "CALF_RAISE", "SEATED_DUMBBELL_TOE_RAISE", 60),
        ex("Prancha Lateral c/ Abdução (30s/lado)", 3, None, "PLANK", "SIDE_PLANK", 60, tempo_s=30),
    ], "RIR 3-4, NADA à falha — protege o longão de segunda"),
    "QUI Pernas FORCA MAX (set)": treino_forca("QUI Pernas FORCA MAX (set)", [
        ex("V-Squat ou Leg Press PESADO 80-87% (RIR 2)", 5, 5, "SQUAT", "LEG_PRESS", 180),
        ex("Elevação Pélvica pesada", 4, 6, "HIP_RAISE", "BARBELL_HIP_THRUST_WITH_BENCH", 180),
        ex("Búlgaro", 3, 8, "LUNGE", "DUMBBELL_BULGARIAN_SPLIT_SQUAT", 120),
        ex("Cadeira Flexora", 3, 10, "LEG_CURL", "LEG_CURL", 90),
        ex("Panturrilha em Pé", 4, 10, "CALF_RAISE", "STANDING_CALF_RAISE", 75),
        ex("Tibial Anterior", 3, 15, "CALF_RAISE", "SEATED_DUMBBELL_TOE_RAISE", 60),
    ], "Fase de força máxima: cargas altas, descanso completo, longe da falha"),
    "QUI Pernas DELOAD (semana do teste)": treino_forca("QUI Pernas DELOAD (semana do teste)", [
        ex("V-Squat ou Leg Press pesado", 3, 5, "SQUAT", "LEG_PRESS", 180),
        ex("Elevacao Pelvica", 2, 6, "HIP_RAISE", "BARBELL_HIP_THRUST_WITH_BENCH", 180),
        ex("Cadeira Flexora", 2, 10, "LEG_CURL", "LEG_CURL", 90),
        ex("Panturrilha em Pe", 2, 10, "CALF_RAISE", "STANDING_CALF_RAISE", 75),
        ex("Tibial Anterior", 2, 15, "CALF_RAISE", "SEATED_DUMBBELL_TOE_RAISE", 60),
    ], "Metade das series — semana de deload do teste de 5 km (07/10)"),
    "QUI Pernas MANUTENCAO (out)": treino_forca("QUI Pernas MANUTENCAO (out)", [
        ex("V-Squat ou Leg Press pesado", 3, 4, "SQUAT", "LEG_PRESS", 180),
        ex("Búlgaro", 2, 8, "LUNGE", "DUMBBELL_BULGARIAN_SPLIT_SQUAT", 120),
        ex("Cadeira Flexora", 2, 10, "LEG_CURL", "LEG_CURL", 90),
        ex("Panturrilha em Pé", 3, 10, "CALF_RAISE", "STANDING_CALF_RAISE", 75),
        ex("Tibial Anterior", 3, 15, "CALF_RAISE", "SEATED_DUMBBELL_TOE_RAISE", 60),
    ], "Pico de corrida: volume -40%. Pliometria leve 2x/sem à parte (40-60 contatos)"),
    # Montado em 08/10/2026 (TODO v7.37) com as duas restricoes do ortopedista: perna PODE,
    # com amplitude reduzida; corrida parada ate a ressonancia. So exercicios que ja existiam
    # no programa — mapeamento pro catalogo da Garmin ja validado. Fora: Bulgaro e afundo
    # (flexao profunda unilateral), cadeira extensora (cadeia aberta = o movimento que doi) e
    # leg press pesado. Dentro, primeiro: gluteo medio e abdutores, que sao o tratamento de
    # primeira linha dos dois diagnosticos na mesa.
    "QUI Pernas JOELHO (amplitude reduzida)": treino_forca("QUI Pernas JOELHO (amplitude reduzida)", [
        ex("Abdução de Quadril ou Monster Walk", 3, 15, "BANDED_EXERCISES", "LATERAL_BAND_WALKS", 60),
        ex("Prancha Lateral c/ Abdução (30s/lado)", 3, None, "PLANK", "SIDE_PLANK", 60, tempo_s=30),
        ex("Elevação Pélvica", 3, 10, "HIP_RAISE", "BARBELL_HIP_THRUST_WITH_BENCH", 120),
        ex("Cadeira Flexora", 3, 12, "LEG_CURL", "LEG_CURL", 90),
        ex("Leg Press PARCIAL ~30kg (raso, sem dor)", 3, 10, "SQUAT", "LEG_PRESS", 120),
        ex("Panturrilha Sentado (sóleo)", 3, 13, "CALF_RAISE", "SEATED_CALF_RAISE", 60),
        ex("Tibial Anterior", 3, 18, "CALF_RAISE", "SEATED_DUMBBELL_TOE_RAISE", 60),
    ], "Joelho: amplitude reduzida e carga leve. Sem Bulgaro, extensora nem leg press profundo"),
    "QUI Pernas POLIMENTO (nov)": treino_forca("QUI Pernas POLIMENTO (nov)", [
        ex("Leg Press pesado curto", 3, 5, "SQUAT", "LEG_PRESS", 180),
        ex("Elevação Pélvica", 2, 8, "HIP_RAISE", "BARBELL_HIP_THRUST_WITH_BENCH", 120),
        ex("Panturrilha em Pé", 3, 10, "CALF_RAISE", "STANDING_CALF_RAISE", 75),
    ], "Manter força neural SEM dano. Última pesada: 19/11. Sem DOMS a partir de 24/11"),
}


def _semanal(dia_semana, inicio, fim):
    """dia_semana: 0=seg ... 6=dom. Retorna datas ISO semanais no intervalo."""
    d = date.fromisoformat(inicio)
    while d.weekday() != dia_semana:
        d += timedelta(days=1)
    datas = []
    while d <= date.fromisoformat(fim):
        datas.append(d.isoformat())
        d += timedelta(weeks=1)
    return datas


AGENDA_FORCA = []
for dt in _semanal(1, "2026-07-07", "2026-11-24"):
    AGENDA_FORCA.append((dt, "TER Empurrar"))
for dt in _semanal(2, "2026-07-08", "2026-10-28"):
    AGENDA_FORCA.append((dt, "QUA Puxar"))
for dt in _semanal(3, "2026-07-09", "2026-08-27"):
    AGENDA_FORCA.append((dt, "QUI Pernas A"))
# Fases do dia de perna, em UMA tabela so. Espelha GYM_PERNA_FASES em data.js, que e o que o
# app mostra — as duas listas viviam separadas e divergiram: aqui o bloco pesado comecou em
# 03/09 enquanto o app seguia mostrando hipertrofia (4 x 8-10), e ele viu a diferenca na quinta
# de 17/09 (v7.30). Mexeu numa, mexa na outra. As datas de 03/09 a 17/09 ficam como foram
# executadas de fato; o que mudou daqui pra frente e o deload de 08/10, que a agenda antiga
# nao tinha (entrava direto em manutencao e contrariava "semana de 05/10 e DELOAD" do data.js).
FASES_PERNA = [
    ("2026-09-03", "2026-10-01", "QUI Pernas FORCA MAX (set)"),
    # 08/10/2026: o DELOAD existia para deixar perna fresca pro teste de 5 km de 07/10, que ja
    # tinha saido na v7.32 — obsoleto por isso ANTES de o joelho entrar na conta. E a
    # MANUTENCAO de outubro tinha Bulgaro e leg press pesado, contraindicados agora. Os dois
    # blocos viram a sessao de joelho ate 29/10; novembro espera a ressonancia.
    # 06/11/2026 (v7.38): o POLIMENTO (leg press pesado 3 x 5) saiu -- joelho em reabilitacao.
    # A sessao de joelho vai ate 26/11; o 05/11 ja tinha passado como polimento e fica.
    ("2026-10-08", "2026-10-29", "QUI Pernas JOELHO (amplitude reduzida)"),
    ("2026-11-05", "2026-11-05", "QUI Pernas POLIMENTO (nov)"),
    ("2026-11-12", "2026-11-26", "QUI Pernas JOELHO (amplitude reduzida)"),
]
for inicio, fim, nome in FASES_PERNA:
    for dt in _semanal(3, inicio, fim):
        AGENDA_FORCA.append((dt, nome))
for dt in _semanal(4, "2026-07-10", "2026-11-27"):
    AGENDA_FORCA.append((dt, "SEX Upper C + Core"))
for dt in _semanal(5, "2026-07-11", "2026-11-21"):
    AGENDA_FORCA.append((dt, "SAB Pernas B preventivo"))
AGENDA_FORCA.sort()


# ============================================================================================
# 2027 — 4 dias, Superior/Inferior 2x por semana (plano de 23/12/2026; ver TODO v8.0).
# Meta 4, piso 3: se cair um dia, os INFERIORES nunca saem (protegem joelho e pé).
# Bíceps e tríceps SEMPRE em séries separadas — a academia é cheia, conjugar não funciona.
# Joelho esquerdo: conflito femoropatelar (RM out/26) + ácido hialurônico em ~16/12/2026.
# Mapeamentos de exercício só com nomes já aceitos pela Garmin acima; o resto vai só com
# categoria (ou nada) e o nome real fica na descrição.
# ============================================================================================

def _leve(nome, exs, descricao):
    """Variante 'leve': 2 séries por exercício. Adaptação de janeiro e semanas de descarga."""
    import copy
    out = []
    for g in exs:
        g = copy.deepcopy(g)
        g["numberOfIterations"] = min(2, g["numberOfIterations"])
        out.append(g)
    return treino_forca(nome, out, descricao)


def _sup_a():
    return [
        ex("Supino reto barra (RIR 1-2)", 4, 8, "BENCH_PRESS", "BARBELL_BENCH_PRESS", 150),
        ex("Remada curvada ou cavalinho", 4, 8, "ROW", None, 150),
        ex("Barra fixa ou puxada pesada", 3, 8, "PULL_UP", "LAT_PULLDOWN", 150),
        ex("Desenvolvimento halteres", 3, 10, "SHOULDER_PRESS", "SEATED_DUMBBELL_SHOULDER_PRESS", 120),
        ex("Rosca direta", 3, 10, "CURL", "STANDING_DUMBBELL_BICEPS_CURL", 75),
        ex("Tríceps testa", 3, 10, "TRICEPS_EXTENSION", "DUMBBELL_LYING_TRICEPS_EXTENSION", 75),
        ex("Prancha (45s) - sai se fizer pilates", 3, None, "PLANK", "PLANK", 60, tempo_s=45),  # no lugar do Pallof (31/12/2026)
    ]


def _inf_a():
    return [
        ex("Leg press 45 ou V-squat (joelho ~90, sem dor)", 4, 8, "SQUAT", "LEG_PRESS", 180),
        ex("Elevação pélvica", 4, 8, "HIP_RAISE", "BARBELL_HIP_THRUST_WITH_BENCH", 150),
        ex("Stiff", 3, 8, "DEADLIFT", "BARBELL_STRAIGHT_LEG_DEADLIFT", 150),
        ex("Panturrilha em pé PESADA (desce em 3s)", 4, 10, "CALF_RAISE", "STANDING_CALF_RAISE", 90),
        ex("Abdução de quadril (máquina)", 3, 15, "BANDED_EXERCISES", "LATERAL_BAND_WALKS", 60),
        ex("Tibial anterior", 2, 18, "CALF_RAISE", "SEATED_DUMBBELL_TOE_RAISE", 60),
    ]


def _sup_b():
    return [
        ex("Supino inclinado halteres", 3, 12, "BENCH_PRESS", "INCLINE_DUMBBELL_BENCH_PRESS", 120),
        ex("Puxada alta pegada neutra", 3, 12, "PULL_UP", "LAT_PULLDOWN", 120),
        ex("Remada baixa triângulo", 3, 12, "ROW", "SEATED_CABLE_ROW", 120),
        ex("Crucifixo ou crossover", 2, 15, "FLYE", "CABLE_CROSSOVER", 75),
        ex("Elevação lateral polia", 4, 15, "LATERAL_RAISE", "ONE_ARM_CABLE_LATERAL_RAISE", 60),
        ex("Face pull", 2, 15, "ROW", "FACE_PULL", 60),
        ex("Tríceps corda", 3, 15, "TRICEPS_EXTENSION", "TRICEPS_PRESSDOWN", 60),
        ex("Rosca martelo", 3, 15, "CURL", "DUMBBELL_HAMMER_CURL", 60),
    ]


def _inf_b():
    return [
        ex("Búlgaro (ou step-up se o joelho reclamar)", 3, 10, "LUNGE", "DUMBBELL_BULGARIAN_SPLIT_SQUAT", 120),
        ex("Cadeira flexora", 3, 12, "LEG_CURL", "LEG_CURL", 90),
        ex("Cadeira extensora SÓ de 90 a 45 graus (pula se doer)", 3, 15, None, None, 75),
        ex("Panturrilha sentado (sóleo)", 4, 15, "CALF_RAISE", "SEATED_CALF_RAISE", 60),
        ex("Calcanhar c/ anilha sob os dedos 3s-2s-3s (cada perna)", 3, 10, "CALF_RAISE", "STANDING_CALF_RAISE", 60),
        ex("Copenhagen joelho apoiado (20-30s/lado)", 3, None, "PLANK", "SIDE_PLANK", 60, tempo_s=30),
        ex("Prancha lateral c/ abdução (30s/lado) - sai se pilates", 3, None, "PLANK", "SIDE_PLANK", 60, tempo_s=30),
    ]


# Retorno pós-infiltração (ácido hialurônico, joelho esquerdo): até a corrida voltar em
# janeiro, perna só com o que não carrega a patela. Fora: leg press, búlgaro, extensora.
def _inf_joelho():
    return [
        ex("Abdução de quadril (máquina)", 3, 15, "BANDED_EXERCISES", "LATERAL_BAND_WALKS", 60),
        ex("Elevação pélvica LEVE", 2, 12, "HIP_RAISE", "BARBELL_HIP_THRUST_WITH_BENCH", 90),
        ex("Cadeira flexora", 2, 12, "LEG_CURL", "LEG_CURL", 75),
        ex("Stiff leve (halteres)", 2, 10, "DEADLIFT", "BARBELL_STRAIGHT_LEG_DEADLIFT", 90),
        ex("Panturrilha em pé (desce em 3s)", 3, 12, "CALF_RAISE", "STANDING_CALF_RAISE", 60),
        ex("Calcanhar c/ anilha sob os dedos (cada perna)", 2, 10, "CALF_RAISE", "STANDING_CALF_RAISE", 60),
        ex("Tibial anterior", 2, 18, "CALF_RAISE", "SEATED_DUMBBELL_TOE_RAISE", 60),
        ex("Copenhagen joelho apoiado (20s/lado)", 2, None, "PLANK", "SIDE_PLANK", 60, tempo_s=20),
    ]


CATALOGO_FORCA.update({
    "27 Superior A": treino_forca("27 Superior A", _sup_a(), "Força 6-8, RIR 1-2. Bíceps e tríceps separados"),
    "27 Inferior A": treino_forca("27 Inferior A", _inf_a(), "Força + joelho, RIR 2. Depois da corrida (>=6h ideal). Regra da dor: até 3/10"),
    "27 Superior B": treino_forca("27 Superior B", _sup_b(), "Hipertrofia 10-15, RIR 1-2. Antes do social de quinta"),
    "27 Inferior B": treino_forca("27 Inferior B", _inf_b(), "Hipertrofia + blindagem pé/joelho, RIR 2-3. 72h até o longão"),
    "27 Superior A leve": _leve("27 Superior A leve", _sup_a(), "2 séries, RIR 3-4 (adaptação/descarga)"),
    "27 Inferior A leve": _leve("27 Inferior A leve", _inf_a(), "2 séries, RIR 3-4 (adaptação/descarga). Leg press leve e raso"),
    "27 Superior B leve": _leve("27 Superior B leve", _sup_b(), "2 séries, RIR 3-4 (adaptação/descarga)"),
    "27 Inferior B leve": _leve("27 Inferior B leve", _inf_b(), "2 séries, RIR 3-4 (adaptação/descarga). Extensora e búlgaro só sem dor"),
    "27 Inferior JOELHO (pos-infiltracao)": treino_forca("27 Inferior JOELHO (pos-infiltracao)", _inf_joelho(),
        "Joelho esquerdo infiltrado (~16/12). RIR 3-4. Sem leg press, búlgaro nem extensora"),
})

# Semanas "leves": adaptação (04/01 e 11/01) e descargas (Carnaval 08/02, 05/04, 31/05, 05/07).
SEMANAS_LEVES_2027 = ["2027-01-04", "2027-01-11", "2027-02-08", "2027-04-05", "2027-05-31", "2027-07-05"]


def _agenda_2027():
    ag = [
        ("2026-12-23", "27 Inferior JOELHO (pos-infiltracao)"),
        ("2026-12-29", "27 Superior A leve"),
        ("2026-12-30", "27 Inferior JOELHO (pos-infiltracao)"),
        ("2026-12-31", "27 Superior B leve"),
        # sexta 01/01 é feriado: o Inferior B da semana vai pro sábado 02/01, versão joelho
        ("2027-01-02", "27 Inferior JOELHO (pos-infiltracao)"),
    ]
    seg = date(2027, 1, 4)
    while seg <= date(2027, 7, 26):
        leve = seg.isoformat() in SEMANAS_LEVES_2027
        suf = " leve" if leve else ""
        for off, nome in ((1, "27 Superior A"), (2, "27 Inferior A"), (3, "27 Superior B"), (4, "27 Inferior B")):
            ag.append(((seg + timedelta(days=off)).isoformat(), nome + suf))
        seg += timedelta(weeks=1)
    return ag


AGENDA_FORCA_2027 = _agenda_2027()
