-- consulta_t001_somente_leitura.sql
-- PROPOSTA (rodada E, parte E0). NAO foi executada.
-- Objetivo: saber se a aula e os slides do T001 na versao v2 ja estao no banco, em que versao e status,
--           como o corpo comeca e quantas afirmacoes cada versao tem.
-- So le: abre com BEGIN READ ONLY (o banco recusa qualquer escrita), so tem SELECT e termina em ROLLBACK.
-- Nao le nome, e-mail nem resposta de aluno: so as tabelas conteudo.artefato, conteudo.afirmacao e app.tema.
-- Como rodar (quando o responsavel decidir): sudo -u postgres psql programa -f consulta_t001_somente_leitura.sql
-- Nomes de tabela conferidos em: 01_instalar_v4.4_linhas:369 (conteudo.artefato), 32_revisao_v1.0.sql:8
--   (conteudo.afirmacao), 36_importar_T001_v2.sql:9-10 e :102-104 (juncao por app.tema e replace(codigo,'-','')).

\set ON_ERROR_STOP on
BEGIN READ ONLY;
SET LOCAL statement_timeout = '30s';

-- (1) Artefatos de aula e slides do T001: uma linha por versao.
--     Os indicadores abaixo dizem se o corpo e o da v2 do arquivo 36 e se ja traz o formato novo.
SELECT a.artefato_id,
       a.tipo,
       a.versao,
       a.status::text                                               AS status,
       a.titulo,
       a.criado_em,
       a.revisado_em,
       a.publicado_em,
       length(a.corpo)                                              AS caracteres,
       (SELECT count(*) FROM conteudo.afirmacao f WHERE f.artefato_id = a.artefato_id) AS afirmacoes,
       (a.corpo LIKE '%basta a aprovação de 1 cirurgião%')          AS cabecalho_v2,
       (a.corpo LIKE '%Duração: 30 minutos%'
         OR a.corpo LIKE '%Aula de 30 minutos%')                    AS formato_antigo_30min,
       (a.corpo LIKE '%Duração: 20 minutos, dentro do encontro de 60%'
         OR a.corpo LIKE '%Aula de 20 minutos, dentro do encontro de 60%') AS formato_novo_20min,
       (a.corpo LIKE '%folga para atrasos 5%')                      AS tem_folga,
       (a.corpo LIKE '%(4 min)%' AND a.corpo LIKE '%(10 min)%'
         AND a.corpo LIKE '%(8 min)%')                              AS secoes_4_10_8_5_3,
       (a.corpo LIKE '%(3 min)%' AND a.corpo LIKE '%(7 min)%'
         AND a.corpo LIKE '%(5 min)%' AND a.corpo LIKE '%(2 min)%') AS secoes_3_7_5_3_2
  FROM conteudo.artefato a
  JOIN app.tema t USING (tema_id)
 WHERE replace(t.codigo, '-', '') = 'T001'
   AND a.tipo IN ('aula', 'slides')
 ORDER BY a.tipo, a.versao;

-- (2) Trecho inicial do corpo de cada versao (primeiros 400 caracteres, quebras de linha viram espaco).
SELECT a.tipo,
       a.versao,
       a.status::text                                               AS status,
       left(replace(replace(a.corpo, E'\r', ' '), E'\n', ' '), 400) AS inicio_do_corpo
  FROM conteudo.artefato a
  JOIN app.tema t USING (tema_id)
 WHERE replace(t.codigo, '-', '') = 'T001'
   AND a.tipo IN ('aula', 'slides')
 ORDER BY a.tipo, a.versao;

-- (3) Afirmacoes por versao e por letra do codigo (A = artigo, D = livro-texto, H = historico, G = diretriz, P = protocolo).
SELECT a.tipo,
       a.versao,
       left(f.codigo, 1)                                            AS letra,
       count(*)                                                     AS afirmacoes
  FROM conteudo.artefato a
  JOIN app.tema t USING (tema_id)
  JOIN conteudo.afirmacao f ON f.artefato_id = a.artefato_id
 WHERE replace(t.codigo, '-', '') = 'T001'
   AND a.tipo IN ('aula', 'slides')
 GROUP BY a.tipo, a.versao, left(f.codigo, 1)
 ORDER BY a.tipo, a.versao, letra;

ROLLBACK;
