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
