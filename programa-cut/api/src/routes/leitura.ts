import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import { withMaestro } from '../db/transaction.js';
import { registrarInterativo } from './leitura_interativo.js';

export const leituraRouter = Router();
registrarInterativo(leituraRouter);

const REVISORES = ['admin', 'data_steward', 'curador', 'preceptor'];
const TIPOS = ['objetivos', 'resumo_basico', 'podcast_roteiro', 'caso_base', 'sintese_evidencia', 'mapa',
  'aula', 'slides', 'caso', 'resumo', 'protocolo', 'checklist', 'flashcard', 'simulado'];

// Aluno: versao publicada mais recente de cada tipo, so ate a etapa liberada.
// Revisor com ?previa=1: rascunho mais recente de cada tipo, sem travas.
leituraRouter.get('/temas/:codigo', async (req, res, next) => {
  try {
    const r = req as { pessoaId?: number; papel?: string };
    if (!r.pessoaId) { res.status(401).json({ erro: 'sem_sessao' }); return; }
    const previa = req.query.previa === '1';
    if (previa && !REVISORES.includes(r.papel ?? '')) {
      res.status(403).json({ erro: 'proibido', detalhe: 'previa so para revisores' }); return;
    }
    const codigo = String(req.params.codigo).replace(/-/g, '').toUpperCase();
    const status = previa ? 'rascunho' : 'publicado';
    const dados = await withMaestro(null, async (client) => {
      const tema = await client.query(
        `SELECT tema_id, codigo, titulo, app.etapa_liberada($2, tema_id) AS etapa, app.perfil_da_pessoa($2) AS perfil, app.situacao_pecas(codigo) AS situacao
           FROM app.tema WHERE upper(replace(codigo, '-', '')) = $1`, [codigo, r.pessoaId]);
      if (tema.rows.length === 0) return null;
      const t = tema.rows[0];
      const etapa = previa ? 4 : Number(t.etapa);
      const artefatos = await client.query(
        `SELECT a.artefato_id, a.tipo::text AS tipo, a.versao, a.titulo, a.corpo, app.etapa_do_material(a.tipo::text) AS etapa,
                (SELECT row_to_json(tp) FROM app.tempo_peca(a.artefato_id) tp) AS tempo,
                CASE WHEN $2 = 'rascunho' THEN app.formato_peca(a.artefato_id) END AS formato
           FROM conteudo.artefato a
          WHERE a.tema_id = $1 AND a.status::text = $2 AND a.tipo::text = ANY ($3)
            AND a.versao = (SELECT max(x.versao) FROM conteudo.artefato x
                             WHERE x.tema_id = a.tema_id AND x.tipo = a.tipo AND x.status::text = $2)
          ORDER BY array_position($3, a.tipo::text)`, [t.tema_id, status, TIPOS]);
      const liberados = artefatos.rows.filter((a: { etapa: number | null }) => a.etapa !== null && a.etapa <= etapa);
      const bloqueados = artefatos.rows.length - liberados.length;
      return { tema: { codigo: t.codigo, titulo: t.titulo }, previa, etapa, bloqueados, perfil: t.perfil ?? null, situacao: t.situacao ?? {}, artefatos: liberados };
    });
    if (!dados) { res.status(404).json({ erro: 'tema_nao_encontrado' }); return; }
    res.json(dados);
  } catch (err) { next(err); }
});

// Audio do podcast: pasta programa-cut/podcast/<CODIGO>.mp3. So com login e com o tema liberado ate o pre-aula
// (revisores ouvem sempre). O arquivo nao fica na pasta publica do aplicativo, para nao ficar aberto a quem tiver o link.
// PDF com marca d'agua: registra o download e devolve o texto das pecas ja liberadas e os dados da marca.
leituraRouter.post('/pdf', async (req, res, next) => {
  try {
    const r = req as { pessoaId?: number };
    if (!r.pessoaId) { res.status(401).json({ erro: 'sem_sessao' }); return; }
    const tema = String(req.body?.tema ?? '').slice(0, 20);
    const tipo = req.body?.tipo == null ? null : String(req.body.tipo).slice(0, 40);
    const d = await withMaestro(null, async (c) => (await c.query(
      'SELECT app.registrar_download_pdf($1, $2, $3::inet, $4) AS d', [tema, tipo, req.ip ?? null, req.get('user-agent') ?? ''])).rows[0]?.d);
    res.json(d);
  } catch (err) {
    const m = (err as { message?: string }).message ?? '';
    if (m === 'limite_downloads') { res.status(429).json({ erro: m }); return; }
    if (['nada_liberado', 'tema_nao_encontrado', 'peca_invalida'].includes(m)) { res.status(404).json({ erro: m }); return; }
    next(err);
  }
});

// Coordenacao: quem baixou a copia com este codigo de verificacao.
leituraRouter.get('/pdf/verificar/:codigo', async (req, res, next) => {
  try {
    const d = await withMaestro(null, async (c) => (await c.query(
      'SELECT app.verificar_download_pdf($1) AS d', [String(req.params.codigo).slice(0, 12)])).rows[0]?.d);
    if (d?.erro === 'proibido') { res.status(403).json(d); return; }
    if (!d) { res.status(404).json({ erro: 'codigo_nao_encontrado' }); return; }
    res.json(d);
  } catch (err) { next(err); }
});

leituraRouter.get('/podcast/:codigo', async (req, res, next) => {
  try {
    const r = req as { pessoaId?: number; papel?: string };
    if (!r.pessoaId) { res.status(401).end(); return; }
    const codigo = String(req.params.codigo).replace(/[^A-Za-z0-9]/g, '').toUpperCase();
    const pode = await withMaestro(null, async (client) => (await client.query(
      `SELECT app.etapa_liberada($2, tema_id) >= 2 AS ok FROM app.tema WHERE upper(replace(codigo, '-', '')) = $1`,
      [codigo, r.pessoaId])).rows[0]?.ok === true);
    if (!pode && !REVISORES.includes(r.papel ?? '')) { res.status(403).end(); return; }
    const pasta = path.resolve(process.env.PODCAST_DIR ?? path.join(process.cwd(), '..', 'podcast'));
    const arq = path.join(pasta, `${codigo}.mp3`);
    if (!fs.existsSync(arq)) { res.status(404).end(); return; }
    res.setHeader('Cross-Origin-Resource-Policy', 'same-site');
    res.setHeader('Cache-Control', 'private, max-age=3600');
    res.sendFile(arq);
  } catch (e) { next(e); }
});
