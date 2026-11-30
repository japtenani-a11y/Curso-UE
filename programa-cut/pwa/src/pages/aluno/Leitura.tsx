import { useEffect, useState } from 'react';
import { apiGet } from '../../lib/api.js';
import { Markdown } from '../../lib/md.js';
import { TempoLeitura } from '../../components/TempoLeitura.js';
import { InteressePesquisa } from '../../components/InteressePesquisa.js';
import { Engajamento } from '../../components/Engajamento.js';
import { CasoInterativo, partesDoCaso } from '../../components/leitura/CasoInterativo.js';
import { CasoBase } from '../../components/leitura/CasoBase.js';
import { MapaConceitual, arvoreDoMapa } from '../../components/leitura/MapaConceitual.js';
import { Checklist } from '../../components/leitura/Checklist.js';
import { Slides } from '../../components/leitura/Slides.js';
import { PodcastPlayer } from '../../components/leitura/PodcastPlayer.js';
import { useMemoriaTema } from '../../components/leitura/Continuar.js';
import { AbasPorEtapa } from '../../components/leitura/AbasPorEtapa.js';
import { FormatoPeca } from '../../components/leitura/FormatoPeca.js';
import { BaixarPdf } from '../../components/leitura/BaixarPdf.js';

interface Artefato { artefato_id: number; tipo: string; versao: number; titulo: string; corpo: string;
  tempo?: { nivel: string | null; minutos: number | null } | null; formato?: { gravidade: 'erro' | 'aviso'; mensagem: string }[] | null }
interface Resposta { tema: { codigo: string; titulo: string }; previa: boolean; artefatos: Artefato[]; etapa?: number; bloqueados?: number; perfil?: string | null; situacao?: Record<string, string> }
interface Cartao { frente: string; verso: string }
interface No { nivel: number; texto: string }

const CSS = `
.lei{font-family:var(--cut-font);color:var(--cut-text);max-width:860px;margin:0 auto;padding:16px}
.lei h1{font-size:20px;margin:0 0 4px}
.lei .faixa{background:var(--cut-incorrect-bg);border:1px solid var(--cut-incorrect);border-radius:8px;padding:8px 12px;margin:10px 0;font-size:14px}
.lei .abas{display:flex;flex-wrap:wrap;gap:6px;margin:12px 0}
.lei .aba{border:1px solid var(--cut-line);background:var(--cut-surface-raised);border-radius:6px;padding:8px 12px;cursor:pointer;font-size:15px}
.lei .aba.ativa{background:var(--cut-action);color:var(--cut-on-action);border-color:var(--cut-action)}
.lei .md{background:var(--cut-surface-raised);border:1px solid var(--cut-line);border-radius:8px;padding:12px 16px;line-height:1.55}
.lei .md table{border-collapse:collapse;margin:8px 0;font-size:14px;display:block;overflow-x:auto}
.lei .md th,.lei .md td{border:1px solid var(--cut-line);padding:4px 8px;text-align:left}
.lei .md blockquote{margin:8px 0;padding:6px 10px;border-left:4px solid var(--cut-incorrect);background:var(--cut-incorrect-bg);font-size:14px}
.lei .chip{border:0;background:none;color:var(--cut-text-muted);font-size:12px;padding:0 2px}
.lei .carta{border:1px solid var(--cut-line);border-radius:12px;min-height:160px;padding:20px;margin:12px 0;background:var(--cut-surface-raised);
  display:flex;align-items:center;justify-content:center;text-align:center;font-size:18px;cursor:pointer;width:100%;font-family:inherit;color:inherit}
.lei .carta.verso{background:var(--cut-surface-sunken);border-color:var(--cut-action)}
.lei .nav{display:flex;gap:8px;align-items:center;justify-content:center}
.lei .nav button{border:1px solid var(--cut-line);background:var(--cut-surface-raised);border-radius:6px;padding:8px 14px;cursor:pointer;font-size:15px}
.lei .mapa{background:var(--cut-surface-raised);border:1px solid var(--cut-line);border-radius:8px;padding:12px 16px}
.lei .no{margin:4px 0;padding:6px 10px;border-left:4px solid var(--cut-action);background:var(--cut-surface-sunken);border-radius:0 6px 6px 0}
.lei .no.n0{background:var(--cut-action);color:var(--cut-on-action);font-weight:600;border-radius:6px}
.lei .no.n1{font-weight:600}
.lei .no.n2{border-left-color:var(--cut-line-strong);background:var(--cut-surface-raised)}
.lei .obj-outros{margin-top:14px;border-top:1px solid var(--cut-line);padding-top:8px}
.lei .obj-outros summary{cursor:pointer;font-weight:600;min-height:44px;display:flex;align-items:center}
.lei .pod{display:flex;flex-direction:column;gap:6px;background:var(--cut-surface-sunken);border:1px solid var(--cut-line);border-radius:8px;padding:10px 14px;margin:0 0 12px}
.lei .pod audio{width:100%}
.lei .pod-sem{font-size:14px;color:var(--cut-text-muted);margin:0 0 12px}
`;

function codigoDoTema(): string {
  const m = window.location.pathname.match(/(?:leitura|previa)\/([A-Za-z0-9-]+)/);
  return m?.[1] ?? 'T001';
}

// Texto para o aluno: sem a faixa de rascunho e sem os codigos das afirmacoes.
function limpar(corpo: string, previa: boolean): string {
  if (previa) return corpo;
  return corpo
    .split('\n')
    .filter((l) => !l.startsWith('> RASCUNHO'))
    .map((l) => l.replace(/\s*Rascunho sujeito à revisão[^.]*\./, ''))
    .join('\n')
    .replace(/\s*\[[ADPHG][1-9]\d*(?:,\s*[ADPHG][1-9]\d*)*\]/g, '');
}

function cartoes(corpo: string): Cartao[] {
  const saida: Cartao[] = [];
  for (const l of corpo.split('\n')) {
    const c = l.split('|').slice(1, -1).map((x) => x.trim());
    if (c.length === 3 && /^\d+$/.test(c[0] ?? '')) saida.push({ frente: c[1] ?? '', verso: c[2] ?? '' });
  }
  return saida;
}

function nosDoMapa(corpo: string, previa: boolean): No[] {
  const linhas = corpo.split('\n');
  const ini = linhas.findIndex((l) => l.trim() === 'mindmap');
  if (ini < 0) return [];
  const saida: No[] = [];
  for (const l of linhas.slice(ini + 1)) {
    if (l.startsWith('```')) break;
    if (l.trim() === '') continue;
    const recuo = l.length - l.trimStart().length;
    let texto = l.trim().replace(/^root\(\((.*)\)\)$/, '$1');
    if (!previa) texto = texto.replace(/(\s+[ADPHG][1-9]\d*)+$/, '');
    saida.push({ nivel: Math.max(0, Math.round(recuo / 2) - 1), texto });
  }
  return saida;
}

// Caso clinico em etapas: cenario, depois um ponto de decisao por vez (discussao so aparece ao pedir).
interface Etapa { titulo: string; texto: string; decisao: boolean }
function etapasDoCaso(corpo: string): Etapa[] {
  const saida: Etapa[] = [{ titulo: 'Cenário', texto: '', decisao: false }];
  for (const l of corpo.split('\n')) {
    const m = l.match(/^\*\*((?:Ponto de decisão|Perguntas de fechamento)[^*]*)\*\*\s*(.*)$/);
    if (m) {
      saida.push({ titulo: (m[1] ?? '').replace(/[.:]\s*$/, ''), texto: m[2] ?? '', decisao: (m[1] ?? '').startsWith('Ponto') });
    } else {
      const atual = saida[saida.length - 1];
      if (atual) atual.texto += (atual.texto ? '\n' : '') + l;
    }
  }
  return saida;
}

// Parte do ponto de decisao que o aluno ve antes de pedir a discussao.
function situacao(texto: string): string {
  const i = texto.indexOf('Discussão:');
  return i > 0 ? texto.slice(0, i).trim() : '';
}

function Caso(props: { corpo: string }) {
  const etapas = etapasDoCaso(props.corpo);
  const [i, setI] = useState(0);
  const [aberta, setAberta] = useState(false);
  const total = etapas.length;
  const e = etapas[Math.min(i, total - 1)];
  if (!e) return <p>Sem caso.</p>;
  function ir(d: number) {
    setI(Math.max(0, Math.min(total - 1, i + d)));
    setAberta(false);
  }
  return (
    <div>
      <div className="md">
        <h3>{e.titulo}</h3>
        {e.decisao && !aberta ? (
          <div>
            {situacao(e.texto) !== '' && <Markdown texto={situacao(e.texto)} />}
            <p>Pense na sua conduta antes de ver a discussão.</p>
            <div className="nav"><button type="button" onClick={() => setAberta(true)}>Ver discussão</button></div>
          </div>
        ) : (
          <Markdown texto={e.texto} />
        )}
      </div>
      <div className="nav" style={{ marginTop: '12px' }}>
        <button type="button" onClick={() => ir(-1)} disabled={i === 0}>Anterior</button>
        <span>Etapa {i + 1} de {total}</span>
        <button type="button" onClick={() => ir(1)} disabled={i === total - 1}>Próximo</button>
      </div>
    </div>
  );
}

function Flashcards(props: { lista: Cartao[] }) {
  const [i, setI] = useState(0);
  const [virado, setVirado] = useState(false);
  const total = props.lista.length;
  const c = props.lista[Math.min(i, total - 1)];
  if (!c) return <p>Sem flashcards.</p>;
  function ir(d: number) {
    setI((i + d + total) % total);
    setVirado(false);
  }
  return (
    <div>
      <button type="button" className={`carta${virado ? ' verso' : ''}`} onClick={() => setVirado(!virado)} aria-live="polite">
        {virado ? c.verso : c.frente}
      </button>
      <div className="nav">
        <button type="button" onClick={() => ir(-1)}>Anterior</button>
        <span>{i + 1} de {total} — toque no cartão para virar</span>
        <button type="button" onClick={() => ir(1)}>Próximo</button>
      </div>
    </div>
  );
}

// Objetivos: a parte do ano do aluno vem primeiro; as dos outros anos ficam recolhidas.
interface Secao { titulo: string; texto: string }
function secoesObjetivos(corpo: string): { intro: string; secoes: Secao[] } {
  const partes = corpo.split(/^## /m);
  const intro = partes.shift() ?? '';
  return { intro, secoes: partes.map((p) => { const i = p.indexOf('\n'); return { titulo: (i < 0 ? p : p.slice(0, i)).trim(), texto: i < 0 ? '' : p.slice(i + 1) }; }) };
}
function doPerfil(titulo: string, perfil: string | null | undefined): boolean {
  if (!perfil) return false;
  const t = titulo.toLowerCase(); const q = perfil.toLowerCase();
  if (q === 'graduacao') return t.startsWith('gradua');
  return t === q || t.startsWith(q + ' ');
}
function Objetivos(props: { corpo: string; perfil?: string | null }) {
  const { intro, secoes } = secoesObjetivos(props.corpo);
  const minha = secoes.find((x) => doPerfil(x.titulo, props.perfil));
  if (!minha) return <Markdown texto={props.corpo} />;
  return (
    <div>
      <Markdown texto={intro} />
      <h2>Os seus objetivos ({minha.titulo})</h2>
      <Markdown texto={minha.texto} />
      <details className="obj-outros">
        <summary>Ver os objetivos dos outros anos</summary>
        {secoes.filter((x) => x !== minha).map((x) => <div key={x.titulo}><h3>{x.titulo}</h3><Markdown texto={x.texto} /></div>)}
      </details>
    </div>
  );
}

// Podcast: player do audio (rota protegida da API); sem audio, avisa e fica o roteiro.
const API_BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';
function Podcast(props: { codigo: string }) {
  const [ok, setOk] = useState(true);
  if (!ok) return <p className="pod-sem">O áudio deste episódio ainda não está pronto. Por enquanto, leia o roteiro abaixo.</p>;
  return (
    <div className="pod">
      <strong>Ouvir o episódio</strong>
      <audio controls preload="metadata" src={`${API_BASE}/leitura/podcast/${props.codigo.replace(/-/g, '')}`} onError={() => setOk(false)} />
    </div>
  );
}

export function Leitura() {
  const previa = window.location.pathname.includes('/previa/');
  const [dados, setDados] = useState<Resposta | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [ativo, setAtivo] = useState(0);
  const pecaAtiva = dados ? dados.artefatos[Math.min(ativo, Math.max(0, dados.artefatos.length - 1))]?.tipo ?? null : null;
  useMemoriaTema(codigoDoTema(), pecaAtiva, (p) => {
    const k = dados ? dados.artefatos.findIndex((a) => a.tipo === p) : -1;
    if (k >= 0) setAtivo(k);
  }, !previa);

  useEffect(() => {
    apiGet<Resposta>(`/leitura/temas/${codigoDoTema()}${previa ? '?previa=1' : ''}`)
      .then((d) => {
        setDados(d);
        const peca = new URLSearchParams(window.location.search).get('peca');
        const k = peca ? d.artefatos.findIndex((a) => a.tipo === peca) : -1;
        if (k >= 0) setAtivo(k);
      })
      .catch(() => setErro('Não foi possível carregar o material. Verifique se você entrou no sistema.'));
  }, []);

  if (erro) return <p role="alert">{erro}</p>;
  if (!dados) return <p>Carregando…</p>;

  const art = dados.artefatos[Math.min(ativo, Math.max(0, dados.artefatos.length - 1))];

  return (
    <section className="lei">
      <style>{CSS}</style>
      {!dados.previa && <p className="migalha"><a href={`/aluno/tema/${dados.tema.codigo.replace('-', '')}`}>← Voltar ao tema</a></p>}
      <h1>{dados.tema.codigo} — {dados.tema.titulo}</h1>
      {dados.previa && (
        <div className="faixa">PRÉVIA para revisores: rascunhos ainda não aprovados. O aluno não vê esta página.</div>
      )}
      {!dados.previa && (dados.bloqueados ?? 0) > 0 && (
        <div className="faixa">Há material ainda bloqueado. Ele é liberado à medida que você responde os testes: <a href={`/aluno/testes/${dados.tema.codigo.replace('-', '')}`}>ir para os testes</a>.</div>
      )}
      {!art ? (
        <p>Nenhum material liberado ainda. Comece pelo <a href={`/aluno/testes/${dados.tema.codigo.replace('-', '')}`}>pré-teste 1</a>.</p>
      ) : (
        <div>
          <AbasPorEtapa pecas={dados.artefatos} ativo={ativo} mudar={setAtivo} situacao={dados.situacao ?? {}} etapa={dados.etapa ?? 1} previa={dados.previa} />
          {dados.previa && <FormatoPeca itens={art.formato} />}
          {art.tipo === 'podcast_roteiro' && (dados.previa ? <Podcast key={`p${dados.tema.codigo}`} codigo={dados.tema.codigo} /> : <PodcastPlayer key={`p${dados.tema.codigo}`} codigo={dados.tema.codigo} roteiro={art.corpo} />)}
          {art.tipo === 'objetivos' && !dados.previa ? (
            <Objetivos corpo={limpar(art.corpo, dados.previa)} perfil={dados.perfil} />
          ) : art.tipo === 'caso' && !dados.previa && partesDoCaso(art.corpo).pontos.length > 0 ? (
            <CasoInterativo key={`c${art.artefato_id}`} codigo={dados.tema.codigo} corpo={limpar(art.corpo, false)} perfil={dados.perfil} />
          ) : art.tipo === 'caso_base' && !dados.previa ? (
            <CasoBase key={`b${art.artefato_id}`} codigo={dados.tema.codigo} corpo={limpar(art.corpo, false)} etapa={dados.etapa ?? 1} />
          ) : art.tipo === 'checklist' && !dados.previa ? (
            <Checklist key={`k${art.artefato_id}`} codigo={dados.tema.codigo} corpo={limpar(art.corpo, false)} />
          ) : art.tipo === 'slides' ? (
            <Slides key={`s${art.artefato_id}`} codigo={dados.tema.codigo} corpo={limpar(art.corpo, dados.previa)}
              caso={(() => { const c = dados.artefatos.find((a) => a.tipo === 'caso'); return c ? limpar(c.corpo, dados.previa) : undefined; })()} />
          ) : art.tipo === 'mapa' && arvoreDoMapa(art.corpo, dados.previa) ? (
            <MapaConceitual corpo={art.corpo} previa={dados.previa} />
          ) : art.tipo === 'flashcard' && cartoes(art.corpo).length > 0 ? (
            <Flashcards lista={cartoes(limpar(art.corpo, dados.previa))} />
          ) : art.tipo === 'caso' && etapasDoCaso(art.corpo).length > 1 ? (
            <Caso key={art.artefato_id} corpo={limpar(art.corpo, dados.previa)} />
          ) : art.tipo === 'mapa' && nosDoMapa(art.corpo, dados.previa).length > 0 ? (
            <div className="mapa">
              {nosDoMapa(art.corpo, dados.previa).map((n, k) => (
                <div key={k} className={`no n${Math.min(n.nivel, 2)}`} style={{ marginLeft: `${n.nivel * 24}px` }}>
                  {n.texto}
                </div>
              ))}
            </div>
          ) : (
            <Markdown texto={limpar(art.corpo, dados.previa)} />
          )}
          {!dados.previa && <BaixarPdf tema={dados.tema.codigo} tipo={art.tipo} />}
          {!dados.previa && <TempoLeitura key={`t${art.tipo}`} tema={dados.tema.codigo} tipo={art.tipo} />}
          {!dados.previa && art.tipo === 'sintese_evidencia' && <InteressePesquisa tema={dados.tema.codigo} corpo={art.corpo} />}
          {!dados.previa && <Engajamento key={art.tipo} tema={dados.tema.codigo} ferramenta={art.tipo} titulo={art.titulo} />}
        </div>
      )}
    </section>
  );
}
