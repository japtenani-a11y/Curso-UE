import { Router } from 'express';
import { withMaestro } from '../db/transaction.js';
import { requireRole } from '../middleware/role.js';

export const revisaoRouter = Router();

const REVISORES = ['admin', 'data_steward', 'curador', 'preceptor'];
const DECISOES = ['correto', 'erro_leve', 'erro_critico'];

revisaoRouter.use(requireRole(REVISORES));

// Temas que ainda tem rascunho (versao mais recente de cada tipo). Tema publicado nao aparece.
revisaoRouter.get('/temas', async (_req, res, next) => {
  try {
    const temas = await withMaestro(null, async (client) => {
      const { rows } = await client.query(
        `SELECT replace(t.codigo, '-', '') AS codigo, t.titulo,
                count(*) FILTER (WHERE a.status = 'rascunho')::int AS rascunhos,
                count(*) FILTER (WHERE a.status = 'publicado')::int AS publicados
           FROM app.tema t JOIN conteudo.artefato a ON a.tema_id = t.tema_id
          GROUP BY t.codigo, t.titulo
         HAVING count(*) FILTER (WHERE a.status = 'rascunho') > 0
          ORDER BY t.codigo`);
      return rows;
    });
    res.json({ temas });
  } catch (err) {
    next(err);
  }
});

// Rascunho mais recente de cada tipo do tema, com afirmacoes e pareceres.
revisaoRouter.get('/temas/:codigo', async (req, res, next) => {
  try {
    const codigo = String(req.params.codigo).replace(/-/g, '').toUpperCase();
    const pessoaId = (req as { pessoaId?: number }).pessoaId ?? 0;

    const dados = await withMaestro(null, async (client) => {
      const tema = await client.query(
        `SELECT tema_id, codigo, titulo FROM app.tema WHERE upper(replace(codigo, '-', '')) = $1`,
        [codigo],
      );
      if (tema.rows.length === 0) return null;
      const temaId = tema.rows[0].tema_id;

      const artefatos = await client.query(
        `SELECT a.artefato_id, a.tipo, a.versao, a.status, a.titulo, a.corpo,
                coalesce((SELECT json_agg(json_build_object(
                            'codigo', f.codigo, 'texto', f.texto,
                            'fonte_arquivo', f.fonte_arquivo, 'trecho_literal', f.trecho_literal)
                          ORDER BY (substring(f.codigo from '[0-9]+'))::int)
                     FROM conteudo.afirmacao f WHERE f.artefato_id = a.artefato_id), '[]'::json) AS afirmacoes,
                coalesce((SELECT json_agg(json_build_object(
                            'afirmacao_codigo', p.afirmacao_codigo, 'decisao', p.decisao,
                            'comentario', p.comentario, 'meu', p.pessoa_id = $2,
                            'revisor', pe.nome_completo)
                          ORDER BY p.criado_em)
                     FROM conteudo.parecer_revisao p
                     JOIN app.pessoa pe ON pe.pessoa_id = p.pessoa_id
                    WHERE p.artefato_id = a.artefato_id), '[]'::json) AS pareceres,
                (SELECT row_to_json(s) FROM app.situacao_revisao(a.artefato_id) s) AS situacao, app.formato_peca(a.artefato_id) AS formato
           FROM conteudo.artefato a
          WHERE a.tema_id = $1 AND a.status = 'rascunho'
            AND a.versao = (SELECT max(x.versao) FROM conteudo.artefato x
                             WHERE x.tema_id = a.tema_id AND x.tipo = a.tipo AND x.status = 'rascunho')
          ORDER BY coalesce(array_position(ARRAY['objetivos','resumo_basico','podcast_roteiro','caso_base','sintese_evidencia','resumo','mapa','flashcard','protocolo','checklist','aula','slides','caso','teste_1','gabarito_1','teste_2','gabarito_2','teste_3','gabarito_3','teste_4','gabarito_4','teste_5','gabarito_5','teste_6','gabarito_6','banco_dificuldade'], a.tipo::text), 99), a.tipo`,
        [temaId, pessoaId],
      );
      return { tema: tema.rows[0], artefatos: artefatos.rows };
    });

    if (!dados) {
      res.status(404).json({ erro: 'tema_nao_encontrado' });
      return;
    }
    res.json(dados);
  } catch (err) {
    next(err);
  }
});

// Grava (ou troca) o parecer do revisor sobre uma afirmacao ou sobre o artefato inteiro.
revisaoRouter.post('/pareceres', async (req, res, next) => {
  try {
    const pessoaId = (req as { pessoaId?: number }).pessoaId;
    const corpo = req.body as {
      artefato_id?: number; afirmacao_codigo?: string; decisao?: string; comentario?: string;
    };
    if (!pessoaId) {
      res.status(401).json({ erro: 'sem_sessao' });
      return;
    }
    const artefatoId = Number(corpo.artefato_id);
    const decisao = String(corpo.decisao ?? '');
    if (!Number.isInteger(artefatoId) || !DECISOES.includes(decisao)) {
      res.status(400).json({ erro: 'parametros_invalidos' });
      return;
    }
    const afirmacao = String(corpo.afirmacao_codigo ?? '').slice(0, 20);
    const comentario = corpo.comentario ? String(corpo.comentario).slice(0, 4000) : null;

    await withMaestro(null, async (client) => {
      await client.query(
        `INSERT INTO conteudo.parecer_revisao (artefato_id, afirmacao_codigo, pessoa_id, decisao, comentario)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (artefato_id, afirmacao_codigo, pessoa_id)
         DO UPDATE SET decisao = EXCLUDED.decisao, comentario = EXCLUDED.comentario, criado_em = now()`,
        [artefatoId, afirmacao, pessoaId, decisao, comentario],
      );
    });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// Publica a peca: basta 1 revisor ter avaliado todas as afirmacoes, com ate 5% de erro leve, zero erro
// critico e parecer geral sem erro critico (regra conferida no banco por app.situacao_revisao).
revisaoRouter.post('/artefatos/:id/publicar', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) { res.status(400).json({ erro: 'parametros_invalidos' }); return; }
    const r = await withMaestro(null, async (c) => (await c.query('SELECT app.publicar_artefato($1) AS status', [id])).rows[0]);
    res.json({ ok: true, status: r?.status });
  } catch (err) {
    const m = (err as { message?: string }).message ?? '';
    if (m.startsWith('formato_invalido')) { res.status(422).json({ erro: 'formato_invalido', detalhe: m.replace(/^formato_invalido:\s*/, '') }); return; }
    for (const e of ['revisao_incompleta_ou_fora_da_tolerancia', 'artefato_nao_e_rascunho', 'artefato_nao_encontrado', 'proibido']) {
      if (m.includes(e)) { res.status(e === 'proibido' ? 403 : 409).json({ erro: e }); return; }
    }
    next(err);
  }
});
