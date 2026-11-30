import { Router } from 'express';
import { pool } from '../db/pool.js';

export const sistemaRouter = Router();

sistemaRouter.get('/versao', (_req, res) => {
  res.json({ api: '1.0.0', revisao: '1.0' });
});

sistemaRouter.get('/status', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok' });
  } catch {
    res.status(503).json({ status: 'erro' });
  }
});
