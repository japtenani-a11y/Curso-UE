import { Router } from 'express';
import { withMaestro } from '../db/transaction.js';

export const conteudoRouter = Router();

conteudoRouter.get('/temas/:temaId/artefatos', async (req, res, next) => {
  try {
    const temaId = Number(req.params.temaId);

    const artefatos = await withMaestro(null, async (client) => {
      const { rows } = await client.query(
        `SELECT artefato_id, tipo, versao, titulo, publicado_em
           FROM conteudo.v_artefato_publicado
          WHERE tema_id = $1
          ORDER BY tipo`,
        [temaId],
      );
      return rows;
    });

    res.json({ artefatos });
  } catch (err) {
    next(err);
  }
});

conteudoRouter.get('/artefatos/:artefatoId', async (req, res, next) => {
  try {
    const artefatoId = Number(req.params.artefatoId);

    const artefato = await withMaestro(null, async (client) => {
      const { rows } = await client.query(
        `SELECT a.artefato_id, a.tema_id, a.tipo, a.versao, a.titulo, a.corpo,
                a.publicado_em,
                (SELECT json_agg(json_build_object(
                          'ordem', b.ordem,
                          'tipo', b.tipo,
                          'conteudo', b.conteudo
                        ) ORDER BY b.ordem)
                   FROM conteudo.bloco b WHERE b.artefato_id = a.artefato_id) AS blocos
           FROM conteudo.artefato a
          WHERE a.artefato_id = $1 AND a.status = 'publicado'`,
        [artefatoId],
      );
      return rows[0] ?? null;
    });

    if (!artefato) {
      res.status(404).json({ erro: 'artefato_nao_encontrado' });
      return;
    }

    res.json(artefato);
  } catch (err) {
    next(err);
  }
});

conteudoRouter.get('/design-tokens', async (_req, res, next) => {
  try {
    const tokens = await withMaestro(null, async (client) => {
      const { rows } = await client.query(
        `SELECT categoria, nome, valor, descricao
           FROM conteudo.design_token
          ORDER BY categoria, nome`,
      );
      return rows;
    });

    res.json({ tokens });
  } catch (err) {
    next(err);
  }
});

conteudoRouter.get('/assinaturas', async (_req, res, next) => {
  try {
    const assinaturas = await withMaestro(null, async (client) => {
      const { rows } = await client.query(
        `SELECT tipo_artefato, descricao, tokens_obrigatorios
           FROM conteudo.assinatura_artefato
          ORDER BY tipo_artefato`,
      );
      return rows;
    });

    res.json({ assinaturas });
  } catch (err) {
    next(err);
  }
});
