// Seleciona e recorta fontes para caber no contexto do modelo. A citacao literal continua sendo
// verificada contra o texto integral no banco; aqui so se decide o que o modelo ve.
export interface FonteSel { fonte_id: number; titulo: string; texto_integral: string | null; }

const PARADA = new Set(['de','da','do','das','dos','a','o','e','em','para','com','por','the','of','and','in','to','for','with','on','tipo','titulo']);

// minusculas e sem acento, para comparar palavras
function semAcento(t: string): string {
  return t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

export function termos(consulta: string): string[] {
  return [...new Set(semAcento(consulta).split(/[^a-z0-9]+/).filter((t) => t.length > 2 && !PARADA.has(t)))];
}

function pontuar(texto: string, ts: string[]): number {
  const t = semAcento(texto);
  let p = 0;
  for (const k of ts) { let i = 0, n = 0; while ((i = t.indexOf(k, i)) !== -1 && n < 50) { n++; i += k.length; } p += Math.log1p(n); }
  return p;
}

// Recorta uma fonte em paragrafos e mantem os mais relevantes (na ordem original) ate maxChars.
export function recortar(texto: string, ts: string[], maxChars: number): string {
  if (texto.length <= maxChars) return texto;
  const par = texto.split(/\n\s*\n/).map((x, i) => ({ x, i, p: pontuar(x, ts) }));
  const ord = [...par].sort((a, b) => b.p - a.p || a.i - b.i);
  const mant = new Set<number>(); let tot = 0;
  for (const q of ord) { if (tot + q.x.length > maxChars) continue; mant.add(q.i); tot += q.x.length; }
  return par.filter((q) => mant.has(q.i)).map((q) => q.x).join('\n\n');
}

export function selecionarFontes<T extends FonteSel>(fontes: T[], consulta: string, orcamentoChars = 400_000, maxPorFonte = 8_000): { fonte_id: number; titulo: string; texto: string }[] {
  const ts = termos(consulta);
  const rank = fontes
    .map((f) => ({ f, p: pontuar(f.titulo, ts) * 3 + pontuar((f.texto_integral ?? '').slice(0, 20_000), ts) }))
    .sort((a, b) => b.p - a.p || a.f.fonte_id - b.f.fonte_id);
  const out: { fonte_id: number; titulo: string; texto: string }[] = []; let tot = 0;
  for (const { f } of rank) {
    const t = recortar(f.texto_integral ?? '', ts, maxPorFonte);
    if (tot + t.length > orcamentoChars) continue;
    out.push({ fonte_id: f.fonte_id, titulo: f.titulo, texto: t }); tot += t.length;
  }
  return out;
}
