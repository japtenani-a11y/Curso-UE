import type { Request, Response, NextFunction } from 'express';
import { withMaestro, contextoDb } from '../db/transaction.js';

type ReqSessao = Request & { pessoaId?: number; papel?: string };

// Identifica a sessao pelo cookie e guarda pessoa e papel no contexto da
// requisicao. Sem cookie valido, segue como anonimo (as rotas exigem papel).
export async function carregarSessao(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  const token = req.cookies?.sessao as string | undefined;
  if (!token) {
    next();
    return;
  }
  try {
    const dados = await withMaestro({}, async (client) => {
      const { rows } = await client.query<{ pessoa_id: string; papel: string }>(
        'SELECT pessoa_id, papel FROM app.fn_identificar_sessao($1)',
        [token],
      );
      return rows[0] ?? null;
    });
    if (!dados) {
      next();
      return;
    }
    const pessoaId = Number(dados.pessoa_id);
    (req as ReqSessao).pessoaId = pessoaId;
    (req as ReqSessao).papel = dados.papel;
    contextoDb.run({ pessoaId, papel: dados.papel }, () => next());
  } catch {
    next();
  }
}
