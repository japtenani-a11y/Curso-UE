import { Router } from 'express';
import type { Request, Response, NextFunction } from 'express';
import { randomBytes, createHash } from 'node:crypto';
import { OAuth2Client } from 'google-auth-library';
import { withMaestro } from '../db/transaction.js';
import { logger } from '../db/logger.js';
import { config } from '../config.js';

export const authRouter = Router();

const TX_TTL_MS = 10 * 60 * 1000;
const SESSAO_TTL_MS = 12 * 60 * 60 * 1000;

const opcoesCookie = {
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: config.producao,
  path: '/',
};

function clienteGoogle(): OAuth2Client {
  return new OAuth2Client(
    config.google.clientId,
    config.google.clientSecret,
    config.google.redirectUri,
  );
}

function base64url(buf: Buffer): string {
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

// 1. Inicia o login: gera state e verificador PKCE, guarda num cookie
//    curto e redireciona para o Google.
authRouter.get('/google', (_req: Request, res: Response) => {
  if (!config.google.clientId) {
    res.redirect(`${config.appUrl}/login?erro=google_nao_configurado`);
    return;
  }
  const state = base64url(randomBytes(32));
  const verificador = base64url(randomBytes(32));
  const desafio = base64url(createHash('sha256').update(verificador).digest());
  res.cookie('oauth_tx', JSON.stringify({ state, verificador }), {
    ...opcoesCookie,
    maxAge: TX_TTL_MS,
  });
  const url = clienteGoogle().generateAuthUrl({
    scope: ['openid', 'email', 'profile'],
    state,
    code_challenge: desafio,
    code_challenge_method: 'S256' as never,
    prompt: 'select_account',
  });
  res.redirect(url);
});

// 2. Retorno do Google: confere o state, troca o codigo, verifica o
//    id_token (assinatura, destinatario, e-mail confirmado) e abre a sessao
//    so se o e-mail ja estiver cadastrado em app.pessoa.
authRouter.get('/callback', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { code, state } = req.query as { code?: string; state?: string };
    if (!code || !state) {
      res.redirect(`${config.appUrl}/login?erro=parametros_ausentes`);
      return;
    }
    let tx: { state: string; verificador: string } | null = null;
    try {
      tx = JSON.parse((req.cookies?.oauth_tx as string | undefined) ?? 'null');
    } catch {
      tx = null;
    }
    res.clearCookie('oauth_tx', opcoesCookie);
    if (!tx || tx.state !== state) {
      res.redirect(`${config.appUrl}/login?erro=state_invalido`);
      return;
    }

    const cliente = clienteGoogle();
    const { tokens } = await cliente.getToken({ code, codeVerifier: tx.verificador });
    if (!tokens.id_token) {
      res.redirect(`${config.appUrl}/login?erro=id_token_ausente`);
      return;
    }
    const ticket = await cliente.verifyIdToken({
      idToken: tokens.id_token,
      audience: config.google.clientId,
    });
    const dados = ticket.getPayload();
    if (!dados?.email || dados.email_verified !== true) {
      res.redirect(`${config.appUrl}/login?erro=email_nao_verificado`);
      return;
    }

    const token = await withMaestro({}, async (client) => {
      const { rows } = await client.query<{ token: string | null }>(
        'SELECT app.fn_sessao_google_inscricao($1, $2, $3::inet, $4) AS token',
        [dados.email, dados.name ?? '', req.ip ?? null, req.get('user-agent') ?? ''],
      );
      return rows[0]?.token ?? null;
    });

    if (!token) {
      logger.warn('login google recusado: e-mail nao cadastrado');
      res.redirect(`${config.appUrl}/login?erro=nao_cadastrado`);
      return;
    }
    res.cookie('sessao', token, { ...opcoesCookie, maxAge: SESSAO_TTL_MS });
    res.redirect(`${config.appUrl}/`);
  } catch (err) {
    next(err);
  }
});

// Login de teste: so existe em desenvolvimento com ALLOW_TEST_LOGIN=1.
authRouter.post('/login', async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!config.permitirLoginTeste) {
      res.status(404).json({ erro: 'nao_encontrado' });
      return;
    }
    const { email } = req.body as { email?: string };
    if (!email) {
      res.status(400).json({ erro: 'email_obrigatorio' });
      return;
    }
    const token = await withMaestro({ permitirTeste: true }, async (client) => {
      const { rows } = await client.query<{ token: string }>(
        'SELECT app.fn_sessao_teste($1) AS token',
        [email],
      );
      return rows[0]?.token ?? null;
    });
    if (!token) {
      res.status(404).json({ erro: 'pessoa_nao_encontrada' });
      return;
    }
    res.cookie('sessao', token, { ...opcoesCookie, maxAge: 24 * 60 * 60 * 1000 });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/logout', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const token = req.cookies?.sessao as string | undefined;
    if (token) {
      await withMaestro({}, async (client) => {
        await client.query('SELECT app.fn_revogar_sessao($1)', [token]);
      });
    }
    res.clearCookie('sessao', opcoesCookie);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

authRouter.get('/sessao', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const token = req.cookies?.sessao as string | undefined;
    if (!token) {
      res.status(401).json({ erro: 'sem_sessao' });
      return;
    }
    const pessoa = await withMaestro({}, async (client) => {
      const { rows } = await client.query<{
        pessoa_id: string;
        nome_completo: string;
        email_primario: string;
        papel: string;
      }>('SELECT * FROM app.fn_identificar_sessao($1)', [token]);
      return rows[0] ?? null;
    });
    if (!pessoa) {
      res.status(401).json({ erro: 'sessao_invalida' });
      return;
    }
    const perfis = await withMaestro({}, async (client) => (await client.query('SELECT papeis, escolher FROM app.fn_papeis_sessao($1)', [token])).rows[0]);
    res.json({ ...pessoa, papeis: perfis?.papeis ?? [pessoa.papel], escolher: Boolean(perfis?.escolher) });
  } catch (err) {
    next(err);
  }
});
