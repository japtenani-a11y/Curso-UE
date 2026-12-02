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
