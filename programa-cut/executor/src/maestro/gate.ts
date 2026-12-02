import { pool } from './pool.js';
import { logger } from './logger.js';
import { avaliarAfirmacoes, type Afirmacao, type FonteDB } from './avaliar.js';
import { buscadorReal } from './verificadores.js';
import type { Job as JobCompleto } from '../tipos/job.js';

type Job = Pick<JobCompleto, 'job_id' | 'skill_codigo'>;

// Gate de evidencia: citacao literal + numero na fonte + PMID/DOI. Retorna true se aprovado.
export async function avaliarGates(job: Job, afirmacoes: Afirmacao[], fontes: FonteDB[]): Promise<boolean> {
  let r;
  try {
    r = await avaliarAfirmacoes(afirmacoes, fontes, buscadorReal);
  } catch (err) {
    // rede indisponivel nao pode aprovar nem reprovar: registra e deixa o job tentar de novo
    await pool.query(
      `INSERT INTO maestro.gate_resultado (job_id, gate_codigo, estado, detalhe) VALUES ($1,'G_EVIDENCIA','ignorado',$2)`,
      [job.job_id, `verificacao indisponivel: ${err instanceof Error ? err.message : String(err)}`],
    );
    throw err;
  }
  await pool.query(
    `INSERT INTO maestro.gate_resultado (job_id, gate_codigo, estado, detalhe) VALUES ($1,'G_EVIDENCIA',$2,$3)`,
    [job.job_id, r.aprovado ? 'aprovado' : 'reprovado', JSON.stringify({ total: r.total, falhas: r.falhas })],
  );
  logger.info({ job_id: job.job_id, aprovado: r.aprovado, falhas: r.falhas.length }, 'gate de evidencia');
  return r.aprovado;
}
