import { Router } from 'express';
import { withMaestro } from '../db/transaction.js';

export const testeRouter = Router();

const GRAUS = ['Muito fácil', 'Fácil', 'Média', 'Difícil', 'Muito difícil', 'Extrema'];
const TAXAS = ['acima de 90%', '75% a 90%', '50% a 75%', '30% a 50%', '15% a 30%', 'abaixo de 15%'];
// A questao fixa tem grau diferente por perfil (mesmo enunciado, experiencia diferente).
const GRAU_FIXA: Record<string, number> = { graduacao: 3, R1: 2, R2: 1, R3: 1, 'R+': 1 };

type Req = { pessoaId?: number; params: Record<string, string>; body: unknown };

function pessoa(req: Req): number | null {
  return req.pessoaId ?? null;
}

// Lista os testes do tema com a situacao de cada um para o aluno.
testeRouter.get('/temas/:codigo', async (req, res, next) => {
  try {
    const p = pessoa(req as unknown as Req);
    if (!p) { res.status(401).json({ erro: 'sem_sessao' }); return; }
    const codigo = String(req.params.codigo).replace(/-/g, '').toUpperCase();
    const dados = await withMaestro(null, async (client) => {
      const tema = await client.query(
        `SELECT tema_id, codigo, titulo, app.etapa_liberada($2, tema_id) AS etapa, app.perfil_da_pessoa($2) AS perfil, app.e_equipe($2) AS equipe
           FROM app.tema WHERE upper(replace(codigo, '-', '')) = $1`, [codigo, p]);
      if (tema.rows.length === 0) return null;
      const t = tema.rows[0];
      const testes = await client.query(
        `SELECT o.onda_id, o.teste_num, o.onda_codigo, o.data_abertura, o.data_fechamento, o.status,
                app.teste_liberado($2, o.tema_id, o.teste_num) AS liberado, app.onda_respondivel(o.onda_id) AS respondivel,
                (SELECT tt.submetida_em FROM app.tentativa tt WHERE tt.onda_id = o.onda_id AND tt.pessoa_id = $2) AS submetida_em
           FROM app.onda_instancia o WHERE o.tema_id = $1 AND o.onda_id = app.onda_da_pessoa($2, o.tema_id, o.teste_num) ORDER BY o.teste_num`, [t.tema_id, p]);
      return { tema: t, testes: testes.rows };
    });
    if (!dados) { res.status(404).json({ erro: 'tema_nao_encontrado' }); return; }
    res.json(dados);
  } catch (err) { next(err); }
});

// Abre o teste: caso + questoes do perfil do aluno, sem gabarito.
testeRouter.get('/ondas/:ondaId', async (req, res, next) => {
  try {
    const p = pessoa(req as unknown as Req);
    if (!p) { res.status(401).json({ erro: 'sem_sessao' }); return; }
    const ondaId = Number(req.params.ondaId);
    const dados = await withMaestro(null, async (client) => {
      const o = await client.query(
        `SELECT o.onda_id, o.tema_id, o.teste_num, o.status, o.data_fechamento, app.onda_respondivel(o.onda_id) AS respondivel,
                app.teste_liberado($2, o.tema_id, o.teste_num) AS liberado,
                app.perfil_da_pessoa($2) AS perfil
           FROM app.onda_instancia o WHERE o.onda_id = $1 AND o.tema_id IS NOT NULL AND (o.pessoa_id IS NULL OR o.pessoa_id = $2)`, [ondaId, p]);
      const onda = o.rows[0];
      if (!onda) return { erro: 'onda_nao_encontrada', status: 404 };
      if (!onda.liberado) return { erro: 'teste_bloqueado', status: 403 };
      if (!onda.respondivel) return { erro: 'onda_fechada', status: 409 };
      if (!onda.perfil) return { erro: 'perfil_nao_cadastrado', status: 409 };
      const tent = await client.query(
        `INSERT INTO app.tentativa (onda_id, pessoa_id) VALUES ($1, $2)
         ON CONFLICT (onda_id, pessoa_id) DO UPDATE SET iniciada_em = app.tentativa.iniciada_em
         RETURNING tentativa_id, submetida_em`, [ondaId, p]);
      const caso = await client.query(
        `SELECT titulo, texto FROM app.caso_teste WHERE tema_id = $1 AND teste_num = $2`, [onda.tema_id, onda.teste_num]);
      const itens = await client.query(
        `SELECT i.item_id, i.enunciado, i.fixa, s.ordem_apresentada,
                json_agg(json_build_object('alternativa_id', a.alternativa_id, 'ordem', a.ordem, 'texto', a.texto) ORDER BY CASE WHEN i.fixa THEN md5(coalesce(i.codigo, i.item_id::text) || ':' || a.ordem::text || ':' || coalesce((SELECT o.teste_num FROM app.onda_instancia o WHERE o.onda_id = $1)::text, '0')) ELSE lpad(a.ordem::text, 4, '0') END) AS alternativas, /* ancora_embaralhada */
                (SELECT r.alternativa_id FROM app.resposta r WHERE r.tentativa_id = $3 AND r.item_id = i.item_id) AS resposta,
                (SELECT r.certeza FROM app.resposta r WHERE r.tentativa_id = $3 AND r.item_id = i.item_id) AS certeza
           FROM app.item_selecionado s
           JOIN app.item i ON i.item_id = s.item_id
           JOIN app.alternativa a ON a.item_id = i.item_id
          WHERE s.onda_id = $1 AND (i.fixa OR i.perfil = $2)
          GROUP BY i.item_id, i.enunciado, i.fixa, s.ordem_apresentada
          ORDER BY i.fixa DESC, s.ordem_apresentada`, [ondaId, onda.perfil, tent.rows[0].tentativa_id]);
      const rasc = await client.query('SELECT item_id, alternativa_id, certeza FROM app.rascunho_onda($1)', [ondaId]);
      const porItem = new Map(rasc.rows.map((x: { item_id: string | number; alternativa_id: number; certeza: number | null }) => [Number(x.item_id), x]));
      const comRascunho = itens.rows.map((i: { item_id: number; resposta: number | null; certeza: number | null }) => {
        const x = porItem.get(Number(i.item_id));
        return x ? { ...i, resposta: i.resposta ?? x.alternativa_id, certeza: i.certeza ?? x.certeza } : i;
      });
      return { teste_num: onda.teste_num, perfil: onda.perfil, tentativa: tent.rows[0], caso: caso.rows[0] ?? null, itens: comRascunho };
    });
    if ('erro' in dados) { res.status(dados.status ?? 400).json({ erro: dados.erro }); return; }
    res.json(dados);
  } catch (err) { next(err); }
});

// Grava respostas e, se pedido, submete. Depois de submetido, nada muda.
testeRouter.post('/ondas/:ondaId/respostas', async (req, res, next) => {
  try {
    const p = pessoa(req as unknown as Req);
    if (!p) { res.status(401).json({ erro: 'sem_sessao' }); return; }
    const ondaId = Number(req.params.ondaId);
    const corpo = req.body as { respostas?: { item_id: number; alternativa_id: number; tempo_resposta_ms?: number; certeza?: number | null }[]; submeter?: boolean };
    const respostas = Array.isArray(corpo.respostas) ? corpo.respostas.slice(0, 20) : [];
    const r = await withMaestro(null, async (client) => {
      const t = await client.query(
        `SELECT t.tentativa_id, t.submetida_em, app.perfil_da_pessoa($2) AS perfil, app.onda_respondivel(t.onda_id) AS respondivel
           FROM app.tentativa t WHERE t.onda_id = $1 AND t.pessoa_id = $2`, [ondaId, p]);
      const tent = t.rows[0];
      if (!tent) return { erro: 'teste_nao_iniciado', status: 409 };
      if (!tent.submetida_em && !tent.respondivel) return { erro: 'prazo_encerrado', status: 409 };
      if (tent.submetida_em) return { erro: 'teste_ja_submetido', status: 409 };
      if (!corpo.submeter) {
        let salvas = 0;
        for (const x of respostas) {
          const q = await client.query('SELECT app.salvar_rascunho($1, $2, $3, $4, $5) AS ok',
            [ondaId, Number(x.item_id), Number(x.alternativa_id), [1, 2, 3].includes(Number(x.certeza)) ? Number(x.certeza) : null,
             x.tempo_resposta_ms == null ? null : Math.max(0, Math.round(Number(x.tempo_resposta_ms)))]);
          if (q.rows[0]?.ok) salvas++;
        }
        return { ok: true, submetido: false, salvas };
      }
      for (const x of respostas) {
        await client.query(
          `INSERT INTO app.resposta (tentativa_id, item_id, alternativa_id, tempo_resposta_ms, certeza)
           SELECT $1, i.item_id, a.alternativa_id, $5, $7
             FROM app.item_selecionado s
             JOIN app.item i ON i.item_id = s.item_id AND (i.fixa OR i.perfil = $6)
             JOIN app.alternativa a ON a.item_id = i.item_id AND a.alternativa_id = $4
            WHERE s.onda_id = $2 AND i.item_id = $3
           ON CONFLICT (tentativa_id, item_id) DO UPDATE SET alternativa_id = EXCLUDED.alternativa_id,
                  tempo_resposta_ms = coalesce(EXCLUDED.tempo_resposta_ms, app.resposta.tempo_resposta_ms),
                  certeza = coalesce(EXCLUDED.certeza, app.resposta.certeza), respondida_em = now()`,
          [tent.tentativa_id, ondaId, Number(x.item_id), Number(x.alternativa_id),
           x.tempo_resposta_ms == null ? null : Math.max(0, Math.round(Number(x.tempo_resposta_ms))), tent.perfil,
           [1, 2, 3].includes(Number(x.certeza)) ? Number(x.certeza) : null]);
      }
      if (corpo.submeter) {
        const falta = await client.query(
          `SELECT count(*)::int AS n FROM app.item_selecionado s JOIN app.item i ON i.item_id = s.item_id
            WHERE s.onda_id = $1 AND (i.fixa OR i.perfil = $2)
              AND NOT EXISTS (SELECT 1 FROM app.resposta r WHERE r.tentativa_id = $3 AND r.item_id = i.item_id AND r.certeza IS NOT NULL)`,
          [ondaId, tent.perfil, tent.tentativa_id]);
        if (falta.rows[0].n > 0) return { erro: 'faltam_respostas', status: 422, faltam: falta.rows[0].n };
        await client.query(`UPDATE app.tentativa SET submetida_em = now() WHERE tentativa_id = $1 AND submetida_em IS NULL`, [tent.tentativa_id]);
      }
      return { ok: true, submetido: Boolean(corpo.submeter) };
    });
    if ('erro' in r) { res.status(r.status ?? 400).json(r); return; }
    res.json(r);
  } catch (err) { next(err); }
});

// Gabarito comentado: so depois de o aluno submeter este teste.
// Equipe (coordenacao e curadoria): o teste inteiro, com gabarito, sem gravar resposta.
testeRouter.get('/equipe', async (req, res, next) => {
  try {
    const p = pessoa(req as unknown as Req);
    if (!p) { res.status(401).json({ erro: 'sem_sessao' }); return; }
    const r = await withMaestro(null, (client) => client.query('SELECT app.e_equipe($1) AS equipe', [p]));
    res.json({ equipe: Boolean(r.rows[0]?.equipe) });
  } catch (err) { next(err); }
});

testeRouter.get('/ondas/:ondaId/visualizar', async (req, res, next) => {
  try {
    const p = pessoa(req as unknown as Req);
    if (!p) { res.status(401).json({ erro: 'sem_sessao' }); return; }
    const ondaId = Number(req.params.ondaId);
    const dados = await withMaestro(null, async (client) => {
      const e = await client.query('SELECT app.e_equipe($1) AS equipe', [p]);
      if (!e.rows[0]?.equipe) return { erro: 'so_equipe', status: 403 };
      const o = await client.query('SELECT onda_id, tema_id, teste_num FROM app.onda_instancia WHERE onda_id = $1 AND tema_id IS NOT NULL', [ondaId]);
      const onda = o.rows[0];
      if (!onda) return { erro: 'onda_nao_encontrada', status: 404 };
      const caso = await client.query('SELECT titulo, texto FROM app.caso_teste WHERE tema_id = $1 AND teste_num = $2', [onda.tema_id, onda.teste_num]);
      const itens = await client.query(
        `SELECT i.item_id, i.enunciado, i.fixa, i.perfil, i.dificuldade, i.ancora,
                json_agg(json_build_object('alternativa_id', a.alternativa_id, 'ordem', a.ordem, 'texto', a.texto,
                         'correta', a.eh_correta, 'categoria', a.categoria_distrator, 'justificativa', a.justificativa) ORDER BY a.ordem) AS alternativas
           FROM app.item_selecionado s
           JOIN app.item i ON i.item_id = s.item_id
           JOIN app.alternativa a ON a.item_id = i.item_id
          WHERE s.onda_id = $1
          GROUP BY i.item_id, i.enunciado, i.fixa, i.perfil, i.dificuldade, i.ancora, s.ordem_apresentada
          ORDER BY i.fixa DESC, i.perfil, s.ordem_apresentada`, [ondaId]);
      return { teste_num: onda.teste_num, caso: caso.rows[0] ?? null, itens: itens.rows };
    });
    if ('erro' in dados) { res.status(dados.status ?? 400).json({ erro: dados.erro }); return; }
    const itens = dados.itens.map((i: { dificuldade: number }) => ({ ...i, grau: GRAUS[i.dificuldade - 1] ?? null, taxa_esperada: TAXAS[i.dificuldade - 1] ?? null }));
    res.json({ ...dados, itens });
  } catch (err) { next(err); }
});

testeRouter.get('/ondas/:ondaId/gabarito', async (req, res, next) => {
  try {
    const p = pessoa(req as unknown as Req);
    if (!p) { res.status(401).json({ erro: 'sem_sessao' }); return; }
    const ondaId = Number(req.params.ondaId);
    const dados = await withMaestro(null, async (client) => {
      const t = await client.query(
        `SELECT t.tentativa_id, t.submetida_em, app.perfil_da_pessoa($2) AS perfil
           FROM app.tentativa t WHERE t.onda_id = $1 AND t.pessoa_id = $2`, [ondaId, p]);
      const tent = t.rows[0];
      if (!tent || !tent.submetida_em) return null;
      const itens = await client.query(
        `SELECT i.item_id, i.enunciado, i.fixa, i.dificuldade, i.ancora, r.alternativa_id AS escolhida, r.certeza,
                json_agg(json_build_object('alternativa_id', a.alternativa_id, 'ordem', a.ordem, 'texto', a.texto,
                         'correta', a.eh_correta, 'categoria', a.categoria_distrator, 'justificativa', a.justificativa) ORDER BY CASE WHEN i.fixa THEN md5(coalesce(i.codigo, i.item_id::text) || ':' || a.ordem::text || ':' || coalesce((SELECT o.teste_num FROM app.tentativa t2 JOIN app.onda_instancia o ON o.onda_id = t2.onda_id WHERE t2.tentativa_id = $1)::text, '0')) ELSE lpad(a.ordem::text, 4, '0') END) AS alternativas
           FROM app.resposta r
           JOIN app.item i ON i.item_id = r.item_id
           JOIN app.alternativa a ON a.item_id = i.item_id
          WHERE r.tentativa_id = $1
          GROUP BY i.item_id, i.enunciado, i.fixa, i.dificuldade, i.ancora, r.alternativa_id, r.certeza
          ORDER BY i.fixa DESC, i.item_id`, [tent.tentativa_id]);
      return { perfil: tent.perfil, itens: itens.rows };
    });
    if (!dados) { res.status(403).json({ erro: 'gabarito_bloqueado', detalhe: 'responda e envie o teste antes' }); return; }
    const itens = dados.itens.map((i: { fixa: boolean; dificuldade: number }) => {
      const g = i.fixa ? (GRAU_FIXA[String(dados.perfil)] ?? i.dificuldade) : i.dificuldade;
      return { ...i, grau: GRAUS[g - 1] ?? null, taxa_esperada: TAXAS[g - 1] ?? null };
    });
    res.json({ perfil: dados.perfil, itens });
  } catch (err) { next(err); }
});

// Lembretes de pos-teste pendente da pessoa logada (gera os que faltam e lista os nao lidos).
testeRouter.get('/lembretes', async (req, res, next) => {
  try {
    const p = pessoa(req as unknown as Req);
    if (!p) { res.status(401).json({ erro: 'sem_sessao' }); return; }
    const lembretes = await withMaestro(null, async (client) => {
      await client.query('SELECT app.abrir_ondas_do_dia()');
      await client.query('SELECT app.gerar_lembretes_pessoa()');
      const { rows } = await client.query(
        `SELECT l.lembrete_id, l.dias_apos, o.teste_num, o.data_abertura, o.data_fechamento, t.codigo AS tema, t.titulo
           FROM app.lembrete l
           JOIN app.onda_instancia o ON o.onda_id = l.onda_id
           JOIN app.tema t ON t.tema_id = o.tema_id
          WHERE l.lido_em IS NULL AND NOT app.teste_submetido(l.pessoa_id, o.tema_id, o.teste_num)
            AND (l.dias_apos <> -1 OR now() < o.data_fechamento)
          ORDER BY l.dias_apos DESC, o.data_abertura`);
      return rows;
    });
    res.json({ lembretes });
  } catch (err) { next(err); }
});

testeRouter.post('/lembretes/:id/lido', async (req, res, next) => {
  try {
    const p = pessoa(req as unknown as Req);
    if (!p) { res.status(401).json({ erro: 'sem_sessao' }); return; }
    await withMaestro(null, async (client) => {
      await client.query('UPDATE app.lembrete SET lido_em = now() WHERE lembrete_id = $1', [Number(req.params.id)]);
    });
    res.json({ ok: true });
  } catch (err) { next(err); }
});
