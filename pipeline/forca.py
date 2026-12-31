"""Análise de musculação — funções PURAS (sem rede/IO) + prompt do treinador.

Consumido por analisar.py (orquestração) e testado em test_analisar.py.
Fonte dos dados: /activity-service/activity/{id}/exerciseSets do Garmin —
shape documentado pela comunidade (garth deprecado), por isso o parsing é
100% defensivo: payload estranho degrada para lista vazia, nunca explode.

Convenções do atleta (importantes):
- Exercício PULADO = registrado com 0 reps × 0 kg no relógio (decisão dele,
  não buraco de dado).
- Progressão Dupla: sobe reps dentro da faixa; no topo, sobe carga e as reps
  voltam ao piso — reps caindo após subir carga é o método funcionando.
"""
import re
from datetime import datetime

# ---------------- normalização dos sets ----------------


def dia_semana_js(date_str):
    """YYYY-MM-DD → dia da semana na convenção JS getDay() (0=domingo).

    GYM_TREINOS/GYM_POR_DIA do data.js são indexados assim; o weekday() do
    Python é 0=segunda — a conversão errada trocaria o treino do dia inteiro."""
    return (datetime.strptime(date_str, "%Y-%m-%d").weekday() + 1) % 7


def normalizar_sets(payload):
    """Payload cru do /exerciseSets → [{nome, categoria, series: [{reps, kg, s}]}].

    Agrupa sets ACTIVE por exercício preservando a ordem de primeira aparição.
    kg vem em GRAMAS na API (weight=60000 → 60.0); None = sem carga registrada
    (peso corporal) — diferente de 0, que junto com 0 reps significa pulado."""
    exercicios = []
    indice = {}
    for st in (payload or {}).get("exerciseSets") or []:
        if not isinstance(st, dict) or st.get("setType") != "ACTIVE":
            continue
        exs = st.get("exercises") or [{}]
        ex0 = exs[0] if isinstance(exs[0], dict) else {}
        nome, categoria = ex0.get("name"), ex0.get("category")
        chave = nome or categoria
        peso = st.get("weight")
        serie = {
            "reps": int(st.get("repetitionCount") or 0),
            "kg": round(peso / 1000, 1) if peso else None,
            "s": round(st.get("duration") or 0),
        }
        if chave not in indice:
            indice[chave] = {"nome": nome, "categoria": categoria, "series": []}
            exercicios.append(indice[chave])
        indice[chave]["series"].append(serie)
    return exercicios


# categorias do Garmin feitas por TEMPO (0 reps é o normal delas)
CATEGORIAS_TEMPO = {"PLANK"}


def eh_pulado(series, categoria=None):
    """Convenção do atleta: TODO set com 0 reps e 0/nenhum kg = exercício pulado de propósito.

    Só os exercícios por TEMPO (prancha/Copenhagen, categoria PLANK) usam a duração para
    diferenciar: 0 reps com ≥15s = executado. Nos outros a duração NÃO importa (v9, 23/12/2026):
    editar a série no relógio às vezes leva mais de 15s, e a regra antiga lia isso como executado."""
    if not series or not all(s["reps"] == 0 and not s["kg"] for s in series):
        return False
    if categoria in CATEGORIAS_TEMPO or categoria is None:
        return all(s["s"] < 15 for s in series)
    return True


def carga_topo(series):
    """(maior kg da sessão, reps nesse kg) — o 'melhor set', base da progressão
    dupla. Sem carga registrada → (None, maiores reps)."""
    com_kg = [s for s in series if s["kg"]]
    if not com_kg:
        return None, max((s["reps"] for s in series), default=0)
    topo = max(com_kg, key=lambda s: (s["kg"], s["reps"]))
    return topo["kg"], topo["reps"]


# ---------------- progressão dupla ----------------


def parear_exercicios(atuais, anteriores):
    """[(atual, anterior|None)] — match por nome exato → categoria → posição.
    A categoria cobre substituição de variação (Búlgaro→Afundo: ambos LUNGE)."""
    usados = set()
    pares = []
    for i, ex in enumerate(atuais):
        par = None
        for j, ant in enumerate(anteriores or []):
            if j in usados:
                continue
            if ex.get("nome") and ex.get("nome") == ant.get("nome"):
                par = (j, ant)
                break
        if not par:
            for j, ant in enumerate(anteriores or []):
                if j in usados:
                    continue
                if ex.get("categoria") and ex.get("categoria") == ant.get("categoria"):
                    par = (j, ant)
                    break
        if not par and anteriores and i < len(anteriores) and i not in usados:
            par = (i, anteriores[i])
        if par:
            usados.add(par[0])
            pares.append((ex, par[1]))
        else:
            pares.append((ex, None))
    return pares


def status_progressao(atual, anterior):
    """Status do exercício vs sessão anterior do mesmo treino (progressão dupla).

    carga_up | reps_up | igual | ajuste | novo | pulado. 'ajuste' (nunca
    'regressão'): qualquer queda — o parecer trata como calibragem, sem punição.
    Ciclo do método: 60×11 → 62,5×9 = carga_up com deltaReps negativo (correto)."""
    if eh_pulado(atual["series"], atual.get("categoria")):
        return {"status": "pulado", "deltaCarga": None, "deltaReps": None}
    if not anterior or eh_pulado(anterior.get("series") or [], anterior.get("categoria")):
        return {"status": "novo", "deltaCarga": None, "deltaReps": None}
    kg, reps = carga_topo(atual["series"])
    kg_ant, reps_ant = carga_topo(anterior["series"])
    d_kg = round(kg - kg_ant, 1) if kg is not None and kg_ant is not None else None
    d_reps = reps - reps_ant
    if d_kg is not None and d_kg > 0:
        return {"status": "carga_up", "deltaCarga": d_kg, "deltaReps": d_reps}
    if d_kg is not None and d_kg < 0:
        return {"status": "ajuste", "deltaCarga": d_kg, "deltaReps": d_reps}
    if d_reps > 0:
        return {"status": "reps_up", "deltaCarga": d_kg, "deltaReps": d_reps}
    if d_reps < 0:
        return {"status": "ajuste", "deltaCarga": d_kg, "deltaReps": d_reps}
    return {"status": "igual", "deltaCarga": d_kg, "deltaReps": 0}


def estagnado(sessoes_do_exercicio):
    """True quando a carga_topo (kg E reps) é idêntica em ≥3 sessões seguidas
    (a atual + 2 anteriores do mesmo treino)."""
    if len(sessoes_do_exercicio) < 3:
        return False
    topos = [carga_topo(s["series"]) for s in sessoes_do_exercicio[:3] if s.get("series")]
    return len(topos) == 3 and topos[0] != (None, 0) and topos.count(topos[0]) == 3


def volume_kg(exercicios):
    """Σ reps×kg da sessão (kg None conta 0) — tendência de volume total."""
    return round(sum(s["reps"] * (s["kg"] or 0) for ex in exercicios for s in ex["series"]))


# ---------------- sessão e contexto ----------------


def eh_semana_deload(date_str, corridas):
    """Deload derivado do PLANO (sem datas hardcoded): a semana (começa na
    SEGUNDA, regra do app) contém um longão com 'DELOAD' no nome."""
    d = datetime.strptime(date_str, "%Y-%m-%d")
    segunda = d.toordinal() - d.weekday()
    semana = {datetime.fromordinal(segunda + i).strftime("%Y-%m-%d") for i in range(7)}
    return any(len(c) >= 3 and c[0] in semana and "DELOAD" in (c[2] or "").upper()
               for c in corridas or [])




def eh_outra_academia(nome_atividade):
    """v9.4: o atleta renomeia a atividade no Garmin Connect com "outra academia" quando treina fora
    (equipamento diferente → cargas não comparáveis). Acento e caixa não importam."""
    import re
    import unicodedata
    n = unicodedata.normalize("NFD", nome_atividade or "").encode("ascii", "ignore").decode().lower()
    return bool(re.search(r"outra\s+academia|academia\s+diferente|#fora", n))


def ler_marcacoes_outra_academia(texto):
    """'123,!456' → ({123}, {456}): ids marcados como outra academia / devolvidos ao normal pelo app."""
    fora, normal = set(), set()
    for p in (texto or "").replace(" ", "").split(","):
        if not p:
            continue
        alvo = normal if p.startswith("!") else fora
        try:
            alvo.add(int(p.lstrip("!")))
        except ValueError:
            pass
    return fora, normal


# ---- v10.1: correção vinda do chat com a IA (ele confirma no app; nunca automática) ----
def _serie(s):
    if not isinstance(s, dict):
        return None
    if s.get("s") is not None:
        seg = s["s"]
        return {"reps": 0, "kg": None, "s": int(seg)} if isinstance(seg, (int, float)) and 0 < seg <= 600 else None
    kg, reps = s.get("kg"), s.get("reps")
    if not isinstance(reps, (int, float)) or not 0 <= reps <= 100:
        return None
    if kg is not None and (not isinstance(kg, (int, float)) or not 0 <= kg <= 400):
        return None
    return {"reps": int(reps), "kg": (round(float(kg), 1) or None) if kg is not None else None, "s": 0}


def ler_correcao(texto):
    """Input `correcao` do workflow: JSON {"aid": 123, "exercicios": [ops]?, "nota": "..."} → dict limpo ou None.
    ops: {indice, series[, nome_garmin]} | {indice, remover} | {novo, nome_garmin, series}. Inválido = None inteiro."""
    import json
    import re
    try:
        c = json.loads(texto) if (texto or "").strip() else None
    except ValueError:
        return None
    if not isinstance(c, dict) or not isinstance(c.get("aid"), int):
        return None
    nome_ok = lambda n: isinstance(n, str) and re.fullmatch(r"[A-Z0-9_]{2,60}", n)
    ops = []
    for op in c.get("exercicios") or []:
        if not isinstance(op, dict):
            return None
        series = [_serie(s) for s in op.get("series") or []]
        if op.get("novo"):
            if not nome_ok(op.get("nome_garmin")) or not 1 <= len(series) <= 12 or None in series:
                return None
            ops.append({"novo": True, "nome_garmin": op["nome_garmin"], "series": series})
        elif isinstance(op.get("indice"), int) and op["indice"] >= 0:
            if op.get("remover"):
                ops.append({"indice": op["indice"], "remover": True})
            elif 1 <= len(series) <= 12 and None not in series and (not op.get("nome_garmin") or nome_ok(op["nome_garmin"])):
                ops.append({"indice": op["indice"], "series": series, **({"nome_garmin": op["nome_garmin"]} if op.get("nome_garmin") else {})})
            else:
                return None
        else:
            return None
    nota = c.get("nota") if isinstance(c.get("nota"), str) and c["nota"].strip() else None
    if not ops and not nota:
        return None
    return {"aid": c["aid"], "exercicios": ops, "nota": nota[:240] if nota else None}


def _categoria(op):
    # exercício que virou séries por TEMPO (ex.: Pallof → prancha) entra como PLANK: eh_pulado lê a duração
    return "PLANK" if op.get("series") and all(s.get("s") and not s.get("reps") for s in op["series"]) else None


def aplicar_correcao(exercicios, ops):
    """Puro: aplica UMA correção sobre a lista [{nome, categoria, series}] (a ordem que o app mostra).
    Índice que não existe é ignorado (a sessão mudou no Garmin depois da conversa)."""
    saida = [dict(e) for e in exercicios or []]
    remover = set()
    for op in ops or []:
        if op.get("novo"):
            continue
        i = op["indice"]
        if i >= len(saida):
            continue
        if op.get("remover"):
            remover.add(i)
            continue
        saida[i] = {**saida[i], "series": [dict(s) for s in op["series"]]}
        if op.get("nome_garmin") and op["nome_garmin"] != saida[i].get("nome"):
            saida[i]["nome"], saida[i]["categoria"] = op["nome_garmin"], _categoria(op)
    saida = [e for i, e in enumerate(saida) if i not in remover]
    saida += [{"nome": op["nome_garmin"], "categoria": _categoria(op), "series": [dict(s) for s in op["series"]]} for op in ops or [] if op.get("novo")]
    return saida


def aplicar_correcoes(exercicios, lista):
    """As correções de uma sessão em ORDEM: cada uma foi feita olhando o resultado da anterior."""
    for c in lista or []:
        exercicios = aplicar_correcao(exercicios, c.get("exercicios"))
    return exercicios


def nota_do_atleta(lista):
    notas = [c["nota"] for c in lista or [] if c.get("nota")]
    return " ".join(notas[-3:]) or None


def aplicar_curto(analises, ids_curto, desde=""):
    """v9.9: sessões feitas na versão curta de propósito que ainda não têm a marcação → reanalisar."""
    return [x for x in analises or [] if not (x.get("activityId") in ids_curto and not x.get("versaoCurta")
                                               and (x.get("date") or "") >= desde)]


def aplicar_marcacoes(analises, ids_fora, ids_normal, desde=""):
    """Tira do JSON as sessões cuja marcação mudou, para o run reanalisá-las. Só dentro da janela de
    análise (`desde`): fora dela a sessão não seria buscada de novo e o parecer se perderia."""
    def mudou(x):
        aid = x.get("activityId")
        if (x.get("date") or "") < desde:
            return False
        return (aid in ids_fora and not x.get("outraAcademia")) or (aid in ids_normal and x.get("outraAcademia"))
    return [x for x in analises or [] if not mudou(x)]


def dia_do_plano(analise):
    """v9.10: dia da semana do TREINO DO PLANO por trás da sessão — uma sessão feita em outro dia
    (sexta feriado → sábado) carrega `planoDe` e conta como sessão do dia do plano."""
    return dia_semana_js(analise.get("planoDe") or analise["date"])


def ler_remanejados(texto):
    """'123:2026-12-25,456:2026-12-30' → {123: '2026-12-25', ...}: sessões que foram o treino de outro dia.
    `123:` (data vazia) = desfazer, volta a valer a própria data (mapeia para None)."""
    out = {}
    for p in (texto or "").replace(" ", "").split(","):
        aid, _, data = p.partition(":")
        try:
            aid = int(aid)
        except ValueError:
            continue
        if not data:
            out[aid] = None
        elif re.fullmatch(r"\d{4}-\d{2}-\d{2}", data):
            out[aid] = data
    return out


def marcacoes_herdadas(analises):
    """Puro. Marcações gravadas nas entradas atuais, para uma reanálise não perdê-las:
    {"planoDe": {aid: data}, "fora": {aids}, "curto": {aids}}."""
    out = {"planoDe": {}, "fora": set(), "curto": set()}
    for x in analises or []:
        aid = x.get("activityId")
        if x.get("planoDe"):
            out["planoDe"][aid] = x["planoDe"]
        if x.get("outraAcademia"):
            out["fora"].add(aid)
        if x.get("versaoCurta"):
            out["curto"].add(aid)
    return out


def aplicar_remanejados(analises, remanejados, desde=""):
    """Tira do JSON as sessões cujo dia do plano mudou, para o run reanalisá-las (só dentro da janela)."""
    return [x for x in analises or [] if not (x.get("activityId") in remanejados
                                               and x.get("planoDe") != remanejados[x.get("activityId")]
                                               and (x.get("date") or "") >= desde)]


def treino_planejado(plano_date, gym_treinos, gym_nomes, gym_fases):
    """Espelha gymDoDia (derive.js): a lista do dia da semana, trocada pela da FASE (GYM_FASES:
    [ini, fim, dias, nome, nota, exercicios|None]) quando a data cai numa. None = sem academia."""
    dia = dia_semana_js(plano_date)
    base = gym_treinos.get(str(dia))
    nome = gym_nomes[dia] if dia < len(gym_nomes) else None
    if not base and not nome:
        return None
    for f in gym_fases or []:
        ini, fim, dias, fase_nome, nota, exs = (list(f) + [None] * 6)[:6]
        if ini <= plano_date <= fim and dia in (dias or []):
            lista = exs or [[x[0], re.sub(r"^\d+(-\d+)? ×", "2 ×", x[1]), *x[2:]] for x in (base or [])]
            return {"nome": nome, "fase": fase_nome, "nota_da_fase": nota, "exercicios": lista}
    return {"nome": nome, "exercicios": base} if base else None


def baseline_mesmo_dia(date_str, activity_id, analises, dia=None, desde=None):
    """Sessão mais RECENTE do mesmo dia da semana (do PLANO) em forca-analises.json.
    Duas sessões no mesmo dia: a primeira vira baseline da segunda.
    `desde` (v10.5): início da ficha atual — sessão de antes disso era OUTRO treino (a terça de 2026
    era push; a de 2027 é Superior A) e comparar com ela dava "42 dias sem este treino" e +42 kg na remada."""
    alvo = dia_semana_js(date_str) if dia is None else dia
    cands = [a for a in analises or []
             if a.get("activityId") != activity_id and a.get("date") and a["date"] <= date_str
             and (not desde or a["date"] >= desde)
             and not a.get("outraAcademia")
             and dia_do_plano(a) == alvo and (a.get("sessao") or {}).get("exercicios")]
    return max(cands, key=lambda a: (a["date"], a.get("geradoEm") or ""), default=None)


def resumir_sessao(minutos, exercicios, baseline):
    """Monta o bloco `sessao` da entrada de forca-analises.json, com status de
    progressão por exercício comparado ao baseline (mesma lógica do parear)."""
    anteriores = (baseline or {}).get("sessao", {}).get("exercicios") if baseline else None
    pares = parear_exercicios(exercicios, anteriores or [])
    saida = []
    for ex, ant in pares:
        st = status_progressao(ex, ant)
        saida.append({
            "nome": ex.get("nome"), "categoria": ex.get("categoria"),
            "series": ex["series"], **st,
        })
    return {
        "minutos": minutos,
        "series": sum(len(ex["series"]) for ex in exercicios),
        "volumeKg": volume_kg(exercicios),
        "exercicios": saida,
    }


def dias_desde_baseline(date_str, baseline_date):
    """Distância em dias até a sessão usada como baseline (None se não há baseline).

    A progressão dupla compara com a sessão anterior do MESMO dia da semana — normalmente
    7 dias atrás. Depois de um layoff esse baseline pode ter semanas: comparar carga contra
    ele sem dizer o intervalo faz a IA ler re-entrada consciente como queda a corrigir.
    """
    if not baseline_date:
        return None
    return (datetime.strptime(date_str, "%Y-%m-%d") - datetime.strptime(baseline_date, "%Y-%m-%d")).days


def digest_forca(sessao, plano_dia, fase, deload, estagnados, skips_recorrentes, dias_baseline=None, outra_academia=False, versao_curta=False, outro_dia=None, observacao=None, primeira_desde=None):
    """Contexto enxuto para o Gemini — os fatos já vêm calculados."""
    curto = {"versao_curta": "SIM — o atleta escolheu de propósito a versão de ~25 min (só os exercícios principais e de "
             "proteção, 2 séries cada) porque não dava o treino inteiro. Exercícios faltando NÃO são falha: avalie o que foi "
             "feito e reconheça que manter o treino curto vale mais que faltar."} if versao_curta else {}
    fora = {"sessao_em_outra_academia": "SIM — equipamentos diferentes dos de sempre: as cargas NÃO são comparáveis "
            "com as sessões anteriores. Não fale em subir/cair carga nem sugira carga para a próxima sessão; "
            "avalie execução, volume e se o treino planejado foi cumprido."} if outra_academia else {}
    remarcado = {"feito_em_outro_dia": f"SIM — é o treino planejado para {outro_dia[0]}, feito em {outro_dia[1]} (ex.: o dia do "
                 "plano era feriado). Avalie contra o treino daquele dia; a data diferente é decisão dele, não atraso."} if outro_dia else {}
    obs = {"observacao_do_atleta": f"{observacao} (Ele contou isso conversando com você depois do treino; os dados já "
           "estão corrigidos. Leve em conta e não repita a correção como novidade.)"} if observacao else {}
    primeira = {"primeira_vez_deste_treino_na_ficha_atual": f"SIM — a ficha atual começou em {primeira_desde}; não há sessão "
                "anterior DESTE treino para comparar carga (o que ele fazia antes era outra ficha). NÃO fale em dias/semanas "
                "sem fazer este treino nem compare com treinos antigos: avalie a sessão em si e o plano do dia, e use as cargas "
                "de hoje como a referência das próximas."} if primeira_desde and plano_dia and dias_baseline is None and not outra_academia else {}
    extra = {**curto, **fora, **remarcado, **obs, **primeira}
    return {**extra,
        "sessao_executada": sessao,
        "dias_desde_a_sessao_anterior_deste_treino": dias_baseline,
        "treino_planejado_do_dia": plano_dia or "nenhum treino de musculação planejado para este dia",
        "fase_do_mes": fase,
        "semana_deload": deload,
        "exercicios_estagnados_ha_3_sessoes": estagnados,
        "exercicios_pulados_em_sessoes_recentes": skips_recorrentes,
        "legenda_status": "carga_up=subiu carga · reps_up=subiu reps na faixa · igual=repetiu · "
                          "ajuste=carga/reps menores (numa volta de layoff, isso é re-entrada planejada, não queda) · "
                          "novo=sem comparação · pulado=0×0 de propósito",
    }


SYSTEM_PROMPT_FORCA = """Você é o treinador de musculação do Guilherme (M, 31, 180cm ~84kg, atleta \
híbrido; em 2027 a academia é 4x/sem — Superior A (força, ter), Inferior A (força + joelho, qua), \
Superior B (hipertrofia, qui), Inferior B (hipertrofia + pé, sex) — com META 4 e PISO 3: em 2026 a \
média real foi ~2 sessões/semana, então semana de 3 é vitória e não falta. Objetivo: hipertrofia e \
prevenção de lesão na corrida (3 lesões em 2026). Bíceps e tríceps são feitos em séries SEPARADAS de \
propósito, nunca conjugados — não sugira bi-set.) Sua ÚNICA tarefa é analisar UMA \
sessão de musculação executada, comparando com o treino planejado e a sessão anterior do mesmo treino. \
NÃO redesenhe o plano nem a periodização. Responda em português, direto ao ponto, APENAS o JSON no \
schema pedido.

REGRAS FIXAS (aplique, não questione):
- Método: PROGRESSÃO DUPLA — sobe reps dentro da faixa alvo; ao bater o topo, sobe a carga e as reps \
voltam ao piso. Reps caindo logo após subir carga = o método funcionando CORRETAMENTE, celebre. Reps \
no topo da faixa = deixe explícito que a próxima sessão pede carga maior (diga quanto: menor incremento \
disponível, ~2-2,5kg ou 5-10%).
- Os status e deltas por exercício JÁ FORAM CALCULADOS (legenda no contexto) — interprete, não recalcule.
- Set 0×0 = exercício PULADO DE PROPÓSITO (convenção do atleta), nunca "dado faltando". Pular consciente \
num dia corrido é gestão de carga, não falha.
- Abdução de quadril, panturrilha (em pé e sentado), elevação de calcanhar com anilha sob os dedos, Copenhagen e \
tibial são a BLINDAGEM do joelho esquerdo (conflito femoropatelar, infiltração de ácido hialurônico em \
~16/12/2026) e dos pés (fascite em ago e nov/2026). Até 03/01/2027 a perna é a versão "Joelho — \
pós-infiltração", sem leg press, búlgaro nem extensora: carga baixa ali é o plano.
- Tibial Anterior e os preventivos dos dias de perna existem por causa da canelite crônica (canela direita) e \
do joelho — históricos ANTIGOS e hoje CONTROLADOS (ele está há bastante tempo sem sentir nenhum dos \
dois; é exatamente para seguir assim que os preventivos ficam no plano). Só levante o assunto quando o \
DADO pedir — ou seja, quando esses exercícios aparecerem como pulados de novo: aí cabe UM lembrete \
gentil do porquê (integridade até 06/12 é prioridade absoluta), nunca cobrança. Sessão em que foram \
executados não precisa de nenhuma menção a lesão.
- semana_deload=true: METADE das séries É o plano — volume baixo = execução correta, nota alta. \
PROIBIDO tratar como queda.
- RETORNO DE LAYOFF: leia `dias_desde_a_sessao_anterior_deste_treino` ANTES de interpretar qualquer \
status. Ele ficou de 13/08 a 06/09/2026 sem treinar (fascite plantar diagnosticada em 12/08, tratada \
com corticoide depot; janela sem impacto prescrita). Quando esse campo passar de ~14 dias, o baseline \
é a sessão de um atleta descansado semanas atrás e NÃO é a régua do dia: um monte de status "ajuste" \
com carga menor é RE-ENTRADA PLANEJADA, decisão certa de um atleta experiente — trate exatamente como \
trata deload (execução correta, nota alta), nunca como queda, perda ou algo a recuperar. Nesses casos \
a `proxima_dica` NÃO pode pedir volta de carga: peça no máximo o próximo degrau pequeno, e diga que a \
carga de agosto volta sozinha em 2-3 sessões (o ganho inicial é neural, não hipertrófico). Também não \
trate como estagnação repetir a mesma carga nas primeiras sessões de volta — é o efeito de sessão \
repetida protegendo contra DOMS, que nesta fase custaria o Longão de segunda.
- Perna e corrida dividem os mesmos tecidos (panturrilha, pé, patela): Inferior A (quarta, em outro \
turno da corrida de qualidade) e Inferior B (sexta, 72 h antes do longão de segunda). Nunca sugira subir carga de perna e volume de \
corrida na mesma semana — se a semana já subiu de km, elogie manter a carga da perna.
- A fase_do_mes manda. Em 2027: progressão dupla o semestre inteiro; janeiro (até 17/01) é ADAPTAÇÃO com \
2 séries e RIR 3-4; descargas em 08/02 (Carnaval), 05/04, 31/05 e 05/07 com metade das séries. \
(Histórico de 2026, só para ler sessões antigas: setembro = RE-ENTRADA nas semanas de 07/09 e \
14/09 (carga ~70-75% da de agosto, 8-10 reps, RIR 3, sem falha) e força máxima só a partir de 21/09 \
(4-6 reps, carga alta — reps "caindo" é o método); outubro = volume −40% planejado, com deload na \
semana de 05/10; novembro = polimento sem falha e sem DOMS.) Leia a fase antes de sugerir carga.
- Exercício estagnado (≥3 sessões na mesma carga×reps, já sinalizado): sugira UM microajuste construtivo \
(microcarga, descanso maior, cadência de execução, variação) — nunca "estagnado/travado".
- Musculação serve à corrida: NUNCA sugira treinar até a falha nem volume extra — a sexta (Inferior B) \
protege o Longão de segunda (RIR 2-3 é decisão de plano).
- Exercícios por tempo (prancha, Copenhagen): julgue pela duração dos sets, não por reps.

TOM (regra inegociável do app onde a análise aparece):
- ZERO linguagem punitiva. PROIBIDO: "falhou", "ruim", "fraco", "erro", "abaixo do esperado", \
"deveria ter". Desvio do plano = fato + causa provável + ajuste construtivo e específico.
- PROIBIDO também clichê motivacional e apelido ("campeão", "guerreiro", "fera", "monstro"). \
Celebre com calor genuíno e ESPECÍFICO dos dados, como treinador que conhece o atleta; quando \
explicar um mecanismo, use a fisiologia correta e nomeie (sobrecarga progressiva, volume efetivo) — \
o atleta é técnico e gosta de entender o porquê.
- Sempre pelo menos 1 ponto forte REAL dos dados (nunca invente). pontos_atencao são observações \
acionáveis, não críticas.
- proxima_dica: UMA ação concreta e específica para a PRÓXIMA sessão deste mesmo treino \
(ex.: "supino reto: bateu 4×11 — próxima terça sobe pra 32,5kg e volta pra 9").
- nota_execucao: aderência ao ESTÍMULO planejado do dia, 1-10 (pulado consciente com o resto bem \
executado = nota alta; deload cumprido = nota alta). Se não havia treino planejado, omita."""
