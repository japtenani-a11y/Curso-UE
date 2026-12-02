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
