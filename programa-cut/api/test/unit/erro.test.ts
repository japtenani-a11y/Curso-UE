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
