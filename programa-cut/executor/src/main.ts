import { logger } from './maestro/logger.js';
import { ciclo } from './maestro/ciclo.js';

const intervalo = Number(process.env.INTERVALO_POLL_MS ?? 5000);

logger.info({ intervalo }, 'executor iniciado');

let rodando = true;

process.on('SIGINT', () => {
  logger.info('SIGINT recebido, encerrando');
  rodando = false;
  process.exit(0);
});

process.on('SIGTERM', () => {
  logger.info('SIGTERM recebido, encerrando');
  rodando = false;
  process.exit(0);
});

async function loop(): Promise<void> {
  while (rodando) {
    try {
      await ciclo();
    } catch (err) {
      logger.error({ err }, 'erro no ciclo');
    }
    await new Promise((r) => setTimeout(r, intervalo));
  }
}

void loop();
