import { useEffect, useState } from 'react';
import { apiGet } from '../../lib/api.js';

interface Tema { codigo: string; titulo: string; modulo: string | null; papel: string; etapa: number; pecas: number; vistas: number; aula_aberta: boolean }

const SITUACAO = ['Bloqueado: conclua antes os temas anteriores', 'Comece pelo pré-teste 1', 'Material de antes da aula liberado',
  'Aula liberada', 'Tudo liberado'];

// Temas liberados (com material publicado), um cartao por tema, com acesso direto ao tema, ao material e a aula.
export function Aulas() {
  const [temas, setTemas] = useState<Tema[] | null>(null);
  useEffect(() => { apiGet<{ temas: Tema[] }>('/jornada/temas-liberados').then((d) => setTemas(d.temas)).catch(() => setTemas([])); }, []);
  return (
    <section>
      <h1>Aulas</h1>
      <p>Todos os temas já liberados no curso. Abra o tema para ver o que fazer agora, ou vá direto ao material e à aula. As datas das próximas aulas estão no <a href="/aluno/calendario">calendário</a>.</p>
      {temas === null ? <p className="carregando">Carregando…</p>
        : temas.length === 0 ? <p>Nenhum tema liberado ainda.</p>
        : (
          <div className="grade-inicio duas">
            {temas.map((t) => (
              <article key={t.codigo} className="cartao-app">
                <span className="rotulo">{t.codigo}{t.modulo ? ` · ${t.modulo}` : ''}</span>
                <h2 style={{ marginTop: 4 }}><a href={`/aluno/tema/${t.codigo}`}>{t.titulo}</a></h2>
                <p><small>{SITUACAO[Math.max(0, Math.min(4, Number(t.etapa)))]} · {t.vistas} de {t.pecas} {t.pecas === 1 ? 'peça vista' : 'peças vistas'}</small></p>
                <p style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <a className="botao" href={`/aluno/tema/${t.codigo}`}>Abrir o tema</a>
                  {Number(t.etapa) >= 2 && <a className="botao discreto" href={`/aluno/leitura/${t.codigo}`}>Material</a>}
                  {t.aula_aberta && <a className="botao discreto" href={`/aluno/leitura/${t.codigo}?peca=aula`}>Aula</a>}
                </p>
              </article>
            ))}
          </div>
        )}
    </section>
  );
}
