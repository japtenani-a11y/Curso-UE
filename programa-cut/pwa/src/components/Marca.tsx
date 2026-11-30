// Marca.tsx — logo do CUT que troca sozinho entre tema claro e escuro.
// Uso: <Marca /> (horizontal), <Marca variante="palavra" altura={32} />, <Marca variante="icone" altura={32} />

type Variante = 'horizontal' | 'vertical' | 'palavra' | 'icone';

const ARQUIVOS: Record<Variante, { claro: string; escuro: string }> = {
  horizontal: { claro: '/marca/cut_horizontal_claro.svg', escuro: '/marca/cut_horizontal_escuro.svg' },
  vertical: { claro: '/marca/cut_vertical_claro.svg', escuro: '/marca/cut_vertical_escuro.svg' },
  palavra: { claro: '/marca/cut_palavra_claro.svg', escuro: '/marca/cut_palavra_escuro.svg' },
  icone: { claro: '/marca/icone.svg', escuro: '/marca/icone.svg' },
};

export function Marca({ variante = 'horizontal', altura = 48 }: { variante?: Variante; altura?: number }) {
  const a = ARQUIVOS[variante];
  return (
    <picture>
      <source srcSet={a.escuro} media="(prefers-color-scheme: dark)" />
      <img
        src={a.claro}
        alt="CUT · Curso de Cirurgia Geral, Urgência e Trauma"
        style={{ height: altura, width: 'auto', display: 'block' }}
      />
    </picture>
  );
}
