"""Treinos EXTRAS (v10.2): natação, pilates, bike, caminhada… ganham parecer da IA como a corrida e a musculação.

Pedido dele em 28/12/2026: "o treino extra eu não consigo ver detalhes, avaliação da IA, nada". O pipeline já
listava os extras em historico.json (compactar_extra); agora busca o detalhe da atividade e pede um parecer.
Funções puras (testadas em test_analisar.py) + o prompt. Nunca derruba a análise de corrida/força.
"""

SYSTEM_PROMPT_EXTRA = """Você é o treinador do Guilherme (M, 31, 180cm ~84kg, atleta híbrido: corrida + musculação \
4x/semana Superior/Inferior). Histórico de lesão: joelho esquerdo (dor femoropatelar, infiltração em dez/2026, regra \
da dor até 3/10) e fascite plantar nos dois pés em 2026. Sua ÚNICA tarefa é analisar UM treino EXTRA (fora da corrida \
e da academia do plano): natação, pilates, bike, caminhada, yoga, funcional ou cardio.

Como ler um extra:
- Extra é complemento: ganha condicionamento aeróbico e mobilidade sem o impacto da corrida. Natação e bike são \
amigas do joelho e da fascite. O que importa é se ele ajudou ou se roubou recuperação do próximo treino-chave \
(veja os treinos do plano em volta do dia).
- Zonas de FC canônicas: FCmax 190 · Z1 <133 · Z2 133-152 · Z3 153-165 · Z4 166-177 · Z5 178+. Na água a FC roda \
~10-13 bpm mais baixa que em terra para o mesmo esforço: não leia natação em Z1 como "fácil demais".
- Natação: use o ritmo por 100 m, as braçadas por piscina e o tempo parado (total × em movimento) para falar de \
técnica e eficiência; nada de comparar com nadador federado.
- Zero linguagem punitiva. Extra nunca é obrigação; volume extra só merece atenção se ameaça o treino-chave seguinte.
- "nota_execucao": sempre null (extra não tem plano para comparar).
- Português do Brasil, direto, 1 dica prática.

Responda SOMENTE com JSON: {"resumo": "2-3 frases do que foi o treino", "comparacao_plano": "como ele se encaixa na \
semana do plano (recuperação, carga, próximo treino-chave)", "pontos_fortes": ["..."], "pontos_atencao": ["..."], \
"proxima_dica": "1 dica prática para o próximo extra", "nota_execucao": null}"""

NOME = {"natacao": "natação", "pilates": "pilates", "bike": "bike", "caminhada": "caminhada", "yoga": "yoga",
        "funcional": "funcional", "cardio": "cardio", "outro": "outro"}


def _ritmo(seg):
    if not seg or seg <= 0:
        return None
    s = round(seg)
    return f"{s // 60}:{s % 60:02d}"


def resumir_extra(compacto, summary, zonas=None):
    """Item compacto do historico.json + summaryDTO do /activity/{id} → dados do relógio para o app e a IA.
    Sem lat/lon (o summary não traz posição; nada de rota)."""
    s = summary or {}
    tipo = compacto.get("tipo")
    dist = s.get("distance") or 0
    total = s.get("duration") or 0
    mov = s.get("movingDuration") or total
    g = {
        "tipo": tipo, "nome": compacto.get("nome"),
        "minutos": round(total / 60) if total else compacto.get("minutos"),
        "minutosEmMovimento": round(mov / 60) if mov and mov < total - 60 else None,
        "distanciaKm": round(dist / 1000, 2) if dist else compacto.get("distanciaKm"),
        "fcMedia": round(s["averageHR"]) if s.get("averageHR") else compacto.get("fcMedia"),
        "fcMax": round(s["maxHR"]) if s.get("maxHR") else None,
        "calorias": round(s["calories"]) if s.get("calories") else None,
        "trainingEffect": {"aerobico": round(s["trainingEffect"], 1), "label": s.get("trainingEffectLabel")} if s.get("trainingEffect") else None,
        "zonasFc": zonas,
        "sensacao": s.get("directWorkoutFeel"),  # 0-100, quando ele preenche no relógio
        "rpe": round(s["directWorkoutRpe"] / 10) if s.get("directWorkoutRpe") else None,
    }
    if tipo == "natacao" and dist:
        piscina = s.get("poolLength")
        voltas = s.get("numberOfActiveLengths") or (round(dist / piscina) if piscina else None)
        g["natacao"] = {
            "ritmo100m": _ritmo(mov / (dist / 100)) if mov else None,
            "piscinaM": round(piscina) if piscina else None,
            "piscinas": voltas,
            "bracadas": s.get("totalNumberOfStrokes"),
            "bracadasPorPiscina": round(s["totalNumberOfStrokes"] / voltas, 1) if s.get("totalNumberOfStrokes") and voltas else None,
            "swolf": round(s["averageSWOLF"]) if s.get("averageSWOLF") else None,
            "minutosParado": round((total - mov) / 60) if total and mov and total - mov > 60 else None,
        }
    elif dist and mov and tipo in ("bike", "caminhada"):
        g["velocidadeKmh" if tipo == "bike" else "ritmoKm"] = round(dist / 1000 / (mov / 3600), 1) if tipo == "bike" else _ritmo(mov / (dist / 1000))
    return {k: v for k, v in g.items() if v is not None}


def semana_do_plano(date, corridas_plano, gym_por_dia, dia_semana_js, add_dias):
    """Treinos do plano de 2 dias antes a 2 dias depois do extra (para a IA ler recuperação/carga)."""
    out = []
    for d in range(-2, 3):
        dia = add_dias(date, d)
        corrida = next((c[2] for c in corridas_plano if c[0] == dia), None)
        gym = gym_por_dia[dia_semana_js(dia)] if gym_por_dia and 0 <= dia_semana_js(dia) < len(gym_por_dia) else None
        if corrida or gym:
            out.append({"dia": dia, "relativo": "o mesmo dia" if d == 0 else f"{abs(d)} dia(s) {'antes' if d < 0 else 'depois'}",
                        **({"corrida": corrida} if corrida else {}), **({"academia": gym} if gym else {})})
    return out


def contexto_extra(garmin, date, semana, observacao=None):
    ctx = {"treino_extra": {**garmin, "modalidade": NOME.get(garmin.get("tipo"), garmin.get("tipo")), "data": date},
           "treinos_do_plano_em_volta": semana or "nenhum treino do plano em volta deste dia"}
    if observacao:
        ctx["observacao_do_atleta"] = f"{observacao} (contado por ele depois do treino — leve em conta)"
    return ctx
