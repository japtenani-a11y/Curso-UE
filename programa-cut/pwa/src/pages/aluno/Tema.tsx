import { useEffect, useState } from 'react';
import { apiGet, apiPost } from '../../lib/api.js';
import { Avaliacao } from '../../components/Engajamento.js';
import { EvolucaoAluno } from '../../components/Comparativo.js';
import { EmProducao } from '../../components/EmProducao.js';

interface Teste { num: number; nome: string; abre: string | null; fecha: string | null; liberado: boolean; respondivel: boolean;
  feito: boolean; perdido: boolean; nota: number | null; avaliado: boolean }
interface Material { tipo: string; nome: string; etapa: number; liberado: boolean; publicado: boolean; usado: boolean; avaliado: boolean }
interface Jornada { codigo: string; titulo: string; modulo: string | null; papel: string; dificuldade: number; agendado: boolean;
  d0: string | null; pode_agendar: boolean; etapa: number; testes: Teste[]; materiais: Material[]; tema_avaliado: boolean }

const quando = (s: string) => new Date(s).toLocaleString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const dia = (s: string) => new Date(s).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
const ERROS: Record<string, string> = {
  data_invalida: 'Escolha uma data entre 2 horas e 400 dias a partir de agora.',
  tema_ja_iniciado: 'Você já começou este tema, então a data não pode mais mudar.',
};

function codigoDaUrl(): string { return window.location.pathname.match(/tema\/([A-Za-z0-9-]+)/)?.[1] ?? 'T001'; }

// Etapas do tema, na ordem em que o aluno as percorre.
const FASES = [
  { etapa: 1, titulo: 'Abertura (15 dias antes da aula)', testes: [1], texto: 'O tema abre com o pré-teste 1, um teste curto para ver o que você já sabe.' },
  { etapa: 2, titulo: 'Pré-aula', testes: [2], texto: 'Abre quando você envia o pré-teste 1: objetivos, resumo básico, podcast, caso base, síntese de evidência, mapa conceitual e o pré-teste 2, que fecha 1 hora antes da aula.' },
  { etapa: 3, titulo: 'Aula (D0, o dia da aula)', testes: [3], texto: 'Abre na hora da aula para quem enviou o pré-teste 2: aula, slides, caso da aula e o pós-teste D0, para fazer logo depois da aula.' },
  { etapa: 4, titulo: 'Pós-aula', testes: [4, 5, 6], texto: 'Abre quando você envia o pós-teste D0: resumo executivo, protocolo, checklists, flashcards e banco de questões. Os próximos testes chegam 15, 45 e 90 dias depois da aula (D+15, D+45 e D+90).' },
];

function estadoTeste(t: Teste): { rotulo: string; classe: string } {
  if (t.feito) return { rotulo: t.nota !== null ? `feito · ${Number(t.nota).toFixed(0)}%` : 'feito', classe: 'ok' };
  if (t.perdido && t.respondivel) return { rotulo: 'fora do prazo · ainda dá para fazer', classe: 'aberto' };
  if (t.perdido) return { rotulo: 'prazo encerrado', classe: 'perdido' };
  if (t.respondivel) return { rotulo: 'disponível', classe: 'aberto' };
  if (t.abre && new Date(t.abre) > new Date()) return { rotulo: `abre em ${dia(t.abre)}`, classe: 'futuro' };
  return { rotulo: 'bloqueado', classe: 'bloqueado' };
}

export function Tema() {
  const [equipeTeste, setEquipeTeste] = useState(false);
  useEffect(() => { apiGet<{ equipe: boolean }>('/teste/equipe').then((d) => setEquipeTeste(d.equipe)).catch(() => undefined); }, []);
  const codigo = codigoDaUrl();
  const [j, setJ] = useState<Jornada | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [d0, setD0] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [rel, setRel] = useState<{ maes: { codigo: string; titulo: string; concluido: boolean }[]; filhos: { codigo: string; titulo: string }[] } | null>(null);
  const carregar = () => apiGet<Jornada>(`/jornada/temas/${codigo}`).then(setJ).catch(() => setErro('Tema não encontrado.'));
  useEffect(() => { carregar(); apiGet<typeof rel>(`/jornada/temas/${codigo}/relacoes`).then(setRel).catch(() => undefined); }, []);

  async function agendar() {
    if (!d0) return;
    try {
      await apiPost(`/eng/temas/${codigo}/agendar`, { d0: new Date(d0).toISOString() });
      setMsg('Data salva. O pré-teste 1 abre 15 dias antes dela, ou agora, se faltar menos que isso.'); carregar();
    } catch (e) {
      const m = e instanceof Error ? e.message : '';
      setMsg(ERROS[Object.keys(ERROS).find((k) => m.includes(k)) ?? 'data_invalida'] ?? 'Não foi possível agendar.');
    }
  }

  if (erro) return <p role="alert">{erro}</p>;
  if (!j) return <p className="carregando">Carregando…</p>;
  const cod = j.codigo.replace('-', '');
  const temMaterial = j.materiais.some((m) => m.publicado);

  return (
    <section className="tema">
      <p className="migalha"><a href="/aluno/temas">Temas</a> › {j.modulo ?? 'Outros'}</p>
      <h1>{j.codigo} — {j.titulo}</h1>
      <p className="tema-info">
        <span className={`selo ${j.papel}`}>{j.papel === 'nuclear' ? 'principal' : j.papel === 'complementar' ? 'recomendado' : 'opcional'}</span>
        <span>Grau de dificuldade {j.dificuldade}</span>
        {j.d0 && <span><strong>Aula (D0):</strong> {quando(j.d0)}</span>}
      </p>
      {msg && <p className="faixa-aviso" role="status">{msg}</p>}
      {j.etapa === 0 && rel && (
        <p className="faixa-erro" role="status">Este tema abre depois que você concluir {rel.maes.filter((m) => !m.concluido).map((m, i) => <span key={m.codigo}>{i ? ', ' : ''}<a href={`/aluno/tema/${m.codigo.replace('-', '')}`}>{m.codigo} {m.titulo}</a></span>)} (ou seja, enviar o pós-teste D0 de cada um).</p>
      )}
      {rel && (rel.maes.length > 0 || rel.filhos.length > 0) && (
        <p className="relacoes"><small>{rel.maes.length > 0 && <>Precisa antes: {rel.maes.map((m, i) => <span key={m.codigo}>{i ? ', ' : ''}<a href={`/aluno/tema/${m.codigo.replace('-', '')}`}>{m.codigo}</a>{m.concluido ? ' ✓' : ''}</span>)}. </>}
          {rel.filhos.length > 0 && <>Libera: {rel.filhos.map((f, i) => <span key={f.codigo}>{i ? ', ' : ''}<a href={`/aluno/tema/${f.codigo.replace('-', '')}`}>{f.codigo}</a></span>)}. </>}
          <a href="/aluno/arvore">Ver a árvore</a></small></p>
      )}

      {!temMaterial && <EmProducao codigo={j.codigo} titulo={j.titulo} maes={rel?.maes} />}
      {temMaterial && !j.agendado && j.papel === 'nuclear' && (
        <p className="faixa-aviso">Este tema ainda não abriu. {j.d0 ? `A aula é em ${quando(j.d0)}. O pré-teste 1 abre 15 dias antes, e você recebe um aviso.` : 'A data da aula ainda será definida.'}</p>
      )}
      {temMaterial && j.pode_agendar && j.etapa !== 0 && (
        <div className="cartao-app">
          <h3 style={{ marginTop: 0 }}>{j.agendado ? 'Mudar a minha data' : 'Escolher a data deste tema'}</h3>
          <p>Escolha o dia e a hora em que você vai estudar a aula deste tema (o seu D0). Os testes seguem essa data:
            pré-teste 1 quinze dias antes, pré-teste 2 até 1 hora antes, e pós-testes no próprio dia e 15, 45 e 90 dias depois.</p>
          <span className="agendar">
            <input type="datetime-local" aria-label="Data do D0" value={d0} onChange={(e) => setD0(e.target.value)} />
            <button type="button" className="botao" disabled={!d0} onClick={agendar}>{j.agendado ? 'Mudar a data' : 'Salvar a data'}</button>
          </span>
        </div>
      )}

      {temMaterial && <ol className="fases">
        {FASES.map((f) => {
          const atual = j.agendado && j.etapa === f.etapa;
          const feita = j.agendado && j.etapa > f.etapa;
          const mats = j.materiais.filter((m) => m.etapa === f.etapa);
          return (
            <li key={f.etapa} className={`fase${atual ? ' atual' : ''}${feita ? ' feita' : ''}`}>
              <h2>{f.titulo}</h2>
              <p className="fase-texto">{f.texto}</p>
              <ul className="itens">
                {f.testes.map((n) => {
                  const t = j.testes.find((x) => x.num === n);
                  if (!t) return null;
                  const e = estadoTeste(t);
                  return (
                    <li key={`t${n}`}>
                      <span className="item-nome">{t.nome}{t.fecha && n === 2 && !t.feito && !t.perdido ? <small> · até {quando(t.fecha)}</small> : null}</span>
                      <span className={`estado ${e.classe}`}>{e.rotulo}</span>
                      {equipeTeste ? <a className="botao" href={`/aluno/testes/${cod}`}>Visualizar</a> : t.respondivel && !t.feito && <a className="botao" href={`/aluno/testes/${cod}`}>Responder</a>}
                      {!equipeTeste && t.feito && <a className="botao discreto" href={`/aluno/testes/${cod}`}>Ver gabarito</a>}
                    </li>
                  );
                })}
                {mats.map((m) => (
                  <li key={m.tipo}>
                    <span className="item-nome">{m.nome}</span>
                    <span className={`estado ${!m.publicado ? 'futuro' : m.liberado ? (m.usado ? 'ok' : 'aberto') : 'bloqueado'}`}>
                      {!m.publicado ? 'em produção' : !m.liberado ? 'bloqueado' : m.usado ? 'lido' : 'liberado'}</span>
                    {m.publicado && m.liberado && <a className="botao discreto" href={`/aluno/leitura/${cod}?peca=${m.tipo}`}>Abrir</a>}
                  </li>
                ))}
              </ul>
            </li>
          );
        })}
      </ol>}
      {j.testes.some((t) => t.feito) && <div style={{ marginTop: 16 }}><EvolucaoAluno tema={j.codigo} /></div>}
      {j.testes.find((t) => t.num === 3)?.feito && (
        <div style={{ marginTop: 16 }}>
          <Avaliacao tema={j.codigo} ferramenta="tema" titulo={`o tema ${j.codigo}`} modo="tema" aoSalvar={carregar} />
        </div>
      )}
    </section>
  );
}
