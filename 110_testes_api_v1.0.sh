#!/usr/bin/env bash
# ============================================================
# 110_testes_api_v1.0.sh
# CUT - Curso de Cirurgia Geral, Urgencia e Trauma
# Versao 1.0 / 01-12-2026
#
# OBJETIVO: dar a API uma rede de testes que roda SEM banco e SEM
# servidor ligado (supertest chama o app direto na memoria).
#   1) main.ts: exporta o app e so liga o servidor fora dos testes.
#      Nenhuma outra linha muda (os scripts 32-96 continuam achando
#      as linhas que editam).
#   2) cria test/unit/erro.test.ts, role.test.ts e app.test.ts.
#      Os testes de app.test.ts fotografam o comportamento atual:
#      cabecalhos de seguranca, CORS, rotas protegidas sem sessao,
#      limite de requisicoes e saude sem banco.
#
# USO: bash 110_testes_api_v1.0.sh ./programa-cut
#      cd programa-cut/api && npm test
#
# PRE-REQUISITO: todos os scripts anteriores (roda por ultimo).
# Pode rodar de novo sem estragar nada.
# ============================================================
set -euo pipefail

RAIZ="${1:-./programa-cut}"
API="$RAIZ/api"
[ -f "$API/src/main.ts" ] || { echo "ERRO: $API/src/main.ts nao existe."; exit 1; }

echo "=== TESTES DA API v1.0 ==="

# ---------- 1) main.ts: exportar o app ----------
python3 - "$API/src/main.ts" <<'PY'
import sys
p = sys.argv[1]; s = open(p).read()
antigo = """const porta = Number(process.env.PORT ?? 3000);
app.listen(porta, () => {
  logger.info({ porta }, 'Server listening');
});"""
novo = """export { app };

// Nos testes (Vitest) o app e usado direto, sem ligar o servidor.
if (process.env.VITEST !== 'true') {
  const porta = Number(process.env.PORT ?? 3000);
  app.listen(porta, () => {
    logger.info({ porta }, 'Server listening');
  });
}"""
if "export { app };" in s:
    print("main.ts ja exporta o app (nada a fazer)")
elif antigo in s:
    open(p, "w").write(s.replace(antigo, novo)); print("alterado: api/src/main.ts (export do app)")
else:
    sys.exit("ERRO: nao achei o bloco app.listen esperado no main.ts")
PY

mkdir -p "$API/test/unit"

# ---------- 2) testes ----------
cat > "$API/test/unit/erro.test.ts" <<'EOF'
import { describe, it, expect } from 'vitest';
import { erroHandler } from '../../src/middleware/erro.js';

function mockRes() {
  return {
    statusCode: 0,
    body: null as unknown,
    status(c: number) { this.statusCode = c; return this; },
    json(b: unknown) { this.body = b; return this; },
  };
}
const chamar = (err: unknown) => {
  const res = mockRes();
  erroHandler(err, {} as never, res as never, (() => {}) as never);
  return res;
};

describe('erroHandler: traduz erros do banco em respostas', () => {
  it('23505 (duplicado) vira 409', () => expect(chamar({ code: '23505', message: 'x' }).statusCode).toBe(409));
  it('23503 (referencia) vira 422', () => expect(chamar({ code: '23503', message: 'x' }).statusCode).toBe(422));
  it('23514 formato_invalido vira 422 com o detalhe limpo', () => {
    const r = chamar({ code: '23514', message: 'formato_invalido: email' });
    expect(r.statusCode).toBe(422);
    expect(r.body).toEqual({ erro: 'formato_invalido', detalhe: 'email' });
  });
  it('23514 (regra) vira 422', () => expect(chamar({ code: '23514', message: 'x' }).statusCode).toBe(422));
  it('42501 (sem permissao no banco) vira 403', () => expect(chamar({ code: '42501', message: 'x' }).statusCode).toBe(403));
  it('erro desconhecido vira 500 sem vazar a mensagem', () => {
    const r = chamar(new Error('segredo interno'));
    expect(r.statusCode).toBe(500);
    expect(r.body).toEqual({ erro: 'interno' });
  });
});
EOF

cat > "$API/test/unit/role.test.ts" <<'EOF'
import { describe, it, expect } from 'vitest';
import { requireRole } from '../../src/middleware/role.js';

function rodar(papel?: string) {
  const res = { statusCode: 0, status(c: number) { this.statusCode = c; return this; }, json() { return this; } };
  let passou = false;
  requireRole(['curador'])({ papel } as never, res as never, (() => { passou = true; }) as never);
  return { passou, status: res.statusCode };
}

describe('requireRole: so deixa passar o papel autorizado', () => {
  it('papel autorizado passa', () => expect(rodar('curador').passou).toBe(true));
  it('outro papel recebe 403', () => expect(rodar('aluno')).toEqual({ passou: false, status: 403 }));
  it('sem papel recebe 403', () => expect(rodar(undefined)).toEqual({ passou: false, status: 403 }));
});
EOF

cat > "$API/test/unit/app.test.ts" <<'EOF'
// Testes de caracterizacao: fotografam o comportamento atual da API,
// sem banco (DATABASE_URL aponta para uma porta fechada) e sem servidor.
import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';

let app: Express;

beforeAll(async () => {
  process.env.DATABASE_URL = 'postgresql://api_rw:x@127.0.0.1:1/inexistente';
  process.env.CORS_ORIGINS = 'http://localhost:5173';
  process.env.LOG_LEVEL = 'silent';
  ({ app } = await import('../../src/main.js'));
});

describe('saude', () => {
  it('sem banco, /health responde 503 degradado (nao finge que esta tudo bem)', async () => {
    const r = await request(app).get('/health');
    expect(r.status).toBe(503);
    expect(r.body).toEqual({ status: 'degraded', db: 'erro' });
  });
});

describe('cabecalhos de seguranca', () => {
  it('nao revela que e Express e manda os cabecalhos do helmet', async () => {
    const r = await request(app).get('/health');
    expect(r.headers['x-powered-by']).toBeUndefined();
    expect(r.headers['x-content-type-options']).toBe('nosniff');
    expect(r.headers['content-security-policy']).toBeDefined();
    expect(r.headers['strict-transport-security']).toBeDefined();
  });
});

describe('CORS', () => {
  it('libera a origem do app, com cookies', async () => {
    const r = await request(app).get('/health').set('Origin', 'http://localhost:5173');
    expect(r.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    expect(r.headers['access-control-allow-credentials']).toBe('true');
  });
  it('nao libera site estranho', async () => {
    const r = await request(app).get('/health').set('Origin', 'https://site-estranho.example');
    expect(r.headers['access-control-allow-origin']).toBeUndefined();
  });
});

describe('rotas protegidas sem sessao', () => {
  // Sem cookie de sessao a pessoa e anonima: nenhuma area restrita pode responder 200.
  const rotas = ['/aluno/ondas', '/preceptor/alunos', '/preceptor/modulos', '/curador', '/coordenacao', '/painel'];
  for (const rota of rotas) {
    it(`${rota} nao entrega conteudo a anonimo`, async () => {
      const r = await request(app).get(rota);
      expect(r.status).not.toBe(200);
      expect([401, 403]).toContain(r.status);
    });
  }
  // FALHA CONHECIDA (01/12/2026): /pesquisa/coortes nao exige papel na API e vai direto ao banco.
  // A tabela pesquisa.coorte nao tem RLS nos scripts 01-27, entao um anonimo provavelmente
  // ve a lista de coortes (dados agregados). "it.fails" passa enquanto o defeito existir e
  // avisa quando for corrigido (ai troque por "it").
  it.fails('/pesquisa/coortes nao entrega conteudo a anonimo', async () => {
    const r = await request(app).get('/pesquisa/coortes');
    expect([401, 403]).toContain(r.status);
  });
  it('cookie de sessao invalido com banco fora do ar continua anonimo (falha fechada)', async () => {
    const r = await request(app).get('/aluno/ondas').set('Cookie', 'sessao=falso');
    expect(r.status).not.toBe(200);
  });
});

describe('limite de requisicoes', () => {
  it('/auth/email aceita 10 por minuto e bloqueia a 11a com 429', async () => {
    const status: number[] = [];
    for (let i = 0; i < 11; i++) status.push((await request(app).post('/auth/email').send({})).status);
    expect(status.slice(0, 10)).not.toContain(429);
    expect(status[10]).toBe(429);
  });
});

describe('rota inexistente', () => {
  it('responde 404', async () => {
    expect((await request(app).get('/nao-existe')).status).toBe(404);
  });
});
EOF

echo "criados: test/unit/erro.test.ts, role.test.ts, app.test.ts"
echo "=== TESTES DA API CONCLUIDOS ==="
echo "Para rodar:  cd $API && npm test"
