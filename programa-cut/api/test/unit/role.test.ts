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
