import { useEffect, useState } from 'react';
import { apiGet } from '../../lib/api.js';

interface TemaRascunho { codigo: string; titulo: string; rascunhos: number; publicados: number }

// Temas que ainda tem rascunho para revisar. Tema publicado sai desta lista.
export function RevisaoLista() {
  const [temas, setTemas] = useState<TemaRascunho[] | null>(null);
  const [erro, setErro] = useState(false);
  useEffect(() => { apiGet<{ temas: TemaRascunho[] }>('/revisao/temas').then((d) => setTemas(d.temas)).catch(() => setErro(true)); }, []);
  return (
    <section>
      <h1>Revisão</h1>
      <p>Temas com peças em rascunho. Quando um tema é publicado, ele sai desta lista.</p>
      {erro ? <p className="erro">Não foi possível carregar a lista. Tente de novo em instantes.</p>
        : !temas ? <p className="carregando">Carregando…</p>
        : temas.length === 0 ? <p>Nenhum tema tem rascunho para revisar agora.</p>
        : (
          <ul className="lista-temas">{temas.map((t) => (
            <li key={t.codigo}><a href={`/curador/revisao/${t.codigo}`}>
              <span className="cod">{t.codigo}</span><span className="tit">{t.titulo}</span>
              <span className="selo">{t.rascunhos} {t.rascunhos === 1 ? 'rascunho' : 'rascunhos'}</span><span className="sit" />
            </a></li>))}</ul>
        )}
    </section>
  );
}
