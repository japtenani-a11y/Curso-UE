-- 65_arvore_temas_v1.0.sql
-- Arvore de temas mae/filho: um tema filho so e liberado quando TODOS os seus temas mae estao concluidos
-- (concluido = pos-teste D0 enviado). Um filho pode ter varias maes e uma mae pode liberar varios filhos.
-- Temas sem mae e sem filho sao "orfaos" (avulsos): nunca ficam bloqueados.
-- Nos temas principais, as maes sempre vem antes no calendario. Nos opcionais, o aluno so agenda o D0
-- depois de concluir as maes.
-- Pre-requisito: 53, 54, 60. Pode ser rodado mais de uma vez (as relacoes sao recarregadas).
\set ON_ERROR_STOP on
BEGIN;

CREATE TABLE IF NOT EXISTS app.tema_requisito (
  tema_id      BIGINT NOT NULL REFERENCES app.tema(tema_id) ON DELETE CASCADE,
  requisito_id BIGINT NOT NULL REFERENCES app.tema(tema_id) ON DELETE CASCADE,
  PRIMARY KEY (tema_id, requisito_id),
  CHECK (tema_id <> requisito_id));
GRANT SELECT ON app.tema_requisito TO api_rw;

-- filho <- maes (codigos sem hifen)
CREATE TEMP TABLE req (filho TEXT, maes TEXT) ON COMMIT DROP;
INSERT INTO req VALUES
-- renumerada em 19/11/2026 (codigos novos, T001 a T150)
('T002','T001'), ('T003','T001'), ('T004','T001'), ('T005','T004'), ('T007','T005'), ('T008','T001'),
('T009','T005'), ('T010','T009'), ('T011','T009'), ('T012','T010 T011'), ('T013','T001'), ('T014','T013'),
('T015','T001'), ('T016','T015'), ('T017','T015 T003'), ('T018','T016'), ('T019','T020'), ('T020','T003 T004'),
('T021','T020'), ('T022','T044'), ('T023','T003 T004'), ('T024','T023 T009'), ('T025','T023'), ('T026','T003'),
('T027','T026 T023'), ('T028','T023 T009'), ('T029','T023'), ('T030','T002 T004'), ('T031','T025'), ('T033','T002'),
('T035','T066'), ('T036','T035 T028'), ('T037','T038'), ('T038','T004'), ('T039','T038'), ('T040','T002'),
('T041','T001'), ('T042','T040'), ('T043','T002'), ('T044','T002 T004'), ('T045','T002 T066'), ('T048','T047 T066'),
('T049','T047'), ('T050','T052'), ('T053','T051'), ('T054','T053'), ('T056','T023'), ('T057','T004'),
('T058','T057'), ('T059','T057'), ('T060','T057 T114'), ('T062','T067'), ('T063','T066'), ('T064','T051 T059'),
('T065','T066 T059'), ('T066','T052'), ('T067','T066'), ('T068','T066 T011'), ('T069','T066'), ('T070','T031'),
('T071','T013'), ('T072','T071'), ('T073','T004'), ('T074','T073'), ('T076','T001'), ('T077','T076 T002'),
('T078','T076'), ('T079','T023'), ('T080','T023 T089'), ('T085','T040'), ('T086','T001'), ('T088','T040 T005'),
('T089','T038 T005'), ('T090','T114'), ('T091','T053'), ('T092','T043'), ('T093','T077'), ('T094','T088 T089 T028 T019'),
('T095','T003'), ('T096','T003'), ('T097','T015 T002'), ('T098','T097'), ('T099','T097'), ('T101','T113'),
('T102','T100'), ('T103','T001'), ('T104','T130'), ('T105','T100'), ('T107','T106'), ('T108','T106'),
('T109','T106'), ('T110','T106 T058'), ('T112','T111'), ('T113','T066'), ('T114','T005'), ('T115','T046 T047'),
('T116','T004'), ('T117','T004'), ('T118','T046'), ('T119','T004 T115'), ('T120','T046 T108'), ('T121','T023 T108'),
('T122','T057'), ('T123','T059'), ('T124','T122 T123'), ('T125','T022 T122'), ('T126','T051'), ('T127','T128'),
('T128','T046 T047'), ('T129','T001'), ('T130','T100'), ('T131','T130'), ('T132','T129'), ('T133','T130 T129'),
('T134','T130'), ('T136','T135'), ('T137','T136'), ('T138','T137'), ('T139','T138'), ('T140','T139'),
('T141','T136'), ('T144','T142'), ('T145','T143 T144'), ('T146','T143 T097'), ('T147','T143'), ('T148','T144'),
('T149','T132'), ('T150','T149')
;
-- 19/11/2026, revisao dos 39 temas: T044 <- T002 T004 (antes T030) e T069 <- T066 (antes T068).
-- 03/12/2026, T080 entra no nucleo: T080 <- T023 T089 (antes T079, que nao e principal).
-- Enxugada em 19/11/2026 (aprovada pela coordenacao): 29 mudancas, 161 relacoes, cadeia maxima 6;
--  ver docs/arvore_dependencias_proposta_2026-11-19.md. Avulsos (sem mae nem filho): T006, T032, T034, T055, T061, T075, T081, T082, T083, T084, T087.
-- Revisao da coordenacao em 15/11/2026: 150 temas confirmados; sugestoes S1-S5 aplicadas (169 relacoes):
--  S1 tiradas 16 ligacoes redundantes; S2 T074 sem T139 (T041 ja vem por T043); S3 T035 com T002 no lugar de T034;
--  S4 T049 com T050 no lugar de T051; S5 T058 passa a depender de T053.

DELETE FROM app.tema_requisito;
INSERT INTO app.tema_requisito (tema_id, requisito_id)
SELECT f.tema_id, m.tema_id
  FROM req r CROSS JOIN LATERAL regexp_split_to_table(r.maes, ' ') AS mae(cod)
  JOIN app.tema f ON replace(f.codigo,'-','') = r.filho
  JOIN app.tema m ON replace(m.codigo,'-','') = mae.cod
ON CONFLICT DO NOTHING;

-- Conferencias: todas as relacoes carregadas, sem ciclo, e mae de tema principal e sempre principal e anterior no calendario.
DO $$
DECLARE n_esperado INT; n INT; v TEXT;
BEGIN
  SELECT count(*) INTO n_esperado FROM req r CROSS JOIN LATERAL regexp_split_to_table(r.maes, ' ');
  SELECT count(*) INTO n FROM app.tema_requisito;
  IF n <> n_esperado THEN RAISE EXCEPTION 'relacoes carregadas % de %: algum codigo nao existe', n, n_esperado; END IF;
  WITH RECURSIVE anc(tema_id, req_id, caminho) AS (
    SELECT tema_id, requisito_id, ARRAY[tema_id, requisito_id] FROM app.tema_requisito
    UNION ALL
    SELECT a.tema_id, r.requisito_id, a.caminho || r.requisito_id FROM anc a JOIN app.tema_requisito r ON r.tema_id = a.req_id
     WHERE NOT r.requisito_id = ANY (a.caminho[2:]) AND array_length(a.caminho, 1) < 40)
  SELECT string_agg(DISTINCT t.codigo, ', ') INTO v FROM anc JOIN app.tema t ON t.tema_id = anc.tema_id WHERE anc.tema_id = anc.req_id;
  IF v IS NOT NULL THEN RAISE EXCEPTION 'ciclo na arvore de temas: %', v; END IF;
  SELECT string_agg(f.codigo || '<-' || m.codigo, ', ') INTO v
    FROM app.tema_requisito r JOIN app.tema f ON f.tema_id = r.tema_id JOIN app.tema m ON m.tema_id = r.requisito_id
   WHERE f.papel_curricular = 'nuclear' AND (m.papel_curricular <> 'nuclear' OR m.ordem_principal >= f.ordem_principal);
  IF v IS NOT NULL THEN RAISE EXCEPTION 'tema principal com mae fora de ordem: %', v; END IF;
END $$;

-- Tema concluido pela pessoa (pos-teste D0 enviado).
CREATE OR REPLACE FUNCTION app.tema_concluido(p_pessoa BIGINT, p_tema BIGINT) RETURNS BOOLEAN
LANGUAGE sql STABLE AS $$ SELECT app.teste_submetido(p_pessoa, p_tema, 3::smallint) $$;

-- Maes que ainda faltam para a pessoa.
CREATE OR REPLACE FUNCTION app.maes_pendentes(p_pessoa BIGINT, p_tema BIGINT) RETURNS TEXT[]
LANGUAGE sql STABLE AS $$
  SELECT coalesce(array_agg(t.codigo ORDER BY t.codigo), '{}') FROM app.tema_requisito r JOIN app.tema t ON t.tema_id = r.requisito_id
   WHERE r.tema_id = p_tema AND NOT app.tema_concluido(p_pessoa, r.requisito_id) $$;

-- Etapa 0 = bloqueado pela arvore (as demais regras sao as do 60).
CREATE OR REPLACE FUNCTION app.etapa_liberada(p_pessoa BIGINT, p_tema BIGINT) RETURNS INT
LANGUAGE sql STABLE AS $$
  SELECT CASE
    WHEN NOT app.teste_submetido(p_pessoa, p_tema, 1::smallint)
         AND EXISTS (SELECT 1 FROM app.tema_requisito r WHERE r.tema_id = p_tema AND NOT app.tema_concluido(p_pessoa, r.requisito_id)) THEN 0
    WHEN NOT app.teste_submetido(p_pessoa, p_tema, 1::smallint) THEN 1
    WHEN coalesce(now() < app.d0_da_pessoa(p_pessoa, p_tema), true) THEN 2
    WHEN NOT app.teste_submetido(p_pessoa, p_tema, 3::smallint) THEN 3
    ELSE 4 END $$;
-- teste_liberado (38): teste 1 precisa de etapa >= 1.
CREATE OR REPLACE FUNCTION app.teste_liberado(p_pessoa BIGINT, p_tema BIGINT, p_teste SMALLINT) RETURNS BOOLEAN
LANGUAGE sql STABLE AS $$
  SELECT app.etapa_liberada(p_pessoa, p_tema) >= CASE WHEN p_teste <= 3 THEN p_teste ELSE 4 END $$;
GRANT EXECUTE ON FUNCTION app.tema_concluido(BIGINT, BIGINT), app.maes_pendentes(BIGINT, BIGINT) TO api_rw;

-- Opcional so pode ser agendado com as maes concluidas.
CREATE OR REPLACE FUNCTION app.fn_bloquear_agendamento() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.pessoa_id IS NOT NULL AND NEW.teste_num = 1 AND cardinality(app.maes_pendentes(NEW.pessoa_id, NEW.tema_id)) > 0 THEN
    RAISE EXCEPTION 'tema_bloqueado:%', array_to_string(app.maes_pendentes(NEW.pessoa_id, NEW.tema_id), ',');
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS tg_bloquear_agendamento ON app.onda_instancia;
CREATE TRIGGER tg_bloquear_agendamento BEFORE INSERT ON app.onda_instancia FOR EACH ROW EXECUTE FUNCTION app.fn_bloquear_agendamento();

-- Arvore inteira para a pessoa logada: nos (com situacao) e arestas.
CREATE OR REPLACE FUNCTION app.arvore_temas() RETURNS JSONB
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, app, conteudo AS $$
  WITH RECURSIVE p AS (SELECT app.pessoa_atual() AS id),
  prof(tema_id, nivel) AS (
    SELECT t.tema_id, 0 FROM app.tema t WHERE NOT EXISTS (SELECT 1 FROM app.tema_requisito r WHERE r.tema_id = t.tema_id)
    UNION ALL
    SELECT r.tema_id, prof.nivel + 1 FROM prof JOIN app.tema_requisito r ON r.requisito_id = prof.tema_id WHERE prof.nivel < 30),
  niv AS (SELECT tema_id, max(nivel) AS nivel FROM prof GROUP BY tema_id),
  anc(tema_id, req_id) AS (
    SELECT tema_id, requisito_id FROM app.tema_requisito
    UNION
    SELECT anc.tema_id, r.requisito_id FROM anc JOIN app.tema_requisito r ON r.tema_id = anc.req_id),
  -- abre_apos: a aula (ordem) do ultimo tema principal de que o tema depende, direta ou indiretamente.
  abre AS (SELECT anc.tema_id, max(m.ordem_principal) AS aula FROM anc JOIN app.tema m ON m.tema_id = anc.req_id
            WHERE m.papel_curricular = 'nuclear' GROUP BY anc.tema_id)
  SELECT jsonb_build_object(
    'nos', (SELECT jsonb_agg(jsonb_build_object(
        'codigo', t.codigo, 'titulo', t.titulo, 'modulo', t.modulo, 'papel', t.papel_curricular, 'nivel', n.nivel,
        'ordem', t.ordem_principal, 'grau', t.dificuldade, 'abre_apos', (SELECT ab.aula FROM abre ab WHERE ab.tema_id = t.tema_id),
        'orfao', NOT EXISTS (SELECT 1 FROM app.tema_requisito r WHERE r.tema_id = t.tema_id OR r.requisito_id = t.tema_id),
        'concluido', app.tema_concluido(p.id, t.tema_id),
        'iniciado', app.teste_submetido(p.id, t.tema_id, 1::smallint),
        'faltam', app.maes_pendentes(p.id, t.tema_id),
        'publicado', EXISTS (SELECT 1 FROM conteudo.artefato a WHERE a.tema_id = t.tema_id AND a.status = 'publicado')) ORDER BY n.nivel, t.modulo, t.codigo)
      FROM app.tema t JOIN niv n ON n.tema_id = t.tema_id, p),
    'arestas', (SELECT jsonb_agg(jsonb_build_object('de', m.codigo, 'para', f.codigo))
      FROM app.tema_requisito r JOIN app.tema f ON f.tema_id = r.tema_id JOIN app.tema m ON m.tema_id = r.requisito_id))
  WHERE app.pessoa_atual() IS NOT NULL $$;
REVOKE EXECUTE ON FUNCTION app.arvore_temas() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.arvore_temas() TO api_rw;

-- Catalogo (54) e jornada (60) passam a informar o bloqueio.
DROP FUNCTION IF EXISTS app.catalogo_temas();
CREATE FUNCTION app.catalogo_temas()
RETURNS TABLE (codigo TEXT, titulo TEXT, modulo TEXT, dificuldade SMALLINT, papel TEXT, ordem SMALLINT,
               data_d0 TIMESTAMPTZ, d0_proprio BOOLEAN, etapa INT, testes_feitos INT, tem_conteudo BOOLEAN, faltam TEXT[], orfao BOOLEAN)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, app AS $$
  SELECT t.codigo, t.titulo, t.modulo, t.dificuldade, t.papel_curricular, t.ordem_principal,
         coalesce((SELECT o.data_abertura FROM app.onda_instancia o
                    WHERE o.tema_id = t.tema_id AND o.teste_num = 3 AND o.pessoa_id = app.pessoa_atual()),
                  (SELECT a.data_hora FROM app.agenda_aula a WHERE a.tema_id = t.tema_id),
                  (SELECT o.data_abertura FROM app.onda_instancia o
                    WHERE o.tema_id = t.tema_id AND o.teste_num = 3 AND o.pessoa_id IS NULL)),
         EXISTS (SELECT 1 FROM app.onda_instancia o WHERE o.tema_id = t.tema_id AND o.pessoa_id = app.pessoa_atual()),
         app.etapa_liberada(app.pessoa_atual(), t.tema_id),
         (SELECT count(*)::int FROM app.tentativa tt JOIN app.onda_instancia o USING (onda_id)
           WHERE o.tema_id = t.tema_id AND tt.pessoa_id = app.pessoa_atual() AND tt.submetida_em IS NOT NULL),
         EXISTS (SELECT 1 FROM conteudo.artefato a WHERE a.tema_id = t.tema_id AND a.status = 'publicado'),
         app.maes_pendentes(app.pessoa_atual(), t.tema_id),
         NOT EXISTS (SELECT 1 FROM app.tema_requisito r WHERE r.tema_id = t.tema_id OR r.requisito_id = t.tema_id)
    FROM app.tema t
   WHERE app.pessoa_atual() IS NOT NULL
   ORDER BY (t.papel_curricular <> 'nuclear'), t.ordem_principal, t.dificuldade, t.codigo $$;
REVOKE EXECUTE ON FUNCTION app.catalogo_temas() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.catalogo_temas() TO api_rw;

-- jornada_tema: acrescenta maes, filhos e o que falta.
CREATE OR REPLACE FUNCTION app.relacoes_tema(p_codigo TEXT) RETURNS JSONB
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, app AS $$
  WITH t AS (SELECT tema_id FROM app.tema WHERE upper(replace(codigo,'-','')) = upper(replace(p_codigo,'-','')))
  SELECT jsonb_build_object(
    'maes', coalesce((SELECT jsonb_agg(jsonb_build_object('codigo', m.codigo, 'titulo', m.titulo,
                          'concluido', app.tema_concluido(app.pessoa_atual(), m.tema_id)) ORDER BY m.codigo)
                      FROM app.tema_requisito r JOIN app.tema m ON m.tema_id = r.requisito_id, t WHERE r.tema_id = t.tema_id), '[]'),
    'filhos', coalesce((SELECT jsonb_agg(jsonb_build_object('codigo', f.codigo, 'titulo', f.titulo) ORDER BY f.codigo)
                      FROM app.tema_requisito r JOIN app.tema f ON f.tema_id = r.tema_id, t WHERE r.requisito_id = t.tema_id), '[]'))
  WHERE app.pessoa_atual() IS NOT NULL $$;
REVOKE EXECUTE ON FUNCTION app.relacoes_tema(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.relacoes_tema(TEXT) TO api_rw;

COMMIT;
\echo 'arvore de temas mae/filho: pronta'
