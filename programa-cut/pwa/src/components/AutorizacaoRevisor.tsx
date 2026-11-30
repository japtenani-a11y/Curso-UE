import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { apiGet, apiPost } from '../lib/api.js';

interface Situacao { revisor?: boolean; autorizado?: boolean; versao_termo?: string }

// Termo do revisor: aparece uma vez, para quem é revisor (curador) e ainda não autorizou.
export function AutorizacaoRevisor() {
  const loc = useLocation();
  const [sit, setSit] = useState<Situacao | null>(null);
  const [aceito, setAceito] = useState(false);
  const [semConflitos, setSemConflitos] = useState(true);
  const [conflitos, setConflitos] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    if (sit?.autorizado || !loc.pathname.startsWith('/curador')) return;
    apiGet<Situacao>('/curador/autorizacao').then(setSit).catch(() => undefined);
  }, [loc.pathname]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!sit?.revisor || sit.autorizado) return null;

  async function enviar() {
    setEnviando(true); setErro(null);
    try { setSit(await apiPost<Situacao>('/curador/autorizacao', { sem_conflitos: semConflitos, conflitos })); }
    catch { setErro(semConflitos ? 'Não foi possível registrar. Tente de novo.' : 'Descreva os conflitos (empresa ou instituição e tipo de relação).'); }
    finally { setEnviando(false); }
  }

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="termo-titulo"
      style={{ position: 'fixed', inset: 0, background: 'rgba(14,23,38,0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 16 }}>
      <article className="cartao-app" style={{ maxWidth: 560, width: '100%', maxHeight: '90vh', overflowY: 'auto' }}>
        <h2 id="termo-titulo">Autorização do revisor</h2>
        <p>Os guias de atendimento do curso trazem, na seção "Grupo de elaboração e conflitos de interesse", o nome de quem revisou.
          Antes de começar, confirme:</p>
        <ul>
          <li>autorizo que meu nome, formação e instituição apareçam no grupo de elaboração dos guias que eu revisar, no aplicativo e no PDF;</li>
          <li>sei que o guia é uma proposta do curso, adaptável a cada serviço, e não é norma institucional até ser aprovado pelo hospital;</li>
          <li>posso retirar a autorização a qualquer momento, pela coordenação; meu nome sai na versão seguinte.</li>
        </ul>
        <label style={{ display: 'flex', gap: 8, alignItems: 'flex-start', margin: '12px 0' }}>
          <input type="checkbox" checked={aceito} onChange={(e) => setAceito(e.target.checked)} style={{ minWidth: 24, minHeight: 24 }} />
          <span>Autorizo, nos termos acima (termo versão {sit.versao_termo}).</span>
        </label>
        <fieldset style={{ border: 0, padding: 0, margin: '8px 0' }}>
          <legend>Conflitos de interesse nos últimos 36 meses (empresas, financiamento, autoria de diretriz citada, cargos)</legend>
          <label style={{ display: 'block', margin: '6px 0' }}>
            <input type="radio" name="conf" checked={semConflitos} onChange={() => setSemConflitos(true)} /> Não tenho conflitos a declarar
          </label>
          <label style={{ display: 'block', margin: '6px 0' }}>
            <input type="radio" name="conf" checked={!semConflitos} onChange={() => setSemConflitos(false)} /> Tenho conflitos:
          </label>
          {!semConflitos && (
            <textarea rows={4} value={conflitos} onChange={(e) => setConflitos(e.target.value)} style={{ width: '100%' }}
              placeholder="Empresa ou instituição, tipo de relação e, se houver, o tema em que o conflito pesa" />
          )}
        </fieldset>
        {erro && <p role="alert">{erro}</p>}
        <button type="button" className="botao" disabled={!aceito || enviando || (!semConflitos && conflitos.trim().length < 5)} onClick={enviar}>
          {enviando ? 'Registrando…' : 'Autorizo e quero começar'}
        </button>
      </article>
    </div>
  );
}
