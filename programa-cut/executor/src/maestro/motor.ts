import { pool } from './pool.js';
import { logger } from './logger.js';
import { chamarModelo } from './modelo.js';
import { avaliarGates } from './gate.js';
import { lerSaida } from './avaliar.js';
import { selecionarFontes } from './selecao.js';

interface Job {
  job_id: number;
  tema_id: number | null;
  fase: string;
  skill_codigo: string;
  payload: unknown;
}

export async function executarJob(job: Job): Promise<void> {
  const inicio = Date.now();
  if (job.tema_id == null) throw new Error('job sem tema_id');
  const payload = (job.payload ?? {}) as { tipo?: string; titulo?: string; termos?: string };
  if (!payload.tipo) throw new Error('payload.tipo ausente (tipo do artefato a gerar)');

  const { rows: pr } = await pool.query(
    `SELECT conteudo, max_tokens, temperatura FROM conteudo.prompt WHERE skill_codigo = $1 ORDER BY prompt_id LIMIT 1`,
    [job.skill_codigo],
  );
  const prompt = pr[0];
  if (!prompt) throw new Error(`prompt nao encontrado para a skill ${job.skill_codigo}`);

  const { rows: fontes } = await pool.query(
    `SELECT fonte_id, titulo, doi, pmid, texto_integral FROM conteudo.fonte WHERE tema_id = $1 AND texto_integral IS NOT NULL ORDER BY fonte_id`,
    [job.tema_id],
  );
  if (fontes.length === 0) throw new Error('tema sem fontes com texto integral (conteudo.fonte.texto_integral)');

  const contrato =
    'Responda SOMENTE com JSON: {"corpo": "<texto do artefato>", "afirmacoes": [{"texto": "<afirmacao clinica ou numero usado>", ' +
    '"fonte_id": <id>, "trecho_literal": "<trecho copiado sem alteracao da fonte que sustenta a afirmacao>"}]}. ' +
    'Toda afirmacao clinica e todo numero do corpo deve constar em afirmacoes. Use apenas as fontes fornecidas. Sem trecho literal, nao afirme.';
  const vistas = selecionarFontes(fontes, `${payload.tipo} ${payload.titulo ?? ''} ${payload.termos ?? ''}`, Number(process.env.ORCAMENTO_CHARS ?? 400_000));
  const user =
    `FONTES:\n` + vistas.map((f) => `[fonte_id=${f.fonte_id}] ${f.titulo}\n${f.texto}`).join('\n\n---\n\n') +
    `\n\nTAREFA (${payload.tipo}):\n${JSON.stringify(job.payload)}`;

  const r = await chamarModelo({
    system: prompt.conteudo + '\n\n' + contrato,
    user,
    maxTokens: Math.max(prompt.max_tokens ?? 0, Number(process.env.MIN_TOKENS_SAIDA ?? 16000)),
    temperatura: prompt.temperatura ?? 0.2,
  });

  await pool.query(
    `INSERT INTO maestro.execucao_motor (job_id, tema_id, fase, skill_codigo, modelo, tokens_entrada, tokens_saida, duracao_ms)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
    [job.job_id, job.tema_id, job.fase, job.skill_codigo, r.modelo, r.tokensEntrada, r.tokensSaida, Date.now() - inicio],
  );

  if (r.parou === 'max_tokens') throw new Error('saida do modelo truncada (max_tokens); aumente MIN_TOKENS_SAIDA');
  const saida = lerSaida(r.texto);
  const aprovado = await avaliarGates(job, saida.afirmacoes, fontes);
  if (!aprovado) throw new Error('gate de evidencia reprovou o artefato; nada foi gravado');

  await pool.query(
    `INSERT INTO conteudo.artefato (tema_id, tipo, versao, status, titulo, corpo, checklist_conforme)
     SELECT $1, $2, COALESCE(MAX(versao),0)+1, 'rascunho', $3, $4, true FROM conteudo.artefato WHERE tema_id=$1 AND tipo=$2`,
    [job.tema_id, payload.tipo, payload.titulo ?? payload.tipo, saida.corpo],
  );
  logger.info({ job_id: job.job_id, afirmacoes: saida.afirmacoes.length }, 'artefato gerado como rascunho');
}
