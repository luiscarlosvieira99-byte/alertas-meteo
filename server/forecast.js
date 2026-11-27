// Chamada à Open-Meteo + cache. O browser nunca fala com a Open-Meteo.
import { computeAlerts } from './alerts.js';

const BASE = 'https://api.open-meteo.com/v1/forecast';

export class UpstreamError extends Error {}

export function validateCoords(lat, lon) {
  const la = Number(lat), lo = Number(lon);
  if (lat === '' || lon === '' || lat == null || lon == null ||
      !Number.isFinite(la) || !Number.isFinite(lo) ||
      la < -90 || la > 90 || lo < -180 || lo > 180) return null;
  return { lat: la, lon: lo };
}

// "Mesma localização" = coordenadas arredondadas a 2 casas decimais (~1,1 km).
// A previsão da Open-Meteo tem resolução de vários km, por isso pontos tão
// próximos dão a mesma resposta e partilham a cache.
export const cacheKey = (lat, lon) => `${lat.toFixed(2)},${lon.toFixed(2)}`;

export function createForecastService({
  fetchFn = fetch,
  now = Date.now,
  ttlMs = 60 * 60 * 1000, // 1 hora
  timeoutMs = 8000,
  maxEntries = 500,
} = {}) {
  const cache = new Map();    // chave -> { at, data }
  const inflight = new Map(); // chave -> Promise (pedidos simultâneos partilham 1 chamada)

  async function fetchUpstream(key, lat, lon) {
    const url = `${BASE}?latitude=${lat}&longitude=${lon}` +
      '&daily=temperature_2m_min,temperature_2m_max,precipitation_sum' +
      '&timezone=auto&forecast_days=10';
    const res = await fetchFn(url, { signal: AbortSignal.timeout(timeoutMs) });
    if (!res.ok) throw new Error(`Open-Meteo respondeu ${res.status}`);
    const json = await res.json();
    if (!Array.isArray(json?.daily?.time)) throw new Error('Resposta inesperada da Open-Meteo');
    const data = {
      latitude: json.latitude,
      longitude: json.longitude,
      timezone: json.timezone,
      daily: json.daily,
      fetchedAt: new Date(now()).toISOString(),
    };
    cache.set(key, { at: now(), data });
    if (cache.size > maxEntries) cache.delete(cache.keys().next().value); // remove a mais antiga
    return data;
  }

  const build = (data, extra) => ({ ...data, alerts: computeAlerts(data.daily), ...extra });

  async function get(latIn, lonIn) {
    const lat = Math.round(latIn * 100) / 100;
    const lon = Math.round(lonIn * 100) / 100;
    const key = cacheKey(lat, lon);
    const hit = cache.get(key);
    if (hit && now() - hit.at < ttlMs) return build(hit.data, { cached: true, stale: false });

    if (!inflight.has(key)) {
      inflight.set(key, fetchUpstream(key, lat, lon).finally(() => inflight.delete(key)));
    }
    try {
      return build(await inflight.get(key), { cached: false, stale: false });
    } catch (err) {
      // Open-Meteo em baixo: se houver dados antigos, usa-os e avisa.
      if (hit) return build(hit.data, { cached: true, stale: true });
      throw new UpstreamError(err.message);
    }
  }

  return { get };
}
