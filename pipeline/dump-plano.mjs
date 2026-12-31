// Dump do plano de treino (data.js → JSON) para o pipeline python.
// Mantém data.js como fonte única do calendário — zero duplicação.
// Uso: node pipeline/dump-plano.mjs > pipeline/plano.json
import { CORRIDAS, CORRIDA_GUIA, PROVA, GYM_TREINOS, GYM_POR_DIA, GYM_FASE_POR_MES, GYM_FASES, CICLO, CHECKPOINTS, GYM_PLANO_DESDE } from '../data.js';
const checkpoints = CHECKPOINTS.map(({ date, titulo, alvo }) => ({ date, titulo, alvo })); // resumo semanal (v9.9)
process.stdout.write(JSON.stringify({ CORRIDAS, CORRIDA_GUIA, PROVA, GYM_TREINOS, GYM_POR_DIA, GYM_FASE_POR_MES, GYM_FASES, CICLO, CHECKPOINTS: checkpoints, GYM_PLANO_DESDE }));
