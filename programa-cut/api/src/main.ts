import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { pinoHttp } from 'pino-http';
import { logger } from './db/logger.js';
import { config, validarConfig } from './config.js';
import { carregarSessao } from './middleware/sessao.js';
import { pool } from './db/pool.js';
import { erroHandler } from './middleware/erro.js';
import { authRouter } from './routes/auth.js';
import { entradaEmailRouter } from './routes/entrada_email.js';
import { alunoRouter } from './routes/aluno.js';
import { preceptorRouter } from './routes/preceptor.js';
import { curadorRouter } from './routes/curador.js';
import { pesquisaRouter } from './routes/pesquisa.js';
import { conteudoRouter } from './routes/conteudo.js';
import { sistemaRouter } from './routes/sistema.js';
import { revisaoRouter } from './routes/revisao.js';
import { leituraRouter } from './routes/leitura.js';
import { pushRouter } from './routes/push.js';
import { testeRouter } from './routes/teste.js';
import { contatoRouter } from './routes/contato.js';
import { engajamentoRouter } from './routes/engajamento.js';
import { curadoriaRouter } from './routes/curadoria.js';
import { jornadaRouter } from './routes/jornada.js';
import { painelRouter } from './routes/painel.js';
import { coordenacaoRouter } from './routes/coordenacao.js';
import { cadastroRouter } from './routes/cadastro.js';
import { inscricoesRouter } from './routes/inscricoes.js';
import { exigirCadastro } from './middleware/cadastro.js';
import { publicoRouter } from './routes/publico.js';
import { comunidadeRouter } from './routes/comunidade.js';
import { estudoRouter } from './routes/estudo.js';
import { extrasRouter } from './routes/extras.js';
import { perfilRouter } from './routes/perfil.js';
import { publicoExtraRouter } from './routes/publico_extra.js';
import { limite, conteudoProtegido } from './middleware/protecao.js';

validarConfig();

const app = express();
if (config.producao) app.set('trust proxy', 1);
app.disable('x-powered-by');

app.use(helmet());
app.use(cors({
  origin: (origem, cb) => cb(null, !origem || config.corsOrigens.includes(origem)),
  credentials: true,
}));
app.use(express.json({ limit: '2mb' }));
app.use(cookieParser());
app.use(pinoHttp({ logger }));
app.use(carregarSessao);

app.get('/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', db: 'ok' });
  } catch {
    res.status(503).json({ status: 'degraded', db: 'erro' });
  }
});

app.use('/auth/email', limite('auth_email', 10, 60_000), entradaEmailRouter);
app.use('/auth', limite('auth', 120, 60_000), authRouter);
app.use('/perfil', limite('perfil', 120, 60_000), perfilRouter);
app.use('/aluno', alunoRouter);
app.use('/preceptor', preceptorRouter);
app.use('/curador', curadorRouter);
app.use('/pesquisa', pesquisaRouter);
app.use('/conteudo', conteudoRouter);
app.use('/sistema', sistemaRouter);
app.use('/revisao', limite('revisao', 240, 60_000), conteudoProtegido, revisaoRouter);
app.use('/leitura', limite('leitura', 240, 60_000), exigirCadastro, conteudoProtegido, leituraRouter);
app.use('/push', limite('push', 60, 60_000), pushRouter);
app.use('/teste', limite('teste', 240, 60_000), exigirCadastro, conteudoProtegido, testeRouter);
app.use('/contato', contatoRouter);
app.use('/eng', limite('eng', 240, 60_000), exigirCadastro, engajamentoRouter);
app.use('/curadoria', limite('curadoria', 240, 60_000), curadoriaRouter);
app.use('/jornada', limite('jornada', 240, 60_000), exigirCadastro, jornadaRouter);
app.use('/painel', limite('painel', 120, 60_000), painelRouter);
app.use('/coordenacao', limite('coordenacao', 240, 60_000), coordenacaoRouter);
app.use('/cadastro', limite('cadastro', 60, 60_000), cadastroRouter);
app.use('/publico', limite('publico', 120, 60_000), publicoRouter);
app.use('/publico', limite('publico2', 120, 60_000), publicoExtraRouter);
app.use('/com', limite('com', 240, 60_000), exigirCadastro, comunidadeRouter);
app.use('/estudo', limite('estudo', 300, 60_000), exigirCadastro, estudoRouter);
app.use('/extra', limite('extra', 300, 60_000), exigirCadastro, extrasRouter);
app.use('/inscricoes', limite('inscricoes', 120, 60_000), inscricoesRouter);

app.use(erroHandler);

export { app };

// Nos testes (Vitest) o app e usado direto, sem ligar o servidor.
if (process.env.VITEST !== 'true') {
  const porta = Number(process.env.PORT ?? 3000);
  app.listen(porta, () => {
    logger.info({ porta }, 'Server listening');
  });
}
