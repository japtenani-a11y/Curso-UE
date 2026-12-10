#!/usr/bin/env bash
# ============================================================
# 110_regenerar_parametros_v1.0.sh
# OBJETIVO: a partir de parametros.yaml (fonte unica dos parametros do curso CUT), gerar os arquivos derivados na raiz
#           do repositorio. Dois modos:
#   --simular (padrao)  gera numa pasta temporaria FORA do repositorio e mostra o que mudaria, com diff. Nao grava nada.
#   --aplicar           grava no repositorio SO os arquivos da lista fechada abaixo. Condicoes: arvore limpa (git status
#                       vazio) e branch diferente da main. Mostra a lista e o diff antes de gravar. Se nada mudaria,
#                       diz "nada a fazer". Qualquer outro caminho e recusado (codigo 2).
# LISTA FECHADA (sempre na raiz do repositorio): parametros.env, parametros.ts, parametros_banco.sql
#   parametros_banco.sql e so texto, para o responsavel rodar no banco depois do backup: este comando nunca o executa.
# Nunca escreve em programa-cut/, no banco de dados nem em servicos, e nao executa nenhum outro script do projeto.
# USO:
#   bash 110_regenerar_parametros_v1.0.sh [--simular]
#   bash 110_regenerar_parametros_v1.0.sh --aplicar [--so NOME ...]    (NOME precisa estar na lista fechada)
#   bash 110_regenerar_parametros_v1.0.sh --ajuda
# Variavel opcional: CUT_PARAM_TMP = pasta ja existente (fora do repositorio) onde gravar a simulacao.
# Codigos de saida: 0 ok ou nada a fazer; 1 erro ao gerar; 2 recusado (nada foi gravado); 3 estado inesperado.
# ============================================================
set -u
AQUI="$(cd "$(dirname "$0")" && pwd -P)"
ALVOS=(parametros.env parametros.ts parametros_banco.sql)   # LISTA FECHADA: so estes nomes, sempre na raiz do repositorio

MODO=""; SO=()
while [ $# -gt 0 ]; do
  case "$1" in
    --simular) [ "$MODO" = aplicar ] && { echo "RECUSADO: --simular e --aplicar juntos. Nada foi feito."; exit 2; }; MODO=simular ;;
    --aplicar) [ "$MODO" = simular ] && { echo "RECUSADO: --simular e --aplicar juntos. Nada foi feito."; exit 2; }; MODO=aplicar ;;
    --so) shift; [ $# -gt 0 ] || { echo "RECUSADO: --so precisa de um nome da lista fechada (${ALVOS[*]}). Nada foi feito."; exit 2; }; SO+=("$1") ;;
    --ajuda|-h) sed -n '3,/^# =====/p' "$0" | sed '$d'; exit 0 ;;
    *) echo "Opcao desconhecida: $1 (use --simular, --aplicar ou --ajuda). Nada foi feito."; exit 2 ;;
  esac
  shift
done
MODO="${MODO:-simular}"

# lista fechada: qualquer nome fora dela e recusado antes de qualquer outra coisa
SELECIONADOS=()
if [ "${#SO[@]}" -gt 0 ]; then
  for nome in "${SO[@]}"; do
    dentro=0
    for a in "${ALVOS[@]}"; do [ "$nome" = "$a" ] && dentro=1; done
    [ "$dentro" = 1 ] || { echo "RECUSADO: '$nome' nao esta na lista fechada (${ALVOS[*]}). Nada foi feito."; exit 2; }
    SELECIONADOS+=("$nome")
  done
else
  SELECIONADOS=("${ALVOS[@]}")
fi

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

ESTADO_ANTES="$(git -C "$AQUI" status --porcelain 2>/dev/null | sha256sum | cut -c1-16)"

# ambiente limpo: sem variaveis herdadas (nada de banco, senhas ou chaves) e HOME dentro da pasta temporaria
mkdir -p "$TMP/home"
LIMPO=(env -i HOME="$TMP/home" PATH=/usr/bin:/bin LANG=C.UTF-8)
PYTHON=("${LIMPO[@]}" "$PY" -B -I)

echo "=== 110_regenerar_parametros_v1.0.sh --$MODO ==="
echo "Repositorio: $AQUI"
echo "Pasta temporaria (onde a geracao e feita antes de qualquer gravacao): $TMP"
echo
"${PYTHON[@]}" "$AQUI/ferramentas/parametros.py" --gerar "$TMP/gerado" >/dev/null || { echo "ERRO: a geracao falhou (parametros.yaml invalido?)."; exit 1; }

echo "[1] Arquivos da lista fechada (${ALVOS[*]})"
PENDENTES=()
for f in "${SELECIONADOS[@]}"; do
  novo="$TMP/gerado/$f"; atual="$AQUI/$f"
  [ -f "$novo" ] || { echo "  ERRO: o gerador nao produziu $f."; exit 1; }
  if [ ! -f "$atual" ]; then
    echo "  NOVO     $f ($(wc -l < "$novo") linhas; hoje nao existe no repositorio)"; PENDENTES+=("$f")
  elif cmp -s "$novo" "$atual"; then
    echo "  IGUAL    $f (nada mudaria)"
  else
    echo "  MUDARIA  $f"; PENDENTES+=("$f")
  fi
done
echo

mostrar_diff() {   # $1 = limite de linhas por arquivo
  for f in "${PENDENTES[@]}"; do
    novo="$TMP/gerado/$f"; atual="$AQUI/$f"
    echo "  --- diff de $f (primeiras $1 linhas)"
    if [ -f "$atual" ]; then diff -u "$atual" "$novo" | sed -n "1,$1p" | sed 's/^/      /'
    else diff -u /dev/null "$novo" | sed -n "3,$(( $1 + 2 ))p" | sed 's/^/      /'; fi
  done
}

if [ "$MODO" = aplicar ]; then
  if [ "${#PENDENTES[@]}" -eq 0 ]; then
    echo "NADA A FAZER: todos os arquivos da lista ja estao iguais ao que o parametros.yaml gera. Nada foi gravado."
    exit 0
  fi
  if [ -n "$(git -C "$AQUI" status --porcelain 2>/dev/null)" ]; then
    echo "RECUSADO: a arvore do repositorio tem alteracoes (git status nao esta vazio). Faca o commit antes. Nada foi gravado."
    exit 2
  fi
  RAMO="$(git -C "$AQUI" symbolic-ref --short -q HEAD || true)"
  case "$RAMO" in
    ""|main|master) echo "RECUSADO: estou na branch '${RAMO:-(sem nome)}'. Use outra branch; na main nao se grava. Nada foi gravado."; exit 2 ;;
  esac
  echo "[2] O que sera gravado (branch '$RAMO', arvore limpa)"
  mostrar_diff 150
  echo
  echo "[3] Gravando"
  for f in "${PENDENTES[@]}"; do
    cp "$TMP/gerado/$f" "$AQUI/$f" || { echo "  ERRO ao gravar $f"; exit 1; }
    cmp -s "$TMP/gerado/$f" "$AQUI/$f" || { echo "  ERRO: $f gravado nao confere com o gerado"; exit 1; }
    echo "  GRAVADO  $f"
  done
  OUTROS="$(git -C "$AQUI" status --porcelain --untracked-files=all 2>/dev/null | sed 's/^...//' | grep -vxFf <(printf '%s\n' "${PENDENTES[@]}") || true)"
  if [ -n "$OUTROS" ]; then echo "ATENCAO: outros arquivos aparecem alterados no git status:"; echo "$OUTROS"; exit 3; fi
  echo
  echo "[4] Conferencia: so os arquivos gravados aparecem no git status:"
  git -C "$AQUI" status --porcelain --untracked-files=all | sed 's/^/  /'
  echo "Revise com git diff e faca o commit. Nada foi enviado a lugar nenhum; banco e servicos nao foram usados."
  exit 0
fi

# --- modo simular
echo "[2] Diff do que mudaria (so a simulacao: nada foi gravado no repositorio)"
if [ "${#PENDENTES[@]}" -gt 0 ]; then mostrar_diff 14; else echo "  (nenhuma diferenca)"; fi
echo "  Previsto na rodada C (ainda nao feito): copias do parametros.ts em modelos/."
echo

echo "[3] Divergencias que o repositorio tem hoje em relacao a parametros.yaml (leitura; so as ativas)"
"${PYTHON[@]}" "$AQUI/ferramentas/parametros.py" --verificar > "$TMP/verificar.txt" 2> "$TMP/verificar.err"
CODIGO=$?
grep -E 'DIVERGE \[ATIVO\]' "$TMP/verificar.txt" | cut -c1-200 | sed 's/^/  /'
grep -E '^Diverg' "$TMP/verificar.txt" | sed 's/^/  /'
[ "$CODIGO" -le 1 ] || { echo "ERRO ao verificar (codigo $CODIGO):"; head -c 400 "$TMP/verificar.err"; exit 1; }
echo "  (relatorio completo, se quiser ler: $TMP/verificar.txt)"
echo

echo "[4] Conferencia final desta simulacao"
ESTADO_DEPOIS="$(git -C "$AQUI" status --porcelain 2>/dev/null | sha256sum | cut -c1-16)"
if [ "$ESTADO_ANTES" = "$ESTADO_DEPOIS" ]; then
  echo "  git status do repositorio: IGUAL antes e depois (nada foi gravado nele)."
else
  echo "  ATENCAO: o git status do repositorio mudou durante a simulacao. Isso nao deveria acontecer."; exit 3
fi
echo "  Banco de dados e servicos: este comando nao os usa."
echo "  A pasta temporaria acima nao foi apagada; remova-a quando quiser."
exit 0
