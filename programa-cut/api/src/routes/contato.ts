import { Router } from 'express';
import { withMaestro } from '../db/transaction.js';

export const contatoRouter = Router();

// Versao do texto de consentimento mostrado na tela (guardada junto com o aceite).
export const VERSAO_TERMO = 'lembretes-v1 (12/11/2026)';

type Req = { pessoaId?: number; body: unknown };

// Aceita (16) 99999-0000, 16999990000, +55 16 99999 0000 ... e devolve +5516999990000.
export function normalizarWhatsapp(x: unknown): string | null | 'invalido' {
  if (x == null || String(x).trim() === '') return null;
  const s = String(x).trim();
  let d = s.replace(/\D/g, '');
  if (!s.startsWith('+') && (d.length === 10 || d.length === 11)) d = '55' + d;
  return /^[1-9][0-9]{9,14}$/.test(d) ? '+' + d : 'invalido';
}

function emailValido(x: unknown): string | null | 'invalido' {
  if (x == null || String(x).trim() === '') return null;
  const s = String(x).trim().toLowerCase();
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s) ? s : 'invalido';
}

contatoRouter.get('/', async (req, res, next) => {
  try {
    const p = (req as unknown as Req).pessoaId;
    if (!p) { res.status(401).json({ erro: 'sem_sessao' }); return; }
    const dados = await withMaestro(null, async (client) => {
      const c = await client.query(
        `SELECT email_aviso, whatsapp, aceita_email, aceita_whatsapp, consentimento_em, versao_termo
           FROM app.contato_aluno WHERE pessoa_id = $1`, [p]);
      const e = await client.query(`SELECT email_primario::text AS email FROM app.pessoa WHERE pessoa_id = $1`, [p]);
      return { contato: c.rows[0] ?? null, email_cadastro: e.rows[0]?.email ?? null };
    });
    res.json({ ...dados, versao_termo_atual: VERSAO_TERMO });
  } catch (err) { next(err); }
});

contatoRouter.post('/', async (req, res, next) => {
  try {
    const p = (req as unknown as Req).pessoaId;
    if (!p) { res.status(401).json({ erro: 'sem_sessao' }); return; }
    const b = (req.body ?? {}) as { email_aviso?: string; whatsapp?: string; aceita_email?: boolean; aceita_whatsapp?: boolean };
    const email = emailValido(b.email_aviso);
    const zap = normalizarWhatsapp(b.whatsapp);
    if (email === 'invalido') { res.status(422).json({ erro: 'email_invalido' }); return; }
    if (zap === 'invalido') { res.status(422).json({ erro: 'whatsapp_invalido' }); return; }
    const aceitaEmail = b.aceita_email === true;
    const aceitaZap = b.aceita_whatsapp === true;
    if (aceitaZap && !zap) { res.status(422).json({ erro: 'whatsapp_obrigatorio' }); return; }
    await withMaestro(null, async (client) => {
      await client.query(
        `INSERT INTO app.contato_aluno (pessoa_id, email_aviso, whatsapp, aceita_email, aceita_whatsapp, consentimento_em, versao_termo, atualizado_em)
         VALUES ($1, $2, $3, $4, $5, CASE WHEN $4 OR $5 THEN now() END, CASE WHEN $4 OR $5 THEN $6 END, now())
         ON CONFLICT (pessoa_id) DO UPDATE SET
           email_aviso = EXCLUDED.email_aviso, whatsapp = EXCLUDED.whatsapp,
           aceita_email = EXCLUDED.aceita_email, aceita_whatsapp = EXCLUDED.aceita_whatsapp,
           consentimento_em = CASE
             WHEN (EXCLUDED.aceita_email AND NOT app.contato_aluno.aceita_email)
               OR (EXCLUDED.aceita_whatsapp AND NOT app.contato_aluno.aceita_whatsapp) THEN now()
             WHEN EXCLUDED.aceita_email OR EXCLUDED.aceita_whatsapp THEN app.contato_aluno.consentimento_em
             ELSE NULL END,
           versao_termo = CASE WHEN EXCLUDED.aceita_email OR EXCLUDED.aceita_whatsapp THEN $6 ELSE NULL END,
           atualizado_em = now()`,
        [p, email, zap, aceitaEmail, aceitaZap, VERSAO_TERMO]);
    });
    res.json({ ok: true, email_aviso: email, whatsapp: zap, aceita_email: aceitaEmail, aceita_whatsapp: aceitaZap });
  } catch (err) { next(err); }
});
