import { AsyncLocalStorage } from 'node:async_hooks';
import type { PoolClient } from 'pg';
import { pool } from './pool.js';

export interface ContextoDb {
  pessoaId?: number;
  papel?: string;
  permitirTeste?: boolean;
}

// Contexto da requisicao atual (definido pelo middleware de sessao).
export const contextoDb = new AsyncLocalStorage<ContextoDb>();

// Executa fn numa transacao. Grava no banco quem esta chamando
// (app.pessoa_id e app.role, validos so dentro da transacao) para que as
// politicas de RLS decidam o que cada pessoa ve. O primeiro argumento pode
// trazer um contexto explicito; null usa o da requisicao.
export async function withMaestro<T>(
  ctx: unknown,
  fn: (client: PoolClient) => Promise<T>,
): Promise<T> {
  const c: ContextoDb = (ctx as ContextoDb | null) ?? contextoDb.getStore() ?? {};
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(
      `SELECT set_config('app.pessoa_id', $1, true),
              set_config('app.role', $2, true),
              set_config('app.permitir_teste', $3, true)`,
      [c.pessoaId ? String(c.pessoaId) : '', c.papel ?? 'anonimo', c.permitirTeste ? 'on' : 'off'],
    );
    const resultado = await fn(client);
    await client.query('COMMIT');
    return resultado;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
