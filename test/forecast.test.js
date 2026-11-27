import test from 'node:test';
import assert from 'node:assert/strict';
import { createForecastService, validateCoords, UpstreamError } from '../server/forecast.js';

const body = { latitude: 38.7, longitude: -9.1, timezone: 'Europe/Lisbon',
  daily: { time: ['2026-12-01'], temperature_2m_min: [-1], temperature_2m_max: [10], precipitation_sum: [0] } };
const okFetch = () => { const f = async () => { f.calls++; return { ok: true, json: async () => body }; }; f.calls = 0; return f; };

test('cache: mesma localização (2 casas decimais) só chama a Open-Meteo uma vez', async () => {
  const f = okFetch();
  const s = createForecastService({ fetchFn: f });
  await s.get(38.7101, -9.1399);
  const r = await s.get(38.7149, -9.1351);
  assert.equal(f.calls, 1);
  assert.equal(r.cached, true);
  assert.equal(r.alerts[0].type, 'frost');
});

test('cache: localização diferente faz novo pedido', async () => {
  const f = okFetch();
  const s = createForecastService({ fetchFn: f });
  await s.get(38.71, -9.14);
  await s.get(41.15, -8.61);
  assert.equal(f.calls, 2);
});

test('cache: expira ao fim de 1 hora', async () => {
  const f = okFetch(); let t = 0;
  const s = createForecastService({ fetchFn: f, now: () => t });
  await s.get(38.71, -9.14);
  t = 59 * 60 * 1000; await s.get(38.71, -9.14);
  assert.equal(f.calls, 1);
  t = 61 * 60 * 1000; await s.get(38.71, -9.14);
  assert.equal(f.calls, 2);
});

test('pedidos simultâneos partilham uma só chamada', async () => {
  const f = okFetch();
  const s = createForecastService({ fetchFn: f });
  await Promise.all([s.get(38.71, -9.14), s.get(38.71, -9.14), s.get(38.71, -9.14)]);
  assert.equal(f.calls, 1);
});

test('falha sem cache: lança UpstreamError', async () => {
  const s = createForecastService({ fetchFn: async () => { throw new Error('timeout'); } });
  await assert.rejects(s.get(38.71, -9.14), UpstreamError);
});

test('falha com cache expirada: devolve dados antigos marcados como stale', async () => {
  let fail = false, t = 0;
  const f = async () => { if (fail) throw new Error('down'); return { ok: true, json: async () => body }; };
  const s = createForecastService({ fetchFn: f, now: () => t });
  await s.get(38.71, -9.14);
  fail = true; t = 2 * 60 * 60 * 1000;
  const r = await s.get(38.71, -9.14);
  assert.equal(r.stale, true);
  assert.equal(r.daily.time.length, 1);
});

test('resposta HTTP de erro conta como falha', async () => {
  const s = createForecastService({ fetchFn: async () => ({ ok: false, status: 500 }) });
  await assert.rejects(s.get(1, 1), UpstreamError);
});

test('validateCoords', () => {
  assert.deepEqual(validateCoords('38.7', '-9.1'), { lat: 38.7, lon: -9.1 });
  for (const [a, b] of [['', '1'], ['abc', '1'], ['91', '0'], ['0', '181'], [null, null]]) {
    assert.equal(validateCoords(a, b), null);
  }
});
