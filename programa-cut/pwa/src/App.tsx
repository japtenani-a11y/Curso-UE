import { Routes, Route, Navigate } from 'react-router-dom';
import { AutorizacaoRevisor } from './components/AutorizacaoRevisor.js';
import { SessaoProvider, REVISORES } from './lib/sessao.js';
import { Layout } from './components/Layout.js';
import { Perfil } from './pages/Perfil.js';
import { Login } from './pages/Login.js';
import { Entrar } from './pages/Entrar.js';
import { Inicio } from './pages/Inicio.js';
import { AlunoHome } from './pages/aluno/Home.js';
import { Aulas } from './pages/aluno/Aulas.js';
import { Leitura } from './pages/aluno/Leitura.js';
import { Testes } from './pages/aluno/Testes.js';
import { Contato } from './pages/aluno/Contato.js';
import { Temas } from './pages/aluno/Temas.js';
import { Desempenho } from './pages/aluno/Desempenho.js';
import { Duvidas } from './pages/aluno/Duvidas.js';
import { Tema } from './pages/aluno/Tema.js';
import { Calendario } from './pages/aluno/Calendario.js';
import { Pendencias } from './pages/aluno/Pendencias.js';
import { Painel } from './pages/painel/Painel.js';
import { Cadastro } from './pages/Cadastro.js';
import { PaginaInicial, PaginaTermo } from './pages/Publico.js';
import { Ajuda } from './pages/Ajuda.js';
import { Certificado } from './pages/Certificado.js';
import { Mural } from './pages/aluno/Mural.js';
import { Arvore } from './pages/aluno/Arvore.js';
import { Aproveitamento, PresencaPorLink } from './pages/aluno/Aproveitamento.js';
import { CuradorMural } from './pages/curador/Mural.js';
import { Estudo } from './pages/aluno/Estudo.js';
import { CuradorFlashcards } from './pages/curador/Flashcards.js';
import { InteressesPesquisa } from './pages/curador/InteressesPesquisa.js';
import { CuradorPresenca } from './pages/curador/Presenca.js';
import { CuradorInscricoes } from './pages/curador/Inscricoes.js';
import { PreceptorHome } from './pages/preceptor/Home.js';
import { CuradorHome } from './pages/curador/Home.js';
import { CuradorRevisao } from './pages/curador/Revisao.js';
import { RevisaoCoordenacao } from './pages/curador/RevisaoCoordenacao.js';
import { RevisaoLista } from './pages/curador/RevisaoLista.js';
import { CuradorDuvidas } from './pages/curador/Duvidas.js';
import { PesquisaHome } from './pages/pesquisa/Home.js';

export function App() {
  return (
    <SessaoProvider>
      <>
    <AutorizacaoRevisor />
    <Routes>
        <Route path="/" element={<Inicio />} />
        <Route path="/login" element={<Login />} />
        <Route path="/entrar" element={<Entrar />} />
        <Route path="/ajuda" element={<Layout proteger={false} semGuarda><Ajuda /></Layout>} />
        <Route path="/perfil" element={<Layout proteger={false} semGuarda><Perfil /></Layout>} />
        <Route path="/escolher-perfil" element={<Layout proteger={false} semGuarda><Perfil escolha /></Layout>} />
        <Route path="/certificado/*" element={<Certificado />} />
        <Route path="/presenca/*" element={<Layout proteger={false}><PresencaPorLink /></Layout>} />
        <Route path="/aluno/estudo" element={<Layout proteger={false}><Estudo /></Layout>} />
        <Route path="/curador/pesquisa" element={<Layout papeis={REVISORES} proteger={false}><InteressesPesquisa /></Layout>} />
        <Route path="/curador/flashcards" element={<Layout papeis={REVISORES} proteger={false}><CuradorFlashcards /></Layout>} />
        <Route path="/aluno/mural" element={<Layout proteger={false}><Mural /></Layout>} />
        <Route path="/aluno/arvore" element={<Layout proteger={false}><Arvore /></Layout>} />
        <Route path="/aluno/aproveitamento" element={<Layout proteger={false}><Aproveitamento /></Layout>} />
        <Route path="/curador/mural" element={<Layout papeis={REVISORES} proteger={false}><CuradorMural /></Layout>} />
        <Route path="/curador/presenca/*" element={<Layout papeis={REVISORES} proteger={false}><CuradorPresenca /></Layout>} />
        <Route path="/curador/presenca" element={<Layout papeis={REVISORES} proteger={false}><CuradorPresenca /></Layout>} />
        <Route path="/sobre" element={<PaginaInicial />} />
        <Route path="/privacidade" element={<PaginaTermo codigo="privacidade" />} />
        <Route path="/termos" element={<PaginaTermo codigo="uso" />} />
        <Route path="/pesquisa-tcle" element={<PaginaTermo codigo="pesquisa" />} />
        <Route path="/cadastro" element={<Layout proteger={false} semGuarda><Cadastro /></Layout>} />
        <Route path="/curador/inscricoes" element={<Layout papeis={REVISORES} proteger={false}><CuradorInscricoes /></Layout>} />
        <Route path="/aluno/tema/*" element={<Layout proteger={false}><Tema /></Layout>} />
        <Route path="/aluno/calendario" element={<Layout proteger={false}><Calendario /></Layout>} />
        <Route path="/aluno/pendencias" element={<Layout proteger={false}><Pendencias /></Layout>} />
        <Route path="/painel" element={<Layout papeis={[...REVISORES, 'pesquisador']} proteger={false}><Painel /></Layout>} />
        <Route path="/aluno/temas" element={<Layout proteger={false}><Temas /></Layout>} />
        <Route path="/aluno/desempenho" element={<Layout proteger={false}><Desempenho /></Layout>} />
        <Route path="/aluno/duvidas" element={<Layout><Duvidas /></Layout>} />
        <Route path="/aluno/contato" element={<Layout proteger={false}><Contato /></Layout>} />
        <Route path="/aluno/testes/*" element={<Layout><Testes /></Layout>} />
        <Route path="/aluno/leitura/*" element={<Layout><Leitura /></Layout>} />
        <Route path="/aluno/aulas" element={<Layout proteger={false}><Aulas /></Layout>} />
        <Route path="/aluno/*" element={<Layout><AlunoHome /></Layout>} />
        <Route path="/curador/previa/*" element={<Layout papeis={REVISORES}><Leitura /></Layout>} />
        <Route path="/curador/revisao" element={<Layout papeis={REVISORES}><RevisaoLista /></Layout>} />
        <Route path="/curador/revisao/*" element={<Layout papeis={REVISORES}><RevisaoCoordenacao /></Layout>} />
        <Route path="/curador/duvidas" element={<Layout papeis={REVISORES} proteger={false}><CuradorDuvidas /></Layout>} />
        <Route path="/curador/*" element={<Layout papeis={REVISORES} proteger={false}><CuradorHome /></Layout>} />
        <Route path="/preceptor/*" element={<Layout proteger={false}><PreceptorHome /></Layout>} />
        <Route path="/pesquisa/*" element={<Layout papeis={[...REVISORES, 'pesquisador']} proteger={false}><PesquisaHome /></Layout>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
    </SessaoProvider>
  );
}
