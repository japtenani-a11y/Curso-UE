export interface RespostaModelo {
  texto: string;
  modelo: string;
  tokensEntrada: number;
  tokensSaida: number;
  parou: string;
}

export async function chamarModelo(p: {
  system: string;
  user: string;
  maxTokens?: number;
  // Sem "temperatura": os modelos recentes nao aceitam temperature, entao ela nao e enviada.
}): Promise<RespostaModelo> {
  const chave = process.env.ANTHROPIC_API_KEY;
  const modelo = process.env.ANTHROPIC_MODEL;
  if (!chave || !modelo) throw new Error('ANTHROPIC_API_KEY e ANTHROPIC_MODEL precisam estar definidos');
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': chave, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({
      model: modelo,
      max_tokens: p.maxTokens ?? 4096,
      system: p.system,
      messages: [{ role: 'user', content: p.user }],
    }),
  });
  if (!res.ok) throw new Error(`API do modelo HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const j: any = (await res.json()) as any;
  const texto = (j.content ?? []).filter((b: any) => b.type === 'text').map((b: any) => b.text).join('');
  return { texto, modelo: j.model ?? modelo, tokensEntrada: j.usage?.input_tokens ?? 0, tokensSaida: j.usage?.output_tokens ?? 0, parou: j.stop_reason ?? '' };
}
