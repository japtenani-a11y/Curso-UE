-- ARQUIVO GERADO por 110_regenerar_parametros_v1.0.sh a partir de parametros.yaml. Não edite à mão.
-- NÃO EXECUTADO pelo Claude. O José roda depois do backup.
--
-- O que faz: acerta, na tabela app.config_curso, os três valores que vêm de parametros.yaml:
--   duracao_aula_min     = 60   (bancos já criados guardam 90; com 60 min a presença mínima de 50% passa de 45 para 30 minutos)
--   horas_por_tema       = 4
--   presenca_minima_pct  = 50
-- Só muda valores que já existem: cada comando de atualização deve afetar 1 linha (confira a contagem mostrada).
-- Não mexe em estruturas, não apaga linhas e não toca no link do Meet.
-- Antes de rodar: faça o backup do banco e leia o primeiro SELECT. Para só ensaiar, troque COMMIT por ROLLBACK.

BEGIN;

SELECT chave, valor FROM app.config_curso WHERE chave IN ('duracao_aula_min', 'horas_por_tema', 'presenca_minima_pct') ORDER BY chave;

UPDATE app.config_curso SET valor = '60' WHERE chave = 'duracao_aula_min';
UPDATE app.config_curso SET valor = '4' WHERE chave = 'horas_por_tema';
UPDATE app.config_curso SET valor = '50' WHERE chave = 'presenca_minima_pct';

SELECT chave, valor FROM app.config_curso WHERE chave IN ('duracao_aula_min', 'horas_por_tema', 'presenca_minima_pct') ORDER BY chave;

COMMIT;
