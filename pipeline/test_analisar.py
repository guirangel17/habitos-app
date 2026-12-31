#!/usr/bin/env python3
"""Testes das funções puras do pipeline (sem rede): python3 pipeline/test_analisar.py"""
import io
import json
import unittest
import urllib.error

import forca

from clima import extrair_janelas
from datetime import datetime, timedelta, timezone

import analisar
from analisar import (
    COD_TIMEOUT, FalhaIA, MSG_FALHA, TIPOS_CORRIDA, ZONAS_FC, avaliar_bloqueio, calcular_tendencias,
    chamar_gemini, codigo_da_falha, compactar_atividade,
    compactar_forca, corrida_do_dia, deriva_cardiaca, eh_corrida_z2, extrair_fc_details, fmt_pace,
    cadencia_de_referencia, contexto_de_retorno, modelo_indisponivel, pace_seg, proxima_corrida,
    resolver_push_erro, resumir_splits, status_das_falhas,
    tipo_atividade, trocar_de_modelo, validar_ia, zonas_de_pontos,
)

BRT = timezone(timedelta(hours=-3))

CORRIDAS = [
    ["2026-07-05", "prova", "PROVA 5 km"],
    ["2026-07-08", "leve", "5 km leve"],
    ["2026-07-13", "longo", "LONGO 10 km (Z2)"],
]


class TestPuras(unittest.TestCase):
    def test_fmt_pace(self):
        self.assertEqual(fmt_pace(391), "6:31")
        self.assertEqual(fmt_pace(360), "6:00")
        self.assertIsNone(fmt_pace(None))

    def test_pace_seg(self):
        # 4860 m em 1900 s → 391,0 s/km
        self.assertAlmostEqual(pace_seg(4860.4, 1900.4), 391.0, places=1)
        self.assertIsNone(pace_seg(50, 30))  # curto demais

    def test_zonas_cobrem_todas_as_fcs(self):
        for fc in range(40, 220):
            faixas = [z for z, lo, hi in ZONAS_FC if lo <= fc <= hi]
            self.assertEqual(len(faixas), 1, f"fc {fc} em {faixas}")

    def test_zonas_de_pontos_uniforme(self):
        # 50 amostras em Z2 (140) + 50 em Z4 (170), sem timestamp → 50/50
        pontos = [(140, None)] * 50 + [(170, None)] * 50
        z = zonas_de_pontos(pontos)
        self.assertEqual(z["z2"], 50)
        self.assertEqual(z["z4"], 50)
        self.assertEqual(sum(z.values()), 100)

    def test_zonas_de_pontos_com_timestamp_e_buraco(self):
        # buraco de 10 min entre amostras é limitado a 60s
        pontos = [(140, 0), (140, 1000), (170, 601_000), (170, 602_000)]
        z = zonas_de_pontos(pontos * 5)  # ≥10 amostras
        self.assertEqual(sum(z.values()), 100)

    def test_zonas_poucas_amostras(self):
        self.assertIsNone(zonas_de_pontos([(140, None)] * 5))

    def test_extrair_fc_details_descarta_gps(self):
        details = {
            "metricDescriptors": [
                {"key": "directLatitude", "metricsIndex": 0},
                {"key": "directHeartRate", "metricsIndex": 1},
                {"key": "directTimestamp", "metricsIndex": 2},
            ],
            "activityDetailMetrics": [
                {"metrics": [-19.85, 145, 1000]},
                {"metrics": [-19.86, 150, 2000]},
                {"metrics": [-19.87, None, 3000]},
            ],
        }
        pts = extrair_fc_details(details)
        self.assertEqual(pts, [(145, 1000), (150, 2000)])
        self.assertNotIn(-19.85, [p[0] for p in pts])

    def test_resumir_splits(self):
        laps = [
            {"distance": 1000, "movingDuration": 405, "averageHR": 148.4},
            {"distance": 1000, "movingDuration": 391, "averageHR": 155.0},
            {"distance": 120, "movingDuration": 50, "averageHR": 160},  # parcial curto: fora
        ]
        s = resumir_splits(laps)
        self.assertEqual(len(s), 2)
        self.assertEqual(s[0], {"km": 1, "pace": "6:45", "fc": 148})

    def test_tipo_atividade(self):
        # forma CRUA da API (a que o Actions recebe): typeKey aninhado em activityType —
        # foi o bug que zerava o filtro e deixava historico/analises vazios
        self.assertEqual(tipo_atividade({"activityType": {"typeKey": "running"}}), "running")
        self.assertIn(tipo_atividade({"activityType": {"typeKey": "treadmill_running"}}), TIPOS_CORRIDA)
        self.assertEqual(tipo_atividade({"typeKey": "running"}), "running")  # forma achatada
        self.assertNotIn(tipo_atividade({"activityType": {"typeKey": "cycling"}}), TIPOS_CORRIDA)
        self.assertIsNone(tipo_atividade({}))

    def test_extrair_janelas_clima(self):
        horas = [f"2026-07-08T{h:02d}:00" for h in range(24)] + [f"2026-07-09T{h:02d}:00" for h in range(24)]
        hourly = {
            "time": horas,
            "temperature_2m": [15 + i * 0.5 for i in range(48)],
            "precipitation_probability": list(range(48)),
            "relative_humidity_2m": [60] * 48,
        }
        j = extrair_janelas(hourly, "2026-07-08")
        self.assertEqual([p["quando"] for p in j],
                         ["2026-07-08T06:00", "2026-07-08T19:00", "2026-07-09T06:00", "2026-07-09T19:00"])
        self.assertEqual(j[0], {"quando": "2026-07-08T06:00", "temp": 18, "chuvaPct": 6, "umidade": 60})
        self.assertEqual(j[2]["temp"], 30)  # índice 30 → 15 + 15
        self.assertEqual(extrair_janelas({}, "2026-07-08"), [])

    def test_projecao_18k(self):
        corridas = [
            {"date": "2026-05-13", "paceSeg": 360, "fcMedia": 165, "distanciaKm": 5.0},  # melhor esforço
            {"date": "2026-06-20", "paceSeg": 415, "fcMedia": 147, "distanciaKm": 12},   # Z2, não conta
        ]
        p = calcular_tendencias(corridas, "2026-07-08")["projecao18k"]
        self.assertEqual(p["base"], {"date": "2026-05-13", "km": 5.0, "pace": "6:00"})
        self.assertEqual(p["otimista"], {"tempo": "1h57", "pace": "6:29"})
        self.assertEqual(p["conservador"], {"tempo": "2h03", "pace": "6:49"})
        # esforço com mais de 12 semanas não serve de base → sem projeção
        velho = [{"date": "2026-03-01", "paceSeg": 360, "fcMedia": 165, "distanciaKm": 5.0}]
        self.assertIsNone(calcular_tendencias(velho, "2026-07-08")["projecao18k"])

    def test_deriva_cardiaca(self):
        # 10 km a 6:00/km: 1ª metade FC 145, 2ª metade FC 152 no mesmo pace →
        # custo cardíaco sobe 152/145 - 1 = +4.8%
        laps = [{"distance": 1000, "movingDuration": 360.0, "averageHR": 145 if i < 5 else 152}
                for i in range(10)]
        self.assertAlmostEqual(deriva_cardiaca(laps), 4.8, places=1)
        # FC e pace idênticos nas duas metades → deriva 0
        constantes = [{"distance": 1000, "movingDuration": 360.0, "averageHR": 148} for _ in range(10)]
        self.assertEqual(deriva_cardiaca(constantes), 0.0)
        # curta demais (<8 km) ou sem FC → None
        self.assertIsNone(deriva_cardiaca(laps[:6]))
        self.assertIsNone(deriva_cardiaca([{"distance": 1000, "movingDuration": 360.0}] * 10))
        self.assertIsNone(deriva_cardiaca(None))

    def test_corrida_do_dia_e_proxima(self):
        self.assertEqual(corrida_do_dia("2026-07-08", CORRIDAS)["tipo"], "leve")
        self.assertIsNone(corrida_do_dia("2026-07-09", CORRIDAS))
        self.assertEqual(proxima_corrida("2026-07-08", CORRIDAS)["tipo"], "longo")

    def test_compactar_e_z2(self):
        a = {"activityId": 1, "startTimeLocal": "2026-07-05 08:22:20", "distance": 4860.4,
             "duration": 1903.0, "movingDuration": 1900.4, "averageHR": 158.0, "maxHR": 172.0,
             "averageRunningCadenceInStepsPerMinute": 161.3, "vO2MaxValue": 48.0,
             "aerobicTrainingEffect": 3.79, "typeKey": "running"}
        c = compactar_atividade(a, CORRIDAS)
        self.assertEqual(c["date"], "2026-07-05")
        self.assertEqual(c["tipoPlano"], "prova")
        self.assertEqual(c["paceMedio"], "6:31")
        self.assertEqual(c["paradoPct"], 0)  # 1900.4s em movimento de 1903s totais
        self.assertAlmostEqual(c["ef"], 4860.4 / (158.0 * 1900.4 / 60), places=3)  # m/batimento
        self.assertFalse(eh_corrida_z2(c))  # FC 158 > 152
        c2 = dict(c, fcMedia=145, distanciaKm=10.0)
        self.assertTrue(eh_corrida_z2(c2))
        # corrida social: FC baixa e distância ok, mas 27% parado — fora da curva Z2
        self.assertFalse(eh_corrida_z2(dict(c2, paradoPct=27)))
        self.assertTrue(eh_corrida_z2(dict(c2, paradoPct=None)))  # sem movingDuration = confia

    def test_compactar_forca(self):
        a = {"activityId": 9, "startTimeLocal": "2026-07-09 19:02:11", "duration": 2710.0,
             "movingDuration": 2400.0, "activityName": "Força B — inferiores",
             "activityType": {"typeKey": "strength_training"}}
        f = compactar_forca(a)
        # 45 = duration TOTAL (2710s), não movingDuration: descanso entre séries conta
        self.assertEqual(f, {"date": "2026-07-09", "activityId": 9, "minutos": 45,
                             "nome": "Força B — inferiores"})
        self.assertIsNone(compactar_forca({"activityId": 1})["minutos"])  # sem duração

    def test_tendencias(self):
        corridas = [
            {"date": "2026-04-01", "paceSeg": 450, "fcMedia": 145, "distanciaKm": 10, "cadencia": 158, "vo2max": 46, "ef": 0.90},
            {"date": "2026-04-15", "paceSeg": 440, "fcMedia": 148, "distanciaKm": 12, "cadencia": 159, "vo2max": 46, "ef": 0.91},
            {"date": "2026-06-20", "paceSeg": 415, "fcMedia": 147, "distanciaKm": 12, "cadencia": 162, "vo2max": 48, "ef": 0.95},
            {"date": "2026-07-01", "paceSeg": 410, "fcMedia": 146, "distanciaKm": 14, "cadencia": 163, "vo2max": 48, "ef": 0.97},
            {"date": "2026-07-02", "paceSeg": 481, "fcMedia": 127, "distanciaKm": 6, "cadencia": 120, "vo2max": 47, "paradoPct": 27, "ef": 1.10},  # social
            {"date": "2026-07-06", "paceSeg": 590, "fcMedia": 170, "distanciaKm": 5, "cadencia": 165, "vo2max": 48, "ef": 0.88},  # não-Z2
        ]
        t = calcular_tendencias(corridas, "2026-07-08")
        self.assertEqual(len(t["paceZ2Serie"]), 4)  # FC 170 e a social (27% parada) ficam fora
        self.assertEqual(t["cadencia4Sem"], round((162 + 163 + 165) / 3))  # social não derruba a cadência
        # EF usa as limpas até Z3: FC 170 (esforço anaeróbio) e social ficam fora
        self.assertEqual(len(t["efSerie"]), 4)
        self.assertEqual(t["efAtual"], round((0.91 + 0.95 + 0.97) / 3, 3))
        self.assertEqual(t["efHa8Sem"], round((0.90 + 0.91) / 2, 3))  # só as ≤ 2026-05-13
        # 12 semanas de volume, segunda a segunda, semana vazia = 0
        self.assertEqual(len(t["kmSemanas"]), 12)
        self.assertEqual(t["kmSemanas"][-1], {"semana": "2026-07-06", "km": 5})
        self.assertEqual(t["kmSemanas"][-2], {"semana": "2026-06-29", "km": 20.0})  # 14 + social 6 (volume conta tudo)
        self.assertEqual(t["kmSemanas"][0]["km"], 0)
        # longão por mês
        self.assertEqual(t["longaoMes"], [
            {"mes": "2026-04", "km": 12, "date": "2026-04-15"},
            {"mes": "2026-06", "km": 12, "date": "2026-06-20"},
            {"mes": "2026-07", "km": 14, "date": "2026-07-01"},
        ])
        self.assertEqual(t["paceZ2Ha8Sem"], fmt_pace((450 + 440) / 2))  # só as ≤ 2026-05-13
        self.assertIsNotNone(t["paceZ2Atual"])
        self.assertEqual(t["vo2max"]["atual"], 48)
        self.assertEqual(t["vo2max"]["ha8Sem"], 46)
        self.assertGreater(t["kmPorSemana4Sem"], 0)

    def test_validar_ia(self):
        ok = {"resumo": "x", "comparacao_plano": "y", "proxima_dica": "z",
              "pontos_fortes": ["a"], "pontos_atencao": []}
        self.assertEqual(validar_ia(ok), ok)
        with self.assertRaises(ValueError):
            validar_ia(dict(ok, pontos_fortes=[]))
        with self.assertRaises(ValueError):
            validar_ia(dict(ok, resumo=""))



class TestForca(unittest.TestCase):
    """Funções puras da análise de musculação (forca.py)."""

    def _sets(self, *itens):
        return {"exerciseSets": list(itens)}

    def _set(self, reps, peso_g, dur=45, nome="BARBELL_BENCH_PRESS", cat="BENCH_PRESS", tipo="ACTIVE"):
        return {"setType": tipo, "repetitionCount": reps, "weight": peso_g, "duration": dur,
                "exercises": [{"name": nome, "category": cat}]}

    def _ex(self, series, nome="BARBELL_BENCH_PRESS", cat="BENCH_PRESS"):
        return {"nome": nome, "categoria": cat, "series": series}

    def test_normalizar_sets(self):
        payload = self._sets(
            self._set(10, 60000),
            {"setType": "REST", "duration": 90},                      # descartado
            self._set(11, 60000),
            self._set(12, 14000, nome="DUMBBELL_LATERAL_RAISE", cat="LATERAL_RAISE"),
            self._set(8, None, nome="PULL_UP", cat="PULL_UP"),        # peso corporal
        )
        exs = forca.normalizar_sets(payload)
        self.assertEqual([e["nome"] for e in exs], ["BARBELL_BENCH_PRESS", "DUMBBELL_LATERAL_RAISE", "PULL_UP"])
        self.assertEqual(exs[0]["series"], [{"reps": 10, "kg": 60.0, "s": 45}, {"reps": 11, "kg": 60.0, "s": 45}])
        self.assertIsNone(exs[2]["series"][0]["kg"])                  # null ≠ 0
        self.assertEqual(forca.normalizar_sets({}), [])
        self.assertEqual(forca.normalizar_sets(None), [])

    def test_extrair_json_claude(self):
        self.assertEqual(analisar.extrair_json('```json\n{"a": 1}\n```')["a"], 1)
        self.assertEqual(analisar.extrair_json('Aqui está:\n{"a": {"b": 2}}\nPronto.')["a"]["b"], 2)
        with self.assertRaises(ValueError):
            analisar.extrair_json("sem json aqui")
        p = analisar.prompt_claude({"x": 1}, "SISTEMA")
        self.assertTrue(p.startswith("SISTEMA") and "proxima_dica" in p and '"x": 1' in p)

    def test_chamar_ia_cai_no_gemini(self):
        import os
        antigo = (os.environ.get("CLAUDE_CODE_OAUTH_TOKEN"), analisar.chamar_gemini)
        os.environ["CLAUDE_CODE_OAUTH_TOKEN"] = "x"
        analisar.chamar_claude, original = (lambda c, s=None: (_ for _ in ()).throw(RuntimeError("limite"))), analisar.chamar_claude
        analisar.chamar_gemini = lambda k, c, s=None: {"ok": True}
        analisar._MODELO.pop("claude_falhou", None)
        try:
            self.assertEqual(analisar.chamar_ia("k", {}), {"ok": True, "modelo": "Gemini 3.5 flash"})
            self.assertIn("limite", analisar._MODELO["claude_falhou"])
        finally:
            analisar.chamar_claude, analisar.chamar_gemini = original, antigo[1]
            analisar._MODELO.pop("claude_falhou", None); analisar._MODELO.pop("usado", None)
            if antigo[0] is None: os.environ.pop("CLAUDE_CODE_OAUTH_TOKEN", None)

    def test_compactar_extra(self):
        nat = {"activityType": {"typeKey": "lap_swimming"}, "duration": 2100, "startTimeLocal": "2027-01-08 07:10:00",
               "activityId": 9, "averageHR": 131.4, "distance": 1500.0, "activityName": "Natação", "startLatitude": -19.9}
        x = analisar.compactar_extra(nat)
        self.assertEqual((x["tipo"], x["minutos"], x["fcMedia"], x["distanciaKm"], x["date"]), ("natacao", 35, 131, 1.5, "2027-01-08"))
        self.assertNotIn("startLatitude", x)
        self.assertIsNone(analisar.compactar_extra({"activityType": {"typeKey": "running"}, "duration": 3000}))
        self.assertIsNone(analisar.compactar_extra({"activityType": {"typeKey": "walking"}, "duration": 200}))
        self.assertEqual(analisar.compactar_extra({"activityType": {"typeKey": "pilates"}, "duration": 3300, "startTimeLocal": "2027-02-01 18:00:00"})["tipo"], "pilates")

    def test_versao_curta(self):
        an = [{"activityId": 1, "date": "2026-12-30"}, {"activityId": 2, "date": "2026-12-30", "versaoCurta": True}]
        self.assertEqual([x["activityId"] for x in forca.aplicar_curto(an, {1, 2}, "2026-12-20")], [2])
        d = forca.digest_forca({}, None, None, False, [], [], versao_curta=True, outra_academia=True)
        self.assertIn("versao_curta", d)
        self.assertIn("sessao_em_outra_academia", d)

    def test_resumo_semana(self):
        import semana
        from datetime import datetime, date
        BRT = analisar.BRT
        self.assertEqual(semana.semana_alvo(datetime(2027, 1, 10, 20, tzinfo=BRT), {})[0], date(2027, 1, 4))  # domingo 20h
        self.assertEqual(semana.semana_alvo(datetime(2027, 1, 11, 9, tzinfo=BRT), {})[0], date(2027, 1, 4))   # segunda 9h
        self.assertIsNone(semana.semana_alvo(datetime(2027, 1, 12, 9, tzinfo=BRT), {})[0])                  # terça: nada
        self.assertEqual(semana.semana_alvo(datetime(2027, 1, 12, 9, tzinfo=BRT), {"semana": "2027-01-04"}), (date(2027, 1, 4), True))
        plano = {"GYM_POR_DIA": [None, None, "Superior A", "Inferior A", "Superior B", "Inferior B", None],
                 "CORRIDAS": [["2027-01-04", "longo", "LONGÃO 4 km"], ["2027-01-11", "longo", "LONGÃO 5,5 km"]],
                 "CHECKPOINTS": [{"date": "2027-03-10", "titulo": "TESTE 5 km", "alvo": "x"}]}
        hist = {"corridas": [{"date": "2027-01-04", "distanciaKm": 4.1, "paceMedio": "7:10", "fcMedia": 140}], "extras": [], "forcas": []}
        ctx = semana.contexto_semana(date(2027, 1, 4), plano, hist, {"analises": []}, {"analises": [{"date": "2027-01-06", "sessao": {"minutos": 40}, "versaoCurta": True, "ia": {"resumo": "ok"}}]}, None)
        self.assertEqual(ctx["plano"]["academia"], ["ter Superior A", "qua Inferior A", "qui Superior B", "sex Inferior B"])
        self.assertEqual(ctx["plano"]["corridas"], ["seg: LONGÃO 4 km"])
        self.assertEqual(ctx["proxima_semana"]["corridas"], ["LONGÃO 5,5 km"])
        self.assertTrue(ctx["garmin"]["sessoes_forca"][0]["versao_curta"])
        self.assertNotIn("peso", json.dumps(ctx))
        self.assertTrue(semana.validar({"manchete": "a", "academia": "b", "corrida": "c", "destaque": "d", "ajuste": "e", "proxima_semana": "f"}))

    def test_marcacoes_outra_academia(self):
        fora, normal = forca.ler_marcacoes_outra_academia("123, !456,abc,")
        self.assertEqual((fora, normal), ({123}, {456}))
        an = [{"activityId": 123}, {"activityId": 456, "outraAcademia": True}, {"activityId": 789}, {"activityId": 124, "outraAcademia": True}]
        self.assertEqual([x["activityId"] for x in forca.aplicar_marcacoes(an, {123, 124}, {456})], [789, 124])
        velho = [{"activityId": 1, "date": "2026-01-01"}]
        self.assertEqual(len(forca.aplicar_marcacoes(velho, {1}, set(), "2026-12-01")), 1)

    def test_outra_academia(self):
        self.assertTrue(forca.eh_outra_academia("27 Superior B - outra academia"))
        self.assertTrue(forca.eh_outra_academia("Treino OUTRA ACADEMIA"))
        self.assertFalse(forca.eh_outra_academia("27 Superior B"))
        self.assertFalse(forca.eh_outra_academia(None))
        an = [{"date": "2026-12-17", "activityId": 1, "sessao": {"exercicios": [{"nome": "X"}]}},
              {"date": "2026-12-24", "activityId": 2, "outraAcademia": True, "sessao": {"exercicios": [{"nome": "X"}]}}]
        self.assertEqual(forca.baseline_mesmo_dia("2026-12-31", 3, an)["date"], "2026-12-17")
        self.assertIn("sessao_em_outra_academia", forca.digest_forca({}, None, None, False, [], [], outra_academia=True))

    def test_eh_pulado(self):
        self.assertTrue(forca.eh_pulado([{"reps": 0, "kg": None, "s": 2}, {"reps": 0, "kg": 0, "s": 1}]))
        # exercício por TEMPO (prancha): reps 0 mas 30s de duração = executado
        self.assertFalse(forca.eh_pulado([{"reps": 0, "kg": None, "s": 30}]))
        self.assertFalse(forca.eh_pulado([{"reps": 0, "kg": 20.0, "s": 2}]))
        self.assertFalse(forca.eh_pulado([]))
        # v9: fora dos exercícios por tempo, a duração não importa — 0×0 é pulado mesmo com 40s
        self.assertTrue(forca.eh_pulado([{"reps": 0, "kg": 0, "s": 40}], "LEG_PRESS"))
        self.assertFalse(forca.eh_pulado([{"reps": 0, "kg": None, "s": 30}], "PLANK"))
        self.assertTrue(forca.eh_pulado([{"reps": 0, "kg": None, "s": 3}], "PLANK"))

    def test_dia_semana_js(self):
        self.assertEqual(forca.dia_semana_js("2026-07-09"), 4)   # quinta
        self.assertEqual(forca.dia_semana_js("2026-07-12"), 0)   # domingo
        self.assertEqual(forca.dia_semana_js("2026-07-13"), 1)   # segunda

    def test_parear_exercicios(self):
        atual = [self._ex([{"reps": 10, "kg": 60.0, "s": 45}]),
                 self._ex([{"reps": 12, "kg": 30.0, "s": 40}], nome="DUMBBELL_LUNGE", cat="LUNGE"),
                 self._ex([{"reps": 15, "kg": 25.0, "s": 40}], nome="NOVO_EXERCICIO", cat=None)]
        anterior = [self._ex([{"reps": 9, "kg": 60.0, "s": 45}]),
                    self._ex([{"reps": 10, "kg": 28.0, "s": 40}], nome="BULGARIAN_SPLIT_SQUAT", cat="LUNGE")]
        pares = forca.parear_exercicios(atual, anterior)
        self.assertEqual(pares[0][1]["nome"], "BARBELL_BENCH_PRESS")     # nome exato
        self.assertEqual(pares[1][1]["nome"], "BULGARIAN_SPLIT_SQUAT")   # substituição via categoria
        self.assertIsNone(pares[2][1])                                    # sem par = novo

    def test_status_progressao(self):
        ex = lambda kg, reps: self._ex([{"reps": reps, "kg": kg, "s": 45}])
        up = forca.status_progressao(ex(62.5, 9), ex(60.0, 11))
        self.assertEqual(up["status"], "carga_up")                        # ciclo da progressão dupla
        self.assertEqual(up["deltaCarga"], 2.5)
        self.assertEqual(up["deltaReps"], -2)                             # reps caindo = método funcionando
        self.assertEqual(forca.status_progressao(ex(60.0, 11), ex(60.0, 10))["status"], "reps_up")
        self.assertEqual(forca.status_progressao(ex(60.0, 10), ex(60.0, 10))["status"], "igual")
        self.assertEqual(forca.status_progressao(ex(55.0, 10), ex(60.0, 10))["status"], "ajuste")
        self.assertEqual(forca.status_progressao(ex(60.0, 10), None)["status"], "novo")
        pulado = self._ex([{"reps": 0, "kg": 0, "s": 2}])
        self.assertEqual(forca.status_progressao(pulado, ex(60.0, 10))["status"], "pulado")

    def test_estagnado(self):
        s = lambda: {"series": [{"reps": 10, "kg": 60.0, "s": 45}]}
        self.assertTrue(forca.estagnado([s(), s(), s()]))
        self.assertFalse(forca.estagnado([s(), s()]))
        diferente = {"series": [{"reps": 11, "kg": 60.0, "s": 45}]}
        self.assertFalse(forca.estagnado([s(), s(), diferente]))

    def test_volume_kg(self):
        exs = [self._ex([{"reps": 10, "kg": 60.0, "s": 45}, {"reps": 8, "kg": None, "s": 45}]),
               self._ex([{"reps": 0, "kg": 0, "s": 2}], nome="TIBIALIS", cat=None)]
        self.assertEqual(forca.volume_kg(exs), 600)                       # None e pulado contam 0

    def test_eh_semana_deload(self):
        corridas = [["2026-08-31", "longo", "LONGO 10 km — DELOAD (academia: metade das séries)"],
                    ["2026-09-07", "longo", "LONGO 14km dividido"]]
        self.assertTrue(forca.eh_semana_deload("2026-09-02", corridas))   # qua da semana do deload
        self.assertTrue(forca.eh_semana_deload("2026-09-06", corridas))   # domingo ainda é a mesma semana
        self.assertFalse(forca.eh_semana_deload("2026-09-09", corridas))
        self.assertFalse(forca.eh_semana_deload("2026-08-30", corridas))  # domingo ANTES do deload

    def test_resumir_sessao_e_baseline(self):
        exercicios = [self._ex([{"reps": 11, "kg": 60.0, "s": 45}] * 4),
                      self._ex([{"reps": 0, "kg": 0, "s": 2}] * 3, nome="TIBIALIS_RAISE", cat=None)]
        baseline = {"date": "2026-07-02", "activityId": 1, "geradoEm": "x",
                    "sessao": {"exercicios": [self._ex([{"reps": 10, "kg": 60.0, "s": 45}] * 4)]}}
        sessao = forca.resumir_sessao(52, exercicios, baseline)
        self.assertEqual(sessao["series"], 7)
        self.assertEqual(sessao["volumeKg"], 4 * 11 * 60)
        self.assertEqual(sessao["exercicios"][0]["status"], "reps_up")
        self.assertEqual(sessao["exercicios"][1]["status"], "pulado")
        # baseline: mesmo weekday mais recente; a 1ª do dia vira baseline da 2ª
        analises = [baseline,
                    {"date": "2026-07-09", "activityId": 2, "geradoEm": "a",
                     "sessao": {"exercicios": [self._ex([{"reps": 1, "kg": 1, "s": 5}])]}},
                    {"date": "2026-07-08", "activityId": 3, "geradoEm": "b",
                     "sessao": {"exercicios": [self._ex([{"reps": 1, "kg": 1, "s": 5}])]}}]
        b = forca.baseline_mesmo_dia("2026-07-09", 99, analises)
        self.assertEqual(b["activityId"], 2)                              # qui 09/07 > qui 02/07; qua 08/07 fora
        self.assertIsNone(forca.baseline_mesmo_dia("2026-07-11", 99, analises))


class TestAvaliarBloqueio(unittest.TestCase):
    def setUp(self):
        self.agora = datetime(2026, 7, 22, 12, 0, tzinfo=BRT)
        self.ts = self.agora.isoformat(timespec="seconds")

    def test_run_ok_grava_ultimo_sucesso_e_nada_mais(self):
        r = avaliar_bloqueio({"ultimoSucesso": "2026-07-20T09:00:00-03:00"}, "ok", self.ts, self.agora, 20, 12)
        self.assertEqual(r, {"ultimoSucesso": self.ts})  # ok reseta o rastreio, sem sustentado/alerta

    def test_bloqueio_transiente_nao_alerta(self):
        # último ok há 3h → transiente, sem sustentado nem alerta
        prev = {"ultimoSucesso": "2026-07-22T09:00:00-03:00"}
        r = avaliar_bloqueio(prev, "garmin_bloqueio", self.ts, self.agora, 20, 12)
        self.assertEqual(r["ultimoSucesso"], prev["ultimoSucesso"])
        self.assertNotIn("sustentado", r)
        self.assertNotIn("alertar", r)

    def test_bloqueio_sustentado_alerta_primeira_vez(self):
        # último ok há ~26h, nunca alertou → sustentado + alertar
        prev = {"ultimoSucesso": "2026-07-21T10:00:00-03:00"}
        r = avaliar_bloqueio(prev, "garmin_bloqueio", self.ts, self.agora, 20, 12)
        self.assertTrue(r["sustentado"])
        self.assertEqual(r["horasSemSucesso"], 26)
        self.assertTrue(r["alertar"])

    def test_sustentado_nao_repete_alerta_dentro_da_janela(self):
        prev = {"ultimoSucesso": "2026-07-21T10:00:00-03:00", "ultimoAlertaTs": "2026-07-22T06:00:00-03:00"}
        r = avaliar_bloqueio(prev, "garmin_bloqueio", self.ts, self.agora, 20, 12)  # alertou há 6h < 12h
        self.assertTrue(r["sustentado"])
        self.assertFalse(r["alertar"])
        self.assertEqual(r["ultimoAlertaTs"], prev["ultimoAlertaTs"])  # carrega o ts p/ não perder

    def test_sustentado_realerta_apos_janela(self):
        prev = {"ultimoSucesso": "2026-07-20T10:00:00-03:00", "ultimoAlertaTs": "2026-07-21T20:00:00-03:00"}
        r = avaliar_bloqueio(prev, "garmin_bloqueio", self.ts, self.agora, 20, 12)  # alertou há 16h > 12h
        self.assertTrue(r["alertar"])

    def test_garmin_auth_tambem_conta_como_sustentado(self):
        prev = {"ultimoSucesso": "2026-07-21T10:00:00-03:00"}
        r = avaliar_bloqueio(prev, "garmin_auth", self.ts, self.agora, 20, 12)
        self.assertTrue(r["sustentado"])

    def test_sem_ultimo_sucesso_previo_usa_agora(self):
        # primeiro run já bloqueado, sem histórico → ancora em agora, não vira sustentado na hora
        r = avaliar_bloqueio({}, "garmin_bloqueio", self.ts, self.agora, 20, 12)
        self.assertEqual(r["ultimoSucesso"], self.ts)
        self.assertNotIn("sustentado", r)


class TestResolverPushErro(unittest.TestCase):
    """v7.20: o pushErro não pode evaporar num run que nem tentou notificar (bug de 29/07/2026)."""

    ERRO = "WebPushException: Push failed: 410 Gone"

    def test_falha_grava_o_erro(self):
        self.assertEqual(resolver_push_erro({}, False, self.ERRO), self.ERRO)

    def test_run_sem_push_carrega_erro_anterior(self):
        # o caso do bug: análise nova falhou o push às 18:58, o cron das 19:22 rodou vazio
        self.assertEqual(resolver_push_erro({"pushErro": self.ERRO}, False, None), self.ERRO)

    def test_entrega_limpa_o_erro(self):
        self.assertIsNone(resolver_push_erro({"pushErro": self.ERRO}, True, None))

    def test_falha_nova_sobrepoe_erro_antigo(self):
        self.assertEqual(resolver_push_erro({"pushErro": "erro velho"}, False, self.ERRO), self.ERRO)

    def test_falha_manda_mesmo_com_outro_push_entregue(self):
        # dois pushes no mesmo run (teste + análise): a falha é o que precisa aparecer na saúde
        self.assertEqual(resolver_push_erro({}, True, self.ERRO), self.ERRO)

    def test_sem_historico_e_sem_tentativa_fica_limpo(self):
        self.assertIsNone(resolver_push_erro({}, False, None))
        self.assertIsNone(resolver_push_erro(None, False, None))


class TestModeloIndisponivel(unittest.TestCase):
    """Quando trocar de modelo e quando NÃO trocar (v7.24)."""

    def test_404_e_403_trocam(self):
        # 404 = modelo não existe nesta chave · 403 = sem acesso (Pro sem faturamento ativo)
        self.assertTrue(modelo_indisponivel(404, "models/gemini-3.5-flash is not found"))
        self.assertTrue(modelo_indisponivel(403, "permission denied"))

    def test_400_so_troca_se_citar_o_modelo(self):
        self.assertTrue(modelo_indisponivel(400, "Unsupported model: gemini-3.5-flash"))
        # 400 genérico é payload NOSSO: trocar de modelo esconderia o bug de verdade
        self.assertFalse(modelo_indisponivel(400, "Invalid JSON payload received"))
        self.assertFalse(modelo_indisponivel(400, ""))

    def test_transientes_nao_trocam(self):
        # 429/500/503 são retry com espera — o modelo está certo, a hora é que não
        for code in (429, 500, 503):
            self.assertFalse(modelo_indisponivel(code, "quota exceeded for model"))
        self.assertFalse(modelo_indisponivel(None, ""))


class TestTrocarDeModelo(unittest.TestCase):
    """Quem realmente decide a troca no run (v7.24)."""

    def test_indisponivel_troca_na_primeira(self):
        self.assertEqual(trocar_de_modelo(404, "model not found", 1), "indisponível")

    def test_quota_espera_os_retries_antes_de_desistir(self):
        # 429 costuma passar sozinho: só troca na última tentativa, depois das esperas
        self.assertIsNone(trocar_de_modelo(429, "quota", 1))
        self.assertEqual(trocar_de_modelo(429, "quota", 2), "sem quota")

    def test_erro_de_servidor_nunca_troca(self):
        # 500/503 é do lado deles — trocar de modelo não resolve e degradaria à toa
        self.assertIsNone(trocar_de_modelo(503, "", 2))
        self.assertIsNone(trocar_de_modelo(500, "", 3))


class TestCodigoDaFalha(unittest.TestCase):
    """v7.33 — o timeout que escapava do except e derrubava o run inteiro."""

    def test_timeout_de_leitura_e_reconhecido(self):
        # socket.timeout durante a leitura da resposta sobe como TimeoutError CRU
        self.assertEqual(codigo_da_falha(TimeoutError("The read operation timed out")), COD_TIMEOUT)

    def test_timeout_de_conexao_vem_embrulhado(self):
        # falha de conexão o urllib embrulha em URLError — o timeout mora no .reason
        self.assertEqual(codigo_da_falha(urllib.error.URLError(TimeoutError())), COD_TIMEOUT)

    def test_http_preserva_o_status(self):
        e = urllib.error.HTTPError("http://x", 429, "Too Many Requests", {}, io.BytesIO(b""))
        self.assertEqual(codigo_da_falha(e), 429)
        e.close()

    def test_erro_de_rede_comum_nao_vira_timeout(self):
        # sem code e sem timeout = None: "não sabemos classificar", e None não ganha retry
        self.assertIsNone(codigo_da_falha(urllib.error.URLError("dns")))


class TestTimeoutTrocaDeModelo(unittest.TestCase):
    """v7.33 — timeout segue a régua da quota: insiste uma vez, depois cai pro fallback."""

    def test_insiste_uma_vez_antes_de_trocar(self):
        self.assertIsNone(trocar_de_modelo(COD_TIMEOUT, "", 1))
        self.assertEqual(trocar_de_modelo(COD_TIMEOUT, "", 2), "lento demais")

    def test_quota_continua_como_era(self):
        self.assertIsNone(trocar_de_modelo(429, "quota", 1))
        self.assertEqual(trocar_de_modelo(429, "quota", 2), "sem quota")

    def test_ultima_tentativa_sem_code_nao_troca(self):
        self.assertIsNone(trocar_de_modelo(None, "", 3))


class TestChamarGeminiRetentaTimeout(unittest.TestCase):
    """O bug de verdade era o except, não a classificação: se TimeoutError sair da tupla,
    as 3 tentativas voltam a não acontecer e só este teste pega (29/09/2026)."""

    def setUp(self):
        self.orig_post, self.orig_modelo = analisar._post_gemini, dict(analisar._MODELO)
        self.chamadas = []

    def tearDown(self):
        analisar._post_gemini = self.orig_post
        analisar._MODELO.clear()
        analisar._MODELO.update(self.orig_modelo)

    def _resposta(self):
        ia = {"resumo": "r", "comparacao_plano": "c", "pontos_fortes": ["a"],
              "pontos_atencao": ["b"], "proxima_dica": "d", "nota_execucao": 8}
        return {"candidates": [{"content": {"parts": [{"text": json.dumps(ia)}]}}]}

    def test_timeout_repete_e_cai_pro_fallback(self):
        def falso(modelo, chave, corpo):
            self.chamadas.append(modelo)
            if len(self.chamadas) < 3:
                raise TimeoutError("The read operation timed out")
            return self._resposta()
        analisar._post_gemini = falso
        analisar._MODELO.update(atual=analisar.MODELO_GEMINI, trocou=None)
        self.assertEqual(chamar_gemini("k", {})["nota_execucao"], 8)
        # 3 chamadas, e a última já no fallback — insistir no modelo lento só queimaria 90 s
        self.assertEqual(len(self.chamadas), 3)
        self.assertEqual(self.chamadas[-1], analisar.MODELO_FALLBACK)

    def test_desistir_entrega_falha_rotulada_e_preserva_a_original(self):
        def falso(modelo, chave, corpo):
            self.chamadas.append(modelo)
            raise TimeoutError("The read operation timed out")
        analisar._post_gemini = falso
        analisar._MODELO.update(atual=analisar.MODELO_GEMINI, trocou=None)
        with self.assertRaises(FalhaIA) as ctx:
            chamar_gemini("k", {})
        self.assertEqual(ctx.exception.code, COD_TIMEOUT)
        self.assertIsInstance(ctx.exception.original, TimeoutError)

    def test_timeout_nao_dorme_os_30s_da_quota(self):
        # o request já esperou TIMEOUT_GEMINI s; dormir de novo estouraria o job de 10 min
        dormiu = []
        orig_sleep, analisar.time.sleep = analisar.time.sleep, dormiu.append
        try:
            def falso(modelo, chave, corpo):
                self.chamadas.append(modelo)
                if len(self.chamadas) < 2:
                    raise TimeoutError("timed out")
                return self._resposta()
            analisar._post_gemini = falso
            analisar._MODELO.update(atual=analisar.MODELO_GEMINI, trocou=None)
            chamar_gemini("k", {})
        finally:
            analisar.time.sleep = orig_sleep
        self.assertEqual(dormiu, [])


class TestStatusDasFalhas(unittest.TestCase):
    """v7.33 — o rótulo tem que dizer a verdade: antes QUALQUER falha virava gemini_quota."""

    def test_timeout_nao_se_disfarca_de_quota(self):
        self.assertEqual(status_das_falhas([COD_TIMEOUT]), "gemini_timeout")
        self.assertEqual(status_das_falhas([COD_TIMEOUT, COD_TIMEOUT]), "gemini_timeout")

    def test_quota_de_verdade(self):
        self.assertEqual(status_das_falhas([429]), "gemini_quota")

    def test_desconhecido_e_erro(self):
        self.assertEqual(status_das_falhas([None]), "erro")
        self.assertEqual(status_das_falhas([500]), "erro")

    def test_motivos_misturados_nao_ganham_rotulo_especifico(self):
        self.assertEqual(status_das_falhas([COD_TIMEOUT, 429]), "erro")

    def test_falha_que_nao_e_da_ia_nunca_vira_rotulo_de_ia(self):
        # Garmin e IA moram no mesmo try por atividade: sem isto um 429 do Garmin apareceria
        # nos Ajustes como "IA sem quota" e mandaria conferir a chave errada
        self.assertEqual(status_das_falhas(["outro"]), "erro")
        self.assertEqual(status_das_falhas(["outro", COD_TIMEOUT]), "erro")

    def test_todo_status_tem_mensagem(self):
        for motivos in ([COD_TIMEOUT], [429], [None], [COD_TIMEOUT, 429]):
            nome = status_das_falhas(motivos)
            self.assertIn(nome, MSG_FALHA)
            self.assertIn("2", MSG_FALHA[nome].format(n=2))


class TestContextoDeRetorno(unittest.TestCase):
    """v7.28 — a régua honesta depois de um layoff (o resto do histórico é média móvel)."""

    COMPACTAS = [
        {"date": "2026-08-03", "distanciaKm": 12.0},
        {"date": "2026-08-06", "distanciaKm": 4.6},
        {"date": "2026-08-13", "distanciaKm": 6.1},
    ]

    def test_layoff_longo(self):
        # a corrida de volta: 25 dias parado e ZERO km nas 2 semanas anteriores
        ctx = contexto_de_retorno("2026-09-07", self.COMPACTAS)
        self.assertEqual(ctx["dias_desde_ultima_corrida"], 25)
        self.assertEqual(ctx["km_ultimas_2_semanas"], 0)

    def test_semana_normal(self):
        ctx = contexto_de_retorno("2026-08-13", self.COMPACTAS)
        self.assertEqual(ctx["dias_desde_ultima_corrida"], 7)
        self.assertEqual(ctx["km_ultimas_2_semanas"], 16.6)  # 12,0 + 4,6

    def test_janela_pega_14_dias_cheios_e_ignora_o_futuro(self):
        # a janela é [date-14, date): 14 dias cheios, sem contar a própria corrida do dia
        self.assertEqual(contexto_de_retorno("2026-08-17", self.COMPACTAS)["km_ultimas_2_semanas"], 22.7)
        # um dia depois, 03/08 sai da janela
        self.assertEqual(contexto_de_retorno("2026-08-18", self.COMPACTAS)["km_ultimas_2_semanas"], 10.7)
        # corridas posteriores à data analisada nunca entram
        self.assertEqual(contexto_de_retorno("2026-08-06", self.COMPACTAS)["km_ultimas_2_semanas"], 12.0)

    def test_primeira_corrida_da_historia_nao_explode(self):
        ctx = contexto_de_retorno("2026-09-07", [])
        self.assertIsNone(ctx["dias_desde_ultima_corrida"])
        self.assertEqual(ctx["km_ultimas_2_semanas"], 0)

    def test_duas_corridas_no_mesmo_dia(self):
        # a 2ª do dia não pode virar "0 dias de layoff" a partir dela mesma
        ctx = contexto_de_retorno("2026-08-13", self.COMPACTAS + [{"date": "2026-08-13", "distanciaKm": 5.0}])
        self.assertEqual(ctx["dias_desde_ultima_corrida"], 7)


class TestCadenciaDeReferencia(unittest.TestCase):
    """v7.28 — cadência escala com o pace; alvo fixo de 165 acusa falso em corrida lenta."""

    LIMPAS = [
        # pace_seg: 7:18=438 · 7:11=431 · 6:48=408 · 5:34=334
        {"date": "2026-06-22", "activityId": 1, "paceSeg": 431, "paceMedio": "7:11", "cadencia": 153, "paradoPct": 1},
        {"date": "2026-07-08", "activityId": 2, "paceSeg": 408, "paceMedio": "6:48", "cadencia": 159, "paradoPct": 2},
        {"date": "2026-07-29", "activityId": 3, "paceSeg": 334, "paceMedio": "5:34", "cadencia": 169, "paradoPct": 0},
        # social run com 33% parado: a média mistura caminhada e cai pra 90 — lixo, tem que sair
        {"date": "2026-08-06", "activityId": 4, "paceSeg": 473, "paceMedio": "7:53", "cadencia": 90, "paradoPct": 33},
    ]

    def test_so_compara_com_pace_parecido(self):
        # 7:18/km (438) puxa a de 7:11 (431), não a de 6:48 nem a do teste de 5 km
        r = cadencia_de_referencia(438, self.LIMPAS)
        self.assertEqual(r["cadencia_tipica_neste_pace"], "153 spm")
        self.assertEqual(r["amostra"], 1)

    def test_pace_rapido_puxa_cadencia_alta(self):
        self.assertEqual(cadencia_de_referencia(334, self.LIMPAS)["cadencia_tipica_neste_pace"], "169 spm")

    def test_descarta_corrida_suja(self):
        # 7:53 só tem a social com 33% parado (cadência 90) — sem referência é melhor que referência errada
        self.assertIsNone(cadencia_de_referencia(473, self.LIMPAS))

    def test_faixa_quando_ha_varias(self):
        extra = self.LIMPAS + [{"date": "2026-06-15", "activityId": 5, "paceSeg": 425, "paceMedio": "7:05",
                                "cadencia": 158, "paradoPct": 0}]
        r = cadencia_de_referencia(431, extra)
        self.assertEqual(r["cadencia_tipica_neste_pace"], "153-158 spm")
        self.assertEqual(r["amostra"], 2)

    def test_sem_historico(self):
        self.assertIsNone(cadencia_de_referencia(438, []))


class TestDiasDesdeBaseline(unittest.TestCase):
    """v7.28 — sem isto a IA lê re-entrada de layoff como queda a corrigir."""

    def test_semana_normal_e_layoff(self):
        self.assertEqual(forca.dias_desde_baseline("2026-09-08", "2026-09-01"), 7)
        self.assertEqual(forca.dias_desde_baseline("2026-09-08", "2026-08-04"), 35)

    def test_sem_baseline(self):
        self.assertIsNone(forca.dias_desde_baseline("2026-09-08", None))

    def test_digest_carrega_o_campo(self):
        d = forca.digest_forca({"minutos": 40}, None, "Fase: RE-ENTRADA", False, [], [], 35)
        self.assertEqual(d["dias_desde_a_sessao_anterior_deste_treino"], 35)
        # compatibilidade: a chamada sem o argumento continua válida
        self.assertIsNone(forca.digest_forca({}, None, None, False, [], [])["dias_desde_a_sessao_anterior_deste_treino"])


class TestRemanejado(unittest.TestCase):
    """v9.10: treino de sexta (feriado) feito no sábado — a sessão conta como sexta."""

    def test_ler(self):
        self.assertEqual(forca.ler_remanejados("11:2026-12-25, 22:2026-12-30,33:,x:1,44:lixo"),
                         {11: "2026-12-25", 22: "2026-12-30", 33: None})
        self.assertEqual(forca.ler_remanejados(""), {})

    def test_aplicar_tira_so_o_que_mudou(self):
        an = [{"activityId": 1, "date": "2026-12-26"},
              {"activityId": 2, "date": "2026-12-26", "planoDe": "2026-12-25"},
              {"activityId": 3, "date": "2026-11-01"}]
        r = forca.aplicar_remanejados(an, {1: "2026-12-25", 2: "2026-12-25", 3: "2026-10-31"}, "2026-12-20")
        self.assertEqual([x["activityId"] for x in r], [2, 3])
        r = forca.aplicar_remanejados(an, {2: None}, "2026-12-20")  # desfazer
        self.assertEqual([x["activityId"] for x in r], [1, 3])

    def test_baseline_pelo_dia_do_plano(self):
        sess = {"exercicios": [{"nome": "LEG_CURL"}]}
        an = [{"activityId": 1, "date": "2026-12-18", "sessao": sess},  # sexta
              {"activityId": 2, "date": "2026-12-26", "planoDe": "2026-12-25", "sessao": sess}]  # sábado = sexta
        # sessão de sábado remanejada para sexta compara com a sexta anterior
        self.assertEqual(forca.baseline_mesmo_dia("2026-12-26", 9, an[:1], 5)["date"], "2026-12-18")
        # a sexta seguinte compara com o sábado que valeu como sexta
        self.assertEqual(forca.baseline_mesmo_dia("2027-01-01", 9, an)["activityId"], 2)

    def test_marcacoes_herdadas(self):
        """Reanálise não esquece dia do plano / outra academia / versão curta (26/12 virou avulsa)."""
        h = forca.marcacoes_herdadas([{"activityId": 1, "planoDe": "2026-12-25"}, {"activityId": 2, "outraAcademia": True},
                                      {"activityId": 3, "versaoCurta": True}, {"activityId": 4}])
        self.assertEqual(h, {"planoDe": {1: "2026-12-25"}, "fora": {2}, "curto": {3}})

    def test_baseline_so_da_ficha_atual(self):
        """v10.5: a terça de 17/11 era outra ficha — 29/12 (Superior A) não compara com ela."""
        sess = {"exercicios": [{"nome": "BARBELL_BENCH_PRESS"}]}
        an = [{"activityId": 1, "date": "2026-11-17", "sessao": sess}]
        self.assertEqual(forca.baseline_mesmo_dia("2026-12-29", 9, an)["activityId"], 1)
        self.assertIsNone(forca.baseline_mesmo_dia("2026-12-29", 9, an, desde="2026-12-23"))
        an.append({"activityId": 2, "date": "2026-12-29", "sessao": sess})
        self.assertEqual(forca.baseline_mesmo_dia("2027-01-05", 9, an, desde="2026-12-23")["activityId"], 2)
        plano = {"nome": "Superior A", "exercicios": []}
        d = forca.digest_forca({}, plano, None, False, [], [], None, primeira_desde="2026-12-23")
        self.assertIn("primeira_vez_deste_treino_na_ficha_atual", d)
        self.assertNotIn("primeira_vez_deste_treino_na_ficha_atual",
                         forca.digest_forca({}, plano, None, False, [], [], 7, primeira_desde="2026-12-23"))
        self.assertNotIn("primeira_vez_deste_treino_na_ficha_atual",
                         forca.digest_forca({}, plano, None, False, [], [], None, outra_academia=True, primeira_desde="2026-12-23"))

    def test_treino_planejado_usa_a_fase(self):
        treinos = {"5": [["Leg press", "3 × 10"], ["Cadeira flexora", "3 × 12", "nota"]]}
        nomes = [None, None, None, None, None, "Inferior B", None]
        fases = [["2026-12-23", "2027-01-03", [3, 5], "Joelho", "nota", [["Elevação pélvica", "2 × 12"]]],
                 ["2027-02-08", "2027-02-14", [5], "descarga", "n", None]]
        p = forca.treino_planejado("2026-12-25", treinos, nomes, fases)
        self.assertEqual(p["fase"], "Joelho")
        self.assertEqual(p["exercicios"], [["Elevação pélvica", "2 × 12"]])
        p = forca.treino_planejado("2027-02-12", treinos, nomes, fases)
        self.assertEqual(p["exercicios"], [["Leg press", "2 × 10"], ["Cadeira flexora", "2 × 12", "nota"]])
        self.assertEqual(forca.treino_planejado("2027-01-15", treinos, nomes, fases)["exercicios"], treinos["5"])
        self.assertIsNone(forca.treino_planejado("2026-12-26", treinos, nomes, fases))  # sábado

    def test_digest_avisa_outro_dia(self):
        d = forca.digest_forca({}, None, None, False, [], [], outro_dia=("2026-12-25", "2026-12-26"))
        self.assertIn("2026-12-25", d["feito_em_outro_dia"])
        self.assertNotIn("feito_em_outro_dia", forca.digest_forca({}, None, None, False, [], []))


class TestCorrecaoDoChat(unittest.TestCase):
    """v10.1: correção que ele confirma no chat com a IA (input `correcao` → data/correcoes.json)."""
    EXS = [{"nome": "LEG_PRESS", "categoria": "SQUAT", "series": [{"reps": 8, "kg": 100.0, "s": 0}] * 2},
           {"nome": "BARBELL_HIP_THRUST_WITH_BENCH", "categoria": "HIP_RAISE", "series": [{"reps": 11, "kg": 12.5, "s": 0}] * 2},
           {"nome": "ROMANIAN_DEADLIFT", "categoria": "DEADLIFT", "series": [{"reps": 0, "kg": None, "s": 0}] * 3}]

    def test_ler(self):
        c = forca.ler_correcao('{"aid": 123, "exercicios": [{"indice": 1, "series": [{"kg": 40, "reps": 11}, {"kg": 40, "reps": 11}]}], "nota": "Hip thrust 2x11 com 40 kg."}')
        self.assertEqual(c["aid"], 123)
        self.assertEqual(c["exercicios"][0]["series"][0], {"reps": 11, "kg": 40.0, "s": 0})
        self.assertIsNone(forca.ler_correcao(""))
        self.assertIsNone(forca.ler_correcao("não é json"))
        self.assertIsNone(forca.ler_correcao('{"aid": "123", "nota": "x"}'), "aid tem que ser número")
        self.assertIsNone(forca.ler_correcao('{"aid": 1, "exercicios": [{"indice": 0, "series": [{"kg": 900, "reps": 8}]}]}'), "kg absurdo")
        self.assertIsNone(forca.ler_correcao('{"aid": 1, "exercicios": [{"novo": true, "nome_garmin": "stiff", "series": [{"kg": 60, "reps": 8}]}]}'), "nome fora do formato do Garmin")
        self.assertEqual(forca.ler_correcao('{"aid": 9, "nota": "Corrida na esteira."}'), {"aid": 9, "exercicios": [], "nota": "Corrida na esteira."})

    def test_aplicar_series_trocar_remover_adicionar(self):
        ops = [{"indice": 1, "series": [{"reps": 11, "kg": 40.0, "s": 0}] * 2},
               {"indice": 2, "nome_garmin": "BARBELL_STRAIGHT_LEG_DEADLIFT", "series": [{"reps": 8, "kg": 60.0, "s": 0}] * 3},
               {"indice": 0, "remover": True},
               {"novo": True, "nome_garmin": "LEG_CURL", "series": [{"reps": 12, "kg": 50.0, "s": 0}]}]
        r = forca.aplicar_correcao(self.EXS, ops)
        self.assertEqual([e["nome"] for e in r], ["BARBELL_HIP_THRUST_WITH_BENCH", "BARBELL_STRAIGHT_LEG_DEADLIFT", "LEG_CURL"])
        self.assertEqual(r[0]["series"][0]["kg"], 40.0)
        self.assertIsNone(r[1]["categoria"], "exercício trocado perde a categoria antiga")
        self.assertEqual(self.EXS[1]["series"][0]["kg"], 12.5, "não altera a lista original")

    def test_indice_que_nao_existe_e_ignorado(self):
        r = forca.aplicar_correcao(self.EXS, [{"indice": 9, "series": [{"reps": 1, "kg": 1.0, "s": 0}]}])
        self.assertEqual(len(r), 3)

    def test_correcoes_em_ordem(self):
        # a 2ª correção foi feita olhando a sessão JÁ corrigida (o índice 0 agora é o hip thrust)
        lista = [{"exercicios": [{"indice": 0, "remover": True}]}, {"exercicios": [{"indice": 0, "series": [{"reps": 10, "kg": 45.0, "s": 0}]}], "nota": "a"},
                 {"exercicios": [], "nota": "b"}]
        r = forca.aplicar_correcoes(self.EXS, lista)
        self.assertEqual(r[0]["nome"], "BARBELL_HIP_THRUST_WITH_BENCH")
        self.assertEqual(r[0]["series"][0]["kg"], 45.0)
        self.assertEqual(forca.nota_do_atleta(lista), "a b")

    def test_corrigido_muda_volume_e_progressao(self):
        base = {"date": "2026-12-16", "sessao": {"exercicios": [self.EXS[0], {"nome": "BARBELL_HIP_THRUST_WITH_BENCH", "categoria": "HIP_RAISE", "series": [{"reps": 11, "kg": 35.0, "s": 0}] * 2}]}}
        antes = forca.resumir_sessao(30, self.EXS, base)
        depois = forca.resumir_sessao(30, forca.aplicar_correcao(self.EXS, [{"indice": 1, "series": [{"reps": 11, "kg": 40.0, "s": 0}] * 2}]), base)
        hip = lambda s: next(e for e in s["exercicios"] if e["nome"] == "BARBELL_HIP_THRUST_WITH_BENCH")
        self.assertEqual(hip(depois)["status"], "carga_up")
        self.assertNotEqual(hip(antes)["status"], "carga_up")
        self.assertGreater(depois["volumeKg"], antes["volumeKg"])

    def test_digest_leva_a_observacao(self):
        d = forca.digest_forca({"exercicios": []}, None, None, False, [], [], observacao="Hip thrust 2x11 com 40 kg.")
        self.assertIn("Hip thrust 2x11 com 40 kg.", d["observacao_do_atleta"])
        self.assertNotIn("observacao_do_atleta", forca.digest_forca({"exercicios": []}, None, None, False, [], []))


class TestExtras(unittest.TestCase):
    """v10.2: parecer dos treinos extras (natação etc.)."""
    SWIM = {"distance": 848.0, "duration": 1841.5, "movingDuration": 1216.1, "averageHR": 122.0, "maxHR": 147.0, "totalNumberOfStrokes": 425,
            "poolLength": 16.0, "numberOfActiveLengths": 53, "trainingEffect": 2.2, "trainingEffectLabel": "RECOVERY", "calories": 285.0}

    def test_natacao(self):
        import extras
        g = extras.resumir_extra({"tipo": "natacao", "minutos": 31, "nome": "Pool Swim"}, self.SWIM)
        self.assertEqual(g["minutos"], 31)
        self.assertEqual(g["minutosEmMovimento"], 20)
        self.assertEqual(g["natacao"]["ritmo100m"], "2:23")
        self.assertEqual(g["natacao"]["piscinas"], 53)
        self.assertEqual(g["natacao"]["bracadasPorPiscina"], 8.0)
        self.assertEqual(g["natacao"]["minutosParado"], 10)
        self.assertNotIn("lat", json.dumps(g))

    def test_sem_detalhe_usa_o_compacto(self):
        import extras
        g = extras.resumir_extra({"tipo": "pilates", "minutos": 50, "fcMedia": 98}, {})
        self.assertEqual((g["minutos"], g["fcMedia"]), (50, 98))
        self.assertNotIn("natacao", g)

    def test_semana_do_plano(self):
        import extras
        add = lambda d, n: (datetime.strptime(d, "%Y-%m-%d") + timedelta(days=n)).strftime("%Y-%m-%d")
        sem = extras.semana_do_plano("2027-01-13", [["2027-01-14", "leve", "5 km leve"]], [None, None, "Sup A", "Inf A", "Sup B", "Inf B", None], forca.dia_semana_js, add)
        self.assertEqual(sem[0]["dia"], "2027-01-12")  # segunda: sem treino → não entra; terça 12 entra
        self.assertTrue(any(x.get("corrida") == "5 km leve" and x["relativo"] == "1 dia(s) depois" for x in sem))
        ctx = extras.contexto_extra({"tipo": "natacao"}, "2027-01-13", sem, "Foi na piscina de 25 m.")
        self.assertEqual(ctx["treino_extra"]["modalidade"], "natação")
        self.assertIn("25 m", ctx["observacao_do_atleta"])


class TestMensagemPush(unittest.TestCase):
    """v10.5: o push diz o que aconteceu (antes, parecer refeito chegava como "Atividade identificada")."""

    def test_nada(self):
        self.assertIsNone(analisar.mensagem_push([]))

    def test_novo(self):
        t, c, u = analisar.mensagem_push([{"tipo": "forca", "date": "2026-12-31", "aid": 5, "refeito": False}])
        self.assertEqual(t, "🛰️ Atividade identificada")
        self.assertEqual(c, "Musculação de 31/12 — toque para confirmar.")
        self.assertEqual(u, "./?aba=hoje")

    def test_corrida_nova_com_km_e_refeito(self):
        _, c, _ = analisar.mensagem_push([{"tipo": "corrida", "date": "2027-01-04", "aid": 1, "refeito": False, "km": 4.1},
                                          {"tipo": "forca", "date": "2026-12-29", "aid": 2, "refeito": True}])
        self.assertEqual(c, "Corrida de 04/01 · 4,1 km (e 1 parecer refeito) — toque para confirmar.")

    def test_correcao(self):
        t, c, u = analisar.mensagem_push([{"tipo": "forca", "date": "2026-12-31", "aid": 5, "refeito": True}], 5)
        self.assertEqual(t, "✏️ Parecer refeito com a sua correção")
        self.assertEqual(c, "Musculação de 31/12 — toque para ler.")
        self.assertEqual(u, "./?aba=academia")

    def test_reanalise(self):
        t, c, u = analisar.mensagem_push([{"tipo": "forca", "date": "2026-12-29", "aid": 2, "refeito": True},
                                          {"tipo": "forca", "date": "2026-12-26", "aid": 3, "refeito": True}])
        self.assertEqual(t, "🔁 Pareceres atualizados")
        self.assertEqual(c, "Musculação de 29/12 + Musculação de 26/12 — toque para ler.")
        self.assertEqual(u, "./?aba=academia")


if __name__ == "__main__":
    unittest.main(verbosity=1)
