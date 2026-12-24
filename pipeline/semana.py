#!/usr/bin/env python3
"""Resumo da semana de treino pelo Claude (v9.9) → data/semanas.json.

Roda no mesmo workflow do analisar.py. Gera:
  - quando o app pede (input `resumo_semana` do workflow: {"semana": "AAAA-MM-DD", "app": {...}}) — o app manda
    os números que só ele sabe (academia marcada à mão, versão curta, outra academia, extras manuais);
  - sozinho, domingo a partir das 19h e segunda até 14h (BRT), se a semana ainda não tiver resumo.

O repo é PÚBLICO: só dados de treino entram aqui (os mesmos que já estão em analises/historico/forca-analises).
Peso, cintura e qualquer coisa de hábito NUNCA entram no contexto.
"""
import json
import os
import subprocess
import shutil
import sys
from datetime import datetime, timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import analisar as A  # noqa: E402 — reaproveita IO, extrair_json, Claude/Gemini

ARQ_SEMANAS = A.RAIZ / "data" / "semanas.json"
DIAS = ["seg", "ter", "qua", "qui", "sex", "sáb", "dom"]

SYSTEM_SEMANA = """Você é o treinador do Guilherme (31 anos, corredor amador, musculação 4x/semana para hipertrofia \
e prevenção de lesão). Em 2027 o plano é: academia Upper/Lower 4x/semana com META 4 e PISO 3 (em 2026 a média real \
foi ~2/semana, então 3 é vitória); corrida 3x/semana (longão na segunda, qualidade na quarta a partir de março, social \
na quinta), tudo fácil por FC até 152 na base; regra dos 10% (nenhuma corrida acima de 110% da maior dos últimos 30 \
dias); joelho esquerdo com histórico (infiltração dez/2026, dor até 3/10). Metas do semestre: 5 km abaixo de 26:30, \
10 km abaixo de 57:00, zero semanas perdidas por lesão.

Sua tarefa: fechar a SEMANA dele num resumo curto, de parceiro de treino. Use SOMENTE os dados enviados; não invente \
número. Zero linguagem punitiva: semana abaixo do piso não é fracasso, é dado — a pergunta é o que facilita a próxima. \
"Versão curta" foi escolha consciente e conta como treino feito. "Outra academia" não tem carga comparável. \
Português do Brasil, frases curtas.

Responda SOMENTE com um objeto JSON (sem texto fora dele, sem cerca de código):
{"manchete": "1 frase que resume a semana (positiva e verdadeira)",
 "academia": "1-2 frases: quantas, quais, o que o parecer das sessões mostrou",
 "corrida": "1-2 frases: o que foi feito vs plano, FC/pace quando houver",
 "destaque": "a melhor coisa da semana",
 "atencao": "1 ponto de atenção concreto, ou string vazia se não houver",
 "ajuste": "UMA ação simples para a próxima semana",
 "proxima_semana": "1 frase com o que vem (o plano da próxima semana)"}"""


def ini_semana(d):
    return d - timedelta(days=d.weekday())


def contexto_semana(ini, plano, hist, analises, forca, app):
    fim = ini + timedelta(days=6)
    di, df = ini.isoformat(), fim.isoformat()
    na = lambda d: di <= d <= df  # noqa: E731
    gym_por_dia = plano.get("GYM_POR_DIA") or []
    plan_gym, plan_cor = [], []
    for i in range(7):
        d = ini + timedelta(days=i)
        js = (d.weekday() + 1) % 7  # índice do JS (0 = domingo)
        if js < len(gym_por_dia) and gym_por_dia[js]:
            plan_gym.append(f"{DIAS[i]} {gym_por_dia[js]}")
    for data, tipo, nome in plano.get("CORRIDAS", []):
        if na(data):
            plan_cor.append(f"{DIAS[datetime.strptime(data, '%Y-%m-%d').weekday()]}: {nome}")
    prox_ini, prox_fim = (fim + timedelta(days=1)).isoformat(), (fim + timedelta(days=7)).isoformat()
    prox_cor = [nome for data, _, nome in plano.get("CORRIDAS", []) if prox_ini <= data <= prox_fim]
    cp = next((c for c in plano.get("CHECKPOINTS", []) if c["date"] > df), None)
    corridas = [{k: c.get(k) for k in ("date", "distanciaKm", "paceMedio", "fcMedia", "tipoPlano")} for c in hist.get("corridas", []) if na(c.get("date", ""))]
    pareceres_cor = [{"date": a["date"], "resumo": (a.get("ia") or {}).get("resumo"), "nota": (a.get("ia") or {}).get("nota_execucao")}
                     for a in analises.get("analises", []) if na(a.get("date", "")) and a.get("ia")]
    sessoes = [{"date": a["date"], "minutos": (a.get("sessao") or {}).get("minutos"), "series": (a.get("sessao") or {}).get("series"),
                "resumo": (a.get("ia") or {}).get("resumo"), "nota": (a.get("ia") or {}).get("nota_execucao"),
                "outra_academia": bool(a.get("outraAcademia")), "versao_curta": bool(a.get("versaoCurta"))}
               for a in forca.get("analises", []) if na(a.get("date", ""))]
    extras = [{k: x.get(k) for k in ("date", "tipo", "minutos")} for x in hist.get("extras", []) if na(x.get("date", ""))]
    return {
        "semana": f"{di} a {df}",
        "plano": {"academia": plan_gym, "corridas": plan_cor},
        "garmin": {"corridas": corridas, "sessoes_forca": sessoes, "extras": extras},
        "pareceres_das_corridas": pareceres_cor,
        "marcado_no_app": app or "não enviado (use só o Garmin)",
        "proxima_semana": {"corridas": prox_cor, "academia": plan_gym and "mesma divisão Ter–Sex"},
        "proximo_teste": cp,
    }


def validar(r):
    for k in ("manchete", "academia", "corrida", "destaque", "ajuste", "proxima_semana"):
        if not isinstance(r.get(k), str) or not r[k].strip():
            raise ValueError(f"resumo sem '{k}'")
    r.setdefault("atencao", "")
    return r


def chamar(contexto):
    prompt = f"{SYSTEM_SEMANA}\n\nDADOS DA SEMANA:\n{json.dumps(contexto, ensure_ascii=False, indent=1)}"
    if os.environ.get("CLAUDE_CODE_OAUTH_TOKEN") and shutil.which("claude"):
        try:
            env = {k: v for k, v in os.environ.items() if k != "ANTHROPIC_API_KEY"}
            r = subprocess.run(["claude", "-p", prompt, "--output-format", "json", "--tools", "", "--max-turns", "1", "--model", A.MODELO_CLAUDE],
                               capture_output=True, text=True, encoding="utf-8", timeout=A.TIMEOUT_CLAUDE, env=env)
            saida = json.loads(r.stdout or "{}")
            if r.returncode == 0 and not saida.get("is_error"):
                return validar(A.extrair_json(saida.get("result"))), A.ROTULO_CLAUDE.get(A.MODELO_CLAUDE, "Claude")
            print(f"[aviso] Claude falhou no resumo: {str(saida.get('result') or r.stderr)[:200]}", file=sys.stderr)
        except Exception as e:  # noqa: BLE001
            print(f"[aviso] Claude indisponível no resumo: {e}", file=sys.stderr)
    corpo = {"contents": [{"role": "user", "parts": [{"text": prompt}]}],
             "generationConfig": {"temperature": 0.4, "responseMimeType": "application/json"}}
    resp = A._post_gemini(A.MODELO_GEMINI, os.environ["GEMINI_API_KEY"], corpo)
    return validar(A.extrair_json(resp["candidates"][0]["content"]["parts"][0]["text"])), "Gemini " + A.MODELO_GEMINI.replace("gemini-", "")


def semana_alvo(agora, pedido):
    """Semana a resumir: a pedida pelo app; senão domingo ≥19h = a atual, segunda <14h = a anterior."""
    if pedido.get("semana"):
        return datetime.strptime(pedido["semana"], "%Y-%m-%d").date(), True
    d = agora.date()
    if agora.weekday() == 6 and agora.hour >= 19:
        return ini_semana(d), False
    if agora.weekday() == 0 and agora.hour < 14:
        return ini_semana(d) - timedelta(days=7), False
    return None, False


def main():
    try:
        pedido = json.loads(os.environ.get("RESUMO_SEMANA") or "{}")
    except json.JSONDecodeError:
        pedido = {}
    agora = datetime.now(A.BRT)
    ini, forcar = semana_alvo(agora, pedido)
    if not ini:
        return
    doc = A.carregar_json(ARQ_SEMANAS, {"schema": 1, "semanas": []})
    chave = ini.isoformat()
    if not forcar and any(s["semana"] == chave for s in doc["semanas"]):
        return
    plano = json.loads(A.ARQ_PLANO.read_text(encoding="utf-8"))
    ctx = contexto_semana(ini, plano, A.carregar_json(A.ARQ_HISTORICO, {}), A.carregar_json(A.ARQ_ANALISES, {}),
                          A.carregar_json(A.ARQ_FORCA, {}), pedido.get("app"))
    res, modelo = chamar(ctx)
    doc["semanas"] = [s for s in doc["semanas"] if s["semana"] != chave] + [
        {"semana": chave, "geradoEm": agora.isoformat(timespec="seconds"), "modelo": modelo, **res}]
    doc["semanas"] = sorted(doc["semanas"], key=lambda s: s["semana"])[-30:]
    doc["atualizadoEm"] = agora.isoformat(timespec="seconds")
    A.escrever_json(ARQ_SEMANAS, doc)
    print(f"[ok] resumo da semana {chave} ({modelo})")


if __name__ == "__main__":
    main()
