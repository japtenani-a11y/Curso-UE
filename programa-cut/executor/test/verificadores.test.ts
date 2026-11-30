import test from 'node:test';
import assert from 'node:assert/strict';
import { verificarCitacaoLiteral, verificarNumerosNaFonte, verificarPmidDoi, extrairIds, extrairNumeros } from '../src/maestro/verificadores.js';
import { avaliarAfirmacoes, lerSaida } from '../src/maestro/avaliar.js';

const FONTE = 'Patients with hypotension\n(systolic blood pressure <90 mmHg) received 1:1:1 ratio, mortality 12.7% vs 17.0% (p=0.03). Hemor-\nrhage control was key.';

test('citacao literal aceita variacao de espaco/hifenizacao/caixa', () => {
  assert.ok(verificarCitacaoLiteral('HEMORRHAGE control was key.', FONTE, 10).ok);
  assert.ok(verificarCitacaoLiteral('mortality 12.7% vs 17.0% (p=0.03)', FONTE).ok);
});
test('citacao inventada ou curta reprova', () => {
  assert.equal(verificarCitacaoLiteral('mortality 9.0% vs 17.0% (p=0.03)', FONTE).ok, false);
  assert.equal(verificarCitacaoLiteral('key', FONTE).ok, false);
});
test('numeros: virgula decimal e anos ignorados', () => {
  assert.deepEqual(extrairNumeros('queda de 12,7% em 2015'), ['12.7']);
  assert.ok(verificarNumerosNaFonte('mortalidade 12,7% vs 17%', 'mortality 12.7% vs 17.0%').ok);
});
test('numero ausente reprova', () => {
  const r = verificarNumerosNaFonte('mortalidade 15%', 'mortality 12.7% vs 17.0%');
  assert.equal(r.ok, false); assert.match(r.motivo!, /15/);
});
test('ids extraidos', () => {
  const r = extrairIds('doi:10.1001/jama.2015.2.  PMID: 25647203');
  assert.deepEqual(r.dois, ['10.1001/jama.2015.2']); assert.deepEqual(r.pmids, ['25647203']);
});
test('pmid/doi: inexistente, retratado, titulo trocado, ok, sem id', async () => {
  const mk = (x: any) => async () => x;
  assert.equal((await verificarPmidDoi({ pmid: '1' }, mk({ existe: false }))).ok, false);
  assert.match((await verificarPmidDoi({ pmid: '1' }, mk({ existe: true, retratado: true }))).motivo!, /retratado/);
  assert.match((await verificarPmidDoi({ pmid: '1', titulo: 'Transfusion ratios in trauma' }, mk({ existe: true, titulo: 'Cardiac surgery outcomes' }))).motivo!, /titulo/);
  assert.ok((await verificarPmidDoi({ pmid: '1', titulo: 'Transfusion ratios in trauma' }, mk({ existe: true, titulo: 'Transfusion ratios in severe trauma' }))).ok);
  assert.equal((await verificarPmidDoi({}, mk({ existe: true }))).ok, false);
});
test('avaliacao ponta a ponta', async () => {
  const fontes = [{ fonte_id: 1, titulo: 'Transfusion ratios in trauma', doi: null, pmid: '1', texto_integral: FONTE }];
  const buscar = async () => ({ existe: true, titulo: 'Transfusion ratios in trauma' });
  const bom = await avaliarAfirmacoes([{ texto: 'Mortalidade 12,7% vs 17,0%', fonte_id: 1, trecho_literal: 'mortality 12.7% vs 17.0% (p=0.03)' }], fontes, buscar);
  assert.ok(bom.aprovado);
  const ruim = await avaliarAfirmacoes([{ texto: 'Mortalidade 11%', fonte_id: 1, trecho_literal: 'mortality 12.7% vs 17.0% (p=0.03)' }, { texto: 'x', fonte_id: 9, trecho_literal: 'y' }], fontes, buscar);
  assert.equal(ruim.aprovado, false); assert.equal(ruim.falhas.length, 2);
  assert.equal((await avaliarAfirmacoes([], fontes, buscar)).aprovado, false);
});
test('lerSaida tolera cerca de codigo', () => {
  assert.equal(lerSaida('```json\n{"corpo":"a","afirmacoes":[]}\n```').corpo, 'a');
  assert.throws(() => lerSaida('sem json'));
});
