// Enviador de lembretes por e-mail e WhatsApp.
// Uso: npm run notificar            (fica rodando; a cada NOTIFICAR_INTERVALO_MIN minutos, padrao 5)
//      npm run notificar -- --uma-vez  (roda uma vez e sai; serve para agendar no cron do servidor)
//      npm run notificar -- --teste-email voce@exemplo.com  (manda um e-mail de teste e sai)
// NOTIFICAR_MODO=simular (padrao) so registra no log; NOTIFICAR_MODO=enviar envia de fato pelos
// canais com credenciais nas variaveis de ambiente.
import nodemailer from 'nodemailer';
import { withMaestro } from './db/transaction.js';
import { logger } from './db/logger.js';
import { enviarSinal, pushConfigurado } from './push_envio.js';

interface Msg { notificacao_id: number; canal: string; destino: string; assunto: string; corpo: string; parametros: Record<string, unknown> }

const env = process.env;
const MODO = env.NOTIFICAR_MODO === 'enviar' ? 'enviar' : 'simular';
const APP_URL = (env.APP_URL ?? 'http://localhost:5173').replace(/\/$/, '');
const INTERVALO_MS = Math.max(1, Number(env.NOTIFICAR_INTERVALO_MIN ?? 5)) * 60_000;
const EMAIL_OK = Boolean(env.SMTP_HOST && env.SMTP_FROM);
const ZAP_OK = Boolean(env.WHATSAPP_TOKEN && env.WHATSAPP_PHONE_ID && env.WHATSAPP_TEMPLATE);

const canais: string[] = MODO === 'simular' ? ['email', 'whatsapp', 'push']
  : [EMAIL_OK ? 'email' : '', ZAP_OK ? 'whatsapp' : '', pushConfigurado() ? 'push' : ''].filter(Boolean);

const transporte = EMAIL_OK ? nodemailer.createTransport({
  host: env.SMTP_HOST,
  port: Number(env.SMTP_PORT ?? 587),
  secure: Number(env.SMTP_PORT ?? 587) === 465,
  auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS ?? '' } : undefined,
}) : null;

function link(m: Msg): string { return APP_URL + String(m.parametros.caminho ?? '/aluno'); }

async function enviarEmail(m: Msg): Promise<void> {
  if (!transporte) throw new Error('SMTP nao configurado');
  await transporte.sendMail({
    from: env.SMTP_FROM, to: m.destino, subject: m.assunto,
    text: `${m.corpo}\n\n${String(m.parametros.rotulo_link ?? 'Responder agora')}: ${link(m)}\n\n—\n${String(m.parametros.rodape ?? `Você recebe este aviso porque autorizou lembretes por e-mail no CUT (Curso de Cirurgia Geral, Urgência e Trauma). Para parar, desmarque em ${APP_URL}/aluno/contato`)}`,
  });
}

// Mensagem iniciada pela instituicao no WhatsApp exige modelo (template) aprovado pela Meta.
// Modelo sugerido (4 variaveis, idioma pt_BR), ver docs/notificacoes_v1.0.md:
//   "Lembrete do CUT (Curso de Cirurgia Geral, Urgência e Trauma): {{1}} do tema {{2}}. {{3}} Responda em: {{4}}"
async function enviarWhatsapp(m: Msg): Promise<void> {
  const versao = env.WHATSAPP_API_VERSAO ?? 'v21.0';
  const pr = m.parametros;
  const situacao = Number(pr.dias_apos) === -1 ? `Prazo: até ${String(pr.prazo)} (1 hora antes da aula).` : `Pendente há ${String(pr.dias_apos)} dias.`;
  const r = await fetch(`https://graph.facebook.com/${versao}/${env.WHATSAPP_PHONE_ID}/messages`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.WHATSAPP_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      messaging_product: 'whatsapp', to: m.destino.replace(/^\+/, ''), type: 'template',
      template: {
        name: env.WHATSAPP_TEMPLATE, language: { code: env.WHATSAPP_IDIOMA ?? 'pt_BR' },
        components: [{ type: 'body', parameters: [String(pr.teste), String(pr.tema), situacao, link(m)].map((text) => ({ type: 'text', text })) }],
      },
    }),
  });
  if (!r.ok) throw new Error(`WhatsApp respondeu ${r.status}: ${(await r.text()).slice(0, 300)}`);
}

// Avisos no celular: um sinal para cada aparelho ativo da pessoa; aparelho que o servico recusar e desativado.
async function enviarPush(m: Msg): Promise<void> {
  const pessoa = Number(String(m.destino).replace('pessoa:', ''));
  const destinos = await withMaestro(null, async (c) => (await c.query('SELECT endpoint FROM app.push_destinos($1)', [pessoa])).rows as { endpoint: string }[]);
  if (destinos.length === 0) throw new Error('sem aparelho inscrito');
  for (const d of destinos) {
    if (await enviarSinal(d.endpoint) === 'expirado') await withMaestro(null, async (c) => { await c.query('SELECT app.push_desativar($1)', [d.endpoint]); });
  }
}

export async function rodadaDeEnvio(): Promise<{ fila: number; enviadas: number; erros: number }> {
  const fila = await withMaestro(null, async (c) => (await c.query('SELECT app.enfileirar_notificacoes() AS n')).rows[0].n as number);
  await withMaestro(null, async (c) => { await c.query('SELECT app.enfileirar_push()'); });
  if (canais.length === 0) return { fila, enviadas: 0, erros: 0 };
  const msgs = await withMaestro(null, async (c) =>
    (await c.query('SELECT * FROM app.notificacoes_reservar($1, 50)', [canais])).rows as Msg[]);
  let enviadas = 0; let erros = 0;
  for (const m of msgs) {
    let situacao = 'enviada'; let erro: string | null = null;
    try {
      if (MODO === 'simular') {
        situacao = 'simulada';
        logger.info({ canal: m.canal, destino: m.destino.replace(/.(?=.{4})/g, '*'), assunto: m.assunto }, 'notificacao simulada');
      } else if (m.canal === 'email') await enviarEmail(m);
      else if (m.canal === 'push') await enviarPush(m);
      else await enviarWhatsapp(m);
      enviadas++;
    } catch (e) {
      situacao = 'erro'; erro = e instanceof Error ? e.message : String(e); erros++;
      logger.warn({ canal: m.canal, notificacao: m.notificacao_id, erro }, 'falha no envio');
    }
    await withMaestro(null, async (c) => { await c.query('SELECT app.notificacao_resultado($1, $2, $3)', [m.notificacao_id, situacao, erro]); });
  }
  return { fila, enviadas, erros };
}

async function principal(): Promise<void> {
  const iTeste = process.argv.indexOf('--teste-email');
  if (iTeste > 0) {
    const para = process.argv[iTeste + 1] ?? env.SMTP_USER ?? '';
    try {
      await enviarEmail({ notificacao_id: 0, canal: 'email', destino: para, assunto: 'Teste de envio do CUT (Curso de Cirurgia Geral, Urgência e Trauma)',
        corpo: 'Se você recebeu esta mensagem, o envio de lembretes por e-mail está funcionando.', parametros: { caminho: '/aluno' } });
      console.log(`e-mail de teste enviado para ${para}`);
      process.exit(0);
    } catch (e) { console.error(`falha no envio: ${e instanceof Error ? e.message : String(e)}`); process.exit(1); }
  }
  logger.info({ modo: MODO, canais, email_configurado: EMAIL_OK, whatsapp_configurado: ZAP_OK }, 'enviador de lembretes iniciado');
  const umaVez = process.argv.includes('--uma-vez');
  for (;;) {
    try { logger.info(await rodadaDeEnvio(), 'rodada de envio'); }
    catch (e) { logger.error({ erro: e instanceof Error ? e.message : String(e) }, 'rodada de envio falhou'); }
    if (umaVez) break;
    await new Promise((r) => setTimeout(r, INTERVALO_MS));
  }
  process.exit(0);
}

principal();
