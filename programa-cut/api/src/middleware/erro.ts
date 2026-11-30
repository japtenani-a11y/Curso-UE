import type { Request, Response, NextFunction } from 'express';
import { logger } from '../db/logger.js';

export function erroHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  const e = err as { status?: number; code?: string; message?: string };

  if (e.code === '23505') {
    res.status(409).json({ erro: 'conflito', detalhe: e.message });
    return;
  }
  if (e.code === '23503') {
    res.status(422).json({ erro: 'referencia_invalida', detalhe: e.message });
    return;
  }
  if (e.code === '23514' && String(e.message ?? '').startsWith('formato_invalido')) {
    res.status(422).json({ erro: 'formato_invalido', detalhe: String(e.message).replace(/^formato_invalido:\s*/, '') });
    return;
  }
  if (e.code === '23514') {
    res.status(422).json({ erro: 'violacao_regra', detalhe: e.message });
    return;
  }
  if (e.code === '42501') {
    res.status(403).json({ erro: 'proibido', detalhe: e.message });
    return;
  }

  logger.error({ err }, 'erro nao tratado');
  res.status(e.status ?? 500).json({ erro: 'interno' });
}
