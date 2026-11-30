import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { apiGet, apiPost } from '../lib/api.js';

const UFS = ['AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO'];
interface Reg { codigo_aluno?: string; crm?: string | null; crm_uf?: string | null }

// Meus dados: CRM e UF, que entram na marca d'agua dos PDFs baixados. Graduando deixa em branco.
export function RegistroProfissional() {
  const [r, setR] = useState<Reg | null>(null);
  const [crm, setCrm] = useState(''); const [uf, setUf] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null);
  useEffect(() => {
    apiGet<Reg>('/cadastro/registro-profissional').then((d) => { setR(d); setCrm(d.crm ?? ''); setUf(d.crm_uf ?? ''); }).catch(() => setR({}));
  }, []);
  async function salvar(e: FormEvent) {
    e.preventDefault(); setMsg(null);
    try {
      const d = await apiPost<Reg>('/cadastro/registro-profissional', { crm: crm || null, uf: uf || null });
      setR(d); setMsg({ ok: true, texto: d.crm ? 'Registro salvo.' : 'Registro apagado.' });
    } catch { setMsg({ ok: false, texto: 'Confira o número do CRM (só números) e escolha a UF. Para apagar, deixe os dois em branco.' }); }
  }
  if (!r) return null;
  return (
    <form className="cartao-app ficha" style={{ marginTop: 20 }} onSubmit={salvar} noValidate>
      <h2 style={{ marginTop: 0 }}>Registro profissional</h2>
      <p>Seu código no curso é <strong>{r.codigo_aluno ?? '—'}</strong>. Informe o CRM e a UF: eles saem, com o seu nome, em todas as
        páginas do material que você baixar em PDF. Quem ainda está na graduação deixa em branco.</p>
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <label>Número do CRM<input inputMode="numeric" autoComplete="off" maxLength={10} value={crm}
          onChange={(e) => setCrm(e.target.value.replace(/[^0-9]/g, ''))} /></label>
        <label>UF<select value={uf} onChange={(e) => setUf(e.target.value)}>
          <option value="">—</option>{UFS.map((u) => <option key={u} value={u}>{u}</option>)}</select></label>
        <button type="submit" className="botao">Salvar registro</button>
      </div>
      {msg && <p className={msg.ok ? 'faixa-neutra' : 'faixa-erro'} role={msg.ok ? 'status' : 'alert'}>{msg.texto}</p>}
    </form>
  );
}
