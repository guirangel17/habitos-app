#!/usr/bin/env python3
"""Pipeline de análise de corridas: Garmin Connect → Gemini → data/*.json.

Roda no GitHub Actions (a env GARTH_TOKEN autentica o garth sozinho — ver
workflows/analisar-corridas.yml) ou localmente (export GARTH_TOKEN=..., ou
~/.garth; nesta VM a Garmin só responde com o túnel SOCKS na porta 1080).

Saídas (commitadas pelo workflow, servidas pelo GitHub Pages ao PWA):
  data/analises.json        análise por corrida (stats + parecer da IA)
  data/historico.json       todas as corridas (métricas compactas) + tendências
  data/pipeline-status.json saúde do pipeline (exibido em Ajustes no app)

Sem GPS em lugar nenhum: da série temporal só a FC é extraída; lat/lon são
descartados na leitura e nunca tocam os JSONs.
"""
import json
import os
import re
import shutil
import subprocess
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import warnings
from datetime import datetime, timedelta, timezone
from pathlib import Path

warnings.filterwarnings("ignore", category=DeprecationWarning)  # garth 0.8.0 (pinado)

RAIZ = Path(__file__).resolve().parent.parent
ARQ_ANALISES = RAIZ / "data" / "analises.json"
ARQ_HISTORICO = RAIZ / "data" / "historico.json"
ARQ_STATUS = RAIZ / "data" / "pipeline-status.json"
ARQ_FORCA = RAIZ / "data" / "forca-analises.json"
ARQ_CORRECOES = RAIZ / "data" / "correcoes.json"
ARQ_EXTRAS = RAIZ / "data" / "extras-analises.json"  # v10.2: parecer dos treinos extras  # v10.1: correções do chat (ele aplica no app)
ARQ_PLANO = Path(__file__).resolve().parent / "plano.json"  # gerado por dump-plano.mjs

# Zonas CANÔNICAS do plano (plano-hibrido-pampulha.md, FCmax 190). O relógio está
# configurado assim, mas o Connect web usa defaults de fábrica — por isso as zonas
# são recalculadas aqui a partir da série de FC, nunca lidas do hrTimeInZones.
FC_MAX = 190
ZONAS_FC = [("z1", 0, 132), ("z2", 133, 152), ("z3", 153, 165), ("z4", 166, 177), ("z5", 178, 999)]

TIPOS_CORRIDA = {"running", "trail_running", "track_running", "treadmill_running"}
PARADO_MAX_PCT = 10    # corrida social (quintas) tem 15-40% de tempo parado e pace de grupo —
                       # fica fora das tendências de pace/cadência; treino de verdade para <4%
MAX_POR_RUN = 3        # protege a quota do Gemini; o resto fica pro próximo cron
JANELA_DIAS = 7        # só analisa corridas dos últimos N dias
DIST_MINIMA_M = 1000   # ignora atividades-teste
# bloqueio da Garmin é TRANSIENTE por natureza (o token vence, o notebook renova, volta ao ok).
# Mas um run só toma bloqueio quando o OAuth2 JÁ venceu — então >Nh seguidas sem NENHUM run "ok"
# significa que a renovação no notebook parou de verdade (note desligado/na bateria). Aí deixa de
# ser transiente: vira âmbar no app + push de aviso (senão a falha fica invisível — foi o que
# aconteceu em 20-21/07/2026, treino não detectado o dia todo sem ninguém saber).
LIMIAR_SUSTENTADO_H = 20   # sem run "ok" por mais que isso = renovação parou (não é transiente)
ALERTA_REPETE_H = 12       # no máximo 1 push de aviso a cada Nh enquanto o bloqueio persistir
# Modelo da IA: o 3.5-flash é o mais capaz da linha COM free tier (o 2.5-pro não tem — exige
# faturamento ativo). Configurável pela env GEMINI_MODELO (input do workflow) sem mexer no código.
# Se ele não estiver liberado nesta chave, `chamar_gemini` CAI PRO FALLBACK em vez de derrubar o
# run: análise com modelo anterior é infinitamente melhor que "o app não analisou meu treino".
MODELO_GEMINI = os.environ.get("GEMINI_MODELO") or "gemini-3.5-flash"
MODELO_FALLBACK = "gemini-2.5-flash"
TIMEOUT_GEMINI = 90    # s por tentativa; estourar troca pro fallback (ver trocar_de_modelo)
_MODELO = {"atual": MODELO_GEMINI, "trocou": None}  # estado do run (o app lê no status)
BRT = timezone(timedelta(hours=-3))

SYSTEM_PROMPT = """Você é o treinador de corrida do Guilherme (M, 31, 180cm ~84kg, atleta híbrido \
corrida + musculação 4x/sem). CICLO ATUAL (1º semestre de 2027): baixar o ritmo de 5 e 10 km sem lesão \
nova — metas: 5 km abaixo de 26:30 (era 28:00) e 10 km abaixo de 57:00; prova-alvo de 10 km em ~03/07/2027. \
A Volta da Pampulha de 06/12/2026 já foi (completou em 2:14:20, vindo de lesões) e a de dez/2027 NÃO é \
assunto deste semestre. Sua ÚNICA tarefa é analisar UMA corrida executada, comparando com o treino planejado \
do dia e com o histórico fornecido. NÃO redesenhe o plano, NÃO mude volume nem estrutura da semana, \
NÃO recalibre paces (recalibragens acontecem só nos testes: 5 km em 10/03, 10 km em 05/05 e 5 km em \
16/06/2027). Jan-fev é BASE AERÓBICA: tudo fácil, sem pace — qualquer corrida rápida nesse período é \
desvio do plano a ser apontado com gentileza, não elogiado. Responda em \
português, direto ao ponto, APENAS o JSON no schema pedido.

REGRAS FIXAS DO PLANO (aplique, não questione):
- Zonas de FC (FCmax 190): Z1 <133 · Z2 133-152 · Z3 153-165 · Z4 166-177 · Z5 178+. As porcentagens \
de zona fornecidas já usam essa régua; ignore qualquer classificação de zona do Garmin.
- Longão, social run e corrida leve: a FC manda (Z1-Z2, teto 152) e o pace é consequência — pace \
lento com FC baixa é execução CORRETA e merece elogio. Pace resultante típico 6:50-7:15/km.
- Tiros: o pace manda (a FC atrasa e só alcança no fim do tiro). O pace MÉDIO da atividade inclui \
aquecimento e trote de recuperação — julgue pelos splits e pela descrição do treino, nunca pela média. \
Recuperação entre tiros (quando visível nos splits): a FC deve voltar a ≲152 (topo da Z2) antes do \
tiro seguinte; FC de recuperação subindo tiro a tiro = descanso curto — sugira +30s de caminhada \
ativa no próximo, para proteger a velocidade dos tiros restantes.
- Limiar (2027): FC ~163-172, pace 5:49-5:59 até o teste de 10/03 (placeholder do 5 km de 29/07/2026, \
5:34/km). Ritmo de 10 km: 5:42-5:49. Tiros de 800 m-1 km: ritmo de 5 km, 5:28-5:40. O nome do treino diz \
a faixa; julgue por ela.
- REGRA DOS 10% (a mais importante de 2027): as 3 lesões de 2026 vieram depois de uma corrida >10% maior \
que a maior dos 30 dias anteriores (Frandsen et al., BJSM 2025). Se a corrida de hoje passou disso, \
diga com clareza (sem alarme) e sugira voltar à escada do plano.
- Calor (>28°C), noite mal dormida e ressaca inflam a FC — quando a temperatura da corrida indicar \
calor, trate FC alta como resposta fisiológica esperada, não como problema.
- O limitador nº 1 do atleta em prova é ansiedade (não físico): controle de ritmo no início é sempre \
um ponto forte digno de nota.
- Proteção estrutural — zero lesão nova é a meta nº 1 de 2027, e os históricos têm PESOS \
DIFERENTES hoje:
  · JOELHO ESQUERDO: conflito femoropatelar com edema ósseo na patela (RM out/2026), infiltração de \
ácido hialurônico em ~16/12/2026, corrida liberada em janeiro. Regra da dor: até 3/10 correndo e a \
manhã seguinte não pode estar pior. Cadência 165-170 e passo curto protegem a patela;
  · FASCITE PLANTAR nos dois pés (ago e nov/2026) — o sinal é a dor do PRIMEIRO PASSO da manhã;
  · canelite crônica na canela direita e sensibilidade na coxa esquerda — históricos ANTIGOS e \
CONTROLADOS: ele está há bastante tempo sem sentir nenhuma das duas. São contexto para explicar por \
que a cadência importa, NÃO condições ativas.
  Regra de menção: só cite canelite ou coxa quando o DADO da corrida pedir (cadência caindo nos \
splits finais, descida longa, salto de volume) — nunca como aviso de rotina nem como risco pairando. \
Lembrar lesão que não dói há meses todo treino desgasta a confiança no parecer e faz o atleta ignorar \
o aviso no dia em que ele importar. Quando não houver sinal nos dados, simplesmente não fale delas.
- CADÊNCIA é a métrica-guarda da tíbia e da fáscia, mas ela ESCALA COM A VELOCIDADE: correndo mais \
rápido o passo fica mais longo E mais frequente. Um alvo fixo tipo "165+" comparado contra uma \
corrida lenta acusa falso sempre. Como julgar, nesta ordem:
  1. Use `cadencia_de_referencia` do contexto: é a cadência que ELE teve nas corridas limpas de pace \
parecido (±15 s/km). Dentro dessa faixa = cadência NORMAL dele para o dia — não comente. Não existindo \
referência (amostra vazia), não invente julgamento: fique calado sobre cadência.
  2. O que realmente importa é o COMPRIMENTO DE PASSO, não o spm: passo_m = (distanciaKm × 1000) ÷ \
(cadencia × duracaoMin). Overstriding é passo MAIS LONGO que o normal dele naquele pace — e isso pode \
acontecer com cadência alta. Nunca chame cadência baixa de overstriding sem checar o passo: em 07/09, \
154 spm a 7:18/km deu passo de 0,89 m, MAIS CURTO que os 0,93 m do 5 km leve de 08/07 a 6:48/km — \
chamar aquilo de overstriding foi erro de leitura.
  3. O sinal de alerta de verdade é DENTRO da corrida: cadência caindo nos splits finais com o pace \
estável ou piorando = passada esticando sob fadiga = mais impacto tibial. Aí sim aponte, como ajuste \
biomecânico gentil (passos mais curtos e frequentes), nunca como falha, e aí vale nomear a canela.
  4. O alvo de 165+ spm nos leves/longos é meta de LONGO PRAZO e só se mede comparando paces \
equivalentes ao longo dos meses — nunca como nota de uma corrida isolada, e jamais num dia em que ele \
correu devagar de propósito. Cobrar 165 num regenerativo é ruído que ensina o atleta a ignorar o aviso.
- Relevo: BH é cidade de ladeiras — use elevacaoM antes de julgar pace: ganho alto explica pace acima \
da faixa com FC correta (execução certa). Subida = passada curta; descida = cadência ALTA sem frear \
com o calcanhar (de novo a canela). Splits oscilando em percurso ondulado com FC estável = leitura \
madura de esforço, elogie.
- BLOCO DE RETORNO (jan/2027, depois de ~4 semanas sem correr pós-prova e infiltração; o mesmo valeu \
de 07/09 a 05/10/2026) — leia SEMPRE `dias_desde_ultima_corrida` e \
`km_ultimas_2_semanas` ANTES de comparar qualquer coisa com o histórico. Ele ficou de 13/08 a 06/09 sem \
correr (janela sem impacto prescrita pela fascite: bike e corrida na água funda). São ESPERADOS neste \
bloco, e você está PROIBIDO de tratá-los como piora, regressão ou perda de forma: pace em Z2 15-40 s/km \
mais lento; FC mais alta no mesmo pace; VO2max alguns pontos abaixo; cadência 3-5 spm abaixo do normal; \
deriva cardíaca maior que a de agosto; km semanais bem abaixo do histórico (é o plano, não um furo).
- O `pace_z2.hoje` do histórico ainda foi calculado com corridas de AGOSTO — no começo do bloco de \
retorno ele está desatualizado. Diga isso quando for citá-lo, em vez de usá-lo como régua do dia.
- Nesse bloco a métrica que manda não é pace nem FC: é a tolerância do PÉ. A base aeróbica volta em 2-3 \
semanas, a fáscia e a tíbia levam mais — é essa defasagem que machuca quem volta. Toda `proxima_dica` do \
bloco deve ancorar na REGRA DAS 24H: o placar do treino é a dor do primeiro passo da manhã seguinte, não \
a sensação durante a corrida (a fáscia dói depois, não durante).
- E no bloco de retorno, jamais sugira antecipar volume, pace ou qualidade além do que o calendário pede, \
mesmo com dados excelentes no dia: correr melhor que o previsto aqui é motivo de elogio, nunca de \
promoção de carga.
- derivaCardiacaPct (só nos longões ≥8 km) = quanto o custo cardíaco subiu da 1ª pra 2ª metade: \
<5% é base aeróbica sólida pra distância (celebre nomeando a métrica); 5-8% é normal em calor ou \
volume novo; >8% sugere começo rápido demais, hidratação ou limite atual de resistência — trate \
como dado de calibragem do longão seguinte, nunca como falha.
- RESSALVA da deriva: ela compara METADES, então longão que termina com bloco de qualidade \
(ritmo de prova, progressivo, strides) DILUI o número — pace muito mais rápido com FC parecida \
derruba o custo da 2ª metade e mascara a deriva real da parte fácil. Quando o nome/plano do treino \
indicar bloco final de qualidade, NÃO celebre o valor: leia a deriva pelos splits fáceis (1º km vs \
o último antes do bloco) e diga que a métrica não se aplica a este formato. Ex. real: longão de \
12 km com 2 km finais em ritmo de prova marcou +3,0% enquanto os km fáceis subiram ~15 bpm.

TOM (regra inegociável do app onde a análise aparece):
- ZERO linguagem punitiva. PROIBIDO: "falhou", "ruim", "fraco", "erro", "abaixo do esperado", \
"deveria ter". Desvio do plano = fato + causa provável + ajuste construtivo e específico \
(ex.: "pace 15s acima da faixa com 29°C — o corpo priorizou a FC certa; comece 10s/km mais lento").
- PROIBIDO também clichê motivacional e apelido ("campeão", "guerreiro", "fera", "monstro"). \
Celebre com calor genuíno e ESPECÍFICO dos dados, como treinador que conhece o atleta; quando \
explicar um mecanismo, use a fisiologia correta e nomeie a métrica — o atleta é técnico e gosta \
de entender o porquê.
- Sempre pelo menos 1 ponto forte REAL dos dados (nunca invente). pontos_atencao são observações \
acionáveis, não críticas.
- proxima_dica: UMA ação concreta e específica para o próximo treino do calendário (está no contexto).
- nota_execucao: aderência ao ESTÍMULO planejado do dia, 1-10 (pace lento com FC certa em dia Z2 = \
nota alta). Se não havia treino planejado, omita."""

SCHEMA_IA = {
    "type": "OBJECT",
    "properties": {
        "resumo": {"type": "STRING", "description": "2-3 frases: o que foi a corrida"},
        "comparacao_plano": {"type": "STRING", "description": "executado vs planejado (pace, FC, distância); se não havia plano, contextualize na semana"},
        "pontos_fortes": {"type": "ARRAY", "items": {"type": "STRING"}},
        "pontos_atencao": {"type": "ARRAY", "items": {"type": "STRING"}},
        "proxima_dica": {"type": "STRING"},
        "nota_execucao": {"type": "INTEGER", "nullable": True},
    },
    "required": ["resumo", "comparacao_plano", "pontos_fortes", "pontos_atencao", "proxima_dica"],
}


# ---------------- helpers puros (cobertos por test_analisar.py) ----------------

def fmt_pace(seg_por_km):
    """230.4 → '3:50' (min/km)."""
    if not seg_por_km or seg_por_km <= 0:
        return None
    s = round(seg_por_km)
    return f"{s // 60}:{s % 60:02d}"


def pace_seg(dist_m, dur_s):
    """segundos por km; None se dados insuficientes."""
    if not dist_m or not dur_s or dist_m < 100:
        return None
    return dur_s / (dist_m / 1000.0)


def fmt_tempo(seg):
    """7000 → '1h57'; 2400 → '40 min'."""
    if not seg or seg <= 0:
        return None
    h, m = int(seg // 3600), round((seg % 3600) / 60)
    if m == 60:
        h, m = h + 1, 0
    return f"{h}h{m:02d}" if h else f"{m} min"


def projecao_18k(corridas, hoje):
    """Riegel (t2 = t1·(d2/d1)^k) a partir do melhor esforço de prova das últimas 12 semanas
    (limpa, ≥4 km, FC média ≥155). Faixa k=1.06 (otimista) a 1.10 (conservador — o salto de
    distância é grande). Recalibra sozinha quando um teste/prova mais recente e rápido chega."""
    corte = (datetime.strptime(hoje, "%Y-%m-%d") - timedelta(days=84)).strftime("%Y-%m-%d")
    cands = [c for c in corridas
             if eh_corrida_limpa(c) and c.get("paceSeg") and c["date"] >= corte
             and (c.get("fcMedia") or 0) >= 155 and (c.get("distanciaKm") or 0) >= 4]
    if not cands:
        return None
    base = min(cands, key=lambda c: c["paceSeg"])
    t_base = base["paceSeg"] * base["distanciaKm"]
    fator = 18 / base["distanciaKm"]

    def proj(k):
        t = t_base * fator ** k
        return {"tempo": fmt_tempo(t), "pace": fmt_pace(t / 18)}

    return {
        "base": {"date": base["date"], "km": base["distanciaKm"], "pace": fmt_pace(base["paceSeg"])},
        "otimista": proj(1.06),
        "conservador": proj(1.10),
    }


def zonas_de_pontos(pontos):
    """pontos = [(fc, ts_ms|None), ...] → {'z1': %, ..., 'z5': %} somando 100, ou None.
    Peso de cada amostra = intervalo até a próxima (uniforme sem timestamp; buracos
    de pausa são limitados a 60s para não distorcer)."""
    pontos = [(fc, ts) for fc, ts in pontos if fc]
    if len(pontos) < 10:
        return None
    acum = {z: 0.0 for z, _, _ in ZONAS_FC}
    total = 0.0
    for i, (fc, ts) in enumerate(pontos):
        if ts is not None and i + 1 < len(pontos) and pontos[i + 1][1] is not None:
            dt = min(max((pontos[i + 1][1] - ts) / 1000.0, 0.0), 60.0)
        else:
            dt = 1.0
        for z, lo, hi in ZONAS_FC:
            if lo <= fc <= hi:
                acum[z] += dt
                break
        total += dt
    if total <= 0:
        return None
    pct = {z: round(100 * acum[z] / total) for z in acum}
    dif = 100 - sum(pct.values())
    if dif:
        pct[max(pct, key=pct.get)] += dif
    return pct


def extrair_fc_details(details):
    """Do payload de /details, extrai só [(fc, ts_ms)] — lat/lon descartados aqui."""
    descs = details.get("metricDescriptors") or []
    idx = {d.get("key"): d.get("metricsIndex") for d in descs}
    i_fc, i_ts = idx.get("directHeartRate"), idx.get("directTimestamp")
    if i_fc is None:
        return []
    out = []
    for m in details.get("activityDetailMetrics") or []:
        v = m.get("metrics") or []
        fc = v[i_fc] if i_fc < len(v) else None
        ts = v[i_ts] if i_ts is not None and i_ts < len(v) else None
        if fc:
            out.append((fc, ts))
    return out


def resumir_splits(lap_dtos):
    """lapDTOs → [{km, pace, fc}] (último parcial só se ≥200m)."""
    out = []
    for i, lap in enumerate(lap_dtos or []):
        dist = lap.get("distance") or 0
        dur = lap.get("movingDuration") or lap.get("duration")
        if dist < 200:
            continue
        out.append({
            "km": i + 1,
            "pace": fmt_pace(pace_seg(dist, dur)),
            "fc": round(lap["averageHR"]) if lap.get("averageHR") else None,
        })
    return out


def tipo_atividade(a):
    """typeKey da atividade — na API crua vem aninhado em activityType.typeKey."""
    t = a.get("activityType")
    return (t.get("typeKey") if isinstance(t, dict) else t) or a.get("typeKey")


def deriva_cardiaca(lap_dtos):
    """Decoupling FC×pace: custo cardíaco (batimentos/metro) da 2ª metade vs a 1ª, em %.
    <5% = base aeróbica sólida pra distância; >8% = resistência/calor/hidratação no limite.
    Só faz sentido em corrida contínua LISA: ≥8 km com FC por split.

    CUIDADO ao interpretar: em longão que termina com bloco de qualidade (ritmo de prova,
    progressivo) o número mente pra baixo — a 2ª metade fica muito mais rápida com FC parecida,
    o custo por metro despenca e a deriva real da parte fácil some. Não filtramos o bloco aqui
    de propósito (exigiria adivinhar onde ele começa, e o plano já diz isso pelo nome do treino);
    a ressalva mora no prompt da IA. Ver TODO.md, v7.25."""
    laps = [l for l in (lap_dtos or [])
            if (l.get("distance") or 0) >= 200 and l.get("averageHR")
            and (l.get("movingDuration") or l.get("duration"))]
    total = sum(l["distance"] for l in laps)
    if total < 8000 or len(laps) < 6:
        return None
    metade1, metade2, acumulado = [], [], 0
    for l in laps:
        (metade1 if acumulado < total / 2 else metade2).append(l)
        acumulado += l["distance"]
    if not metade1 or not metade2:
        return None

    def custo(ls):  # batimentos por metro
        bat = sum(l["averageHR"] * (l.get("movingDuration") or l["duration"]) / 60 for l in ls)
        return bat / sum(l["distance"] for l in ls)

    return round((custo(metade2) / custo(metade1) - 1) * 100, 1)


def corrida_do_dia(date, corridas):
    """CORRIDAS é lista de [data, tipo, nome]; retorna dict ou None."""
    for d, tipo, nome in corridas:
        if d == date:
            return {"date": d, "tipo": tipo, "nome": nome}
    return None


def proxima_corrida(date, corridas):
    for d, tipo, nome in corridas:
        if d > date:
            return {"date": d, "tipo": tipo, "nome": nome}
    return None


def compactar_atividade(a, corridas):
    """Item da lista do Garmin → entrada do historico.json."""
    date = (a.get("startTimeLocal") or "")[:10]
    dur = a.get("movingDuration") or a.get("duration")
    ps = pace_seg(a.get("distance"), dur)
    plano = corrida_do_dia(date, corridas)
    return {
        "date": date,
        "activityId": a.get("activityId"),
        "distanciaKm": round((a.get("distance") or 0) / 1000, 2),
        "paceMedio": fmt_pace(ps),
        "paceSeg": round(ps) if ps else None,
        "fcMedia": round(a["averageHR"]) if a.get("averageHR") else None,
        "fcMax": round(a["maxHR"]) if a.get("maxHR") else None,
        "cadencia": round(a["averageRunningCadenceInStepsPerMinute"]) if a.get("averageRunningCadenceInStepsPerMinute") else None,
        "vo2max": a.get("vO2MaxValue"),
        "teAerobico": round(a["aerobicTrainingEffect"], 1) if a.get("aerobicTrainingEffect") is not None else None,
        "paradoPct": round(100 * (1 - a["movingDuration"] / a["duration"])) if a.get("movingDuration") and a.get("duration") else None,
        # eficiência aeróbica: metros percorridos por batimento — sobe quando o motor melhora,
        # comparável entre corridas de esforços diferentes (controla a FC por construção)
        "ef": round((a.get("distance") or 0) / (a["averageHR"] * dur / 60), 3) if a.get("averageHR") and dur and (a.get("distance") or 0) >= 1000 else None,
        "tipoPlano": plano["tipo"] if plano else None,
    }


# treinos EXTRAS (v9): o que não é corrida nem musculação, para o app contar a semana inteira.
# typeKey do Garmin → modalidade do app. Fora da lista = ignorado (ex.: meditação, respiração).
TIPOS_EXTRA = {
    "lap_swimming": "natacao", "open_water_swimming": "natacao", "swimming": "natacao",
    "pilates": "pilates", "yoga": "yoga",
    "cycling": "bike", "indoor_cycling": "bike", "road_biking": "bike", "virtual_ride": "bike", "mountain_biking": "bike", "gravel_cycling": "bike",
    "walking": "caminhada", "hiking": "caminhada",
    "elliptical": "cardio", "indoor_rowing": "cardio", "stair_climbing": "cardio", "indoor_cardio": "cardio", "hiit": "funcional",
}
MIN_EXTRA_S = 10 * 60  # caminhada de 3 min até a padaria não é treino


def compactar_extra(a):
    """Item da lista do Garmin → entrada de `extras` no historico.json, ou None se não for extra.
    Sem lat/lon e sem nome livre além do activityName (que o próprio atleta escreveu)."""
    tipo = TIPOS_EXTRA.get(tipo_atividade(a) or "")
    dur = a.get("duration") or a.get("movingDuration") or 0
    if not tipo or dur < MIN_EXTRA_S:
        return None
    dist = a.get("distance")
    return {
        "date": (a.get("startTimeLocal") or "")[:10],
        "activityId": a.get("activityId"),
        "tipo": tipo,
        "minutos": round(dur / 60),
        "fcMedia": round(a["averageHR"]) if a.get("averageHR") else None,
        "distanciaKm": round(dist / 1000, 2) if dist else None,
        "nome": a.get("activityName"),
    }


def compactar_forca(a):
    """Item da lista do Garmin (treino de força) → entrada compacta do historico.json.
    Só o suficiente pra confirmação de 1 toque no app — sem análise de IA.
    duration TOTAL de propósito: movingDuration só conta movimento e faz uma
    sessão de 50 min parecer 13 (descanso entre séries não é pausa)."""
    dur = a.get("duration") or a.get("movingDuration")
    return {
        "date": (a.get("startTimeLocal") or "")[:10],
        "activityId": a.get("activityId"),
        "minutos": round(dur / 60) if dur else None,
        "nome": a.get("activityName"),
    }


def eh_corrida_limpa(c):
    """Treino de verdade: ≥3 km e sem paradas de corrida social."""
    return (c.get("distanciaKm") or 0) >= 3 and (c.get("paradoPct") or 0) <= PARADO_MAX_PCT


def eh_corrida_z2(c):
    return (bool(c.get("fcMedia")) and c["fcMedia"] <= 152
            and bool(c.get("paceSeg")) and eh_corrida_limpa(c))


def media_pace(corridas):
    v = [c["paceSeg"] for c in corridas if c.get("paceSeg")]
    return round(sum(v) / len(v)) if v else None


def calcular_tendencias(corridas, hoje):
    """corridas em ordem cronológica ASC → bloco de tendências do historico.json."""
    z2 = [c for c in corridas if eh_corrida_z2(c)]
    serie = [{"date": c["date"], "seg": c["paceSeg"]} for c in z2]
    atual = media_pace(z2[-3:])
    ref = (datetime.strptime(hoje, "%Y-%m-%d") - timedelta(days=56)).strftime("%Y-%m-%d")
    antigas = [c for c in z2 if c["date"] <= ref]
    ha8sem = media_pace(antigas[-3:]) if antigas else None
    corte4sem = (datetime.strptime(hoje, "%Y-%m-%d") - timedelta(days=28)).strftime("%Y-%m-%d")
    ult4 = [c for c in corridas if c["date"] >= corte4sem]
    cad = [c["cadencia"] for c in ult4 if c.get("cadencia") and (c.get("paradoPct") or 0) <= PARADO_MAX_PCT]
    vo2 = [c["vo2max"] for c in corridas if c.get("vo2max")]
    vo2_antigas = [c["vo2max"] for c in corridas if c.get("vo2max") and c["date"] <= ref]

    # eficiência aeróbica: corridas limpas até Z3 (FC ≤165) — mais pontos que só-Z2, sem a
    # distorção de tiro/prova (anaeróbio infla) nem de longão muito longo (deriva derruba)
    efs = [c for c in corridas if c.get("ef") and eh_corrida_limpa(c)
           and c.get("fcMedia") and c["fcMedia"] <= 165]
    ef_media = lambda cs: round(sum(c["ef"] for c in cs) / len(cs), 3) if cs else None
    ef_antigas = [c for c in efs if c["date"] <= ref]

    # volume: 12 semanas fechando na semana de `hoje` (segunda a segunda, semanas vazias = 0)
    dt_hoje = datetime.strptime(hoje, "%Y-%m-%d")
    seg_atual = dt_hoje - timedelta(days=dt_hoje.weekday())
    km_semanas = []
    for i in range(11, -1, -1):
        ini = seg_atual - timedelta(days=7 * i)
        fim = ini + timedelta(days=6)
        km = sum(c["distanciaKm"] for c in corridas
                 if ini.strftime("%Y-%m-%d") <= c["date"] <= fim.strftime("%Y-%m-%d"))
        km_semanas.append({"semana": ini.strftime("%Y-%m-%d"), "km": round(km, 1)})

    # longão: a maior corrida de cada mês, do primeiro mês com dado até hoje
    longao = {}
    for c in corridas:
        mes = c["date"][:7]
        if (c.get("distanciaKm") or 0) > longao.get(mes, {}).get("km", 0):
            longao[mes] = {"mes": mes, "km": c["distanciaKm"], "date": c["date"]}

    return {
        "paceZ2Serie": serie,
        "paceZ2Atual": fmt_pace(atual),
        "paceZ2Ha8Sem": fmt_pace(ha8sem),
        "vo2max": {"atual": vo2[-1] if vo2 else None, "ha8Sem": vo2_antigas[-1] if vo2_antigas else None},
        "cadencia4Sem": round(sum(cad) / len(cad)) if cad else None,
        "kmPorSemana4Sem": round(sum(c["distanciaKm"] for c in ult4) / 4, 1),
        "efSerie": [{"date": c["date"], "ef": c["ef"]} for c in efs],
        "efAtual": ef_media(efs[-3:]),
        "efHa8Sem": ef_media(ef_antigas[-3:]),
        "kmSemanas": km_semanas,
        "longaoMes": [longao[m] for m in sorted(longao)],
        "projecao18k": projecao_18k(corridas, hoje),
    }


def validar_ia(ia):
    for k in ("resumo", "comparacao_plano", "proxima_dica"):
        if not isinstance(ia.get(k), str) or not ia[k].strip():
            raise ValueError(f"resposta da IA sem campo '{k}'")
    for k in ("pontos_fortes", "pontos_atencao"):
        if not isinstance(ia.get(k), list):
            raise ValueError(f"resposta da IA sem lista '{k}'")
    if not ia["pontos_fortes"]:
        raise ValueError("resposta da IA sem nenhum ponto forte")
    return ia


# ---------------- Garmin / Gemini (rede) ----------------

# Desde mar/2026 o Cloudflare da Garmin bloqueia (429) a troca OAuth1→OAuth2 vinda
# dos runners — que roda quando o OAuth2 (vida de 24h) expira. Sem isso o pipeline
# "perde o token" a cada 24h mesmo com o OAuth1 de 1 ano válido. Só trocar o
# User-Agent NÃO bastou (testado 10/07/2026): o bloqueio é por fingerprint TLS, e o
# python-requests não parece navegador em nenhum UA. A troca é refeita abaixo com
# curl_cffi (TLS de Chrome de verdade) — abordagem da comunidade pós-deprecação do
# garth (matin/garth#222).
UA_NAVEGADOR = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"


def _exchange_navegador(oauth1, client, *, login=False):
    """Substitui garth.sso.exchange: assina o OAuth1 na mão (oauthlib, mesmo HMAC-SHA1
    do garth) e envia com curl_cffi impersonando Chrome, que passa no fingerprint TLS."""
    import requests
    from curl_cffi import requests as crequests
    from garth import sso
    from garth.auth_tokens import OAuth2Token
    from oauthlib.oauth1 import Client as OAuth1Signer

    if not sso.OAUTH_CONSUMER:
        sso.OAUTH_CONSUMER = requests.get(sso.OAUTH_CONSUMER_URL, timeout=10).json()
    data = {}
    if login:
        data["audience"] = "GARMIN_CONNECT_MOBILE_ANDROID_DI"
    if getattr(oauth1, "mfa_token", None):
        data["mfa_token"] = oauth1.mfa_token
    url, headers, corpo = OAuth1Signer(
        sso.OAUTH_CONSUMER["consumer_key"],
        client_secret=sso.OAUTH_CONSUMER["consumer_secret"],
        resource_owner_key=oauth1.oauth_token,
        resource_owner_secret=oauth1.oauth_token_secret,
    ).sign(
        f"https://connectapi.{client.domain}/oauth-service/oauth/exchange/user/2.0",
        "POST",
        urllib.parse.urlencode(data),
        {"User-Agent": UA_NAVEGADOR, "Content-Type": "application/x-www-form-urlencoded"},
    )
    # backoff progressivo: a regra de velocidade do WAF às vezes libera após pausa de
    # 30-45s (relato da comunidade); a segunda pausa maior cobre janelas de bloqueio
    # curtas sem estourar o timeout-minutes do workflow
    pausas = (42, 90)
    for tentativa in range(len(pausas) + 1):
        resp = crequests.post(url, headers=dict(headers), data=corpo, impersonate="chrome", timeout=15)
        if resp.status_code == 200:
            return OAuth2Token(**sso.set_expirations(resp.json()))
        if resp.status_code in (429, 403) and tentativa < len(pausas):
            time.sleep(pausas[tentativa])
            continue
        break
    # "oauth" + código no texto: a classificação de erro do main() depende disso;
    # server/cf-ray + corpo diagnosticam Cloudflare (HTML) vs rate-limit da Garmin (JSON)
    raise RuntimeError(
        f"oauth exchange {resp.status_code} server={resp.headers.get('server')} "
        f"cf-ray={'sim' if resp.headers.get('cf-ray') else 'não'}: {resp.text[:160]}"
    )


def garmin_get(path, **params):
    import garth
    from garth import sso
    sso.exchange = _exchange_navegador  # refresh_oauth2 resolve sso.exchange em runtime
    garth.client.sess.headers["User-Agent"] = UA_NAVEGADOR  # chamadas de dados
    if not os.environ.get("GARTH_TOKEN"):
        garth.resume(str(Path.home() / ".garth"))  # uso local
    if params:
        path += ("&" if "?" in path else "?") + urllib.parse.urlencode(params)
    return garth.connectapi(path)


# "code" das falhas do Gemini é o status HTTP; timeout não tem status, então usa esta
# sentinela para passar pelas mesmas decisões (trocar de modelo, repetir) sem virar None
# — None é "erro que não sabemos classificar" e não pode ganhar retry.
COD_TIMEOUT = "timeout"


def modelo_indisponivel(code, detalhe=""):
    """O erro é 'esse modelo não serve pra esta chave' (troque de modelo) ou outra coisa
    (não troque)? 404 = não existe · 403 = sem acesso (ex.: Pro sem faturamento ativo).
    400 só conta quando a mensagem cita o modelo — 400 genérico costuma ser payload nosso,
    e trocar de modelo por causa dele esconderia o bug de verdade."""
    if code in (403, 404):
        return True
    return code == 400 and "model" in (detalhe or "").lower()


def trocar_de_modelo(code, detalhe, tentativa, tentativas_max=3):
    """Vale desistir do modelo preferido e usar o fallback? Indisponibilidade troca na hora.
    Quota (429) só troca DEPOIS dos retries: 429 costuma passar sozinho e o modelo melhor
    vale os 30 s de espera — mas ficar sem parecer nenhum não vale.

    Timeout segue a MESMA régua da quota, por motivo diferente: quem estoura o relógio é a
    lentidão do modelo preferido, e insistir nele só queima outros TIMEOUT_GEMINI segundos.
    Visto em 29/09/2026 — o gemini-3.5-flash estourou os 90 s duas vezes seguidas na mesma
    corrida (longão de 28/09) e o 2.5-flash respondeu em segundos."""
    if modelo_indisponivel(code, detalhe):
        return "indisponível"
    if tentativa >= tentativas_max - 1:
        if code == 429:
            return "sem quota"
        if code == COD_TIMEOUT:
            return "lento demais"
    return None


class FalhaIA(Exception):
    """Falha da chamada ao Gemini, com o "code" já classificado.

    Existe para o main não ter que adivinhar de onde veio a exceção: as pernas Garmin e IA
    moram no MESMO try por atividade, e sem isto um 429 do Garmin seria rotulado como
    "gemini_quota" — a metade do bug de 29/09/2026 que este fix veio consertar."""

    def __init__(self, code, original):
        super().__init__(str(original))
        self.code = code
        self.original = original


def codigo_da_falha(e):
    """Exceção da chamada ao Gemini → o "code" que as decisões deste módulo entendem.

    O timeout de LEITURA da resposta sobe como TimeoutError cru, NÃO como URLError (que só
    embrulha falha de conexão) — ficava fora do except de chamar_gemini e derrubava o run
    inteiro sem gastar nenhuma das 3 tentativas (29/09/2026). O de conexão chega embrulhado
    em URLError.reason, por isso os dois caminhos."""
    if isinstance(e, TimeoutError) or isinstance(getattr(e, "reason", None), TimeoutError):
        return COD_TIMEOUT
    return getattr(e, "code", None)


def status_das_falhas(motivos):
    """Motivos das análises que falharam → status do pipeline (o card de saúde do app lê daqui).

    Existe porque até 29/09/2026 QUALQUER falha virava "gemini_quota": um timeout de 90 s
    aparecia nos Ajustes como "IA sem quota", mandando conferir uma chave que estava boa.
    Motivos diferentes no mesmo run não têm rótulo único honesto — aí é "erro" mesmo, e
    qualquer motivo que não seja reconhecidamente da IA também: rotular de menos é seguro,
    rotular errado manda o usuário investigar a coisa errada."""
    unicos = {"gemini_timeout" if m == COD_TIMEOUT else "gemini_quota" if m == 429 else "erro"
              for m in motivos}
    return unicos.pop() if len(unicos) == 1 else "erro"


MSG_FALHA = {
    "gemini_timeout": "{n} análise(s) estouraram o tempo da IA — o próximo ciclo tenta de novo",
    "gemini_quota": "{n} análise(s) ficaram sem quota da IA — o próximo ciclo tenta de novo",
    "erro": "{n} análise(s) falharam — o próximo ciclo tenta de novo",
}


def _post_gemini(modelo, chave, corpo):
    req = urllib.request.Request(
        f"https://generativelanguage.googleapis.com/v1beta/models/{modelo}:generateContent",
        data=json.dumps(corpo).encode(),
        headers={"Content-Type": "application/json", "x-goog-api-key": chave},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=TIMEOUT_GEMINI) as r:
        return json.load(r)


def chamar_gemini(chave, contexto, system=None):
    corpo = {
        "systemInstruction": {"parts": [{"text": system or SYSTEM_PROMPT}]},
        "contents": [{"role": "user", "parts": [{"text": json.dumps(contexto, ensure_ascii=False, indent=1)}]}],
        "generationConfig": {"temperature": 0.4, "responseMimeType": "application/json", "responseSchema": SCHEMA_IA},
    }
    for tentativa in (1, 2, 3):
        modelo = _MODELO["atual"]
        try:
            resp = _post_gemini(modelo, chave, corpo)
            texto = resp["candidates"][0]["content"]["parts"][0]["text"]
            return validar_ia(json.loads(texto))
        except (urllib.error.HTTPError, urllib.error.URLError, TimeoutError) as e:
            code = codigo_da_falha(e)
            detalhe = ""
            if hasattr(e, "read"):
                try:
                    detalhe = e.read().decode("utf-8", "replace")[:300]
                except Exception:  # noqa: BLE001 — corpo do erro é diagnóstico, nunca fluxo
                    pass
            # troca UMA vez e segue trocado pelo resto do run (não insiste no que já falhou)
            motivo = trocar_de_modelo(code, detalhe, tentativa) if modelo != MODELO_FALLBACK else None
            if motivo:
                _MODELO["atual"] = MODELO_FALLBACK
                _MODELO["trocou"] = f"{modelo} {motivo} ({code}) — analisando com {MODELO_FALLBACK}"
                print(f"[aviso] {_MODELO['trocou']}", file=sys.stderr)
                continue
            if tentativa < 3 and code in (429, 500, 503, COD_TIMEOUT):
                if code != COD_TIMEOUT:
                    time.sleep(30)  # timeout já gastou TIMEOUT_GEMINI s esperando; não espera de novo
                continue
            raise FalhaIA(code, e) from e


# ---------------- Claude (assinatura Pro via Claude Code, v9.6) ----------------
# O atleta paga o Claude Pro e não quer API à parte: o pipeline roda o Claude Code em modo headless com
# o token da assinatura (`claude setup-token`, Secret CLAUDE_CODE_OAUTH_TOKEN, vale 1 ano). Cada análise
# conta no limite de uso do plano. Qualquer falha (sem token, limite atingido, resposta fora do formato)
# cai no Gemini — "o app não analisou meu treino" é o sintoma mais caro do projeto.
MODELO_CLAUDE = os.environ.get("CLAUDE_MODELO") or "opus"  # Opus 5.5 roda no Pro (testado 24/12/2026)
TIMEOUT_CLAUDE = 240
ROTULO_CLAUDE = {"opus": "Claude Opus 5.5", "sonnet": "Claude Sonnet 5.5", "haiku": "Claude Haiku 5.5"}


def extrair_json(texto):
    """Primeiro objeto JSON do texto (tolera cerca ```json e frase antes/depois)."""
    t = (texto or "").strip()
    t = re.sub(r"^```(?:json)?\s*|\s*```$", "", t)
    ini, fim = t.find("{"), t.rfind("}")
    if ini < 0 or fim <= ini:
        raise ValueError("resposta sem JSON")
    return json.loads(t[ini:fim + 1])


def prompt_claude(contexto, system):
    campos = {k: v.get("description", v["type"].lower()) for k, v in SCHEMA_IA["properties"].items()}
    return (f"{system}\n\n---\nResponda SOMENTE com um objeto JSON (sem texto antes ou depois, sem cerca de código) "
            f"com exatamente estes campos: {json.dumps(campos, ensure_ascii=False)}. "
            "pontos_fortes e pontos_atencao são listas de frases; nota_execucao é um inteiro de 0 a 10 ou null.\n\n"
            f"DADOS DO TREINO:\n{json.dumps(contexto, ensure_ascii=False, indent=1)}")


def chamar_claude(contexto, system=None):
    if not os.environ.get("CLAUDE_CODE_OAUTH_TOKEN") or not shutil.which("claude"):
        raise RuntimeError("Claude Code indisponível (sem token ou CLI)")
    env = {k: v for k, v in os.environ.items() if k != "ANTHROPIC_API_KEY"}  # a chave de API passaria na frente
    r = subprocess.run(["claude", "-p", prompt_claude(contexto, system or SYSTEM_PROMPT), "--output-format", "json",
                        "--tools", "", "--max-turns", "1", "--model", MODELO_CLAUDE],
                       capture_output=True, text=True, encoding="utf-8", timeout=TIMEOUT_CLAUDE, env=env)
    saida = json.loads(r.stdout or "{}")
    if r.returncode != 0 or saida.get("is_error"):
        raise RuntimeError(f"Claude Code falhou: {str(saida.get('result') or r.stderr)[:200]}")
    return validar_ia(extrair_json(saida.get("result")))


def chamar_ia(chave_gemini, contexto, system=None):
    """Claude pela assinatura primeiro; Gemini se der qualquer problema."""
    if os.environ.get("CLAUDE_CODE_OAUTH_TOKEN") and not _MODELO.get("claude_falhou"):
        try:
            ia = chamar_claude(contexto, system)
            _MODELO["usado"] = f"claude-{MODELO_CLAUDE} (assinatura)"
            ia["modelo"] = ROTULO_CLAUDE.get(MODELO_CLAUDE, f"Claude {MODELO_CLAUDE}")
            return ia
        except Exception as e:  # noqa: BLE001 — degrada para o Gemini, nunca derruba a análise
            print(f"[aviso] {e} — usando o Gemini", file=sys.stderr)
            _MODELO["claude_falhou"] = str(e)[:160]  # não insiste no resto do run (limite de uso etc.)
    ia = chamar_gemini(chave_gemini, contexto, system)
    _MODELO["usado"] = _MODELO["atual"]
    ia["modelo"] = "Gemini " + _MODELO["atual"].replace("gemini-", "").replace("-", " ")
    return ia


def F_marcacoes(texto):
    """'1,2' → ({1, 2}, set()) — mesmo parser das marcações de outra academia (forca.py)."""
    import forca
    return forca.ler_marcacoes_outra_academia(texto)


def contexto_de_retorno(date, compactas):
    """Quanto tempo o atleta ficou sem correr antes DESTA corrida, e quanto correu nas 2
    semanas anteriores. Existe porque o resto do histórico (pace em Z2, VO2max, km/semana
    das últimas 4) é média MÓVEL: depois de um layoff ela ainda descreve o atleta de antes,
    e a IA acabava comparando a corrida de volta contra uma régua velha. Estes dois números
    são a régua honesta. Outra corrida do MESMO dia não zera o intervalo: só corridas
    anteriores à data contam, senão a 2ª do dia reportaria 0 dia de layoff.
    """
    passadas = [c for c in compactas or [] if c.get('date') and c['date'] < date]
    dias = None
    if passadas:
        ultima = max(c['date'] for c in passadas)
        dias = (datetime.strptime(date, '%Y-%m-%d') - datetime.strptime(ultima, '%Y-%m-%d')).days
    corte = (datetime.strptime(date, '%Y-%m-%d') - timedelta(days=14)).strftime('%Y-%m-%d')
    km = round(sum(c.get('distanciaKm') or 0 for c in passadas if c['date'] >= corte), 1)
    return {'dias_desde_ultima_corrida': dias, 'km_ultimas_2_semanas': km}


def cadencia_de_referencia(pace_seg, compactas, tolerancia=15):
    """Cadência que ELE costuma ter em corridas de pace parecido — a régua honesta.

    Cadência escala com a velocidade, então um alvo fixo ("165+ spm") comparado contra
    uma corrida lenta acusa falso sempre: em 07/09 a IA chamou 154 spm a 7:18/km de
    overstriding num dia em que o passo (0,89 m) foi MAIS CURTO que o normal dele.
    Só corridas LIMPAS entram — social run com 30% de tempo parado mistura caminhada
    na média e derruba a cadência artificialmente (o histórico tem valores de 90-94 spm
    por isso). O piso de 120 spm descarta esses registros sem depender só do paradoPct.
    """
    amostra = [c for c in compactas or []
               if c.get("paceSeg") and abs(c["paceSeg"] - pace_seg) <= tolerancia
               and (c.get("paradoPct") or 0) < 8 and (c.get("cadencia") or 0) >= 120]
    if not amostra:
        return None
    cads = sorted(c["cadencia"] for c in amostra)
    return {
        "cadencia_tipica_neste_pace": f"{cads[0]}-{cads[-1]} spm" if cads[0] != cads[-1] else f"{cads[0]} spm",
        "amostra": len(cads),
        "corridas": [{"date": c["date"], "pace": c["paceMedio"], "cadencia": c["cadencia"]} for c in amostra[-3:]],
    }


def analisar_uma(a, detalhe, splits, deriva, zonas, plano_dia, guia, hist_ctx, prox, chave, observacao=None):
    date = (a.get("startTimeLocal") or "")[:10]
    dur = a.get("movingDuration") or a.get("duration")
    sumario = (detalhe or {}).get("summaryDTO") or {}
    te_label = sumario.get("trainingEffectLabel") or (detalhe or {}).get("trainingEffectLabel")
    garmin = {
        "nome": a.get("activityName"),
        "inicio": a.get("startTimeLocal"),
        "distanciaKm": round((a.get("distance") or 0) / 1000, 2),
        "duracaoMin": round((dur or 0) / 60, 1),
        "paceMedio": fmt_pace(pace_seg(a.get("distance"), dur)),
        "fcMedia": round(a["averageHR"]) if a.get("averageHR") else None,
        "fcMax": round(a["maxHR"]) if a.get("maxHR") else None,
        "cadencia": round(a["averageRunningCadenceInStepsPerMinute"]) if a.get("averageRunningCadenceInStepsPerMinute") else None,
        "elevacaoM": round(a["elevationGain"]) if a.get("elevationGain") else 0,
        "trainingEffect": {
            "aerobico": round(a["aerobicTrainingEffect"], 1) if a.get("aerobicTrainingEffect") is not None else None,
            "anaerobico": round(a["anaerobicTrainingEffect"], 1) if a.get("anaerobicTrainingEffect") is not None else None,
            "label": te_label,
            "carga": round(sumario["activityTrainingLoad"]) if sumario.get("activityTrainingLoad") else None,
        },
        "vo2max": a.get("vO2MaxValue"),
        "temperaturaC": a.get("maxTemperature"),
        "splits": splits,
        "zonasFc": zonas,  # canônicas (FCmax 190) — None se a série de FC não veio
        "derivaCardiacaPct": deriva,  # decoupling FC×pace nos longões (≥8 km); None nos curtos
    }
    plano = None
    if plano_dia:
        plano = {
            "tipo": plano_dia["tipo"],
            "nome": plano_dia["nome"],
            "paceAlvo": (guia or {}).get("pace"),
            "fcAlvo": (guia or {}).get("fc"),
            "observacao": plano_dia.get("observacao"),
        }
    contexto = {
        "corrida_executada": garmin,
        "treino_planejado_do_dia": plano or "nenhum treino de corrida planejado para este dia — avalie o esforço no contexto da semana, deixando claro (sem desencorajar) que volume extra pode custar a qualidade do próximo treino-chave",
        "historico": hist_ctx,
        "proxima_corrida_do_calendario": prox,
        "zonas_de_fc_do_atleta": "FCmax 190 · Z1 <133 · Z2 133-152 · Z3 153-165 · Z4 166-177 · Z5 178+",
    }
    if observacao:  # v10.1: o que ele contou no chat (esteira, GPS ruim, parou no sinal…)
        contexto["observacao_do_atleta"] = f"{observacao} (contado por ele depois do treino — leve em conta na leitura dos dados)"
    ia = chamar_ia(chave, contexto)
    if not plano:
        ia["nota_execucao"] = None
    return {
        "date": date,
        "activityId": a.get("activityId"),
        "geradoEm": datetime.now(BRT).isoformat(timespec="seconds"),
        "garmin": garmin,
        "plano": plano,
        "historico": {"paceZ2Atual": hist_ctx["pace_z2"]["hoje"], "paceZ2Ha8Sem": hist_ctx["pace_z2"]["ha_8_semanas"]},
        "ia": ia,
    }


# ---------------- main ----------------

def carregar_json(arq, padrao):
    try:
        return json.loads(arq.read_text())
    except (FileNotFoundError, json.JSONDecodeError):
        return padrao


def avaliar_bloqueio(status_prev, status_nome, ts_iso, agora, limiar_h, repete_h):
    """Puro (sem I/O nem push). Rastreia o último run "ok" e decide se o bloqueio da Garmin
    deixou de ser transiente. Retorna dict a mesclar no status:
      - `ultimoSucesso`: sempre — timestamp do último run que alcançou a Garmin (carregado do
        run anterior quando este falhou).
      - quando o bloqueio/auth passou de `limiar_h` sem nenhum "ok": `sustentado=True`,
        `horasSemSucesso`, `ultimoAlertaTs` (carregado do anterior) e `alertar=True` só quando já
        passou `repete_h` do último aviso — o main usa `alertar` p/ disparar 1 push e regravar o ts.
    """
    if status_nome == "ok":
        return {"ultimoSucesso": ts_iso}
    prev = status_prev or {}
    ultimo = prev.get("ultimoSucesso") or ts_iso
    out = {"ultimoSucesso": ultimo}
    if status_nome not in ("garmin_bloqueio", "garmin_auth"):
        return out
    try:
        horas = (agora - datetime.fromisoformat(ultimo)).total_seconds() / 3600
    except (ValueError, TypeError):
        horas = 0
    if horas < limiar_h:
        return out
    out["sustentado"] = True
    out["horasSemSucesso"] = round(horas)
    ultimo_alerta = prev.get("ultimoAlertaTs")
    out["ultimoAlertaTs"] = ultimo_alerta  # carrega; o main sobrescreve p/ agora se enviar push
    if not ultimo_alerta:
        out["alertar"] = True
    else:
        try:
            out["alertar"] = (agora - datetime.fromisoformat(ultimo_alerta)).total_seconds() / 3600 >= repete_h
        except (ValueError, TypeError):
            out["alertar"] = True
    return out


def escrever_json(arq, doc):
    arq.parent.mkdir(parents=True, exist_ok=True)
    arq.write_text(json.dumps(doc, ensure_ascii=False, indent=1) + "\n")


def notificar_push(titulo, corpo, url=None):
    """Avisa o app (Web Push, v7.10) que uma análise nova chegou — com o app fechado inclusive.
    Opt-in (Ajustes → Notificação de atividade) e best-effort: sem os Secrets configurados, ou se
    o envio falhar (inscrição expirada etc.), só loga e segue — o card de confirmação em Hoje
    continua funcionando normalmente na próxima vez que o app abrir. Nunca é uma dependência.

    Retorna `(enviou, erro)`: (True, None) entregue · (False, str) tentou e falhou ·
    (False, None) nem tentou (Secrets ausentes). O main() usa os três estados em
    resolver_push_erro() — "nem tentou" NÃO pode limpar um erro anterior (falha silenciosa de
    410 Gone foi o que escondeu o push quebrado em 16/07/2026, e o erro sumindo sozinho no run
    seguinte foi o que o escondeu de novo em 29/07/2026)."""
    sub_raw = os.environ.get("PUSH_SUBSCRIPTION")
    vapid_priv = os.environ.get("VAPID_PRIVATE_KEY")
    if not sub_raw or not vapid_priv:
        return (False, None)
    try:
        from pywebpush import webpush
        webpush(
            subscription_info=json.loads(sub_raw),
            data=json.dumps({"titulo": titulo, "corpo": corpo, **({"url": url} if url else {})}),
            vapid_private_key=vapid_priv,
            vapid_claims={"sub": "mailto:guirangel17@users.noreply.github.com"},
        )
        print(f"[ok] push enviado: {titulo}")
        return (True, None)
    except Exception as e:
        print(f"[aviso] push não enviado: {e}", file=sys.stderr)
        return (False, str(e).replace("\n", " ")[:160])


NOME_PUSH = {"corrida": "Corrida", "forca": "Musculação", "extra": "Treino extra"}


def mensagem_push(gerados, corr_aid=None):
    """Puro (v10.5). Texto do push conforme O QUE aconteceu — antes tudo era "Atividade identificada",
    até o parecer refeito depois de uma correção no chat. `gerados`: [{tipo, date, aid, refeito, km?}].
    Devolve (titulo, corpo, url) ou None. O repo é público: só tipo, data e km, nunca texto da conversa."""
    if not gerados:
        return None
    rot = lambda g: f"{NOME_PUSH.get(g['tipo'], 'Treino')} de {g['date'][8:10]}/{g['date'][5:7]}" + (
        f" · {str(g['km']).replace('.', ',')} km" if g.get("km") not in (None, "", "–") else "")
    novos = [g for g in gerados if not g.get("refeito")]
    refeitos = [g for g in gerados if g.get("refeito")]
    aba = lambda gs: "./?aba=" + ("academia" if all(g["tipo"] == "forca" for g in gs)
                                  else "corrida" if all(g["tipo"] == "corrida" for g in gs) else "hoje")
    if novos:
        corpo = " + ".join(rot(g) for g in novos[:2]) + (f" + mais {len(novos) - 2}" if len(novos) > 2 else "")
        if refeitos:
            corpo += f" (e {len(refeitos)} parecer refeito)" if len(refeitos) == 1 else f" (e {len(refeitos)} pareceres refeitos)"
        return "🛰️ Atividade identificada", corpo + " — toque para confirmar.", "./?aba=hoje"
    corrigidos = [g for g in refeitos if corr_aid is not None and g["aid"] == corr_aid]
    if corrigidos:
        return "✏️ Parecer refeito com a sua correção", rot(corrigidos[0]) + " — toque para ler.", aba(corrigidos)
    corpo = " + ".join(rot(g) for g in refeitos[:2]) + (f" + mais {len(refeitos) - 2}" if len(refeitos) > 2 else "")
    return ("🔁 Parecer atualizado" if len(refeitos) == 1 else "🔁 Pareceres atualizados"), corpo + " — toque para ler.", aba(refeitos)


def resolver_push_erro(status_prev, enviou, erro):
    """Puro (sem I/O). Decide o `pushErro` que este run grava no status. Retorna a string do erro
    ou None (o main omite a chave quando None).

    O status é remontado do zero a cada run, então antes da v7.20 o `pushErro` de um run com
    análise nova era APAGADO pelo run seguinte — que, sem análise pra notificar, nem tentava push
    e por isso nunca reescrevia a chave. Resultado real em 29/07/2026: o push falhou com 410 Gone
    às 18:58, o cron das 19:22 rodou vazio e a saúde em Ajustes voltou a ficar limpa com a
    inscrição ainda morta — o mesmo modo de falha silenciosa que a v7.16 tinha ido consertar.

    Regra: só uma ENTREGA de fato limpa o erro. Run que não tentou carrega o erro anterior."""
    if erro:
        return erro          # falhou agora: o erro novo manda (mesmo que outro push tenha ido)
    if enviou:
        return None          # entregou: a inscrição está viva, pode limpar
    return (status_prev or {}).get("pushErro") or None  # nem tentou: preserva o diagnóstico


def main():
    agora = datetime.now(BRT)
    reanalisar, _ = F_marcacoes(os.environ.get("REANALISAR", ""))  # input do workflow: refazer pareceres
    # v10.1: correção confirmada por ele no chat → fica em data/correcoes.json (toda reanálise futura reaplica)
    # e a sessão é refeita neste run, mesmo fora da janela
    import forca as Fc
    correcoes = carregar_json(ARQ_CORRECOES, {"schema": 1, "correcoes": {}})
    nova_corr = Fc.ler_correcao(os.environ.get("CORRECAO", ""))
    corr_aid = None
    if nova_corr:
        corr_aid = nova_corr["aid"]
        lista = correcoes["correcoes"].setdefault(str(corr_aid), [])
        registro = {"exercicios": nova_corr["exercicios"], "nota": nova_corr["nota"]}
        if not lista or {k: lista[-1].get(k) for k in registro} != registro:  # o app pode reenviar a mesma
            lista.append({**registro, "em": agora.isoformat(timespec="seconds")})
            escrever_json(ARQ_CORRECOES, correcoes)
        reanalisar = set(reanalisar) | {corr_aid}
        print(f"correção recebida para {corr_aid}: {len(nova_corr['exercicios'])} mudança(s)")
    corr_de = lambda aid: correcoes["correcoes"].get(str(aid)) or []
    hoje = agora.strftime("%Y-%m-%d")
    status = {"ultimaExecucao": agora.isoformat(timespec="seconds"), "status": "ok", "mensagem": "", "ultimaAnalise": None, "pendentes": 0}
    status_prev = carregar_json(ARQ_STATUS, {})  # p/ rastrear há quanto tempo o pipeline não fica "ok"
    codigo_saida = 0
    # resultado consolidado dos pushes deste run (pode haver mais de um) — resolvido contra o
    # status anterior lá embaixo, em resolver_push_erro()
    push_enviou, push_erro = False, None
    # gatilho manual pra validar o setup do push sem esperar uma análise nova de verdade
    # (workflow_dispatch → input push_teste; ver analisar-corridas.yml)
    if os.environ.get("PUSH_TESTE") == "true":
        push_enviou, push_erro = notificar_push("🔔 Teste de notificação", "Se você está vendo isso, o push chegou! Pode desligar o input de teste agora.")
    try:
        plano_doc = json.loads(ARQ_PLANO.read_text())
        corridas_plano = plano_doc["CORRIDAS"]
        guias = plano_doc["CORRIDA_GUIA"]
        doc = carregar_json(ARQ_ANALISES, {"schema": 1, "atualizadoEm": None, "analises": []})
        # refazer pareceres sob demanda (input `reanalisar` do workflow) — só dentro da janela, senão se perderiam
        corte_re = (agora - timedelta(days=JANELA_DIAS)).strftime("%Y-%m-%d")
        ja_tinha = {x.get("activityId") for x in doc["analises"]}  # v10.5: refeito ≠ novo no texto do push
        doc["analises"] = [x for x in doc["analises"] if not (x.get("activityId") in reanalisar and ((x.get("date") or "") >= corte_re or x.get("activityId") == corr_aid))]
        processados = {x["activityId"] for x in doc["analises"]}
        gerados_push = []  # v10.5: o que este run gerou, p/ o texto do push

        atividades = garmin_get("/activitylist-service/activities/search/activities", limit=200, start=0, activityType="running")
        atividades = [a for a in atividades if tipo_atividade(a) in TIPOS_CORRIDA]
        atividades.sort(key=lambda a: a.get("startTimeLocal") or "")
        print(f"{len(atividades)} corridas no Garmin")

        # treinos de força: só datas/duração para a confirmação de 1 toque no app.
        # A busca só filtra por categoria-pai (strength_training mora em
        # fitness_equipment — typeKey direto dá 400); nunca derruba a análise de corrida.
        forcas, brutas_forca = [], []
        try:
            brutas = garmin_get("/activitylist-service/activities/search/activities", limit=200, start=0, activityType="fitness_equipment")
            brutas_forca = [a for a in brutas
                            if tipo_atividade(a) == "strength_training" and (a.get("duration") or 0) >= 300]
            forcas = sorted((compactar_forca(a) for a in brutas_forca), key=lambda f: f["date"])
            print(f"{len(forcas)} treinos de força no Garmin")
        except Exception as e:
            print(f"[aviso] treinos de força indisponíveis nesta execução: {e}", file=sys.stderr)

        # extras (v9): natação, pilates, bike… — lista sem filtro de categoria, só os últimos 100
        extras = []
        try:
            todas = garmin_get("/activitylist-service/activities/search/activities", limit=100, start=0)
            extras = sorted((x for x in (compactar_extra(a) for a in todas) if x), key=lambda x: x["date"])
            print(f"{len(extras)} treinos extras no Garmin")
        except Exception as e:
            print(f"[aviso] extras indisponíveis nesta execução: {e}", file=sys.stderr)

        # histórico completo + tendências (rebuild barato e idempotente a cada run)
        compactas = [compactar_atividade(a, corridas_plano) for a in atividades]
        tend = calcular_tendencias(compactas, hoje)
        escrever_json(ARQ_HISTORICO, {
            "schema": 1, "atualizadoEm": status["ultimaExecucao"], "fcMax": FC_MAX,
            "zonas": {z: [lo, hi] for z, lo, hi in ZONAS_FC},
            "corridas": compactas, "forcas": forcas, "extras": extras, "tendencias": tend,
        })

        corte = (agora - timedelta(days=JANELA_DIAS)).strftime("%Y-%m-%d")
        novas = [a for a in atividades
                 if a.get("activityId") not in processados
                 and ((a.get("startTimeLocal") or "")[:10] >= corte or a.get("activityId") == corr_aid)
                 and (a.get("distance") or 0) >= DIST_MINIMA_M]
        status["pendentes"] = max(0, len(novas) - MAX_POR_RUN)
        novas = novas[:MAX_POR_RUN]
        print(f"{len(novas)} nova(s) para analisar")

        geradas, falhas, motivos = 0, 0, []
        if novas:
            chave = os.environ["GEMINI_API_KEY"]
            ja_no_dia = {}
            for x in doc["analises"]:
                ja_no_dia[x["date"]] = ja_no_dia.get(x["date"], 0) + 1
            for a in novas:
                aid = a.get("activityId")
                date = (a.get("startTimeLocal") or "")[:10]
                try:
                    detalhe = garmin_get(f"/activity-service/activity/{aid}")
                    laps = (garmin_get(f"/activity-service/activity/{aid}/splits") or {}).get("lapDTOs")
                    splits = resumir_splits(laps)
                    deriva = deriva_cardiaca(laps)
                    try:
                        pontos = extrair_fc_details(garmin_get(f"/activity-service/activity/{aid}/details", maxChartSize=2000))
                        zonas = zonas_de_pontos(pontos)
                    except Exception as e:  # série de FC é opcional
                        print(f"[aviso] sem série de FC em {aid}: {e}")
                        zonas = None
                    plano_dia = corrida_do_dia(date, corridas_plano)
                    if plano_dia and ja_no_dia.get(date):
                        plano_dia = dict(plano_dia, observacao="segunda corrida do dia — o treino planejado já foi coberto pela anterior; trate como volume extra e avalie o custo de recuperação")
                    guia = guias.get(plano_dia["tipo"]) if plano_dia else None
                    mesmo_tipo = [c for c in compactas if plano_dia and c.get("tipoPlano") == plano_dia["tipo"] and c["activityId"] != aid][-3:]
                    atual_compacta = next((c for c in compactas if c["activityId"] == aid), None)
                    hist_ctx = {
                        "ultimas_do_mesmo_tipo": [{"date": c["date"], "pace": c["paceMedio"], "fcMedia": c["fcMedia"], "km": c["distanciaKm"], "cadencia": c["cadencia"]} for c in mesmo_tipo],
                        "pace_z2": {"hoje": tend["paceZ2Atual"], "ha_8_semanas": tend["paceZ2Ha8Sem"]},
                        "vo2max": tend["vo2max"],
                        "km_por_semana_ultimas_4": tend["kmPorSemana4Sem"],
                        **contexto_de_retorno(date, compactas),
                        "cadencia_de_referencia": cadencia_de_referencia(
                            (atual_compacta or {}).get("paceSeg") or 0,
                            [c for c in compactas if c["activityId"] != aid],
                        ) if (atual_compacta or {}).get("paceSeg") else None,
                    }
                    prox = proxima_corrida(date, corridas_plano)
                    if prox:
                        prox = dict(prox, paceAlvo=(guias.get(prox["tipo"]) or {}).get("pace"))
                    entrada = analisar_uma(a, detalhe, splits, deriva, zonas, plano_dia, guia, hist_ctx, prox, chave,
                                           observacao=Fc.nota_do_atleta(corr_de(aid)))
                    doc["analises"].append(entrada)
                    gerados_push.append({"tipo": "corrida", "date": date, "aid": aid, "refeito": aid in ja_tinha,
                                         "km": (entrada.get("garmin") or {}).get("distanciaKm")})
                    ja_no_dia[date] = ja_no_dia.get(date, 0) + 1
                    geradas += 1
                    print(f"[ok] análise gerada: {date} · {a.get('activityName')} ({aid})")
                except Exception as e:
                    falhas += 1
                    # só falha RECONHECIDA da IA vira rótulo de IA — Garmin e bugs nossos caem em "erro"
                    motivos.append(e.code if isinstance(e, FalhaIA) else "outro")
                    print(f"[erro] atividade {aid}: {e}", file=sys.stderr)

        if geradas:
            doc["analises"].sort(key=lambda x: (x["date"], x.get("geradoEm") or ""), reverse=True)
            doc["atualizadoEm"] = status["ultimaExecucao"]
            escrever_json(ARQ_ANALISES, doc)
        if doc["analises"]:
            status["ultimaAnalise"] = doc["analises"][0]["date"]
        if falhas and not geradas:
            nome = status_das_falhas(motivos)
            status.update(status=nome, mensagem=MSG_FALHA[nome].format(n=falhas))
            codigo_saida = 1

        # ---- análise de musculação (v7.7) — NUNCA derruba a análise de corrida ----
        push_forca_geradas = 0
        try:
            import forca as F
            doc_forca = carregar_json(ARQ_FORCA, {"schema": 1, "atualizadoEm": None, "analises": []})
            ja_tinha_f = {x.get("activityId") for x in doc_forca["analises"]}
            # marcações que só existem na entrada antiga (dia do plano, outra academia, versão curta): refazer o
            # parecer apaga a entrada, então sem isto a reanálise as esquecia (26/12 virou "sessão avulsa", 31/12/2026)
            herdado = F.marcacoes_herdadas(doc_forca["analises"])
            # v9.4: o app avisa pelo dispatch quais sessões foram em OUTRA academia (ou voltaram ao normal):
            # a entrada sai do JSON e a sessão é reanalisada com a marcação certa neste mesmo run
            ids_fora, ids_normal = F.ler_marcacoes_outra_academia(os.environ.get("OUTRA_ACADEMIA", ""))
            doc_forca["analises"] = F.aplicar_marcacoes(doc_forca["analises"], ids_fora, ids_normal, corte[:10])
            doc_forca["analises"] = [x for x in doc_forca["analises"] if not (x.get("activityId") in reanalisar and ((x.get("date") or "") >= corte[:10] or x.get("activityId") == corr_aid))]
            ids_curto, _ = F.ler_marcacoes_outra_academia(os.environ.get("VERSAO_CURTA", ""))  # v9.9: mesmo formato
            ids_curto = set(ids_curto) | herdado["curto"]
            ids_fora = (set(ids_fora) | herdado["fora"]) - set(ids_normal)
            doc_forca["analises"] = F.aplicar_curto(doc_forca["analises"], ids_curto, corte[:10])
            # v9.10: sessão que foi o treino de OUTRO dia do plano (feriado, troca) — "aid:AAAA-MM-DD"
            remanejados = {**herdado["planoDe"], **F.ler_remanejados(os.environ.get("REMANEJADO", ""))}
            doc_forca["analises"] = F.aplicar_remanejados(doc_forca["analises"], remanejados, corte[:10])
            # conta DEPOIS de tirar as que vão ser refeitas: senão refazer 1 parecer dá saldo 0 e o arquivo não é salvo
            antes_forca = len(doc_forca["analises"])
            processados_f = {x["activityId"] for x in doc_forca["analises"]}
            gym_treinos = plano_doc.get("GYM_TREINOS") or {}
            gym_nomes = plano_doc.get("GYM_POR_DIA") or []
            gym_fases = plano_doc.get("GYM_FASE_POR_MES") or {}
            gym_fases_datas = plano_doc.get("GYM_FASES") or []
            plano_desde = plano_doc.get("GYM_PLANO_DESDE")  # v10.5: baseline só da ficha atual
            novas_f = sorted((a for a in brutas_forca
                              if a.get("activityId") not in processados_f
                              and ((a.get("startTimeLocal") or "") >= corte or a.get("activityId") == corr_aid)),
                             key=lambda a: a.get("startTimeLocal") or "")
            orcamento = max(0, MAX_POR_RUN - geradas)  # corridas primeiro; o resto fica pro próximo cron
            status["pendentes"] += max(0, len(novas_f) - orcamento)
            novas_f = novas_f[:orcamento]
            if novas_f:
                print(f"{len(novas_f)} sessão(ões) de força para analisar")
            for a in novas_f:
                aid = a.get("activityId")
                date = (a.get("startTimeLocal") or "")[:10]
                try:
                    sets = garmin_get(f"/activity-service/activity/{aid}/exerciseSets")
                    exercicios = F.aplicar_correcoes(F.normalizar_sets(sets), corr_de(aid))  # v10.1: o que ele corrigiu no chat
                    dur = a.get("duration") or a.get("movingDuration")  # total: descanso entre séries conta
                    minutos = round(dur / 60) if dur else None
                    gerado_em = datetime.now(BRT).isoformat(timespec="seconds")
                    if not exercicios:
                        # sessão livre / shape inesperado: entrada compacta SEM parecer (o app tolera);
                        # amostra de chaves no log = diagnóstico caso a API mude
                        amostra = sorted(sets.keys()) if isinstance(sets, dict) else type(sets).__name__
                        print(f"[aviso] força {aid} sem sets estruturados (payload: {amostra}) — sem parecer")
                        doc_forca["analises"].append({"date": date, "activityId": aid, "geradoEm": gerado_em,
                                                      "sessao": {"minutos": minutos, "series": 0, "volumeKg": None, "exercicios": []}})
                        continue
                    fora = (aid in ids_fora or F.eh_outra_academia(a.get("activityName"))) and aid not in ids_normal
                    plano_de = remanejados.get(aid)  # dia do plano, quando foi o treino de outro dia
                    data_plano = plano_de or date
                    dia = F.dia_semana_js(data_plano)
                    baseline = None if fora else F.baseline_mesmo_dia(date, aid, doc_forca["analises"], dia, plano_desde)
                    sessao = F.resumir_sessao(minutos, exercicios, baseline)
                    plano_dia = F.treino_planejado(data_plano, gym_treinos, gym_nomes, gym_fases_datas)
                    # estagnação e skips recorrentes: sessão atual + 2 anteriores do MESMO dia da semana
                    anteriores_dia = [x for x in doc_forca["analises"]
                                      if x.get("activityId") != aid and x.get("date") and x["date"] <= date
                                      and F.dia_do_plano(x) == dia and not x.get("outraAcademia")
                                      and (not plano_desde or x["date"] >= plano_desde)
                                      and (x.get("sessao") or {}).get("exercicios")]
                    anteriores_dia.sort(key=lambda x: (x["date"], x.get("geradoEm") or ""), reverse=True)
                    anteriores_dia = anteriores_dia[:2]
                    estagnados, skips = [], []
                    for ex in sessao["exercicios"]:
                        mesmos = [nx for x in anteriores_dia for nx in x["sessao"]["exercicios"]
                                  if nx.get("nome") and nx.get("nome") == ex.get("nome")]
                        if ex["status"] == "igual" and F.estagnado([ex] + mesmos):
                            estagnados.append(ex.get("nome"))
                        if ex["status"] == "pulado" and any(nx.get("status") == "pulado" for nx in mesmos):
                            skips.append({"nome": ex.get("nome"), "pulado_tambem_na_sessao_anterior": True})
                    fase = gym_fases.get(str(int(date[5:7]))) if len(date) >= 7 else None
                    deload = F.eh_semana_deload(date, corridas_plano)
                    contexto = F.digest_forca(sessao, plano_dia, fase, deload, estagnados, skips,
                                              F.dias_desde_baseline(date, (baseline or {}).get("date")), outra_academia=fora,
                                              versao_curta=aid in ids_curto,
                                              outro_dia=(plano_de, date) if plano_de and plano_de != date else None,
                                              observacao=F.nota_do_atleta(corr_de(aid)), primeira_desde=plano_desde)
                    ia = chamar_ia(os.environ.get("GEMINI_API_KEY", ""), contexto, system=F.SYSTEM_PROMPT_FORCA)
                    if not plano_dia:
                        ia["nota_execucao"] = None
                    doc_forca["analises"].append({"date": date, "activityId": aid, "geradoEm": gerado_em,
                                                  "sessao": sessao, "ia": ia, **({"outraAcademia": True} if fora else {}),
                                                  **({"versaoCurta": True} if aid in ids_curto else {}),
                                                  **({"planoDe": plano_de} if plano_de else {}),
                                                  **({"corrigido": True} if any(c.get("exercicios") for c in corr_de(aid)) else {})})
                    gerados_push.append({"tipo": "forca", "date": date, "aid": aid, "refeito": aid in ja_tinha_f})
                    print(f"[ok] parecer de força: {date} · {a.get('activityName')} ({aid})")
                except Exception as e:
                    print(f"[aviso] sessão de força {aid}: {e}", file=sys.stderr)
            push_forca_geradas = len(doc_forca["analises"]) - antes_forca
            if push_forca_geradas > 0:
                doc_forca["analises"].sort(key=lambda x: (x["date"], x.get("geradoEm") or ""), reverse=True)
                doc_forca["analises"] = doc_forca["analises"][:60]  # baseline cabe folgado; JSON não cresce sem limite
                doc_forca["atualizadoEm"] = status["ultimaExecucao"]
                escrever_json(ARQ_FORCA, doc_forca)
        except Exception as e:
            print(f"[aviso] análise de musculação indisponível nesta execução: {e}", file=sys.stderr)

        # ---- treinos extras (v10.2): natação, pilates, bike… ganham parecer — NUNCA derruba o resto ----
        push_extras_gerados = 0
        try:
            import extras as X
            doc_ex = carregar_json(ARQ_EXTRAS, {"schema": 1, "atualizadoEm": None, "analises": []})
            ja_tinha_x = {x.get("activityId") for x in doc_ex["analises"]}
            corte_x = corte[:10]
            doc_ex["analises"] = [x for x in doc_ex["analises"] if not (x.get("activityId") in reanalisar and ((x.get("date") or "") >= corte_x or x.get("activityId") == corr_aid))]
            antes_x = len(doc_ex["analises"])
            feitos_x = {x["activityId"] for x in doc_ex["analises"]}
            novos_x = [x for x in extras if x["activityId"] not in feitos_x and (x["date"] >= corte_x or x["activityId"] == corr_aid)]
            orc_x = max(0, MAX_POR_RUN - geradas - push_forca_geradas)
            status["pendentes"] += max(0, len(novos_x) - orc_x)
            add_dias = lambda d, n: (datetime.strptime(d, "%Y-%m-%d") + timedelta(days=n)).strftime("%Y-%m-%d")
            for x in novos_x[:orc_x]:
                aid = x["activityId"]
                try:
                    det = garmin_get(f"/activity-service/activity/{aid}") or {}
                    try:
                        zonas_x = zonas_de_pontos(extrair_fc_details(garmin_get(f"/activity-service/activity/{aid}/details", maxChartSize=2000)))
                    except Exception:  # série de FC é opcional
                        zonas_x = None
                    garmin_x = X.resumir_extra(x, det.get("summaryDTO") or {}, zonas_x)
                    semana_x = X.semana_do_plano(x["date"], corridas_plano, plano_doc.get("GYM_POR_DIA") or [], Fc.dia_semana_js, add_dias)
                    ia = chamar_ia(os.environ.get("GEMINI_API_KEY", ""), X.contexto_extra(garmin_x, x["date"], semana_x, Fc.nota_do_atleta(corr_de(aid))), system=X.SYSTEM_PROMPT_EXTRA)
                    ia["nota_execucao"] = None
                    doc_ex["analises"].append({"date": x["date"], "activityId": aid, "tipo": x["tipo"], "geradoEm": datetime.now(BRT).isoformat(timespec="seconds"),
                                               "garmin": garmin_x, "ia": ia})
                    gerados_push.append({"tipo": "extra", "date": x["date"], "aid": aid, "refeito": aid in ja_tinha_x})
                    print(f"[ok] parecer de extra: {x['date']} · {x['tipo']} ({aid})")
                except Exception as e:
                    print(f"[aviso] extra {aid}: {e}", file=sys.stderr)
            push_extras_gerados = len(doc_ex["analises"]) - antes_x
            if push_extras_gerados > 0:
                doc_ex["analises"].sort(key=lambda a: (a["date"], a.get("geradoEm") or ""), reverse=True)
                doc_ex["analises"] = doc_ex["analises"][:60]
                doc_ex["atualizadoEm"] = status["ultimaExecucao"]
                escrever_json(ARQ_EXTRAS, doc_ex)
        except Exception as e:
            print(f"[aviso] análise de extras indisponível nesta execução: {e}", file=sys.stderr)

        # ---- notificação push (v7.10) — avisa que a IA terminou, mesmo com o app fechado ----
        msg = mensagem_push(gerados_push, corr_aid)
        if msg:
            enviou, erro = notificar_push(*msg)
            push_enviou, push_erro = push_enviou or enviou, erro or push_erro
    except KeyError as e:
        status.update(status="erro", mensagem=f"variável/campo ausente: {e}")
        codigo_saida = 1
    except Exception as e:
        s = str(e)
        # 401 = token de fato inválido (renovar). 429/403 na URL do oauth = Cloudflare
        # bloqueou o runner — o token está OK e renovar não resolve; o próximo cron tenta.
        # Bloqueio sai com código 0 (skip): falhar o run só sujava o histórico do Actions
        # com uma condição transiente que nenhuma ação resolve (decisão de 18/07/2026).
        auth = "401" in s or "Unauthorized" in s
        bloqueio = not auth and ("429" in s or "403" in s) and "oauth" in s.lower()
        status.update(
            status="garmin_auth" if auth else "garmin_bloqueio" if bloqueio else "erro",
            mensagem="Conexão com a Garmin expirou — rodar login-garmin.py local e atualizar o Secret GARMIN_TOKEN (runbook no CLAUDE.md)" if auth
            else f"Garmin bloqueou o acesso deste runner — NÃO é o token; próximo cron tenta de novo. Detalhe: {s[:220]}" if bloqueio
            else s[:300],
        )
        print(f"[{'aviso' if bloqueio else 'fatal'}] {e}", file=sys.stderr)
        codigo_saida = 0 if bloqueio else 1
    # bloqueio sustentado (renovação do token parou) deixa de ser silencioso: âmbar no app + push
    info_bloq = avaliar_bloqueio(status_prev, status["status"], status["ultimaExecucao"], agora,
                                 LIMIAR_SUSTENTADO_H, ALERTA_REPETE_H)
    for chave in ("ultimoSucesso", "sustentado", "horasSemSucesso", "ultimoAlertaTs"):
        if chave in info_bloq:
            status[chave] = info_bloq[chave]
    if info_bloq.get("alertar"):
        enviou, erro = notificar_push(
            "⚠️ Renovação do Garmin parou",
            f"O pipeline não conecta há ~{info_bloq['horasSemSucesso']}h — abra e conecte o "
            f"notebook na tomada pra renovar o token. Suas atividades ficam salvas na Garmin.")
        push_enviou, push_erro = push_enviou or enviou, erro or push_erro
        status["ultimoAlertaTs"] = status["ultimaExecucao"]
    # qual modelo escreveu os pareceres deste run (e se caiu pro fallback) — visível em Ajustes
    status["modeloIA"] = _MODELO.get("usado") or _MODELO["atual"]
    if _MODELO.get("claude_falhou"):
        status["claudeFalhou"] = _MODELO["claude_falhou"]
    if _MODELO["trocou"]:
        status["modeloTrocou"] = _MODELO["trocou"]
    # só uma entrega de fato limpa o erro; run que nem tentou push carrega o diagnóstico anterior
    erro_push_final = resolver_push_erro(status_prev, push_enviou, push_erro)
    if erro_push_final:
        status["pushErro"] = erro_push_final
    escrever_json(ARQ_STATUS, status)
    print(f"status: {status['status']} · {status['mensagem'] or 'ok'}")
    sys.exit(codigo_saida)


if __name__ == "__main__":
    main()
