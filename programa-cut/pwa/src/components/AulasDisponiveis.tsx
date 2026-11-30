import { useEffect, useState } from 'react';
import { apiGet } from '../lib/api.js';

// Cartao do Inicio: atalho para os temas liberados (pagina Aulas).
export function AulasDisponiveis() {
  const [n, setN] = useState<number | null>(null);
  useEffect(() => { apiGet<{ temas: unknown[] }>('/jornada/temas-liberados').then((d) => setN(d.temas.length)).catch(() => setN(0)); }, []);
  return (
    <a className="cartao-app entrada destaque" href="/aluno/aulas" style={{ display: 'block', margin: '12px 0' }}>
      <span className="rotulo">Aulas</span>
      <strong>{n === null ? 'Temas liberados' : n === 0 ? 'Nenhum tema liberado ainda' : `${n} ${n === 1 ? 'tema liberado' : 'temas liberados'}`}</strong>
      <span>Abra aqui todos os temas já liberados, com o material e a aula de cada um.</span>
    </a>
  );
}
