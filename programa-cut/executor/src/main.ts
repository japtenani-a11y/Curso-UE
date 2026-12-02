import { logger } from './maestro/logger.js';
import { ciclo } from './maestro/ciclo.js';

const intervalo = Number(process.env.INTERVALO_POLL_MS ?? 5000);

logger.info({ intervalo }, 'executor iniciado');

let rodando = true;
let acordar: (() => void) | null = null;

// Ao receber o sinal de parada, deixa o trabalho atual terminar e so entao sai.
// Se o processo for morto a forca, o trabalho fica em "executando" e o
// recuperarTravados() o devolve a fila no proximo inicio.
function parar(sinal: string): void {
  if (!rodando) {
    logger.warn({ sinal }, 'segundo sinal recebido, saindo agora');
    process.exit(1);
  }
  logger.info({ sinal }, 'sinal recebido: termina o trabalho atual e encerra');
  rodando = false;
  acordar?.();
}
process.on('SIGINT', () => parar('SIGINT'));
process.on('SIGTERM', () => parar('SIGTERM'));

async function loop(): Promise<void> {
  while (rodando) {
    try {
      await ciclo();
    } catch (err) {
      logger.error({ err }, 'erro no ciclo');
    }
    if (!rodando) break;
    await new Promise<void>((r) => { acordar = r; setTimeout(r, intervalo); });
    acordar = null;
  }
  logger.info('executor encerrado');
  process.exit(0);
}

void loop();
