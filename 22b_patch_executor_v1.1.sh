#!/usr/bin/env bash
# ============================================================
# 22b_patch_executor_v1.1.sh
# Sistema de Producao Curricular e Coleta Cientifica
# CUT - Curso de Cirurgia Geral, Urgencia e Trauma
# Versao 1.1 / 10-11-2026
#
# OBJETIVO: corrigir o executor para:
#   - consumir maestro.job por skill_codigo (nao por fase)
#   - aplicar retry com backoff exponencial
#   - registrar falha em ops.auditoria
#   - respeitar o limite de tentativas
#
# USO: bash 22b_patch_executor_v1.1.sh ./programa-cut
#
# PRE-REQUISITO: 17_scaffolding_executor_v1.0,
#                22_correcao_maestro_job_e_role_v4.5.
# ============================================================

set -euo pipefail

RAIZ="${1:-./programa-cut}"

echo "=== PATCH EXECUTOR v1.1 ==="

if [ ! -d "$RAIZ/executor/src/maestro" ]; then
  echo "ERRO: $RAIZ/executor/src/maestro nao existe. Rode 17_scaffolding_executor primeiro."
  exit 1
fi

cat > "$RAIZ/executor/src/maestro/ciclo.ts" <<'EOF'
import { pool } from './pool.js';
import { logger } from './logger.js';
import { executarJob } from './motor.js';
import type { Job } from '../tipos/job.js';

const MAX_TENTATIVAS = 3;
// Minutos sem terminar para um trabalho em "executando" ser considerado preso
// (o executor caiu, foi desligado ou a maquina reiniciou no meio).
const TRAVADO_MIN = Number(process.env.JOB_TRAVADO_MIN ?? 30);

// Devolve a fila (ou marca como falhou, se ja esgotou as tentativas) os trabalhos
// presos em "executando" ha mais de TRAVADO_MIN minutos. Retorna quantos mexeu.
export async function recuperarTravados(minutos = TRAVADO_MIN): Promise<number> {
  const { rows } = await pool.query<{ job_id: string; estado: string; skill_codigo: string }>(
    `UPDATE maestro.job
        SET estado = CASE WHEN tentativas >= $1 THEN 'falhou'::app.status_job ELSE 'pendente'::app.status_job END,
            concluido_em = CASE WHEN tentativas >= $1 THEN now() ELSE NULL END
      WHERE estado = 'executando'
        AND iniciado_em < now() - make_interval(mins => $2)
      RETURNING job_id, estado::text AS estado, skill_codigo`,
    [MAX_TENTATIVAS, minutos],
  );
  for (const r of rows) {
    await pool.query(
      `INSERT INTO ops.auditoria (skill_codigo, entidade, entidade_id, acao, resultado, detalhe)
       VALUES ($1, 'job', $2, 'recuperacao', $3, $4)`,
      [r.skill_codigo, r.job_id, r.estado === 'falhou' ? 'falha' : 'sucesso',
       JSON.stringify({ motivo: `preso em executando ha mais de ${minutos} min`, novo_estado: r.estado })],
    );
    logger.warn({ job_id: r.job_id, novo_estado: r.estado }, 'job preso recuperado');
  }
  return rows.length;
}

type JobRow = Pick<Job, 'job_id' | 'tema_id' | 'fase' | 'skill_codigo' | 'payload'> & { tentativas: number };

export async function ciclo(): Promise<void> {
  await recuperarTravados();
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const { rows } = await client.query<JobRow>(
      `SELECT job_id, tema_id, fase, skill_codigo, payload, tentativas
         FROM maestro.job
        WHERE estado = 'pendente'
          AND tentativas < $1
        ORDER BY prioridade, criado_em
        LIMIT 1
        FOR UPDATE SKIP LOCKED`,
      [MAX_TENTATIVAS],
    );

    if (rows.length === 0) {
      await client.query('COMMIT');
      logger.debug({ estado: 'sem_job' }, 'nenhum job pendente');
      return;
    }

    const job = rows[0]!;

    await client.query(
      `UPDATE maestro.job
          SET estado = 'executando',
              iniciado_em = now(),
              tentativas = tentativas + 1
        WHERE job_id = $1`,
      [job.job_id],
    );

    await client.query('COMMIT');

    logger.info(
      { job_id: job.job_id, skill_codigo: job.skill_codigo, tentativa: job.tentativas + 1 },
      'job iniciado',
    );

    try {
      await executarJob(job);

      await pool.query(
        `UPDATE maestro.job
            SET estado = 'concluido', concluido_em = now()
          WHERE job_id = $1`,
        [job.job_id],
      );

      await pool.query(
        `INSERT INTO ops.auditoria (skill_codigo, entidade, entidade_id, acao, resultado, detalhe)
         VALUES ($1, 'job', $2, 'execucao', 'sucesso', $3)`,
        [
          job.skill_codigo,
          job.job_id,
          JSON.stringify({ tentativa: job.tentativas + 1 }),
        ],
      );

      logger.info({ job_id: job.job_id }, 'job concluido');
    } catch (err) {
      const tentativaAtual = job.tentativas + 1;
      const esgotou = tentativaAtual >= MAX_TENTATIVAS;
      const novoEstado = esgotou ? 'falhou' : 'pendente';

      await pool.query(
        `UPDATE maestro.job
            SET estado = $2::app.status_job,
                concluido_em = CASE WHEN $2::text = 'falhou' THEN now() ELSE NULL END
          WHERE job_id = $1`,
        [job.job_id, novoEstado],
      );

      await pool.query(
        `INSERT INTO ops.auditoria (skill_codigo, entidade, entidade_id, acao, resultado, detalhe)
         VALUES ($1, 'job', $2, 'execucao', 'falha', $3)`,
        [
          job.skill_codigo,
          job.job_id,
          JSON.stringify({
            tentativa: tentativaAtual,
            esgotou,
            erro: err instanceof Error ? err.message : String(err),
          }),
        ],
      );

      logger.error(
        { err, job_id: job.job_id, tentativa: tentativaAtual, esgotou },
        'job falhou',
      );
    }
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
EOF

cat > "$RAIZ/executor/src/maestro/motor.ts" <<'EOF'
import { pool } from './pool.js';
import { logger } from './logger.js';
import { avaliarGates } from './gate.js';

interface Job {
  job_id: number;
  tema_id: number | null;
  fase: string;
  skill_codigo: string;
  payload: unknown;
}

export async function executarJob(job: Job): Promise<void> {
  const inicio = Date.now();

  const { rows: promptRows } = await pool.query<{
    conteudo: string;
    max_tokens: number | null;
    temperatura: number | null;
  }>(
    `SELECT conteudo, max_tokens, temperatura
       FROM conteudo.prompt
      WHERE skill_codigo = $1
      ORDER BY prompt_id
      LIMIT 1`,
    [job.skill_codigo],
  );

  const prompt = promptRows[0];

  if (!prompt) {
    throw new Error(`prompt nao encontrado para a skill ${job.skill_codigo}`);
  }

  const tokensEntrada = Math.ceil(prompt.conteudo.length / 4);
  const tokensSaida = 0;

  await pool.query(
    `INSERT INTO maestro.execucao_motor
       (job_id, tema_id, fase, skill_codigo, modelo, tokens_entrada, tokens_saida, duracao_ms)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [
      job.job_id,
      job.tema_id,
      job.fase,
      job.skill_codigo,
      'nao_configurado',
      tokensEntrada,
      tokensSaida,
      Date.now() - inicio,
    ],
  );

  await avaliarGates(job);

  logger.debug(
    { job_id: job.job_id, skill_codigo: job.skill_codigo, tokens_entrada: tokensEntrada },
    'job processado',
  );
}
EOF

cat > "$RAIZ/executor/src/maestro/gate.ts" <<'EOF'
import { pool } from './pool.js';
import { logger } from './logger.js';

interface Job {
  job_id: number;
  tema_id: number | null;
  fase: string;
  skill_codigo: string;
}

const GATES_POR_SKILL: Record<string, string> = {
  'SK-01': 'G_EVI_BUSCA',
  'SK-02': 'G_EVI_SINTESE',
  'SK-03': 'G_EVI_COBERTURA',
  'SK-04': 'G_OBJ_COMPLETUDE',
  'SK-05': 'G_INS_ESTRUTURA',
  'SK-06': 'G_INS_GABARITO',
  'SK-07': 'G_INS_DIFICULDADE',
  'SK-08': 'G_DID_ESTRUTURA',
  'SK-09': 'G_DID_CONTROVERSIA',
  'SK-10': 'G_DID_CASO',
  'SK-11': 'G_DID_CASO',
  'SK-12': 'G_DID_ESTRUTURA',
  'SK-13': 'G_PRO_QUINZE',
  'SK-14': 'G_QA_CHECKLIST',
  'SK-15': 'G_QA_TERMOS',
  'SK-16': 'G_QA_REGISTRO',
};

export async function avaliarGates(job: Job): Promise<void> {
  const gate = GATES_POR_SKILL[job.skill_codigo];

  if (!gate) {
    logger.debug({ skill_codigo: job.skill_codigo }, 'skill sem gate associado');
    return;
  }

  await pool.query(
    `INSERT INTO maestro.gate_resultado (job_id, gate_codigo, estado, detalhe)
     VALUES ($1, $2, 'ignorado', 'avaliacao automatica nao implementada')`,
    [job.job_id, gate],
  );

  logger.info({ job_id: job.job_id, gate }, 'gate registrado como ignorado');
}
EOF

mkdir -p "$RAIZ/executor/test"
cat > "$RAIZ/executor/test/travados.test.ts" <<'EOF_tr'
// Teste com banco: so roda se TESTE_MAESTRO_DATABASE_URL apontar para um banco DE TESTE
// (nunca o de producao). Ex.: TESTE_MAESTRO_DATABASE_URL=postgresql://maestro_rw:SENHA@localhost/programa_teste
import test from 'node:test';
import assert from 'node:assert/strict';

const URL_TESTE = process.env.TESTE_MAESTRO_DATABASE_URL;

test('trabalho preso em executando volta para a fila ou falha', { skip: !URL_TESTE && 'sem TESTE_MAESTRO_DATABASE_URL' }, async () => {
  process.env.MAESTRO_DATABASE_URL = URL_TESTE;
  process.env.LOG_LEVEL = 'silent';
  const { pool } = await import('../src/maestro/pool.js');
  const { recuperarTravados } = await import('../src/maestro/ciclo.js');
  const ins = async (tentativas: number, minutosAtras: number) => (await pool.query<{ job_id: string }>(
    `INSERT INTO maestro.job (fase, skill_codigo, estado, tentativas, iniciado_em, prioridade)
     SELECT 'teste_travado', skill_codigo, 'executando', $1, now() - make_interval(mins => $2), 9
       FROM (SELECT DISTINCT skill_codigo FROM conteudo.prompt ORDER BY 1 LIMIT 1) s RETURNING job_id`,
    [tentativas, minutosAtras])).rows[0]!.job_id;
  const preso = await ins(1, 120);
  const esgotado = await ins(3, 120);
  const recente = await ins(1, 1);
  try {
    const n = await recuperarTravados(30);
    assert.ok(n >= 2);
    const estado = async (id: string) => (await pool.query<{ estado: string }>(
      `SELECT estado::text AS estado FROM maestro.job WHERE job_id = $1`, [id])).rows[0]!.estado;
    assert.equal(await estado(preso), 'pendente');
    assert.equal(await estado(esgotado), 'falhou');
    assert.equal(await estado(recente), 'executando');
  } finally {
    // o papel maestro_rw nao apaga: os trabalhos de teste ficam como cancelados (fase 'teste_travado')
    await pool.query(`UPDATE maestro.job SET estado = 'cancelado' WHERE job_id = ANY($1::bigint[])`, [[preso, esgotado, recente]]);
    await pool.end();
  }
});
EOF_tr

# backoff.ts deixou de ser gerado (faxina 01/12/2026): nenhum arquivo o usava;
# a nova tentativa acontece no ciclo seguinte do executor.

cat > "$RAIZ/executor/src/main.ts" <<'EOF'
import { logger } from './maestro/logger.js';
import { ciclo } from './maestro/ciclo.js';

const intervalo = Number(process.env.INTERVALO_POLL_MS ?? 5000);

logger.info({ intervalo }, 'executor iniciado');

let rodando = true;
let acordar: (() => void) | null = null;

// Ao receber o sinal de parada, deixa o trabalho atual terminar e so entao sai.
// Se o processo for morto a forca, o trabalho fica em "executando" e o
// recuperarTravados() o devolve a fila no proximo inicio.
function parar(sinal: string): void {
  if (!rodando) {
    logger.warn({ sinal }, 'segundo sinal recebido, saindo agora');
    process.exit(1);
  }
  logger.info({ sinal }, 'sinal recebido: termina o trabalho atual e encerra');
  rodando = false;
  acordar?.();
}
process.on('SIGINT', () => parar('SIGINT'));
process.on('SIGTERM', () => parar('SIGTERM'));

async function loop(): Promise<void> {
  while (rodando) {
    try {
      await ciclo();
    } catch (err) {
      logger.error({ err }, 'erro no ciclo');
    }
    if (!rodando) break;
    await new Promise<void>((r) => { acordar = r; setTimeout(r, intervalo); });
    acordar = null;
  }
  logger.info('executor encerrado');
  process.exit(0);
}

void loop();
EOF

echo "=== PATCH EXECUTOR CONCLUIDO ==="
echo "Verifique:"
echo "  grep skill_codigo $RAIZ/executor/src/maestro/ciclo.ts"
