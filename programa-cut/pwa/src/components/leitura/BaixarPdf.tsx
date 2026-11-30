import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { apiPost } from '../../lib/api.js';
import { Markdown } from '../../lib/md.js';

interface Peca { tipo: string; versao: number; titulo: string; corpo: string }
interface Pacote {
  marca?: boolean; codigo_verificacao: string; baixado_em: string; nome: string; codigo_aluno: string; crm: string | null;
  tema: { codigo: string; titulo: string }; inteiro: boolean; pecas: Peca[];
}

const NOME: Record<string, string> = {
  objetivos: 'Objetivos', resumo_basico: 'Resumo básico', podcast_roteiro: 'Roteiro do podcast', caso_base: 'Caso base',
  sintese_evidencia: 'Síntese da evidência', mapa: 'Mapa conceitual', aula: 'Aula', slides: 'Slides', caso: 'Caso da aula',
  resumo: 'Resumo executivo', protocolo: 'Guia de atendimento (proposta)', checklist: 'Checklist', flashcard: 'Flashcards', simulado: 'Simulado',
};

// Mesmo texto que o aluno le: sem a faixa de rascunho e sem os codigos das afirmacoes.
function limpar(corpo: string): string {
  return corpo.split('\n').filter((l) => !l.startsWith('> RASCUNHO'))
    .map((l) => l.replace(/\s*Rascunho sujeito à revisão[^.]*\./, '')).join('\n')
    .replace(/\s*\[[ADPHG][1-9]\d*(?:,\s*[ADPHG][1-9]\d*)*\]/g, '');
}

const CSS = `
@media screen { #impressao-cut { display: none; } }
@media print {
  @page { size: A4 portrait; margin: 12mm 16mm; }
  body > *:not(#impressao-cut) { display: none !important; }
  #impressao-cut, #impressao-cut * { visibility: visible !important; }
  body::after { content: none !important; display: none !important; }
  html, body { background: #fff !important; }
  #impressao-cut { display: block; font-family: var(--cut-font); color: var(--cut-text); font-size: 10.5pt; line-height: 1.5;
    -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  #impressao-cut table.pg { width: 100%; border-collapse: collapse; }
  #impressao-cut table.pg > thead td { padding: 0 0 3mm; border-bottom: 1px solid var(--cut-line); }
  #impressao-cut table.pg > tfoot td { padding: 2mm 0 0; border-top: 1px solid var(--cut-line); font-size: 7.5pt; color: var(--cut-text-muted); }
  #impressao-cut .cab { display: flex; align-items: center; justify-content: space-between; gap: 8mm; font-size: 8pt; color: var(--cut-text-muted); }
  #impressao-cut .cab img { height: 8mm; }
  #impressao-cut .rod strong { color: var(--cut-text); }
  #impressao-cut .dagua { position: fixed; top: 46%; left: 0; right: 0; text-align: center; transform: rotate(-30deg);
    font-size: 22pt; font-weight: 700; color: var(--cut-brand); opacity: .07; white-space: nowrap; pointer-events: none; }
  #impressao-cut .capa { break-after: page; padding-top: 30mm; }
  #impressao-cut .capa .barra { width: 18mm; height: 2mm; background: var(--cut-incision); margin: 0 0 8mm; }
  #impressao-cut .capa .rotulo { font-size: 8.5pt; letter-spacing: .14em; text-transform: uppercase; color: var(--cut-text-muted); }
  #impressao-cut .capa h1 { font-size: 26pt; line-height: 1.15; margin: 4mm 0 2mm; font-family: var(--cut-font); font-weight: 800; }
  #impressao-cut .capa .cod { color: var(--cut-incision); font-weight: 800; }
  #impressao-cut .capa ol { margin: 10mm 0 0; padding-left: 5mm; }
  #impressao-cut .capa .quem { margin-top: 16mm; border: 1px solid var(--cut-line); border-radius: var(--cut-r-md); padding: 5mm 6mm; font-size: 9pt; }
  #impressao-cut section.peca { break-before: page; }
  #impressao-cut section.peca:first-of-type { break-before: auto; }
  #impressao-cut section.peca > h2.titulo-peca { font-family: var(--cut-font); font-size: 17pt; font-weight: 800; margin: 0 0 4mm;
    padding-bottom: 2mm; border-bottom: 2px solid var(--cut-incision); }
  #impressao-cut h1, #impressao-cut h2, #impressao-cut h3 { break-after: avoid; }
  #impressao-cut table { break-inside: auto; } #impressao-cut tr, #impressao-cut blockquote, #impressao-cut pre { break-inside: avoid; }
  #impressao-cut .md table { border-collapse: collapse; width: 100%; font-size: 8.5pt; }
  #impressao-cut .md th, #impressao-cut .md td { border-bottom: 1px solid var(--cut-line); padding: 1.5mm 2mm; text-align: left; vertical-align: top; }
  #impressao-cut a { color: inherit; text-decoration: none; }
}`;

function quando(iso: string): string {
  return new Date(iso).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' });
}

function Documento({ d }: { d: Pacote }) {
  const id = [d.nome, d.codigo_aluno, d.crm].filter(Boolean).join(' · ');
  const marca = d.marca !== false; // administracao e curadoria: sem marca d'agua e sem aviso de copyright
  return (
    <div id="impressao-cut" aria-hidden="true">
      {marca && <div className="dagua">{id} · {d.codigo_verificacao}</div>}
      <table className="pg">
        <thead><tr><td>
          <div className="cab"><img src="/cut_horizontal_claro.svg" alt="CUT" /><span>{d.tema.codigo} · {d.tema.titulo}</span></div>
        </td></tr></thead>
        <tfoot><tr><td>
          {marca ? <div className="rod">Uso pessoal e intransferível. Baixado por <strong>{id}</strong> em {quando(d.baixado_em)} ·
            código de verificação <strong>{d.codigo_verificacao}</strong>. Reprodução e distribuição proibidas.</div>
            : <div className="rod">CUT · Curso de Cirurgia Geral, Urgência e Trauma · {d.tema.codigo} · {quando(d.baixado_em)}</div>}
        </td></tr></tfoot>
        <tbody><tr><td>
          {d.inteiro && (
            <div className="capa">
              <div className="barra" />
              <div className="rotulo">CUT · Curso de Cirurgia Geral, Urgência e Trauma · material do tema</div>
              <h1><span className="cod">{d.tema.codigo}</span> {d.tema.titulo}</h1>
              <ol>{d.pecas.map((p) => <li key={p.tipo}>{NOME[p.tipo] ?? p.tipo}</li>)}</ol>
              {marca && <div className="quem">Cópia de uso pessoal de <strong>{id}</strong>, baixada em {quando(d.baixado_em)}.<br />
                Código de verificação: <strong>{d.codigo_verificacao}</strong>. O download fica registrado no curso.</div>}
            </div>
          )}
          {d.pecas.map((p) => (
            <section className="peca" key={p.tipo}>
              <h2 className="titulo-peca">{NOME[p.tipo] ?? p.tipo}</h2>
              <Markdown texto={limpar(p.corpo).replace(/^\s*# [^\n]*\n/, '')} />
            </section>
          ))}
        </td></tr></tbody>
      </table>
    </div>
  );
}

// Botoes da leitura: baixa a peca aberta ou o tema inteiro (so o que ja esta liberado para a pessoa).
export function BaixarPdf({ tema, tipo }: { tema: string; tipo: string }) {
  const [doc, setDoc] = useState<Pacote | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    const fim = () => setDoc(null);
    window.addEventListener('afterprint', fim);
    return () => window.removeEventListener('afterprint', fim);
  }, []);
  useEffect(() => {
    if (!doc) return;
    const t = window.setTimeout(() => window.print(), 600);
    return () => window.clearTimeout(t);
  }, [doc]);

  async function baixar(inteiro: boolean) {
    setErro(null); setOcupado(true);
    try {
      setDoc(await apiPost<Pacote>('/leitura/pdf', { tema: tema.replace(/-/g, ''), tipo: inteiro ? null : tipo }));
    } catch (e) {
      const m = String((e as Error).message ?? '');
      setErro(m.endsWith('429') ? 'Você atingiu o limite de 30 downloads em 24 horas. Tente amanhã.'
        : m.endsWith('404') ? 'Ainda não há material liberado para baixar.'
        : 'Não foi possível preparar o PDF. Tente de novo.');
    } finally { setOcupado(false); }
  }

  return (
    <div className="baixar-pdf" style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', margin: '18px 0 6px' }}>
      <style>{CSS}</style>
      <button type="button" className="botao discreto" disabled={ocupado} onClick={() => baixar(false)}>Baixar esta peça em PDF</button>
      <button type="button" className="botao discreto" disabled={ocupado} onClick={() => baixar(true)}>Baixar o tema inteiro em PDF</button>
      <small style={{ flexBasis: '100%', color: 'var(--cut-text-muted)' }}>
        Na janela que abrir, escolha “Salvar como PDF”. Na cópia do aluno, todas as páginas levam o nome, o código no
        curso, o CRM (se informado em <a href="/cadastro">Meus dados</a>), a data e a hora do download.
      </small>
      {erro && <p role="alert" className="faixa-erro" style={{ flexBasis: '100%' }}>{erro}</p>}
      {doc && createPortal(<Documento d={doc} />, document.body)}
    </div>
  );
}
