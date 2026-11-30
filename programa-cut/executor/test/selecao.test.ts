import test from 'node:test';
import assert from 'node:assert/strict';
import { selecionarFontes, recortar, termos } from '../src/maestro/selecao.js';

test('termos ignora palavras vazias e acentos', () => {
  assert.deepEqual(termos('Avaliação inicial do trauma'), ['avaliacao', 'inicial', 'trauma']);
});
test('recortar mantem paragrafos relevantes dentro do limite', () => {
  const t = ['irrelevante '.repeat(50), 'primary survey xabcde importante', 'outro '.repeat(50)].join('\n\n');
  const r = recortar(t, ['xabcde'], 100);
  assert.ok(r.includes('xabcde') && r.length <= 100);
});
test('selecionarFontes respeita orcamento e prioriza relevantes', () => {
  const fs = [
    { fonte_id: 1, titulo: 'Burn care', texto_integral: 'queimadura '.repeat(1000) },
    { fonte_id: 2, titulo: 'ATLS primary survey xABCDE', texto_integral: 'primary survey xabcde '.repeat(1000) },
  ];
  const r = selecionarFontes(fs, 'avaliacao inicial xABCDE primary survey', 10_000, 6_000);
  assert.equal(r[0].fonte_id, 2);
  assert.ok(r.reduce((s, x) => s + x.texto.length, 0) <= 10_000);
});
