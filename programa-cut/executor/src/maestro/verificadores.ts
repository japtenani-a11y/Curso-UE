// Verificadores deterministicos. Sem dependencias externas; a rede entra por injecao (Buscador).

export interface Resultado {
  ok: boolean;
  motivo?: string;
}

export function normalizar(t: string): string {
  return t
    .normalize('NFKC')
    .replace(/[­​]/g, '')
    .replace(/-\s*\n\s*/g, '')
    .replace(/[‘’‚]/g, "'")
    .replace(/[“”„]/g, '"')
    .replace(/[‐-―−]/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

// 1) Citacao literal: o trecho deve existir, apos normalizacao, no texto da fonte.
export function verificarCitacaoLiteral(trecho: string, fonte: string, minimo = 25): Resultado {
  const t = normalizar(trecho).replace(/^\.\.\.|\.\.\.$|^…|…$/g, '').trim();
  if (t.length < minimo) return { ok: false, motivo: `trecho curto demais (${t.length} < ${minimo})` };
  if (!normalizar(fonte).includes(t)) return { ok: false, motivo: 'trecho nao encontrado na fonte' };
  return { ok: true };
}

// 2) Numeros: todo numero da afirmacao deve aparecer no trecho citado (ou na fonte, se fornecida).
const RE_NUM = /(?<![\w.,])\d+(?:[.,]\d+)?(?![\w])/g;

export function extrairNumeros(t: string): string[] {
  const n = normalizar(t).replace(/\b(?:19|20)\d{2}\b/g, ' ');
  return [...new Set((n.match(RE_NUM) ?? []).map(canonico))];
}

function canonico(n: string): string {
  const v = n.replace(',', '.');
  return v.includes('.') ? v.replace(/0+$/, '').replace(/\.$/, '') : v;
}

export function verificarNumerosNaFonte(afirmacao: string, texto: string): Resultado {
  const faltando = extrairNumeros(afirmacao).filter((n) => !extrairNumeros(texto).includes(n));
  return faltando.length ? { ok: false, motivo: `numeros ausentes da fonte: ${faltando.join(', ')}` } : { ok: true };
}

// 3) PMID/DOI: existe, bate com o titulo e nao foi retratado.
export interface RegistroBib {
  existe: boolean;
  titulo?: string;
  retratado?: boolean;
}
export type Buscador = (id: { pmid?: string; doi?: string }) => Promise<RegistroBib>;

export function extrairIds(t: string): { pmids: string[]; dois: string[] } {
  const dois = [...new Set((t.match(/10\.\d{4,9}\/[^\s"<>]+/g) ?? []).map((d) => d.replace(/[.,;)\]]+$/, '').toLowerCase()))];
  const pmids = [...new Set([...t.matchAll(/pmid[:\s]*([0-9]{5,9})/gi)].map((m) => m[1]!))];
  return { pmids, dois };
}

function palavras(t: string): Set<string> {
  return new Set(normalizar(t).split(/[^a-z0-9]+/).filter((w) => w.length > 3));
}

export async function verificarPmidDoi(
  ref: { pmid?: string; doi?: string; titulo?: string },
  buscar: Buscador,
): Promise<Resultado> {
  if (!ref.pmid && !ref.doi) return { ok: false, motivo: 'sem PMID nem DOI' };
  const r = await buscar({ pmid: ref.pmid, doi: ref.doi });
  if (!r.existe) return { ok: false, motivo: 'PMID/DOI nao encontrado' };
  if (r.retratado) return { ok: false, motivo: 'artigo retratado' };
  if (ref.titulo && r.titulo) {
    const a = palavras(ref.titulo);
    const b = palavras(r.titulo);
    const comuns = [...a].filter((w) => b.has(w)).length;
    if (a.size && comuns / a.size < 0.5) return { ok: false, motivo: 'titulo nao confere com o registro' };
  }
  return { ok: true };
}

// Buscador real (NCBI esummary + Crossref). Exige rede; usado so no executor.
export const buscadorReal: Buscador = async ({ pmid, doi }) => {
  if (pmid) {
    const res = await fetch(`https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=pubmed&id=${pmid}&retmode=json${process.env.NCBI_API_KEY ? `&api_key=${process.env.NCBI_API_KEY}` : ''}`);
    if (!res.ok) throw new Error(`NCBI HTTP ${res.status}`);
    const j: any = (await res.json()) as any;
    const d = j?.result?.[pmid];
    if (!d || d.error) return { existe: false };
    const tipos: string[] = (d.pubtype ?? []).map((x: string) => x.toLowerCase());
    return { existe: true, titulo: d.title, retratado: tipos.some((x) => x.includes('retracted')) };
  }
  const res = await fetch(`https://api.crossref.org/works/${encodeURIComponent(doi!)}`);
  if (res.status === 404) return { existe: false };
  if (!res.ok) throw new Error(`Crossref HTTP ${res.status}`);
  const m: any = ((await res.json()) as any).message;
  const upd = JSON.stringify(m?.relation ?? {}) + JSON.stringify(m?.['update-to'] ?? []);
  return { existe: true, titulo: (m?.title ?? [])[0], retratado: /retract/i.test(upd) };
};
