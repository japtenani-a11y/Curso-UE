import { Router } from 'express';
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { withMaestro } from '../db/transaction.js';
import { requireRole } from '../middleware/role.js';

// Painel de acompanhamento e pesquisa: notas, avaliacoes (NPS), duvidas e uso do material.
// Coordenacao (admin, curador, data_steward) ve o nome do aluno; pesquisador ve o codigo do participante.
// Com ?formato=csv devolve o arquivo para planilha (separador ";", UTF-8 com BOM).
export const painelRouter = Router();
painelRouter.use(requireRole(['admin', 'curador', 'data_steward', 'pesquisador']));

const CONSULTAS: Record<string, string> = {
  notas: 'SELECT * FROM app.painel_notas()',
  avaliacoes: 'SELECT * FROM app.painel_avaliacoes()',
  mensagens: 'SELECT * FROM app.painel_mensagens()',
  uso: 'SELECT * FROM app.painel_uso()',
  questoes: 'SELECT * FROM app.painel_questoes()',
  presenca: 'SELECT * FROM app.painel_presenca()',
  estudo: 'SELECT * FROM app.painel_estudo()',
  producao: 'SELECT * FROM app.fila_producao()',
  certeza: 'SELECT * FROM app.painel_certeza()',
  coleta: 'SELECT * FROM app.painel_coleta()',
  leitura: 'SELECT * FROM app.painel_leitura()',
  caso: 'SELECT * FROM app.painel_caso()',
  caso_base: 'SELECT * FROM app.painel_caso_base()',
  base: 'SELECT * FROM app.pesquisa_respostas()',
  itens: 'SELECT * FROM app.analise_itens()',
  indicadores: 'SELECT * FROM app.painel_indicadores()',
  conferencia: 'SELECT * FROM app.painel_conferencia()',
  prazos: 'SELECT * FROM app.painel_prazos()',
};

function csv(linhas: Record<string, unknown>[]): string {
  if (linhas.length === 0) return '﻿';
  const cols = Object.keys(linhas[0] as Record<string, unknown>);
  const cel = (v: unknown) => {
    if (v === null || v === undefined) return '';
    const s = v instanceof Date ? v.toISOString() : String(v);
    return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return '﻿' + [cols.join(';'), ...linhas.map((l) => cols.map((c) => cel(l[c])).join(';'))].join('\r\n');
}

// Indicadores clinicos: a coordenacao digita o total do mes (o banco recusa quem nao e da coordenacao).
painelRouter.post('/indicadores', async (req, res, next) => {
  try {
    const b = (req.body ?? {}) as Record<string, unknown>;
    const ind = String(b.indicador ?? ''); const mes = String(b.mes ?? '');
    const num = Number(b.numerador); const den = Number(b.denominador);
    if (!/^[a-z_]{3,40}$/.test(ind) || !/^\d{4}-\d{2}-01$/.test(mes) || !Number.isInteger(num) || !Number.isInteger(den) || den <= 0 || num < 0 || num > den) {
      res.status(400).json({ erro: 'dados_invalidos' }); return;
    }
    await withMaestro(null, async (c) => { await c.query('SELECT app.salvar_indicador($1, $2::date, $3, $4, $5)', [ind, mes, num, den, String(b.fonte ?? '').slice(0, 200)]); });
    res.json({ ok: true });
  } catch (err) {
    if (String((err as Error).message).includes('so_coordenacao')) { res.status(403).json({ erro: 'so_coordenacao' }); return; }
    next(err);
  }
});

// Relatorio de analise (Python): base atual, com as permissoes de quem pediu (pesquisador: codigo e so quem consentiu).
const PAGINA_SEM_PYTHON = (detalhe: string) => `<!doctype html><meta charset="utf-8"><title>Relatório de análise</title>
<body style="font-family:system-ui;max-width:720px;margin:40px auto;padding:0 16px;line-height:1.5">
<h1>Não foi possível gerar o relatório</h1><p>O computador do curso precisa do Python com pandas, scipy e matplotlib.
No WSL, dentro de ~/Curso-UE, rode uma vez:</p><pre style="background:#f3f5f8;padding:12px">bash instalar_python_analise_v1.0.sh</pre>
<p>Depois, gere o relatório de novo.</p><details><summary>Detalhe técnico</summary><pre>${detalhe.replace(/[<>&]/g, '')}</pre></details></body>`;
painelRouter.get('/relatorio', async (req, res, next) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cut-rel-'));
  try {
    const linhas = await withMaestro(null, async (c) => (await c.query('SELECT * FROM app.pesquisa_respostas()')).rows as Record<string, unknown>[]);
    const cols = linhas[0] ? Object.keys(linhas[0]) : ['participante','ano','especialidade','turma','tema','teste_num','teste','dias_da_aula','item','perfil_item','dificuldade','correta','certeza','tempo_s','rapida','apos_aula','aula','equipe','simulado','consentiu','valida','enviada_em'];
    const cel = (v: unknown) => v === null || v === undefined ? '' : typeof v === 'boolean' ? (v ? 't' : 'f') : v instanceof Date ? v.toISOString() : String(v).replace(/[;\r\n"]/g, ' ');
    fs.writeFileSync(path.join(dir, 'base.csv'), [cols.join(';'), ...linhas.map((l) => cols.map((c) => cel(l[c])).join(';'))].join('\n'));
    const script = path.resolve(process.env.ANALISE_DIR ?? path.join(process.cwd(), '..', 'analise'), 'analise_cut_v1.0.py');
    const args = [script, path.join(dir, 'base.csv'), '--saida', path.join(dir, 'relatorio.html')];
    if (req.query.simulados === '1') args.push('--so-simulados');
    execFile(process.env.PYTHON ?? 'python3', args, { timeout: 120_000, maxBuffer: 4 * 1024 * 1024 }, (erro, _out, saidaErro) => {
      try {
        res.setHeader('Cache-Control', 'no-store');
        if (erro || !fs.existsSync(path.join(dir, 'relatorio.html'))) { res.status(500).type('html').send(PAGINA_SEM_PYTHON(String(saidaErro || erro?.message || '').slice(-1500))); return; }
        res.type('html').send(fs.readFileSync(path.join(dir, 'relatorio.html'), 'utf-8'));
      } finally { fs.rmSync(dir, { recursive: true, force: true }); }
    });
  } catch (err) { fs.rmSync(dir, { recursive: true, force: true }); next(err); }
});

painelRouter.get('/:conjunto', async (req, res, next) => {
  try {
    const sql = CONSULTAS[String(req.params.conjunto)];
    if (!sql) { res.status(404).json({ erro: 'conjunto_desconhecido' }); return; }
    const { papel, linhas } = await withMaestro(null, async (c) => ({
      papel: (await c.query('SELECT app.papel_painel() AS p')).rows[0]?.p as string | null,
      linhas: (await c.query(sql)).rows as Record<string, unknown>[],
    }));
    if (!papel) { res.status(403).json({ erro: 'proibido' }); return; }
    if (req.query.formato === 'csv') {
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${String(req.params.conjunto)}_${new Date().toISOString().slice(0, 10)}.csv"`);
      res.send(csv(linhas));
      return;
    }
    res.json({ papel, linhas });
  } catch (err) { next(err); }
});
