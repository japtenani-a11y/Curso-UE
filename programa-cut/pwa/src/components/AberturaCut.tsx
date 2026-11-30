// AberturaCut.tsx — animação de entrada do CUT ao abrir o app.
// Aparece uma vez por sessão, some sozinha em 3 segundos ou com um toque,
// e não aparece para quem pediu ao sistema para reduzir animações.
import { useEffect, useState } from 'react';

const CHAVE = 'cut-abertura-vista';

function jaVista(): boolean {
  try {
    return sessionStorage.getItem(CHAVE) === '1';
  } catch {
    return false;
  }
}

function marcarVista(): void {
  try {
    sessionStorage.setItem(CHAVE, '1');
  } catch {
    /* sem armazenamento: só não lembra entre recargas */
  }
}

export function AberturaCut() {
  const reduzir =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const [visivel, setVisivel] = useState(() => !reduzir && !jaVista());

  useEffect(() => {
    if (!visivel) return;
    marcarVista();
    const t = window.setTimeout(() => setVisivel(false), 3000);
    return () => window.clearTimeout(t);
  }, [visivel]);

  if (!visivel) return null;

  return (
    <button
      type="button"
      onClick={() => setVisivel(false)}
      aria-label="Pular abertura"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1000,
        display: 'grid',
        placeItems: 'center',
        width: '100%',
        height: '100%',
        padding: 0,
        border: 0,
        borderRadius: 0,
        background: 'var(--cut-text)',
        cursor: 'pointer',
      }}
    >
      <img
        src="/marca/cut_animado_escuro.svg"
        alt=""
        style={{ width: 'min(90vw, 720px)', height: 'auto' }}
      />
    </button>
  );
}
