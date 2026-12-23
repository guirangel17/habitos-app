"""Corrida 2027, jan-jul (plano de 23/12/2026; ver TODO v8.0 e o data.js).

Três corridas por semana: longão na SEGUNDA, quarta (fácil até fev, qualidade a partir de
março) e social na QUINTA (20:30, com o grupo). Regra que manda em tudo: nenhuma corrida mais
de 10% maior que a maior dos 30 dias anteriores (Frandsen et al., BJSM 2025).

Jan-fev não tem pace: o alvo é FC (até 152 = teto do Z2 canônico, FCmax 190).
Os paces de qualidade partem do 5 km de 29/07/2026 (28:00 = 5:34/km) como PLACEHOLDER.
O TESTE de 10/03/2027 recalibra: edite R5 abaixo e rode `criar_2027.py --atualizar`.
"""
from garmin_api import treino_corrida, passo, repeticao, alvo_pace


def alvo_fc(min_bpm, max_bpm):
    return {
        "targetType": {"workoutTargetTypeId": 4, "workoutTargetTypeKey": "heart.rate.zone"},
        "targetValueOne": min_bpm,
        "targetValueTwo": max_bpm,
    }


FACIL = alvo_fc(120, 152)
TROTE = alvo_fc(100, 140)

# Ritmo de 5 km (R5) = 5:34 até o teste de 10/03. Derivados (página do plano):
# tiros 800 m-1 km = R5 · limiar = R5 + 15-25 s · ritmo de 10 km = R5 + 10-15 s.
TIRO = alvo_pace("5:40", "5:28")
LIMIAR = alvo_pace("5:59", "5:49")
R10 = alvo_pace("5:49", "5:42")
FARTLEK = alvo_pace("6:00", "5:30")

AQUECE = lambda: passo("warmup", "time", 900, FACIL, "Aquecimento 15 min fácil + 4 acelerações curtas")
DESAQ = lambda: passo("cooldown", "time", 600, TROTE, "Desaquecimento trote leve")


def _km(x):
    return f"{x:g}".replace(".", ",")


def facil(nome, km, desc="Fácil: dá pra conversar. Cadência 165-170"):
    return treino_corrida(nome, [passo("interval", "distance", int(km * 1000), FACIL, desc)])


def facil_educativos(nome, km):
    return treino_corrida(nome, [
        passo("interval", "distance", int(km * 1000), FACIL, "Rodagem fácil, cadência 165-170"),
        repeticao(4, [
            passo("interval", "time", 20, None, "Educativo: acelera solto até ~90%, sem tiro"),
            passo("recovery", "time", 60, TROTE, "Volta andando/trotando"),
        ]),
    ])


def intervalado(nome, n, fim, valor, alvo, rec_s, desc):
    return treino_corrida(nome, [
        AQUECE(),
        repeticao(n, [
            passo("interval", fim, valor, alvo, desc),
            passo("recovery", "time", rec_s, TROTE, "Recuperação: trote leve, nunca parado"),
        ]),
        DESAQ(),
    ])


def teste(nome, km, desc):
    return treino_corrida(nome, [AQUECE(), passo("interval", "distance", km * 1000, None, desc), DESAQ()])


C = {}


def add(w):
    C[w["workoutName"]] = w
    return w["workoutName"]


def longao(km):
    return add(facil(f"27 Longão {_km(km)}km", km, "Longão fácil, FC até 152. Regra da dor no joelho: até 3/10"))


def quarta(km):
    return add(facil(f"27 Fácil {_km(km)}km", km))


def quarta_ed(km):
    return add(facil_educativos(f"27 Fácil {_km(km)}km + educativos", km))


def social(km):
    return add(facil(f"27 Social {_km(km)}km", km, "Social com o grupo: fácil. Se o grupo acelerar, deixa ir"))


def social_ed(km):
    return add(facil_educativos(f"27 Social {_km(km)}km + educativos", km))


FARTLEK_6 = add(intervalado("27 Fartlek 6x1min", 6, "time", 60, FARTLEK, 120, "1 min forte mas solto"))
TESTE_5 = add(teste("27 TESTE 5km", 5, "Contrarrelógio 5 km: km 1 controlado, aperta do km 3"))
TESTE_10 = add(teste("27 TESTE 10km", 10, "Contrarrelógio 10 km: 5 km no ritmo, 5 km livres"))
PROVA_10 = add(teste("27 PROVA 10km", 10, "Prova-alvo: abaixo de 57:00"))
LIM_3x8 = add(intervalado("27 Limiar 3x8min", 3, "time", 480, LIMIAR, 120, "Limiar: forte e controlado, frases curtas"))
LIM_4x6 = add(intervalado("27 Limiar 4x6min", 4, "time", 360, LIMIAR, 120, "Limiar: forte e controlado"))
LIM_3x10 = add(intervalado("27 Limiar 3x10min", 3, "time", 600, LIMIAR, 120, "Limiar: forte e controlado"))
T_6x800 = add(intervalado("27 Tiros 6x800m", 6, "distance", 800, TIRO, 120, "Ritmo de 5 km"))
T_5x1k = add(intervalado("27 Tiros 5x1km", 5, "distance", 1000, TIRO, 120, "Ritmo de 5 km"))
T_6x1k = add(intervalado("27 Tiros 6x1km", 6, "distance", 1000, TIRO, 120, "Ritmo de 5 km"))
T_4x1k_leve = add(intervalado("27 Tiros 4x1km leve", 4, "distance", 1000, LIMIAR, 120, "Descarga: só lembrar o ritmo"))
T_3x1k_leve = add(intervalado("27 Tiros 3x1km leve", 3, "distance", 1000, LIMIAR, 120, "Véspera de prova: só soltar"))
R10_3x2k = add(intervalado("27 Ritmo 10k 3x2km", 3, "distance", 2000, R10, 120, "Ritmo de 10 km"))
R10_4x1k = add(intervalado("27 Ritmo 10k 4x1km", 4, "distance", 1000, R10, 90, "Polimento: ritmo de 10 km"))
TEMPO_25 = add(treino_corrida("27 Tempo 25min ritmo 10k", [
    AQUECE(), passo("interval", "time", 1500, R10, "Contínuo no ritmo de 10 km"), DESAQ()]))

# (segunda da semana, longão, quarta, quinta). None = sem corrida. Espelha CORRIDAS no data.js.
SEMANAS = [
    ("2027-01-04", longao(4), quarta(4), social(5)),
    ("2027-01-11", longao(5.5), quarta(4.5), social(5)),
    ("2027-01-18", longao(6), quarta_ed(5), social(5)),
    ("2027-01-25", longao(6.5), quarta_ed(5), social(5)),
    ("2027-02-01", longao(7), quarta_ed(5), social(5)),
    ("2027-02-08", longao(5), quarta(4), social(4)),
    ("2027-02-15", longao(7.5), quarta_ed(5.5), social(5)),
    ("2027-02-22", longao(8), quarta_ed(6), social(5)),
    ("2027-03-01", longao(8.5), FARTLEK_6, social(5)),
    ("2027-03-08", longao(7), TESTE_5, social(5)),
    ("2027-03-15", longao(9), LIM_3x8, social_ed(5)),
    ("2027-03-22", longao(9.5), T_6x800, social(5)),
    ("2027-03-29", longao(10), LIM_4x6, social(6)),
    ("2027-04-05", longao(8), quarta_ed(5), social(5)),
    ("2027-04-12", longao(10.5), T_6x800, social(6)),
    ("2027-04-19", longao(11), LIM_3x10, social(6)),
    ("2027-04-26", longao(11.5), T_5x1k, social(6)),
    ("2027-05-03", longao(8), TESTE_10, social(5)),
    ("2027-05-10", longao(12), T_5x1k, social(6)),
    ("2027-05-17", longao(12), TEMPO_25, social(6)),
    ("2027-05-24", longao(12.5), T_6x1k, social_ed(5)),
    ("2027-05-31", longao(9), T_4x1k_leve, social(5)),
    ("2027-06-07", longao(13), R10_3x2k, social(6)),
    ("2027-06-14", longao(12), TESTE_5, social(6)),
    ("2027-06-21", longao(10), R10_4x1k, social(5)),
    ("2027-06-28", longao(8), T_3x1k_leve, None),
    ("2027-07-05", None, quarta(5), social(5)),
    ("2027-07-12", longao(10), quarta(6), social(5)),
    ("2027-07-19", longao(11), LIM_3x8, social(5)),
    ("2027-07-26", longao(12), T_6x800, social(6)),
]

CATALOGO_2027 = C


def _agenda():
    from datetime import date, timedelta
    ag = []
    for seg, l, q, s in SEMANAS:
        d = date.fromisoformat(seg)
        for off, nome in ((0, l), (2, q), (3, s)):
            if nome:
                ag.append(((d + timedelta(days=off)).isoformat(), nome))
    ag.append(("2027-07-03", PROVA_10))  # sábado
    return sorted(ag)


AGENDA_2027 = _agenda()
