# T001 · Atualização de 03/12/2026

Nova versão do T001, em rascunho, pela reorganização aprovada em 03/12/2026 (`docs/reorganizacao_matrizes_2026-12-03.md`). Título novo: "Avaliação inicial do traumatizado: o que mudou no xABCDE, populações especiais e acionamento e liderança da equipe de trauma".

## Seções novas

- **Criança e gestante na avaliação primária** (edital da área de atuação em Cirurgia do Trauma, tema 9; título de Cirurgia Geral, parte II).
- **Liderança da equipe**: estilo diretivo ou que delega, conforme a gravidade e a experiência da equipe (matriz CNRM de Cirurgia do Trauma, itens 2 e 25). A liderança já estava no tema; entrou a evidência sobre o estilo e o treinamento.

## Fontes

- 35 afirmações do ATLS 11, com capítulo e página do PDF da tradução: capítulo 11, trauma pediátrico (D105 a D119); capítulo 13, trauma na gestante (D120 a D137); capítulo 2, equipe (D138, D139).
- 5 afirmações de artigos já guardados no tema, com o trecho literal conferido no texto: critérios de sinais vitais na criança, coorte de registro, JAMA Network Open 2024 (A60); revisão sobre liderança e trabalho em equipe, West J Emerg Med 2016 (A61 a A64).
- Decisões da coordenação: P23, aviso ao cirurgião antes da chegada (30/11/2026); P24 a P30, adaptação local da criança e da gestante (03/12/2026). Mais D140 do ATLS 11 (frequência cardíaca fetal por ultrassom ou Doppler).
- Buscas complementares no PubMed de 03/12/2026: criança e gestante (132 registros) e liderança (88), em `docs/BUSCAS_PUBMED_150_temas.txt`.

## O que mudou nas peças

| Peça | Mudança |
|---|---|
| Objetivos | Graduação 7; R1 8 e 9; R2 7 e 8; R3 7 e 8; R+ 8 e 9 |
| Resumo básico | Seção "Criança e gestante"; estilo de liderança em "A equipe"; dois itens em "Leve para o plantão" (8 minutos) |
| Caso base | Perguntas 11 (gestante) e 12 (criança) |
| Síntese de evidência | Consenso de criança, gestante e liderança; três lacunas novas; uma sugestão de pesquisa |
| Mapa | Ramos "Criança" e "Gestante"; estilo diretivo |
| Podcast | Trecho curto sobre criança e gestante (o áudio precisa ser gerado de novo) |
| Resumo executivo | Evidência, passos 12 e 13, dois erros novos; indicador do aviso ao cirurgião |
| Checklist | Grupo "Se criança ou gestante" (R13); aviso à obstetrícia antes da chegada |
| Flashcards | 8 cartões novos (40 no total) |
| Guia (protocolo) v2.5 | Recomendação 13; escopo com criança e gestante; indicador "cirurgião avisado antes da chegada" no lugar do de 15 minutos (decisão de 30/11); indicador de imunoglobulina anti-Rh; obstetrícia e pediatria nas equipes de validação; adaptação local da criança e da gestante pendente (perguntas 13.1 a 13.8) |
| Banco de questões | 11 questões novas, ao menos uma por teste: 9 de criança e gestante, 1 de liderança, 1 de evidência (R+) |

Aula, slides e caso da aula não mudaram: a teoria das seções novas fica no material de antes da aula, e a aula continua no caso de pelve em choque.

## Questões novas

T1-Graduação-5, T1-R1-5, T2-R1-7, T3-Graduação-8, T3-R2-8, T4-R2-8, T4-R+-8, T5-R1-8, T5-R3-8, T6-R+-8 e T6-R3-8. Em todas, a correta tem no máximo 4% a mais de caracteres que a média das erradas e não é a mais longa em nenhuma; nenhum termo absoluto só nas erradas. Letras: A 41, B 41, C 40, D 41, E 41 no banco.

## Pendências

- Adaptação local da criança e da gestante respondida pela coordenação em 03/12 (P24 a P30, `conteudo/T001/respostas_coordenacao.md`). Ficam como recursos a resolver na implantação: cardiotocógrafo para a monitorização fetal de 6 horas e imunoglobulina anti-Rh e Kleihauer-Betke disponíveis 24 horas.
- Gerar de novo o áudio do podcast depois de publicar o roteiro.
- As questões antigas do T001 com pistas de tamanho e de termo absoluto continuam como estavam (decisão pendente desde 24/11).

## Como gravar

```
cd ~/Curso-UE
bash fontes_do_tema_v1.0.sh T001 SENHA
bash importar_tema_v1.0.sh T001 SENHA
bash importar_tema_v1.0.sh T001 SENHA --aplicar
PGPASSWORD=SENHA psql -h localhost -U postgres -d programa -v tema=T001 -f 94_aproveitar_pareceres_v1.0.sql
```

O segundo comando só confere; o terceiro grava em rascunho; o quarto aproveita os pareceres já dados às afirmações que não mudaram.
