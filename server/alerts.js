// Regras dos alertas (corre no servidor). Funções puras, fáceis de testar.
export const FROST_MAX_C = 0;        // geada: min <= 0 °C
export const HEAVY_RAIN_MIN_MM = 20; // chuva forte: precipitação >= 20 mm
export const DRY_BELOW_MM = 1;       // dia seco: precipitação < 1 mm
export const DROUGHT_MIN_DAYS = 5;   // seca: 5 ou mais dias secos seguidos

// null, undefined, NaN... = valor em falta
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

export function computeAlerts(daily) {
  const time = daily?.time ?? [];
  const tmin = daily?.temperature_2m_min ?? [];
  const rain = daily?.precipitation_sum ?? [];
  const alerts = [];

  // Geada e chuva forte: um alerta por dia. Valor em falta nunca gera alerta.
  time.forEach((date, i) => {
    if (isNum(tmin[i]) && tmin[i] <= FROST_MAX_C) {
      alerts.push({ type: 'frost', date, value: tmin[i] });
    }
    if (isNum(rain[i]) && rain[i] >= HEAVY_RAIN_MIN_MM) {
      alerts.push({ type: 'heavy_rain', date, value: rain[i] });
    }
  });

  // Seca: um alerta por período. Um valor em falta interrompe o período.
  let start = null;
  const closePeriod = (endExclusive) => {
    if (start !== null && endExclusive - start >= DROUGHT_MIN_DAYS) {
      alerts.push({
        type: 'drought',
        startDate: time[start],
        endDate: time[endExclusive - 1],
        days: endExclusive - start,
      });
    }
    start = null;
  };
  time.forEach((_, i) => {
    if (isNum(rain[i]) && rain[i] < DRY_BELOW_MM) {
      if (start === null) start = i;
    } else {
      closePeriod(i);
    }
  });
  closePeriod(time.length);

  const when = (a) => a.date ?? a.startDate;
  return alerts.sort((a, b) => (when(a) < when(b) ? -1 : when(a) > when(b) ? 1 : 0));
}
