import { useEffect, useState } from 'react';

const fmt = (v, unit) => (v === null || v === undefined ? '—' : `${v} ${unit}`);
const day = (iso) => new Date(iso + 'T12:00:00').toLocaleDateString('pt-PT', { weekday: 'short', day: 'numeric', month: 'short' });

const ALERT = {
  frost: { icon: '❄️', title: 'Geada', cls: 'frost', text: (a) => `${day(a.date)}: mínima de ${a.value} °C` },
  heavy_rain: { icon: '🌧️', title: 'Chuva forte', cls: 'rain', text: (a) => `${day(a.date)}: ${a.value} mm` },
  drought: { icon: '☀️', title: 'Seca', cls: 'drought', text: (a) => `${day(a.startDate)} a ${day(a.endDate)}: ${a.days} dias seguidos com menos de 1 mm` },
};

export default function App() {
  const [coords, setCoords] = useState(null);
  const [geoMsg, setGeoMsg] = useState('');
  const [manual, setManual] = useState({ lat: '', lon: '' });
  const [state, setState] = useState({ status: 'idle' }); // idle | loading | ok | error

  function locate() {
    if (!navigator.geolocation) {
      setGeoMsg('Este browser não suporta geolocalização. Escreva as coordenadas abaixo.');
      return;
    }
    setGeoMsg('');
    setState({ status: 'loading' });
    navigator.geolocation.getCurrentPosition(
      (p) => setCoords({ lat: p.coords.latitude, lon: p.coords.longitude }),
      (err) => {
        setState({ status: 'idle' });
        setGeoMsg(err.code === 1
          ? 'Não autorizou o acesso à localização. Escreva as coordenadas abaixo.'
          : 'Não foi possível obter a localização. Escreva as coordenadas abaixo.');
      },
      { timeout: 10000 },
    );
  }

  useEffect(locate, []);

  useEffect(() => {
    if (!coords) return;
    const ctrl = new AbortController();
    setState({ status: 'loading' });
    fetch(`/api/forecast?lat=${coords.lat}&lon=${coords.lon}`, { signal: ctrl.signal })
      .then(async (r) => {
        const json = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(json.error || 'Erro ao obter a previsão.');
        setState({ status: 'ok', data: json });
      })
      .catch((e) => {
        if (e.name === 'AbortError') return;
        setState({ status: 'error', message: e instanceof TypeError ? 'Não foi possível contactar o servidor da aplicação.' : e.message });
      });
    return () => ctrl.abort();
  }, [coords]);

  function submitManual(e) {
    e.preventDefault();
    const lat = Number(manual.lat.replace(',', '.'));
    const lon = Number(manual.lon.replace(',', '.'));
    if (manual.lat.trim() === '' || manual.lon.trim() === '' || !Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
      setState({ status: 'error', message: 'Coordenadas inválidas. Latitude entre -90 e 90, longitude entre -180 e 180.' });
      return;
    }
    setCoords({ lat, lon });
  }

  const { status, data } = state;
  return (
    <main>
      <h1>Alertas meteorológicos</h1>

      <section className="card">
        <button onClick={locate}>📍 Usar a minha localização</button>
        {geoMsg && <p className="notice" role="alert">{geoMsg}</p>}
        <form onSubmit={submitManual} className="manual">
          <label>Latitude
            <input value={manual.lat} onChange={(e) => setManual({ ...manual, lat: e.target.value })} placeholder="38.71" inputMode="decimal" />
          </label>
          <label>Longitude
            <input value={manual.lon} onChange={(e) => setManual({ ...manual, lon: e.target.value })} placeholder="-9.14" inputMode="decimal" />
          </label>
          <button type="submit">Ver previsão</button>
        </form>
      </section>

      {status === 'loading' && <p>A carregar…</p>}
      {status === 'error' && <p className="notice error" role="alert">{state.message}</p>}

      {status === 'ok' && (
        <>
          {data.stale && <p className="notice">O serviço meteorológico não está a responder. Estes são dados guardados de {new Date(data.fetchedAt).toLocaleString('pt-PT')}, podem estar desatualizados.</p>}

          <h2>Alertas</h2>
          {data.alerts.length === 0 ? <p>Sem alertas para os próximos dias. ✅</p> : (
            <ul className="alerts">
              {data.alerts.map((a, i) => {
                const m = ALERT[a.type];
                return <li key={i} className={m.cls}>{m.icon} <strong>{m.title}</strong> — {m.text(a)}</li>;
              })}
            </ul>
          )}

          <h2>Previsão</h2>
          <div className="scroll">
            <table>
              <thead><tr><th>Dia</th><th>Mín.</th><th>Máx.</th><th>Precipitação</th></tr></thead>
              <tbody>
                {data.daily.time.map((d, i) => (
                  <tr key={d}>
                    <td>{day(d)}</td>
                    <td>{fmt(data.daily.temperature_2m_min[i], '°C')}</td>
                    <td>{fmt(data.daily.temperature_2m_max[i], '°C')}</td>
                    <td>{fmt(data.daily.precipitation_sum[i], 'mm')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <footer>
        <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Dados meteorológicos: Open-Meteo.com</a>
      </footer>
    </main>
  );
}
