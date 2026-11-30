import { useState } from 'react';
import { PassosInstalar } from '../components/Instalar.js';

interface Secao { id: string; titulo: string; corpo: JSX.Element }

const SECOES: Secao[] = [
  { id: 'instalar', titulo: 'Instalar o aplicativo no celular', corpo: <PassosInstalar /> },
  { id: 'funciona', titulo: 'Como o curso funciona', corpo: (<>
    <p>A aula é toda <strong>quinta, às 20h, pelo Google Meet</strong>, sempre no mesmo link. Cada tema passa por quatro fases:</p>
    <ol>
      <li><strong>Abertura (15 dias antes da aula):</strong> abre o pré-teste 1, e você recebe um e-mail.</li>
      <li><strong>Antes da aula:</strong> quando você envia o pré-teste 1, chegam os objetivos de aprendizagem do seu ano, o resumo básico, o podcast, o caso base, a síntese de evidência, o mapa conceitual e o pré-teste 2, que fecha <strong>1 hora antes da aula</strong>.</li>
      <li><strong>Aula (D0):</strong> com o pré-teste 2 enviado, na hora da aula abrem a aula, os slides, o caso da aula e o pós-teste D0.</li>
      <li><strong>Depois da aula:</strong> quando você envia o pós-teste D0, chegam o resumo executivo, o protocolo, os checklists, os flashcards e o banco de questões. Outros pós-testes chegam 15, 45 e 90 dias depois da aula (D+15, D+45 e D+90).</li>
    </ol>
    <p>Em cada questão, marque também a sua certeza: chutei, acho que sim ou tenho certeza. O gabarito comentado aparece logo depois que você envia o teste, com a sua nota, a nota esperada para o seu ano e a média da turma.</p>
  </>) },
  { id: 'temas', titulo: 'Temas principais, opcionais e a árvore', corpo: (<>
    <p><strong>Principais (39):</strong> têm aula com a turma, em ordem de dificuldade. <strong>Recomendados e opcionais:</strong> você escolhe, na tela do tema, a data em que vai estudar (o seu D0), e os testes passam a contar a partir dela.</p>
    <p>Alguns temas só abrem depois de outros: é preciso concluir antes os temas de que ele depende (enviar o pós-teste D0 de cada um). Veja o caminho em <a href="/aluno/arvore">Árvore de temas</a>. Temas avulsos não dependem de nenhum outro.</p>
  </>) },
  { id: 'presenca', titulo: 'Presença e certificado', corpo: (<>
    <p>Durante a aula, a coordenação mostra um <strong>código</strong> (ou link). Digite-o no Início, em “Registrar presença”. Se esquecer, a presença também vale se o relatório do Google Meet mostrar que você ficou <strong>pelo menos metade da aula</strong>. Para isso, entre no Meet com o mesmo e-mail do cadastro.</p>
    <p>O certificado (em <a href="/aluno/aproveitamento">Presença e certificado</a>) traz os temas concluídos, a carga horária e o percentual de presença, com um código de verificação que qualquer pessoa pode conferir.</p>
  </>) },
  { id: 'prazos', titulo: 'Prazos, lembretes e e-mails', corpo: (<>
    <ul>
      <li>O pré-teste 2 fecha 1 hora antes da aula. Se perder o prazo, você segue normalmente para a aula.</li>
      <li>Os pós-testes ficam abertos até 180 dias depois da aula, mas faça cada um na data: eles medem o quanto você guardou com o tempo.</li>
      <li>Autorize os e-mails em <a href="/aluno/contato">Lembretes</a>: aviso de abertura do tema, prazo do pré-teste 2, testes atrasados, resumo da semana (segunda, às 7h) e respostas das suas dúvidas.</li>
      <li>Se os e-mails não chegarem, procure no spam e marque como “não é spam”.</li>
    </ul>
  </>) },
  { id: 'duvidas', titulo: 'Dúvidas e feedback', corpo: (<>
    <p>No fim de cada material e de cada gabarito há “Enviar dúvida ou feedback”. A coordenação responde no aplicativo e, se você autorizou, também por e-mail. Não escreva dados de pacientes: nome, iniciais, prontuário, datas ou imagens.</p>
  </>) },
  { id: 'dados', titulo: 'Seus dados e segurança', corpo: (<>
    <ul>
      <li>Você entra com a sua conta Google, e o curso <strong>não guarda nem vê a sua senha</strong>. Ative a verificação em duas etapas na sua conta Google.</li>
      <li>A sessão dura 12 horas. Em computador compartilhado, clique em <strong>Sair</strong> ao terminar.</li>
      <li>As telas de conteúdo mostram o seu nome ao fundo. O material é só para quem participa e não pode ser copiado, gravado nem repassado.</li>
      <li>No ranking, os colegas veem só a sua posição, o seu ano e a especialidade, nunca o seu nome nem a sua nota.</li>
      <li>Participar da pesquisa é opcional, e você pode mudar de ideia a qualquer momento em <a href="/cadastro">Meus dados</a>. Lá também dá para pedir cópia, correção ou exclusão dos seus dados. Leia a <a href="/privacidade">política de privacidade</a> e os <a href="/termos">termos de uso</a>.</li>
    </ul>
  </>) },
  { id: 'limites', titulo: 'Limitações conhecidas', corpo: (<>
    <ul>
      <li>É preciso internet para estudar, porque, por segurança, o material não fica salvo no aparelho. Nos testes, as respostas ficam guardadas no aparelho se a internet cair.</li>
      <li>Copiar, imprimir e o menu do botão direito ficam bloqueados nas telas de conteúdo.</li>
      <li>Algumas datas e prazos dependem do horário de Brasília.</li>
      <li>O conteúdo é educacional. Ele não substitui o julgamento clínico, a supervisão do seu serviço nem os protocolos do seu hospital.</li>
    </ul>
  </>) },
  { id: 'admin', titulo: 'Questões administrativas', corpo: (<>
    <ul>
      <li><strong>Inscrição:</strong> você preenche a ficha em Meus dados, e a coordenação aprova. E-mails institucionais já cadastrados são aprovados automaticamente.</li>
      <li><strong>Atualização anual:</strong> todo mês de março, o aplicativo pede para você confirmar o ano de residência e a especialidade.</li>
      <li><strong>Troca de e-mail, problemas de acesso ou de certificado:</strong> fale com a coordenação pelo campo de feedback ou pelo contato informado nos termos.</li>
    </ul>
  </>) },
  { id: 'problemas', titulo: 'Algo não funciona?', corpo: (<>
    <ol>
      <li>Atualize a página (no celular: puxe a tela para baixo).</li>
      <li>Saia e entre de novo.</li>
      <li>Confira a internet e se o relógio do aparelho está certo.</li>
      <li>Se aparecer o aviso “Visit Site” no primeiro acesso, clique nele para continuar. É uma proteção do endereço provisório.</li>
      <li>Se o problema continuar, envie um feedback contando o que tentou fazer, o aparelho e o navegador.</li>
    </ol>
  </>) },
];

// Ajuda: funcionamento, instalacao do app, presenca, prazos, dados, limitacoes e questoes administrativas.
export function Ajuda() {
  const [aberta, setAberta] = useState<string | null>(window.location.hash.slice(1) || 'instalar');
  return (
    <section className="ajuda">
      <h1>Ajuda</h1>
      <p>Tudo o que você precisa saber para usar o curso. Toque em um assunto para abrir.</p>
      {SECOES.map((s) => (
        <article key={s.id} id={s.id} className="cartao-app ajuda-secao">
          <h2><button type="button" aria-expanded={aberta === s.id} onClick={() => setAberta(aberta === s.id ? null : s.id)}>{s.titulo}<span aria-hidden="true">{aberta === s.id ? '−' : '+'}</span></button></h2>
          {aberta === s.id && <div className="ajuda-corpo">{s.corpo}</div>}
        </article>
      ))}
    </section>
  );
}
