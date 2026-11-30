export function backoffMs(tentativa: number): number {
  const base = 1000;
  const teto = 60000;
  const valor = base * Math.pow(2, Math.max(0, tentativa - 1));
  return Math.min(valor, teto);
}

export function aguardar(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
