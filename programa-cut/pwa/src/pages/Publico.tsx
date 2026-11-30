import { useEffect, useState } from 'react';
import { apiGet } from '../lib/api.js';
import { Markdown } from '../lib/md.js';

interface Termo { codigo: string; versao: string; titulo: string; resumo: string; texto: string; obrigatorio: boolean; desde: string }

function Casca(props: { children: React.ReactNode }) {
  return (
    <div className="publico">
      <header className="topo"><div className="topo-interno">
        <a className="marca" href="/sobre"><img src="/icone_pequeno.svg" alt="" className="marca-icone" /><span className="marca-nome"><img src="/cut_palavra_claro.svg" alt="CUT" className="marca-palavra" /><small>Curso de Cirurgia Geral, Urgência e Trauma</small></span></a>
        <nav className="nav" aria-label="Páginas públicas">
          <a href="/sobre">O curso</a><a href="/privacidade">Privacidade</a><a href="/termos">Termos de uso</a><a href="/login">Entrar</a>
        </nav>
      </div></header>
      <main className="conteudo publico-conteudo">{props.children}</main>
      <footer className="rodape">CUT · Curso de Cirurgia Geral, Urgência e Trauma · <a href="/privacidade">Política de privacidade</a> · <a href="/termos">Termos de uso</a> · <a href="/pesquisa-tcle">TCLE da pesquisa</a></footer>
    </div>
  );
}

// Pagina inicial publica (usada tambem como "pagina inicial do aplicativo" no Google).
export function PaginaInicial() {
  return (
    <Casca>
      <section className="capa">
        <h1>CUT · Curso de Cirurgia Geral, Urgência e Trauma</h1>
        <p className="capa-sub">Curso para residentes e estudantes de medicina. Um tema por semana, com aula ao vivo às quintas, às 20h, pelo Google Meet.</p>
        <p><a className="botao" href="/login">Entrar ou se inscrever com o Google</a></p>
      </section>
      <div className="cartoes">
        <article className="cartao-app"><h3>Como funciona</h3>
          <p>Cada tema abre 15 dias antes da aula. Você faz um teste curto, estuda o material e faz um segundo teste. Na aula, a turma discute um caso clínico. Depois, novos testes no mesmo dia e 15, 45 e 90 dias depois mostram o que ficou. Todo teste tem gabarito comentado.</p></article>
        <article className="cartao-app"><h3>Quem pode participar</h3>
          <p>Residentes de qualquer especialidade, médicos formados e estudantes do 7º ao 12º semestre. Você se inscreve com a sua conta Google, e a coordenação aprova a inscrição.</p></article>
        <article className="cartao-app"><h3>Conteúdo e dados</h3>
          <p>O material é revisado por cirurgiões, e só os participantes têm acesso. Seus dados são tratados conforme a LGPD, e participar da pesquisa é opcional. Leia a <a href="/privacidade">política de privacidade</a> e os <a href="/termos">termos de uso</a>.</p></article>
      </div>
    </Casca>
  );
}

// Pagina publica de um termo vigente: privacidade, termos de uso ou TCLE.
export function PaginaTermo(props: { codigo: 'privacidade' | 'uso' | 'pesquisa' | 'divulgacao' }) {
  const [t, setT] = useState<Termo | null | undefined>(undefined);
  useEffect(() => { apiGet<{ termos: Termo[] }>('/publico/termos').then((d) => setT(d.termos.find((x) => x.codigo === props.codigo) ?? null)).catch(() => setT(null)); }, [props.codigo]);
  return (
    <Casca>
      {t === undefined ? <p className="carregando">Carregando…</p> : t === null ? <p>Texto indisponível no momento.</p> : (
        <article className="cartao-app termo-publico">
          <h1 style={{ marginTop: 0 }}>{t.titulo}</h1>
          <p className="migalha">Versão {t.versao} · em vigor desde {new Date(t.desde).toLocaleDateString('pt-BR')}</p>
          <Markdown texto={t.texto} />
        </article>
      )}
    </Casca>
  );
}
