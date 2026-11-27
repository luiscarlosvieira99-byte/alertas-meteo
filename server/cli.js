// Uso: node server/cli.js exemplo.json
import { readFileSync } from 'node:fs';
import { computeAlerts } from './alerts.js';

const file = process.argv[2] ?? 'exemplo.json';
const data = JSON.parse(readFileSync(file, 'utf8'));
const alerts = computeAlerts(data.daily);

if (alerts.length === 0) console.log('Sem alertas.');
for (const a of alerts) {
  if (a.type === 'frost') console.log(`${a.date}  GEADA        mínima de ${a.value} °C`);
  if (a.type === 'heavy_rain') console.log(`${a.date}  CHUVA FORTE  ${a.value} mm`);
  if (a.type === 'drought') console.log(`${a.startDate} a ${a.endDate}  SECA         ${a.days} dias seguidos com menos de 1 mm`);
}
