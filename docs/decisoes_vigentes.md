# CUT · Decisões vigentes da coordenação

Fonte única das decisões que valem para todos os agentes, skills e conversas. Atualizado em 10/12/2026.

Como usar:
- Leia este arquivo antes de trabalhar. Ele fica em `referencia/decisoes_vigentes.md` na pasta CUT_coordenacao (a ponte copia do repositório a cada rodada) e em `docs/decisoes_vigentes.md` no repositório.
- Se uma skill, uma tarefa agendada ou um documento antigo disser outra coisa, vale este arquivo. Diga a divergência no relatório.
- Os vetos e alterações recentes de `decisoes_recentes` (no pacote de entrada) também valem; quando viram regra geral, entram aqui.
- Só a coordenação muda este arquivo. Decisão nova entra com a data.

## Regras gerais

| Data | Decisão |
|---|---|
| — | Português do Brasil, direto, sem elogios e sem emojis. |
| — | Agentes só propõem. Aprovar é sempre da coordenação, em nome dela, nunca com conta de teste. |
| — | Nada de senha, chave ou e-mail em arquivo, no GitHub ou no chat. Em comandos, escrever SENHA. |
| — | Nenhum dado identificável de paciente. Indicadores clínicos só agregados. |
| — | Outro hospital não é citado pelo nome: escrever "outros serviços". |
| — | Não reproduzir a tabela de códigos AIS. Texto integral de livro ou artigo não vai para o GitHub. |
| 19/11/2026 | Códigos de tema seguem a renumeração de 19/11/2026 (`renumeracao_temas_2026-11-19.csv`). Código antigo é erro a corrigir. |
| 19/11/2026 | Programa: 150 temas em 32 módulos; 39 nucleares, com aula em 2027 e 2028 (trocas T029/T017, T007/T041, T069/T010, T050/T030 aprovadas). |
| 03/12/2026 | O programa de Cirurgia do Trauma do HC-FMRP tem 2 anos (R4 e R5). O perfil R+ do CUT corresponde ao R4 e ao R5. |
| 03/12/2026 | Prevenção do trauma fica fora do curso. |
| 03/12/2026 | Reorganização pelas matrizes (`docs/reorganizacao_matrizes_2026-12-03.md`): entram no núcleo T111 (aula 12) e T080 (aula 39); T014 e T094 passam a complementares; T089 vira trauma pélvico e perineal (módulo de extremidade, pelve e vascular); 19 títulos com escopo ampliado; T021, T022, T027, T043, T076, T079, T119 e T121 passam a complementares. Total: 39 nucleares, 50 complementares, 61 eletivos. |
| 03/12/2026 | Seção acrescida a um nuclear tem objetivo de aprendizagem próprio e ao menos uma questão por teste. |
| 03/12/2026 | Referência curricular: matriz CNRM de Cirurgia Geral (Res. 48/2018), matriz CNRM de Cirurgia do Trauma (Res. 11/2022), edital do título de Cirurgia Geral do CBC e edital da área de atuação em Cirurgia do Trauma (CBC, SBAIT, AMB). Cruzamento no doc "CUT · Cruzamento com as matrizes de residência". |

## Fontes

| Data | Decisão |
|---|---|
| 19/11/2026 | Fontes em conflito: vale a mais recente pela data de publicação. No mesmo ano: diretriz, depois revisão sistemática, depois ensaio, depois livro. Afirmação contrariada por fonte mais recente é reprovada (erro leve ou crítico), com a redação nova. Decisão local fica marcada como "decisão da coordenação". |
| 19/11/2026 | O ATLS 11, inclusive o traduzido, é usado como os outros livros-texto. |
| — | Livros são cópias pessoais da coordenação, na pasta `livros/<livro>/` com `LEIA-ME.txt`. Citar capítulo e páginas; nunca copiar mais de 2 frases seguidas; nunca para fora da pasta. |
| 22/11/2026 | Livro Minimally Invasive Surgery Trauma (Cezillo e Pereira, Springer, 2026) entra como livro (`livros/MIST`). |
| 22/11/2026 | Diretrizes ACS TQP (Best Practices Guidelines), inclusive as que proíbem uso em IA (transfusão, coluna, geniturinário, parede torácica), seguem o fluxo normal de fontes. |
| 16/11/2026 | A proposta do triador de fontes é aprovada automaticamente. |
| 10/12/2026 | Número extraído por ferramenta de IA (SciSpace, Consensus ou outra) só entra depois de conferido no texto do artigo, com o local anotado. Contagem n/N só entra se a fonte a publicar; quando o artigo dá só percentual, registra-se o percentual. "Não encontrado" de ferramenta de IA não vale como falta na fonte. |

## Produção de tema

| Data | Decisão |
|---|---|
| 16/11/2026 | Antes da aula: toda a teoria de base. Aula: não repete a teoria; aprofunda em caso com pontos de decisão, técnica do procedimento central, anatomia cirúrgica e complicações. Depois da aula: consolida e leva ao plantão. |
| — | Prazos: produção pronta 6 semanas antes da aula; revisão concluída 3 semanas antes; pré-teste 1 abre 15 dias antes. |
| 24/11/2026 | Encontro de 60 minutos: aula do residente 20, caso 15, votação 10, síntese do R+ 5, fechamento do preceptor 5. |
| 30/11/2026 | Folga de 5 minutos para atrasos dentro do encontro de 60: blocos 55 + folga 5 (`parametros.yaml`). |
| 03/12/2026 | Ao produzir cada tema, conferir contra o texto se ele cobre os itens das matrizes atribuídos a ele no cruzamento. |
| — | Podcast: voz sintética local, declarada no áudio e na página; nunca imitar voz de pessoa real. |

## Guia de atendimento (peça protocolo)

| Data | Decisão |
|---|---|
| 19/11/2026 | Sempre PROPOSTA para a diretoria e as equipes validarem; nada de "aprovado" ou "vigente" sem a aprovação registrada. |
| 19/11/2026 | 19 seções, pelo padrão de `diretriz_do_tema.md`; Método com a linha de busca no PubMed; referências em ABNT, sem nome de arquivo. |
| 19/11/2026 | Implantação do nível 0 ao 5 (17 passos, inclusive a manutenção do nível 5), pelo padrão de `maturidade_implantacao.md`. |
| 19/11/2026 | Voltado à UE-HCFMRP. As perguntas de adaptação local vão à coordenação antes de fechar; nada é preenchido por suposição. |

## Questões e testes

| Data | Decisão |
|---|---|
| — | Padrão NBME: melhor resposta única, vinheta, 5 alternativas homogêneas, sem "todas" ou "nenhuma das anteriores", sem enunciado negativo. |
| 24/11/2026 | A correta não se destaca: quem marcar sempre a alternativa mais longa não pode acertar mais que 30% do banco; correta até 15% maior que a média das erradas; termo absoluto (sempre, nunca, apenas, só) não aparece só nas erradas. O importador avisa. |
| 19/11/2026 | Letra certa sorteada em cada teste, as cinco letras em quantidades iguais, sem sequência repetida entre perfis. |
| 19/11/2026 | Cada explicação de alternativa errada nomeia o erro e diz o que a fonte afirma. |
| 03/12/2026 | Perfis ligados à matriz: R1, R2 e R3 aos itens de Cirurgia Geral do mesmo ano (Res. CNRM 48/2018); R+ aos itens da matriz de Cirurgia do Trauma (Res. CNRM 11/2022). |

## Plataforma

| Data | Decisão |
|---|---|
| 19/11/2026 | Abrir o tema inteiro só para administração e curadoria; o aluno segue as travas por onda. |
| 19/11/2026 | PDF baixado por aluno sai com marca-d'água e código do aluno; administração e curadoria baixam sem marca. |
| 19/11/2026 | CRM e UF no cadastro do aluno. |
| 19/11/2026 | Simulado do estudo dirigido: questões das ondas feitas e dos temas fechados. |
| — | Resposta a dúvida de aluno em até 24 horas. |
| 10/12/2026 | Ramo único do repositório: `main`. O executor-v2 (v2z43 a v2z46) e o rodada-f-2026-11-30 (Projeto 2, `parametros.yaml`) foram juntados nele; trabalho novo vai para o `main`, só com commits normais. |
| 10/12/2026 | Pastas no Ubuntu: `~/Curso-UE` é a instalação (aplicativo, banco e ponte); a cópia ligada ao git fica em `~/Curso-UE_copia_git_NAO_e_a_instalacao` e não se instala a partir dela. |

## Decisões de tema

| Tema | Data | Decisão |
|---|---|---|
| T001 | 19/11/2026 | Acionamento máximo pelos 8 critérios do ACS; parcial pelos critérios publicados (G15 a G18). Equipe do máximo: centro cirúrgico, tomografia, anestesia, cirurgia do trauma, ortopedia, neurocirurgia e medicina de emergência; parcial: medicina de emergência, trauma e quem mais for necessário. |
| T001 | 19/11/2026 | Ficha 1 mantida como "ficha proposta HC-FMRP". Afirmações G16 a G18 sem trecho literal. |
| T001 | 30/11/2026 | Horário de chegada do cirurgião do trauma à sala: hoje não é anotado; considerar igual ao horário de entrada do paciente na sala (resposta 12.24). O indicador "cirurgião à beira do leito em até 15 minutos no acionamento máximo" sai do guia e é substituído por "cirurgião avisado antes da chegada do paciente", com o horário do aviso tirado da central de bips. |
| T001 | 03/12/2026 | Criança atendida em sala própria da pediatria, com o pediatra junto e UTI pediátrica de retaguarda; transfusão maciça pelo protocolo do adulto, por peso. Obstetrícia presencial, avisada junto com a equipe de trauma em toda gestante (o ATLS 11 sugere a partir de 20 semanas). Gestante monitorizada na sala de urgência, sem cardiotocógrafo: frequência cardíaca fetal por ultrassom ou Doppler. Anti-Rh e Kleihauer-Betke sem disponibilidade 24 horas; anti-Rh prescrita pela ginecologia e obstetrícia. O negativo disponível. Cesárea ressuscitativa por cirurgião do trauma e obstetra juntos, com a caixa de toracotomia de reanimação, ou no centro cirúrgico se houver tempo. |
| T002 | 19/11/2026 | Rocurônio 1,2 mg/kg ou mais e videolaringoscópio como primeira escolha. No máximo 3 tentativas por operador. Cricotireoidostomia cirúrgica não abaixo de 12 anos (resgate por agulha), com base no Mattox. |
| T002 | 19/11/2026 | Na via aérea difícil prevista, a primeira tentativa é do R3; o anestesista é avisado logo após a primeira falha. Sem detector colorimétrico na sala: até o capnógrafo chegar, ultrassom somado à ausculta. |
| T002 | 03/12/2026 | Gestante: mesmo fluxo de via aérea do adulto (quem intuba e quando chamar o anestesista); o guia só aponta as diferenças da gestação (ATLS 11, cap. 13). Criança: mesmo fluxo do adulto, com o pediatra no lugar do emergencista. |
