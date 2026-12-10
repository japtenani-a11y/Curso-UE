#!/usr/bin/env bash
# ============================================================
# importar_so_pecas_v1.0.sh
# OBJETIVO: gerar o SQL que grava, em RASCUNHO, so a aula e os slides de um tema (hoje, o T001), a partir de
#   conteudo/<TEMA>/pecas/aula.md e slides.md. NAO conecta ao banco e NAO roda psql: so escreve um arquivo .sql
#   FORA do repositorio e imprime o comando que voce roda.
# USO (dentro da pasta do repositorio, no WSL):
#   bash importar_so_pecas_v1.0.sh T001              gera a SIMULACAO (o SQL termina em ROLLBACK; nada fica gravado)
#   bash importar_so_pecas_v1.0.sh T001 --aplicar    gera o SQL que grava (termina em COMMIT)
#       --aplicar recusa se a arvore git estiver suja ou se o branch for main/master.
#   Pasta de saida: $CUT_SQL_SAIDA, ou ~/CUT_sql_gerados (criada se nao existir; nada e apagado nem sobrescrito).
# Veja o que o SQL faz no cabecalho de ferramentas/importar_so_pecas.py.
# ============================================================
set -uo pipefail
AQUI="$(cd "$(dirname "$0")" && pwd)"
TEMA="${1:?uso: bash importar_so_pecas_v1.0.sh T001 [--aplicar]}"
shift
EXTRA=()
for x in "$@"; do
  case "$x" in
    --aplicar) EXTRA+=("--aplicar") ;;
    *) echo "ERRO: opcao desconhecida $x (use so --aplicar)"; exit 1 ;;
  esac
done
SAIDA="${CUT_SQL_SAIDA:-$HOME/CUT_sql_gerados}"
exec python3 -I "$AQUI/ferramentas/importar_so_pecas.py" "$TEMA" "$SAIDA" "${EXTRA[@]+"${EXTRA[@]}"}"
