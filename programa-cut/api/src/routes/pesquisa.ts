import { Router } from 'express';
import { withMaestro } from '../db/transaction.js';
import { requireRole } from '../middleware/role.js';

export const pesquisaRouter = Router();

// So a equipe de pesquisa e coordenacao (mesmo grupo do /painel).
pesquisaRouter.use(requireRole(['admin', 'curador', 'data_steward', 'pesquisador']));

pesquisaRouter.get('/coortes', async (_req, res, next) => {
  try {
    const coortes = await withMaestro(null, async (client) => {
      const { rows } = await client.query(
        `SELECT c.coorte_id, c.ano_ingresso, c.n_participantes, c.trilha_dominante,
                (SELECT count(*) FROM pesquisa.participante p WHERE p.coorte_id = c.coorte_id) AS n_ativos
           FROM pesquisa.coorte c
          ORDER BY c.ano_ingresso DESC`,
      );
      return rows;
    });

    res.json({ coortes });
  } catch (err) {
    next(err);
  }
});

pesquisaRouter.get('/coortes/:coorteId/retencao', async (req, res, next) => {
  try {
    const coorteId = Number(req.params.coorteId);

    const pontos = await withMaestro(null, async (client) => {
      const { rows } = await client.query(
        `SELECT onda_codigo, ordem_onda, n, p_medio
           FROM pesquisa.v_curva_retencao
          WHERE coorte_id = $1
          ORDER BY ordem_onda NULLS LAST, onda_codigo`,
        [coorteId],
      );
      return rows;
    });

    res.json({ pontos });
  } catch (err) {
    next(err);
  }
});

pesquisaRouter.get('/ondas/:ondaId/itens', async (req, res, next) => {
  try {
    const ondaId = Number(req.params.ondaId);

    const itens = await withMaestro(null, async (client) => {
      const { rows } = await client.query(
        `SELECT ai.item_id, i.enunciado, ai.p, ai.r, ai.n,
                (SELECT count(*) FROM pesquisa.analise_distrator ad
                  WHERE ad.onda_id = ai.onda_id
                    AND ad.alternativa_id IN (SELECT alternativa_id FROM app.alternativa WHERE item_id = ai.item_id)
                    AND ad.classificacao = 'nula') AS n_distratores_nulos
           FROM pesquisa.analise_item ai
           JOIN app.item i ON i.item_id = ai.item_id
          WHERE ai.onda_id = $1
          ORDER BY ai.r ASC NULLS LAST`,
        [ondaId],
      );
      return rows;
    });

    res.json({ itens });
  } catch (err) {
    next(err);
  }
});

pesquisaRouter.get('/ondas/:ondaId/distratores', async (req, res, next) => {
  try {
    const ondaId = Number(req.params.ondaId);

    const distratores = await withMaestro(null, async (client) => {
      const { rows } = await client.query(
        `SELECT ad.alternativa_id, a.item_id, a.ordem, a.texto, a.eh_correta,
                ad.frequencia, ad.classificacao
           FROM pesquisa.analise_distrator ad
           JOIN app.alternativa a ON a.alternativa_id = ad.alternativa_id
          WHERE ad.onda_id = $1
          ORDER BY a.item_id, a.ordem`,
        [ondaId],
      );
      return rows;
    });

    res.json({ distratores });
  } catch (err) {
    next(err);
  }
});

pesquisaRouter.get('/ondas/:ondaId/confiabilidade', async (req, res, next) => {
  try {
    const ondaId = Number(req.params.ondaId);

    const confiabilidade = await withMaestro(null, async (client) => {
      const { rows } = await client.query(
        `SELECT count(*) AS n_itens,
                count(DISTINCT r.tentativa_id) AS n_respondentes,
                round(avg(ai.p), 4) AS p_medio,
                round(avg(ai.r), 4) AS r_medio
           FROM pesquisa.analise_item ai
           LEFT JOIN app.resposta r ON r.item_id = ai.item_id
          WHERE ai.onda_id = $1`,
        [ondaId],
      );
      return rows[0] ?? null;
    });

    res.json(confiabilidade);
  } catch (err) {
    next(err);
  }
});

pesquisaRouter.get('/alertas', async (_req, res, next) => {
  try {
    const alertas = await withMaestro(null, async (client) => {
      const { rows } = await client.query(
        `SELECT ai.onda_id, ai.item_id, i.enunciado, ai.p, ai.r, ai.n,
                CASE
                  WHEN ai.r < 0 THEN 'critico'
                  WHEN ai.r < 0.2 THEN 'atencao'
                  ELSE 'ok'
                END AS severidade
           FROM pesquisa.analise_item ai
           JOIN app.item i ON i.item_id = ai.item_id
          WHERE ai.r < 0.2
          ORDER BY ai.r ASC`,
      );
      return rows;
    });

    res.json({ alertas });
  } catch (err) {
    next(err);
  }
});
