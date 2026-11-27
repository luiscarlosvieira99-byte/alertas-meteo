import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { computeAlerts } from '../server/alerts.js';

const mk = (rain, tmin = rain.map(() => 10)) => ({
  time: rain.map((_, i) => `2026-12-${String(i + 1).padStart(2, '0')}`),
  precipitation_sum: rain,
  temperature_2m_min: tmin,
});
const of = (alerts, type) => alerts.filter((a) => a.type === type);

test('geada: <= 0 °C gera alerta; 0.1 não', () => {
  const a = of(computeAlerts(mk([5, 5, 5], [0.1, 0, -3])), 'frost');
  assert.deepEqual(a.map((x) => x.date), ['2026-12-02', '2026-12-03']);
});

test('chuva forte: >= 20 mm (limite incluído); 19.9 não', () => {
  const a = of(computeAlerts(mk([19.9, 20, 35])), 'heavy_rain');
  assert.deepEqual(a.map((x) => x.date), ['2026-12-02', '2026-12-03']);
});

test('seca: 5 dias secos seguidos geram um alerta com primeiro e último dia', () => {
  const a = of(computeAlerts(mk([0, 0.5, 0, 0.9, 0, 3])), 'drought');
  assert.equal(a.length, 1);
  assert.equal(a[0].startDate, '2026-12-01');
  assert.equal(a[0].endDate, '2026-12-05');
  assert.equal(a[0].days, 5);
});

test('seca: 4 dias não chega; precipitação de exatamente 1 mm quebra o período', () => {
  assert.equal(of(computeAlerts(mk([0, 0, 0, 0, 2])), 'drought').length, 0);
  assert.equal(of(computeAlerts(mk([0, 0, 0, 0, 1, 0, 0, 0, 0])), 'drought').length, 0);
});

test('seca: períodos separados dão alertas separados', () => {
  const a = of(computeAlerts(mk([0, 0, 0, 0, 0, 5, 0, 0, 0, 0, 0, 0])), 'drought');
  assert.equal(a.length, 2);
  assert.equal(a[1].days, 6);
});

test('null nunca gera alerta e interrompe a seca', () => {
  const alerts = computeAlerts(mk([0, 0, 0, null, 0, 0, 0], [null, null, null, null, null, null, null]));
  assert.equal(alerts.length, 0);
});

test('dados vazios ou em falta não dão erro', () => {
  assert.deepEqual(computeAlerts({}), []);
  assert.deepEqual(computeAlerts(undefined), []);
});

test('exemplo.json', () => {
  const data = JSON.parse(readFileSync(new URL('../exemplo.json', import.meta.url)));
  const alerts = computeAlerts(data.daily);
  assert.deepEqual(of(alerts, 'frost').map((a) => a.date), ['2026-12-03', '2026-12-04']);
  assert.deepEqual(of(alerts, 'heavy_rain').map((a) => a.date), ['2026-12-06', '2026-12-07']);
  const [d] = of(alerts, 'drought');
  assert.equal(of(alerts, 'drought').length, 1);
  assert.deepEqual([d.startDate, d.endDate], ['2026-12-01', '2026-12-05']);
});
