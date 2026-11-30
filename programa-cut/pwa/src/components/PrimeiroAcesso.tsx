import { useEffect, useState } from 'react';
import { PassosInstalar, jaInstalado } from './Instalar.js';

const PASSOS: { titulo: string; texto: string; instalar?: boolean }[] = [
  { titulo: 'Como cada tema funciona', texto: 'Cada tema abre 15 dias antes da aula com o pré-teste 1. Quando você o envia, chegam o material básico (objetivos, resumo, podcast, caso base, síntese de evidência e mapa conceitual) e o pré-teste 2, que fecha 1 hora antes da aula. Com o pré-teste 2 enviado, a aula, os slides e o caso abrem na hora da aula (quinta, 20h, Google Meet), junto com o pós-teste D0. Ao enviar o pós-teste D0, chegam o resumo executivo, o protocolo, os checklists, os flashcards e o banco de questões. Outros testes chegam 15, 45 e 90 dias depois. Alguns temas só abrem depois de outros: veja a árvore de temas.' },
  { titulo: 'Onde ficam as suas tarefas', texto: 'Em Pendências ficam os testes abertos e as avaliações que faltam, com o prazo de cada um. No Início estão a próxima aula, o link do Meet e o campo para registrar a sua presença com o código mostrado na aula.' },
  { titulo: 'Instale o curso no celular', texto: '', instalar: true },
  { titulo: 'Lembretes e agenda', texto: 'Em Lembretes por e-mail, autorize os avisos: você fica sabendo quando cada tema abre e quando o pré-teste 2 vai fechar, e recebe um resumo toda segunda-feira. No Calendário, você põe as aulas na sua agenda do Google ou do Outlook com um clique.' },
];

// Tres telas curtas no primeiro acesso (guardado so neste navegador).
export function PrimeiroAcesso() {
  const [passo, setPasso] = useState<number | null>(null);
  useEffect(() => { try { if (!localStorage.getItem('primeiro_acesso_v2')) setPasso(0); } catch { /* sem armazenamento */ } }, []);
  if (passo === null) return null;
  const fim = () => { try { localStorage.setItem('primeiro_acesso_v2', '1'); } catch { /* segue */ } setPasso(null); };
  const p = PASSOS[passo] ?? PASSOS[0]!;
  return (
    <div className="modal-fundo" role="dialog" aria-modal="true" aria-labelledby="pa-titulo">
      <div className="modal cartao-app">
        <span className="rotulo">Bem-vindo · {passo + 1} de {PASSOS.length}</span>
        <h2 id="pa-titulo">{p.titulo}</h2>
        {p.instalar ? (jaInstalado() ? <p>O aplicativo já está instalado neste aparelho.</p> : <PassosInstalar />) : <p>{p.texto}</p>}
        {p.instalar && <p><small>Estas instruções ficam sempre em <a href="/ajuda">Ajuda</a>.</small></p>}
        <div className="pontos" aria-hidden="true">{PASSOS.map((_, i) => <i key={i} className={i === passo ? 'sel' : ''} />)}</div>
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
          <button type="button" className="botao discreto" onClick={fim}>Pular</button>
          {passo < PASSOS.length - 1
            ? <button type="button" className="botao" onClick={() => setPasso(passo + 1)} autoFocus>Próximo</button>
            : <button type="button" className="botao" onClick={fim} autoFocus>Começar</button>}
        </div>
      </div>
    </div>
  );
}
