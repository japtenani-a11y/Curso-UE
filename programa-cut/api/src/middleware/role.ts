import type { Request, Response, NextFunction } from 'express';

export function requireRole(papeis: string[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const papel = (req as Request & { papel?: string }).papel;
    if (!papel || !papeis.includes(papel)) {
      res.status(403).json({ erro: 'proibido', detalhe: 'papel insuficiente' });
      return;
    }
    next();
  };
}
