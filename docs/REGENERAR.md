# Como o programa-cut é gerado, e o que NÃO fazer

> ## REGRA: nunca rode o gerador sobre um `programa-cut` existente sem fazer commit antes
>
> Os scripts de geração sobrescrevem arquivos existentes: os `cp` não usam `-n`, vários usam `cat >`, e outros
> editam arquivos por dentro (Python e Node). Muitos tratam isso de forma idempotente, mas qualquer edição manual
> é perdida.
> Faça `git commit` (ou uma cópia da pasta) antes de rodar qualquer script desta cadeia.
>
> O gerador completo, `subir_api_pwa_wsl_v1.0.sh`, **não serve para teste**: além de gerar o código, ele grava
> no banco real `programa` como superusuário `postgres` (até 47 arquivos `.sql`: 44 em um laço, mais
> `32_revisao`, `35_caso_T001_v2` e `33_carga_afirmacoes_T001`; alguns só rodam se existirem), roda
> `npm install`, encerra processos (`vite`, `tsx`, ponte), abre as portas 3000 e 5173 e liga o notificador e a
> ponte. Sobe a API em modo de teste local, com o login de teste ligado (`ALLOW_TEST_LOGIN=1`), que não deve ir
> para produção; aborta se `pwa/index.html` não contiver "CUT · Curso"; com `SO_PREPARAR=1` ele para antes de
> instalar pacotes, mas só depois de gravar no banco.
> Para testar a geração, use só os scripts de código (lista abaixo), numa cópia, sem banco, rede nem serviço.

## O que é o programa-cut

`programa-cut/` (API em Node/Express, PWA em React, executor e gateway) **é produzido pelos scripts numerados**
da raiz do repositório. O marcador `programa-cut/.api_pwa_gerado` diz ao gerador que a base já foi criada.

Como o `subir_api_pwa_wsl_v1.0.sh` decide o que fazer sobre um `programa-cut` existente:

1. `06_scaffolding_v1.0.sh` só roda se `programa-cut/api/src/main.ts` **não** existe.
2. `07`, `08a`, `08b`, `09`, `10`, `11`, `24` e `27b` só rodam se `.api_pwa_gerado` **não** existe.
3. O `32_revisao_curador` roda sempre; os outros 32 scripts abaixo só rodam se o arquivo existir (linhas 50 a 81 do
   gerador). Qualquer falha interrompe o gerador. A ordem é: `32_revisao_curador`, `34_leitura_aluno`, `40_testes_aluno`,
   `44_lembretes_app`, `46_notificacoes_app`, `51_acabamento_app`, `56_engajamento_app`, `61_jornada_app`,
   `63_cadastro_app`, `67_comunidade_app`, `69_estudo_app`, `74_extras_app`, `75_arvore_app`, `76_certeza_app`,
   `77_tema_cut_app`, `78_perfis_app`, `80_textos_app`, `81_sequencia_app`, `82_interativo_app`, `83_ajustes_app`,
   `85_estudo_app`, `87_analise_painel_app`, `88_formato_coordenacao_app`, `95_entrada_email_app`,
   `97_aprovar_sugeridas_app`, `98_embaralhar_ancoras_app`, `102_revisao_inicio_app`, `103_acesso_equipe_app`,
   `104_meu_material_app`, `105_aulas_app`, `107_autorizacao_revisor_app`, `108_pdf_marca_dagua_app`,
   `109_simulado_filtros_app` (todos com sufixo `_v1.0.sh`).
4. O executor **não** faz parte dessa cadeia. Ele vem de `06` (base) mais `17_scaffolding_executor`,
   `22b_patch_executor`, `23b_patch_arquivos` e `28_executor_modelo_verificadores`.

Cada script recebe a pasta de destino como argumento (`bash ./NN_nome.sh ./programa-cut`), lê os modelos de
`modelos/` e `analise/` da pasta onde está, e escreve só dentro da pasta de destino.

### Como testar a geração com segurança

1. Copie o repositório **sem** `programa-cut/`, `node_modules/` e `.env*` para uma pasta nova.
2. Entre nela e rode `mkdir -p programa-cut/logs`.
3. Rode, de dentro da cópia, `06`, depois `07`, `08a`, `08b`, `09`, `10`, `11`, `24` e `27b`; crie o marcador com
   `touch programa-cut/.api_pwa_gerado`; rode a cadeia de telas; e, se quiser o executor atual, `17`, `22b`, `23b` e
   `28`. O gerador usa a pasta atual como base (`AQUI="$(pwd)"`), então não rode fora da cópia.
4. Compare com o original: `diff -rq programa-cut /caminho/do/original/programa-cut -x node_modules -x dist -x logs -x podcast -x slides`.

Nunca rode essa cópia contra o banco, e nunca aponte `./programa-cut` para o diretório real sem commit prévio.

## Resultado dos testes (30/11/2026, em cópias; sem banco, rede, `npm`, serviço ou porta)

A `main` (merge do PR 6, `9f87acd`) contém a linha `executor-v2` (`CUT_v2z42`, 24/11/2026) e o `programa-cut` da
cópia `CUT_v2z36` (19/11/2026). Os scripts da cadeia de geração e os `modelos/` são idênticos entre as duas. Só
diferem `subir_api_pwa_wsl_v1.0.sh` (linha 162, só o texto de uma mensagem) e `ponte_coordenacao_v1.0.sh` (linha 26,
acrescenta `decisoes_vigentes.md` à lista). O teste foi feito com os scripts da cópia v2z36.

### Regenerando do zero (sem `programa-cut`)

- Todos os 42 scripts de geração terminaram sem erro e produziram 175 arquivos.
- **API e PWA:** nenhum arquivo difere do original em `api/src` e `pwa/src`.
- **Executor:** com `06` e a cadeia, 5 arquivos diferiam e faltavam 7 em `src/maestro/` mais `test/`. Rodando
  também `17`, `22b`, `23b` e `28`, só 3 arquivos diferem: `ciclo.ts`, `modelo.ts` e `motor.ts` (ver abaixo), e
  surge `executor/tsconfig.teste.json`.
- O `23b` termina com código 1 porque o próprio script confere se `programa-cut/sql/02_verificar_v4.4.sql` existe e
  sai com `exit 1` quando não existe (a pasta está vazia); ele não altera nada.

### Rodando a cadeia sobre uma cópia do `programa-cut` atual

- Etapa do gerador (06 e 07 a 27b puladas, como no gerador real; cadeia de telas executada): **0 arquivos
  alterados, 0 novos, 0 removidos.** Hoje, rodar a cadeia de geração de código não mudaria nenhum byte do
  `programa-cut`. O gerador completo, além disso, grava no banco e liga serviços (ver o aviso no topo).
- Somando `17`, `22b`, `23b` e `28`: 1 arquivo novo (`executor/tsconfig.teste.json`) e 3 alterados
  (`ciclo.ts`, 4 linhas; `modelo.ts` e `motor.ts`, 3 linhas cada).

### O que NÃO se regenera (existe só neste repositório)

Estes arquivos foram criados em 15/11/2026 (entre 20:16 e 23:11) e nenhum script, `modelos/` ou pacote `.zip` os
contém. Estão versionados porque o gerador não os recria.

| Item | Tamanho (bytes) | Quem referencia |
|---|---|---|
| `pwa/src/estilo/` (`tema.css`, `fontes.css`, `telas-cut.css`) | 16.654 | só os próprios arquivos e os `main.tsx.antes-cut3/4` (versões antigas) |
| `pwa/src/components/AberturaCut.tsx` | 1.636 | só ele mesmo |
| `pwa/src/components/Marca.tsx` | 1.129 | só ele mesmo |
| `pwa/public/fonts/` (Inter em `woff2` e licença) | 101.231 | só `estilo/fontes.css` |
| `pwa/public/icons/` | 121.449 | nenhuma |
| `pwa/public/marca/` (9 `svg`) | 667.795 | só `Marca.tsx` e `AberturaCut.tsx` |

Verificado com `grep` em todo o `pwa/` (sem `node_modules`, `dist` e `*.antes-cut*`), incluindo `index.html`,
`manifest.webmanifest`, `sw.js` e `vite.config.ts`: nenhum arquivo em uso fora desse conjunto os referencia. O
`main.tsx` atual importa só `./estilo.css`. As ocorrências de "fonts" nas linhas 15 e 16 do `index.html` são
links do Google Fonts e não contam. É um conjunto isolado, mas **não** foi removido: não se sabe se alguém usa
esses arquivos fora do código.

Também não são gerados pelos scripts: `package-lock.json` (vem do `npm install`), `node_modules`, `dist`,
`podcast/`, `slides/` e `logs/`.

### Os 18 arquivos `*.antes-cut*`

Nenhum script cria esse nome; **não se sabe o que os gerou**. Foram feitos em 4 rodadas, em 15/11/2026, entre
20:16 e 21:01 (`cut`, `cut2`, `cut3`, `cut4`), mais 2 cópias em `pwa/dist`. Não estão no git. Ficam num `.tar`
à parte, na pasta de backup (`antes-cut_2026-11-30.tar.gz`, com o hash em `SHA256SUMS`).

| Arquivo | Rodada | O atual é igual ao que o gerador produz? | O `.antes-cut` é igual ao gerado? |
|---|---|---|---|
| `api/src/routes/teste.ts` | cut2 | sim | não |
| `pwa/dist/icone.svg` | cut2 | sim (comparado a `pwa/public/icone.svg` gerado) | não |
| `pwa/dist/sw.js` | cut3 | sim (comparado a `pwa/public/sw.js` gerado) | não |
| `pwa/index.html` | cut | sim | não |
| `pwa/index.html` | cut2 | sim | não |
| `pwa/index.html` | cut3 | sim | não |
| `pwa/public/icone.svg` | cut2 | sim | não |
| `pwa/public/sw.js` | cut3 | sim | não |
| `pwa/src/components/Layout.tsx` | cut2 | sim | não |
| `pwa/src/estilo.css` | cut2 | sim | não |
| `pwa/src/estilo/tema.css` | cut2 | sem equivalente gerado (arquivo do conjunto acima) | sem equivalente |
| `pwa/src/main.tsx` | cut | sim | **sim** (cópia idêntica ao atual) |
| `pwa/src/main.tsx` | cut3 | sim | não |
| `pwa/src/main.tsx` | cut4 | sim | não |
| `pwa/src/pages/aluno/Desempenho.tsx` | cut4 | sim | não |
| `pwa/src/pages/aluno/Estudo.tsx` | cut4 | sim | não |
| `pwa/src/pages/aluno/Home.tsx` | cut4 | sim | não |
| `pwa/src/pages/aluno/Testes.tsx` | cut2 | sim | não |

Conclusão: 16 são versões antigas já superadas pelo gerador, 1 é cópia idêntica do atual e 1 não tem
equivalente gerado. Nenhuma edição manual ficou só nesses arquivos.

## O executor versionado NÃO tem as correções dos scripts `22b` e `28`

O `executor/` deste repositório é o **de 12/11/2026** (arquivos de 10:02 a 10:14). Os scripts `22b` e `28` trazem
correções do commit `219003e` (12/11/2026, 11:03: "corrige tratador de falha (enum), saída truncada (min 16000
tokens)..."), **feitas depois** da geração do executor (inferido pelas datas: arquivos de 12/11 às 10:02–10:14,
commit às 11:03). Por isso o executor versionado difere do que os scripts
produzem hoje em 3 arquivos:

| Arquivo | Executor versionado (12/11) | Scripts de hoje (`22b` / `28`) |
|---|---|---|
| `src/maestro/ciclo.ts` | `SET estado = $2` | `SET estado = $2::app.status_job` |
| `src/maestro/modelo.ts` | não devolve `parou` | devolve `parou` (`stop_reason`) |
| `src/maestro/motor.ts` | `maxTokens: prompt.max_tokens ?? 8000` | mínimo de 16000 (`MIN_TOKENS_SAIDA`) e erro se a saída for cortada |

Essas correções **não** estão no `programa-cut` versionado. Elas entrariam num **commit 5 separado, só se o
responsável mandar**. Aplicá-las muda o comportamento do executor (passa a recusar saída truncada). Para ver o efeito
antes, use uma cópia (resultado verificado: altera os 3 arquivos acima e cria `executor/tsconfig.teste.json`).

## Pastas vazias do `programa-cut` (o git não guarda pasta vazia)

`api/test/unit`, `api/test/integration`, `api/src/servicos`, `executor/src/motor`, `pwa/src/tipos`, `docs`, `sql`.

`api/test/` vazio significa que `npm test` na API não testa nada: "passou" não prova coisa alguma.

## O que fica FORA do git

- `node_modules/`, `dist/`, `logs/`, `.env` reais e `*.antes-cut*`.
- `programa-cut/podcast/` (2 mp3, 9,2 MB) e `programa-cut/slides/` (65 arquivos, 15,5 MB, dos quais 50 são mp3); no
  total, 52 mp3 e 22,4 MB.
- `carga_fontes.sql` (cerca de 3,2 MB) e `conteudo/*/fontes_banco/` (texto integral das fontes).
- `backup/` (resto de um dump parcial) e qualquer `*.dump`, `*.gpg`, `*.tar.gz`, `.pgpass`, `*.pem`, `*.key`.
- `programa-cut/analise/*.py`: idênticos a `analise/` da raiz (verificado com `cmp`); o script `87` os copia.
- Os segredos de `~/.config/curso-ue/` e `~/.config/ncbi/` (o último não existe hoje): guarde por outro meio.

Dados reais de pacientes ou de residentes nunca entram neste repositório.
