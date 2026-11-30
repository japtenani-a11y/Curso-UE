import { verificarCitacaoLiteral, verificarNumerosNaFonte, verificarPmidDoi, type Buscador } from './verificadores.js';

export interface FonteDB { fonte_id: number; titulo: string; doi: string | null; pmid: string | null; texto_integral: string | null; }
export interface Afirmacao { texto: string; fonte_id: number; trecho_literal: string; }
export interface Falha { indice: number; verificador: 'citacao' | 'numero' | 'pmid_doi' | 'fonte'; motivo: string; critico: boolean; }

// Extrai o JSON de saida do modelo ({corpo, afirmacoes:[...]}), tolerando cerca ```json.
export function lerSaida(txt: string): { corpo: string; afirmacoes: Afirmacao[] } {
  const m = txt.match(/\{[\s\S]*\}/);
  if (!m) throw new Error('saida do modelo sem JSON');
  const j = JSON.parse(m[0]);
  if (typeof j.corpo !== 'string' || !Array.isArray(j.afirmacoes)) throw new Error('JSON sem corpo/afirmacoes');
  return j;
}

export async function avaliarAfirmacoes(afs: Afirmacao[], fontes: FonteDB[], buscar: Buscador) {
  const falhas: Falha[] = [];
  const porId = new Map(fontes.map((f) => [f.fonte_id, f]));
  const biblio = new Map<number, Awaited<ReturnType<typeof verificarPmidDoi>>>();
  for (const [i, a] of afs.entries()) {
    const f = porId.get(a.fonte_id);
    if (!f || !f.texto_integral) { falhas.push({ indice: i, verificador: 'fonte', motivo: 'fonte inexistente ou sem texto', critico: true }); continue; }
    const c = verificarCitacaoLiteral(a.trecho_literal, f.texto_integral);
    if (!c.ok) falhas.push({ indice: i, verificador: 'citacao', motivo: c.motivo!, critico: true });
    const n = verificarNumerosNaFonte(a.texto, a.trecho_literal);
    if (!n.ok) falhas.push({ indice: i, verificador: 'numero', motivo: n.motivo!, critico: true });
    if (!biblio.has(f.fonte_id)) biblio.set(f.fonte_id, await verificarPmidDoi({ pmid: f.pmid ?? undefined, doi: f.doi ?? undefined, titulo: f.titulo }, buscar));
    const b = biblio.get(f.fonte_id)!;
    if (!b.ok) falhas.push({ indice: i, verificador: 'pmid_doi', motivo: b.motivo!, critico: false });
  }
  return { aprovado: falhas.length === 0 && afs.length > 0, total: afs.length, falhas };
}
