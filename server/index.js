import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createForecastService, validateCoords, UpstreamError } from './forecast.js';

const DIST = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const PORT = process.env.PORT || 3000;
const service = createForecastService();
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json' };

const sendJson = (res, status, body) => {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(body));
};

async function handleApi(url, res) {
  const coords = validateCoords(url.searchParams.get('lat'), url.searchParams.get('lon'));
  if (!coords) return sendJson(res, 400, { error: 'Coordenadas inválidas. Latitude entre -90 e 90, longitude entre -180 e 180.' });
  try {
    sendJson(res, 200, await service.get(coords.lat, coords.lon));
  } catch (err) {
    if (err instanceof UpstreamError) {
      return sendJson(res, 502, { error: 'O serviço meteorológico (Open-Meteo) não está a responder neste momento. Tente novamente dentro de alguns minutos.' });
    }
    console.error(err);
    sendJson(res, 500, { error: 'Erro interno do servidor.' });
  }
}

async function serveStatic(pathname, res) {
  const rel = pathname === '/' ? 'index.html' : pathname.slice(1);
  const file = path.normalize(path.join(DIST, rel));
  if (!file.startsWith(DIST)) { res.writeHead(403); return res.end(); }
  try {
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] ?? 'application/octet-stream' });
    res.end(body);
  } catch {
    try {
      res.writeHead(200, { 'Content-Type': MIME['.html'] });
      res.end(await readFile(path.join(DIST, 'index.html')));
    } catch {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Falta compilar o cliente: corra "npm run build".');
    }
  }
}

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/api/forecast') return handleApi(url, res);
  serveStatic(url.pathname, res);
}).listen(PORT, () => console.log(`App em http://localhost:${PORT}`));
