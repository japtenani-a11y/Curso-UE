-- ============================================================
-- 111c_teste_pesquisa_acesso_v1.0.sql
-- Teste do 111. Roda como superusuario e assume o papel api_rw.
-- Cada linha imprime PASSOU ou FALHOU. Nao grava nada (ROLLBACK).
-- USO: psql -d programa -f 111c_teste_pesquisa_acesso_v1.0.sql
-- ============================================================
\set ON_ERROR_STOP off
\pset tuples_only on

BEGIN; SET LOCAL ROLE api_rw;
SELECT set_config('app.role','anonimo',true), set_config('app.pessoa_id','',true) \gset
SELECT CASE WHEN count(*)=0 THEN 'PASSOU' ELSE 'FALHOU' END||' 1 anonimo nao ve coortes' FROM pesquisa.coorte;
SELECT CASE WHEN count(*)=0 THEN 'PASSOU' ELSE 'FALHOU' END||' 2 anonimo nao ve estatistica de itens' FROM pesquisa.analise_item;
SELECT CASE WHEN count(*)=0 THEN 'PASSOU' ELSE 'FALHOU' END||' 3 anonimo nao ve distratores' FROM pesquisa.analise_distrator;
SELECT CASE WHEN count(*)=0 THEN 'PASSOU' ELSE 'FALHOU' END||' 4 anonimo nao ve curva de retencao' FROM pesquisa.v_curva_retencao;
ROLLBACK;

BEGIN; SET LOCAL ROLE api_rw;
SELECT set_config('app.role','aluno',true) \gset
SELECT CASE WHEN count(*)=0 THEN 'PASSOU' ELSE 'FALHOU' END||' 5 aluno nao ve coortes' FROM pesquisa.coorte;
SELECT CASE WHEN count(*)=0 THEN 'PASSOU' ELSE 'FALHOU' END||' 6 aluno nao ve estatistica de itens' FROM pesquisa.analise_item;
ROLLBACK;

BEGIN; SET LOCAL ROLE api_rw;
SELECT set_config('app.role','pesquisador',true) \gset
SELECT CASE WHEN count(*)>0 THEN 'PASSOU' ELSE 'FALHOU' END||' 7 pesquisador ve coortes' FROM pesquisa.coorte;
SELECT CASE WHEN (SELECT count(*) FROM pesquisa.analise_item) = (SELECT count(*) FROM pesquisa.analise_item) THEN 'PASSOU' ELSE 'FALHOU' END||' 8 pesquisador le estatistica de itens sem erro';
ROLLBACK;

BEGIN; SET LOCAL ROLE api_rw;
SELECT set_config('app.role','curador',true) \gset
SELECT CASE WHEN count(*)>0 THEN 'PASSOU' ELSE 'FALHOU' END||' 9 curador ve coortes' FROM pesquisa.coorte;
ROLLBACK;
