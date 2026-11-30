import { useEffect, useState } from 'react';
import { apiGet, apiPost } from '../../lib/api.js';
import { Markdown } from '../../lib/md.js';
import { FormatoPeca } from '../../components/leitura/FormatoPeca.js';

interface Afirmacao { codigo: string; texto: string; fonte_arquivo: string | null; trecho_literal: string }
interface Parecer { afirmacao_codigo: string; decisao: string; comentario: string | null; meu: boolean; revisor: string }
interface Artefato {
  artefato_id: number; tipo: string; versao: number; titulo: string; corpo: string;
  afirmacoes: Afirmacao[]; pareceres: Parecer[]; formato?: { gravidade: 'erro' | 'aviso'; mensagem: string }[] | null;
  situacao?: { total: number; revisadas: number; leves: number; criticos: number; geral_ok: boolean | null; pode_publicar: boolean } | null;
}
interface Resposta { tema: { codigo: string; titulo: string }; artefatos: Artefato[] }

const ROTULO: Record<string, string> = { correto: 'Correto', erro_leve: 'Erro leve', erro_critico: 'Erro crítico' };
const DECISOES = ['correto', 'erro_leve', 'erro_critico'];

const CSS = `
.rev{font-family:var(--cut-font);color:var(--cut-text);max-width:1100px;margin:0 auto;padding:16px}
.rev h1{font-size:20px;margin:0 0 4px}
.rev .abas{display:flex;flex-wrap:wrap;gap:6px;margin:12px 0}
.rev .aba{border:1px solid var(--cut-line-strong);background:var(--cut-surface-raised);color:var(--cut-text);border-radius:6px;padding:6px 10px;cursor:pointer;font-size:14px;font-weight:500}
.rev .aba:hover{background:var(--cut-surface-sunken)}
.rev .publicar{margin-top:8px;display:flex;gap:10px;align-items:center;flex-wrap:wrap}
.rev .aba.ativa{background:var(--cut-action);color:var(--cut-on-action);border-color:var(--cut-action)}
.rev .placar{background:var(--cut-surface-sunken);border-radius:8px;padding:10px 12px;margin:8px 0;font-size:14px}
.rev .ok{color:var(--cut-correct);font-weight:600}.rev .ruim{color:var(--cut-incorrect);font-weight:600}
.rev .md{background:var(--cut-surface-raised);border:1px solid var(--cut-line);border-radius:8px;padding:12px 16px;line-height:1.5}
.rev .md table{border-collapse:collapse;margin:8px 0;font-size:14px}
.rev .md th,.rev .md td{border:1px solid var(--cut-line);padding:4px 8px;text-align:left}
.rev .md pre{background:var(--cut-surface-sunken);padding:8px;overflow:auto;font-size:13px}
.rev .md blockquote{margin:8px 0;padding:6px 10px;border-left:4px solid var(--cut-incorrect);background:var(--cut-incorrect-bg);font-size:14px}
.rev .chip{border:1px solid var(--cut-action);color:var(--cut-action);background:var(--cut-surface-sunken);border-radius:10px;padding:0 6px;font-size:12px;cursor:pointer;margin:0 1px}
.rev .cartao{border:1px solid var(--cut-line);border-radius:8px;padding:10px 12px;margin:10px 0;background:var(--cut-surface-raised)}
.rev .cartao.alvo{outline:3px solid var(--cut-incorrect)}
.rev .trecho{background:var(--cut-surface-sunken);border-left:4px solid var(--cut-action);padding:6px 10px;margin:6px 0;font-size:14px;font-style:italic}
.rev .fonte{font-size:12px;color:var(--cut-text-muted)}
.rev .botoes{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}
.rev .botoes button{border:1px solid var(--cut-line);background:var(--cut-surface-raised);border-radius:6px;padding:6px 10px;cursor:pointer}
.rev .botoes button.sel-correto{background:var(--cut-correct);color:var(--cut-on-action)}
.rev .botoes button.sel-erro_leve{background:var(--cut-incorrect);color:var(--cut-text)}
.rev .botoes button.sel-erro_critico{background:var(--cut-incorrect);color:var(--cut-on-action)}
.rev textarea{width:100%;box-sizing:border-box;margin-top:6px;min-height:44px;font:inherit;font-size:14px}
.rev .outros{font-size:13px;color:var(--cut-text-muted);margin-top:4px}
`;

function codigoDoTema(): string {
  const m = window.location.pathname.match(/revisao\/([A-Za-z0-9-]+)/);
  return m?.[1] ?? 'T001';
}

export function CuradorRevisao() {
  const [dados, setDados] = useState<Resposta | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [ativo, setAtivo] = useState(0);
  const [alvo, setAlvo] = useState<string | null>(null);
  const [rascunho, setRascunho] = useState<Record<string, string>>({});
  const [aviso, setAviso] = useState<string | null>(null);

  function carregar() {
    apiGet<Resposta>(`/revisao/temas/${codigoDoTema()}`)
      .then(setDados)
      .catch(() => setErro('Não foi possível carregar os rascunhos. Verifique se você entrou como curador.'));
  }
  useEffect(carregar, []);

  if (erro) return <p role="alert">{erro}</p>;
  if (!dados) return <p>Carregando…</p>;
  if (dados.artefatos.length === 0) return <p>Não há rascunhos para este tema.</p>;

  const art = dados.artefatos[Math.min(ativo, dados.artefatos.length - 1)] as Artefato;

  function meu(a: Artefato, codigo: string): Parecer | undefined {
    return a.pareceres.find((p) => p.meu && p.afirmacao_codigo === codigo);
  }

  async function gravar(codigo: string, decisao: string) {
    const chave = `${art.artefato_id}:${codigo}`;
    const comentario = rascunho[chave] ?? meu(art, codigo)?.comentario ?? '';
    try {
      await apiPost('/revisao/pareceres', {
        artefato_id: art.artefato_id, afirmacao_codigo: codigo, decisao, comentario,
      });
      carregar();
    } catch {
      setErro('Falha ao gravar o parecer.');
    }
  }

  // Placar do artefato: considera o pior parecer de cada afirmacao entre todos os revisores.
  function placar(a: Artefato) {
    let leves = 0; let criticos = 0; let revisadas = 0;
    for (const f of a.afirmacoes) {
      const ps = a.pareceres.filter((p) => p.afirmacao_codigo === f.codigo);
      if (ps.length === 0) continue;
      revisadas += 1;
      if (ps.some((p) => p.decisao === 'erro_critico')) criticos += 1;
      else if (ps.some((p) => p.decisao === 'erro_leve')) leves += 1;
    }
    const total = a.afirmacoes.length;
    const pct = total > 0 ? (100 * leves) / total : 0;
    return { leves, criticos, revisadas, total, pct, dentro: criticos === 0 && pct <= 5 };
  }

  function irPara(codigo: string) {
    setAlvo(codigo);
    document.getElementById(`af-${codigo}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function bloco(codigo: string, titulo: string) {
    const chave = `${art.artefato_id}:${codigo}`;
    const m = meu(art, codigo);
    const outros = art.pareceres.filter((p) => !p.meu && p.afirmacao_codigo === codigo);
    return (
      <div>
        <div className="botoes" role="group" aria-label={titulo}>
          {DECISOES.map((d) => (
            <button key={d} type="button" className={m?.decisao === d ? `sel-${d}` : ''} onClick={() => gravar(codigo, d)}>
              {ROTULO[d]}
            </button>
          ))}
        </div>
        <textarea
          placeholder="Comentário (opcional; grave clicando em uma das decisões)"
          value={rascunho[chave] ?? m?.comentario ?? ''}
          onChange={(e) => setRascunho({ ...rascunho, [chave]: e.target.value })}
        />
        {outros.length > 0 && (
          <div className="outros">
            Outros revisores: {outros.map((p) => `${p.revisor}: ${ROTULO[p.decisao] ?? p.decisao}${p.comentario ? ` — ${p.comentario}` : ''}`).join(' | ')}
          </div>
        )}
      </div>
    );
  }

  const pl = placar(art);
  const errosFormato = (art.formato ?? []).filter((f) => f.gravidade === 'erro').length;
  const podePublicar = art.situacao?.pode_publicar === true && errosFormato === 0;

  async function publicar() {
    if (!window.confirm(`Publicar "${art.titulo}" para os alunos? A versão publicada anterior, se houver, será arquivada.`)) return;
    try {
      const base = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';
      const r = await fetch(`${base}/revisao/artefatos/${art.artefato_id}/publicar`, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: '{}' });
      if (!r.ok) {
        const e = (await r.json().catch(() => ({}))) as { erro?: string; detalhe?: string };
        setAviso(e.erro === 'formato_invalido' ? `Não foi possível publicar: erro de formato. ${e.detalhe ?? ''}`
          : 'Não foi possível publicar: a revisão ainda não está completa ou está fora da tolerância.');
        return;
      }
      setAviso(`"${art.titulo}" publicado. Ele sai da lista de rascunhos e aparece para os alunos.`);
      setAtivo(0); carregar();
    } catch { setAviso('Não foi possível publicar agora. Tente de novo.'); }
  }

  return (
    <section className="rev">
      <style>{CSS}</style>
      <h1>Revisão de rascunhos — {dados.tema.codigo} {dados.tema.titulo}</h1>
      <p><a href={`/curador/previa/${dados.tema.codigo.replace("-", "")}`}>Ver como o aluno verá (prévia)</a></p>
      <div className="abas">
        {dados.artefatos.map((a, i) => {
          const p = placar(a);
          return (
            <button key={a.artefato_id} type="button" className={`aba${i === ativo ? ' ativa' : ''}`} onClick={() => { setAtivo(i); setAlvo(null); }}>
              {a.titulo} ({p.revisadas}/{p.total})
            </button>
          );
        })}
      </div>

      <div className="placar">
        <strong>{art.titulo}</strong> — versão {art.versao}. Afirmações revisadas: {pl.revisadas} de {pl.total}. Erros leves: {pl.leves} ({pl.pct.toFixed(1)}%). Erros críticos: {pl.criticos}.{' '}
        {pl.revisadas < pl.total
          ? <span>Revisão em andamento.</span>
          : pl.dentro
            ? <span className="ok">Dentro da tolerância (até 5% leve, zero crítico).</span>
            : <span className="ruim">Fora da tolerância (até 5% leve, zero crítico).</span>}
        <div className="publicar">
          <button type="button" className="botao" disabled={!podePublicar} onClick={publicar}>Aprovar e publicar</button>
          <span>{podePublicar
            ? 'Revisão completa e dentro da tolerância: a aprovação de 1 revisor basta.'
            : pl.total === 0
              ? 'Peça sem afirmações: marque o parecer geral como "Correto" para liberar a publicação.'
              : 'Liberado quando todas as afirmações tiverem parecer, sem erro crítico e com até 5% de erro leve.'}</span>
        </div>
      </div>
      {aviso && <p className="faixa-aviso" role="status">{aviso}</p>}
      <FormatoPeca itens={art.formato} />

      <Markdown texto={art.corpo} aoClicar={irPara} />

      <h3>Parecer sobre o artefato inteiro</h3>
      <div className="cartao">{bloco('', 'Parecer geral')}</div>

      <h3>Afirmações e trechos da fonte ({art.afirmacoes.length})</h3>
      {art.afirmacoes.map((f) => (
        <div key={f.codigo} id={`af-${f.codigo}`} className={`cartao${alvo === f.codigo ? ' alvo' : ''}`}>
          <div><strong>{f.codigo}.</strong> {f.texto}</div>
          <div className="trecho">“{f.trecho_literal}”</div>
          <div className="fonte">Fonte: {f.fonte_arquivo ?? 'não informada'}</div>
          {bloco(f.codigo, `Parecer ${f.codigo}`)}
        </div>
      ))}
    </section>
  );
}
