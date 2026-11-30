#!/usr/bin/env bash
# ============================================================
# 110_regenerar_parametros_v1.0.sh
# OBJETIVO: a partir de parametros.yaml (fonte unica dos parametros do curso CUT), mostrar quais arquivos derivados
#           seriam gerados e o que mudaria em cada um (com diff).
# NESTA RODADA SO EXISTE O MODO --simular, que e o padrao: escreve apenas numa pasta temporaria FORA do repositorio.
# NAO grava nada no repositorio, no banco de dados nem em servicos, e nao executa nenhum outro script do projeto.
# USO:
#   bash 110_regenerar_parametros_v1.0.sh               (igual a --simular)
#   bash 110_regenerar_parametros_v1.0.sh --simular
#   bash 110_regenerar_parametros_v1.0.sh --ajuda
# O modo --aplicar ainda nao existe (fica para a rodada B). A pasta temporaria nunca e apagada por este comando.
# Variavel opcional: CUT_PARAM_TMP = pasta ja existente (fora do repositorio) onde gravar a simulacao.
# ============================================================
set -u
AQUI="$(cd "$(dirname "$0")" && pwd -P)"
for a in "$@"; do
  case "$a" in
    --simular) ;;
    --aplicar) echo "O modo --aplicar ainda nao existe (fica para a rodada B). Nada foi feito."; exit 2 ;;
    --ajuda|-h) sed -n '2,15p' "$0"; exit 0 ;;
    *) echo "Opcao desconhecida: $a (use --simular ou --ajuda). Nada foi feito."; exit 2 ;;
  esac
done

PY=/usr/bin/python3
[ -x "$PY" ] || PY="$(command -v python3 || true)"
[ -n "$PY" ] || { echo "ERRO: python3 nao encontrado."; exit 2; }
[ -f "$AQUI/parametros.yaml" ] || { echo "ERRO: parametros.yaml nao esta em $AQUI."; exit 2; }
[ -f "$AQUI/ferramentas/parametros.py" ] || { echo "ERRO: ferramentas/parametros.py nao esta em $AQUI."; exit 2; }

# pasta temporaria: a informada em CUT_PARAM_TMP ou uma nova criada com mktemp -d
if [ -n "${CUT_PARAM_TMP:-}" ]; then
  TMP="$CUT_PARAM_TMP"
  [ -d "$TMP" ] || { echo "ERRO: CUT_PARAM_TMP nao e uma pasta existente: $TMP"; exit 2; }
else
  TMP="$(mktemp -d "${TMPDIR:-/tmp}/cut_param_sim_XXXXXX")" || { echo "ERRO: nao consegui criar a pasta temporaria."; exit 2; }
fi
TMP="$(cd "$TMP" && pwd -P)"
case "$TMP/" in
  "$AQUI"/*) echo "ERRO: a pasta temporaria fica dentro do repositorio ($TMP). Recusado; nada foi feito."; exit 2 ;;
esac

# foto do repositorio antes (git status) para provar, no fim, que nada mudou
ESTADO_ANTES="$(git -C "$AQUI" status --porcelain 2>/dev/null | sha256sum | cut -c1-16)"

# ambiente limpo: sem variaveis herdadas (nada de banco, senhas ou chaves) e HOME dentro da pasta temporaria
mkdir -p "$TMP/home"
LIMPO=(env -i HOME="$TMP/home" PATH=/usr/bin:/bin LANG=C.UTF-8)
PYTHON=("${LIMPO[@]}" "$PY" -B -I)

echo "=== 110_regenerar_parametros_v1.0.sh --simular ==="
echo "Repositorio: $AQUI"
echo "Pasta temporaria (unico lugar onde esta simulacao escreve): $TMP"
echo

"${PYTHON[@]}" "$AQUI/ferramentas/parametros.py" --gerar "$TMP/gerado" >/dev/null || { echo "ERRO: a geracao falhou (parametros.yaml invalido?)."; exit 1; }

echo "[1] Arquivos que seriam gerados a partir de parametros.yaml"
for f in parametros.env parametros.ts; do
  novo="$TMP/gerado/$f"; atual="$AQUI/$f"
  if [ ! -f "$atual" ]; then
    echo "  NOVO     $f ($(wc -l < "$novo") linhas; hoje nao existe no repositorio). Diff contra o vazio, primeiras 12 linhas:"
    diff -u /dev/null "$novo" | sed -n '3,14p' | sed 's/^/      /'
  elif cmp -s "$novo" "$atual"; then
    echo "  IGUAL    $f (nada mudaria)"
  else
    echo "  MUDARIA  $f. Diff (primeiras 60 linhas):"
    diff -u "$atual" "$novo" | sed -n '1,60p' | sed 's/^/      /'
  fi
done
echo "  Previsto na rodada B (nao gerado agora): parametros_banco.sql, marcas <!--param:chave--> nos documentos e copias em modelos/."
echo

echo "[2] Divergencias que o repositorio tem hoje em relacao a parametros.yaml (leitura; so as ativas)"
"${PYTHON[@]}" "$AQUI/ferramentas/parametros.py" --verificar > "$TMP/verificar.txt" 2> "$TMP/verificar.err"
CODIGO=$?
grep -E 'DIVERGE \[ATIVO\]' "$TMP/verificar.txt" | cut -c1-200 | sed 's/^/  /'
grep -E '^Diverg' "$TMP/verificar.txt" | sed 's/^/  /'
[ "$CODIGO" -le 1 ] || { echo "ERRO ao verificar (codigo $CODIGO):"; head -c 400 "$TMP/verificar.err"; exit 1; }
echo "  (relatorio completo, se quiser ler: $TMP/verificar.txt)"
echo

echo "[3] Conferencia final desta simulacao"
ESTADO_DEPOIS="$(git -C "$AQUI" status --porcelain 2>/dev/null | sha256sum | cut -c1-16)"
if [ "$ESTADO_ANTES" = "$ESTADO_DEPOIS" ]; then
  echo "  git status do repositorio: IGUAL antes e depois (nada foi gravado nele)."
else
  echo "  ATENCAO: o git status do repositorio mudou durante a simulacao. Isso nao deveria acontecer."; exit 3
fi
echo "  Banco de dados e servicos: este comando nao os usa."
echo "  A pasta temporaria acima nao foi apagada; remova-a quando quiser."
exit 0
