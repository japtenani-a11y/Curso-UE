import { useEffect, useState } from 'react';
import { apiGet } from '../../lib/api.js';
import { GraficoRetencao, type PontoRetencao } from '../../components/GraficoRetencao.js';

interface Coorte {
  coorte_id: number;
  ano_ingresso: number;
  n_participantes: number;
}

export function PesquisaHome() {
  const [coortes, setCoortes] = useState<Coorte[]>([]);
  const [pontos, setPontos] = useState<PontoRetencao[]>([]);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    apiGet<{ coortes: Coorte[] }>('/pesquisa/coortes')
      .then(async (d) => {
        setCoortes(d.coortes);
        const primeira = d.coortes[0];
        if (primeira) {
          const r = await apiGet<{ pontos: PontoRetencao[] }>(
            `/pesquisa/coortes/${primeira.coorte_id}/retencao`,
          );
          setPontos(r.pontos);
        }
      })
      .catch(() => setErro('Falha ao carregar dados de pesquisa'));
  }, []);

  if (erro) return <p role="alert">{erro}</p>;

  return (
    <section>
      <h1>Pesquisa</h1>
      <p>Coortes: {coortes.length}</p>
      <GraficoRetencao pontos={pontos} />
    </section>
  );
}
