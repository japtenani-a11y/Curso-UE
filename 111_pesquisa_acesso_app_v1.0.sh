#!/usr/bin/env bash
# ============================================================
# 111_pesquisa_acesso_app_v1.0.sh
# CUT - Curso de Cirurgia Geral, Urgencia e Trauma
# Versao 1.0 / 01-12-2026
#
# OBJETIVO: a area de pesquisa so abre para admin, curador,
# data_steward e pesquisador (o mesmo grupo do /painel).
#   - API: routes/pesquisa.ts passa a exigir o papel em todas as rotas.
#   - PWA: a rota /pesquisa/* passa a exigir o mesmo papel.
# Complementa o 111_pesquisa_acesso_v1.0.sql (regra no banco).
#
# USO: bash 111_pesquisa_acesso_app_v1.0.sh ./programa-cut
# Pode rodar de novo sem estragar nada.
# ============================================================
set -euo pipefail

RAIZ="${1:-./programa-cut}"
API="$RAIZ/api/src"; PWA="$RAIZ/pwa/src"
[ -f "$API/routes/pesquisa.ts" ] || { echo "ERRO: $API/routes/pesquisa.ts nao existe."; exit 1; }
[ -f "$PWA/App.tsx" ] || { echo "ERRO: $PWA/App.tsx nao existe."; exit 1; }

python3 - "$API/routes/pesquisa.ts" "$PWA/App.tsx" <<'PY'
import sys
api, app = sys.argv[1], sys.argv[2]

s = open(api).read()
if "requireRole" in s:
    print("pesquisa.ts ja exige papel (nada a fazer)")
else:
    a1 = "import { withMaestro } from '../db/transaction.js';\n"
    a2 = "export const pesquisaRouter = Router();\n"
    if a1 not in s or a2 not in s: sys.exit("ERRO: pesquisa.ts mudou; nao achei as linhas esperadas")
    s = s.replace(a1, a1 + "import { requireRole } from '../middleware/role.js';\n")
    s = s.replace(a2, a2 + "\n// So a equipe de pesquisa e coordenacao (mesmo grupo do /painel).\n"
                  "pesquisaRouter.use(requireRole(['admin', 'curador', 'data_steward', 'pesquisador']));\n")
    open(api, "w").write(s); print("alterado: api/src/routes/pesquisa.ts (exige papel)")

s = open(app).read()
antigo = """<Route path="/pesquisa/*" element={<Layout proteger={false}><PesquisaHome /></Layout>} />"""
novo = """<Route path="/pesquisa/*" element={<Layout papeis={[...REVISORES, 'pesquisador']} proteger={false}><PesquisaHome /></Layout>} />"""
if novo in s:
    print("App.tsx ja protege /pesquisa (nada a fazer)")
elif antigo in s:
    if "REVISORES" not in s: sys.exit("ERRO: App.tsx sem REVISORES importado")
    open(app, "w").write(s.replace(antigo, novo)); print("alterado: pwa/src/App.tsx (/pesquisa exige papel)")
else:
    sys.exit("ERRO: nao achei a rota /pesquisa/* esperada no App.tsx")
PY

echo "=== PESQUISA PROTEGIDA (API e PWA) ==="
echo "Banco: rode tambem  psql -d programa -f 111_pesquisa_acesso_v1.0.sql"
