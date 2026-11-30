import { useEffect, useState } from 'react';
import { apiGet } from '../lib/api.js';

interface Peca { codigo: string; titulo: string; tipo: string; publicado_em: string | null; visto: boolean; ultimo_acesso: string | null }

const NOME: Record<string, string> = {
  objetivos: 'Objetivos', resumo_basico: 'Resumo básico', podcast_roteiro: 'Podcast', caso_base: 'Caso base',
  sintese_evidencia: 'Síntese da evidência', mapa: 'Mapa conceitual', aula: 'Aula', slides: 'Slides', caso: 'Caso da aula',
  resumo: 'Resumo executivo', protocolo: 'Guia de atendimento (proposta)', checklist: 'Checklist', flashcard: 'Flashcards', simulado: 'Simulado',
};
const MOSTRAR = 8;

// Inicio do aluno: todo o material ja liberado, em "Novo" e "Ja visto", com acesso direto a cada peca.
export function MeuMaterial() {
  const [itens, setItens] = useState<Peca[] | null>(null);
  const [aba, setAba] = useState<'novo' | 'visto'>('novo');
  const [todos, setTodos] = useState(false);
  useEffect(() => { apiGet<{ itens: Peca[] }>('/jornada/meu-material').then((d) => setItens(d.itens)).catch(() => setItens([])); }, []);
  if (itens === null) return null;
  const novos = itens.filter((i) => !i.visto), vistos = itens.filter((i) => i.visto);
  const lista = aba === 'novo' ? novos : vistos;
  const mostrar = todos ? lista : lista.slice(0, MOSTRAR);
  return (
    <article className="cartao-app meu-material" aria-labelledby="meu-material-titulo">
      <span className="rotulo" id="meu-material-titulo">Meu material</span>
      {itens.length === 0 ? (
        <p>O material de cada tema aparece aqui assim que for liberado para você (depois do pré-teste 1 do tema).</p>
      ) : (<>
        <div className="abas" role="tablist" style={{ display: 'flex', gap: 8, margin: '6px 0 10px', flexWrap: 'wrap' }}>
          <button type="button" role="tab" aria-selected={aba === 'novo'} className={`botao${aba === 'novo' ? '' : ' discreto'}`}
            onClick={() => { setAba('novo'); setTodos(false); }}>Novo ({novos.length})</button>
          <button type="button" role="tab" aria-selected={aba === 'visto'} className={`botao${aba === 'visto' ? '' : ' discreto'}`}
            onClick={() => { setAba('visto'); setTodos(false); }}>Já visto ({vistos.length})</button>
        </div>
        {lista.length === 0 ? (
          <p>{aba === 'novo' ? 'Você já abriu todo o material liberado até agora.' : 'Você ainda não abriu nenhuma peça.'}</p>
        ) : (
          <ul className="lista-temas">
            {mostrar.map((i) => (
              <li key={`${i.codigo}-${i.tipo}`}>
                <a href={`/aluno/leitura/${i.codigo}?peca=${i.tipo}`}>
                  <span className="cod">{i.codigo}</span>
                  <span className="tit">{NOME[i.tipo] ?? i.tipo} · {i.titulo}</span>
                  <span className={`selo ${i.visto ? 'eletivo' : 'nuclear'}`}>{i.visto ? 'visto' : 'novo'}</span>
                  <span className="sit" />
                </a>
              </li>
            ))}
          </ul>
        )}
        {lista.length > MOSTRAR && (
          <p><button type="button" className="botao discreto" onClick={() => setTodos(!todos)}>
            {todos ? 'Mostrar menos' : `Mostrar todos (${lista.length})`}</button></p>
        )}
      </>)}
    </article>
  );
}
