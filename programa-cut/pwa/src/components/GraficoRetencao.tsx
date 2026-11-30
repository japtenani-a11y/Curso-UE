export interface PontoRetencao {
  onda_codigo: string;
  ordem_onda: number | null;
  n: number;
  p_medio: number;
}

interface Props {
  pontos: PontoRetencao[];
}

const LARGURA = 480;
const ALTURA = 240;
const MARGEM = { topo: 20, direita: 20, baixo: 40, esquerda: 50 };

function ic95(p: number, n: number): { inferior: number; superior: number } {
  if (n <= 0) return { inferior: p, superior: p };
  const erro = 1.96 * Math.sqrt((p * (1 - p)) / n);
  return {
    inferior: Math.max(0, p - erro),
    superior: Math.min(1, p + erro),
  };
}

export function GraficoRetencao({ pontos }: Props) {
  if (pontos.length === 0) {
    return <p>Sem dados de retencao.</p>;
  }

  const larguraUtil = LARGURA - MARGEM.esquerda - MARGEM.direita;
  const alturaUtil = ALTURA - MARGEM.topo - MARGEM.baixo;

  const x = (i: number): number =>
    MARGEM.esquerda + (pontos.length === 1 ? larguraUtil / 2 : (i / (pontos.length - 1)) * larguraUtil);

  const y = (v: number): number => MARGEM.topo + (1 - v) * alturaUtil;

  const linha = pontos
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${x(i).toFixed(1)} ${y(p.p_medio).toFixed(1)}`)
    .join(' ');

  return (
    <figure>
      <svg
        width={LARGURA}
        height={ALTURA}
        role="img"
        aria-label="Curva de retencao por onda"
        style={{ background: 'var(--cor-neutro-100, #FFFFFF)' }}
      >
        <line
          x1={MARGEM.esquerda}
          y1={y(0)}
          x2={LARGURA - MARGEM.direita}
          y2={y(0)}
          stroke="var(--cor-neutro-700, var(--cut-text))"
          strokeWidth={1}
        />
        <line
          x1={MARGEM.esquerda}
          y1={y(1)}
          x2={LARGURA - MARGEM.direita}
          y2={y(1)}
          stroke="var(--cor-neutro-700, var(--cut-text))"
          strokeWidth={1}
        />

        {pontos.map((p, i) => {
          const { inferior, superior } = ic95(p.p_medio, p.n);
          return (
            <line
              key={`ic-${p.onda_codigo}`}
              x1={x(i)}
              y1={y(inferior)}
              x2={x(i)}
              y2={y(superior)}
              stroke="var(--cor-acento, var(--cut-line-strong))"
              strokeWidth={2}
              opacity={0.5}
            />
          );
        })}

        <path d={linha} fill="none" stroke="var(--cor-primaria, var(--cut-action))" strokeWidth={2} />

        {pontos.map((p, i) => (
          <circle
            key={`pt-${p.onda_codigo}`}
            cx={x(i)}
            cy={y(p.p_medio)}
            r={4}
            fill="var(--cor-primaria, var(--cut-action))"
          />
        ))}

        {pontos.map((p, i) => (
          <text
            key={`lb-${p.onda_codigo}`}
            x={x(i)}
            y={ALTURA - MARGEM.baixo + 20}
            textAnchor="middle"
            fontSize={12}
            fill="var(--cor-neutro-700, var(--cut-text))"
          >
            {p.onda_codigo}
          </text>
        ))}

        <text x={10} y={y(1) + 4} fontSize={11} fill="var(--cor-neutro-700, var(--cut-text))">
          1.0
        </text>
        <text x={10} y={y(0) + 4} fontSize={11} fill="var(--cor-neutro-700, var(--cut-text))">
          0.0
        </text>
      </svg>
      <figcaption>
        Curva de retencao por onda. Barras verticais indicam intervalo de confianca de 95%.
      </figcaption>
    </figure>
  );
}
