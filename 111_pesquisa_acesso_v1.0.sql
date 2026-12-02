-- ============================================================
-- 111_pesquisa_acesso_v1.0.sql
-- CUT - Curso de Cirurgia Geral, Urgencia e Trauma
-- Versao 1.0 / 01-12-2026
--
-- OBJETIVO: fechar a leitura anonima do esquema pesquisa.
-- Antes: pesquisa.coorte, analise, analise_item e analise_distrator nao
-- tinham RLS, e a visao v_curva_retencao rodava com o dono (postgres),
-- passando por cima da RLS de participante e resposta_participante.
-- Um anonimo via api_rw lia coortes, curva de retencao e estatistica
-- de itens (com o enunciado das questoes, pela rota /pesquisa/ondas).
-- O papel de leitura analitica metabase_ro continua lendo tudo, como antes.
--
-- Depois: so admin, curador, data_steward e pesquisador leem (o mesmo
-- conjunto que ja acessa o /painel). A escrita nao muda.
-- Pode rodar de novo sem erro.
-- USO: psql -d programa -v ON_ERROR_STOP=1 -f 111_pesquisa_acesso_v1.0.sql
-- ============================================================

BEGIN;
SET LOCAL client_min_messages = warning;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['coorte','analise','analise_item','analise_distrator'] LOOP
    EXECUTE format('ALTER TABLE pesquisa.%I ENABLE ROW LEVEL SECURITY', t);

    EXECUTE format('DROP POLICY IF EXISTS pol_%s_leitura ON pesquisa.%I', t, t);
    EXECUTE format($p$CREATE POLICY pol_%s_leitura ON pesquisa.%I FOR SELECT
                      USING (app.role_atual() IN ('admin','curador','data_steward','pesquisador')
                             OR current_user = 'metabase_ro')$p$, t, t);

    -- escrita igual a antes (sem restricao de linha); quem escreve continua escrevendo
    EXECUTE format('DROP POLICY IF EXISTS pol_%s_insercao ON pesquisa.%I', t, t);
    EXECUTE format('CREATE POLICY pol_%s_insercao ON pesquisa.%I FOR INSERT WITH CHECK (true)', t, t);
    EXECUTE format('DROP POLICY IF EXISTS pol_%s_alteracao ON pesquisa.%I', t, t);
    EXECUTE format('CREATE POLICY pol_%s_alteracao ON pesquisa.%I FOR UPDATE USING (true) WITH CHECK (true)', t, t);
    EXECUTE format('DROP POLICY IF EXISTS pol_%s_exclusao ON pesquisa.%I', t, t);
    EXECUTE format('CREATE POLICY pol_%s_exclusao ON pesquisa.%I FOR DELETE USING (true)', t, t);
  END LOOP;
END $$;

-- A visao passa a respeitar a RLS de quem consulta (PostgreSQL 15+).
ALTER VIEW pesquisa.v_curva_retencao SET (security_invoker = true);

COMMIT;
