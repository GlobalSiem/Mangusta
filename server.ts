import express, {type Request, type Response} from 'express';
import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ORIGIN_LAT = -3.738265;
const ORIGIN_LNG = -38.529889;

interface NominatimResult {
  lat: string;
  lon: string;
  display_name: string;
}

interface OsrmRouteResponse {
  code: string;
  routes?: Array<{
    distance: number;
    duration: number;
  }>;
}

interface ViaCepResponse {
  erro?: boolean;
  logradouro?: string;
  bairro?: string;
  localidade?: string;
  uf?: string;
}

function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const earthRadiusM = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return earthRadiusM * c;
}

async function fetchJsonWithTimeout<T>(url: string, headers: Record<string, string>, timeoutMs = 6000): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {headers, signal: controller.signal});
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

const RMF_CITIES = [
  'fortaleza',
  'caucaia',
  'maracanau',
  'maranguape',
  'eusebio',
  'aquiraz',
  'pacatuba',
  'itaitinga',
  'horizonte',
  'pacajus',
  'guaiuba',
  'chorozinho',
  'cascavel',
  'pindoretama',
  'sao goncalo do amarante',
  'paracuru',
  'paraipaba',
  'trairi',
  'ceara',
];

function stripAccents(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function hasExplicitCityOrState(raw: string): boolean {
  const normalized = stripAccents(raw);
  if (RMF_CITIES.some((city) => normalized.includes(city))) {
    return true;
  }
  return /(?:,|-|\s)ce\b/i.test(normalized);
}

async function geocodeMetropolitanAddress(rawAddress: string): Promise<NominatimResult | null> {
  const clean = rawAddress.trim();
  const cepMatch = clean.match(/\b(\d{5})-?(\d{3})\b/);

  const candidates: string[] = [];

  if (cepMatch) {
    const cepDigits = `${cepMatch[1]}${cepMatch[2]}`;
    try {
      const viaCep = await fetchJsonWithTimeout<ViaCepResponse>(
        `https://viacep.com.br/ws/${cepDigits}/json/`,
        {Accept: 'application/json'},
        4000
      );
      if (!viaCep.erro && (viaCep.logradouro || viaCep.localidade)) {
        const numberMatch = clean.replace(cepMatch[0], '').match(/\b\d{1,5}[a-zA-Z]?\b/);
        const numPart = numberMatch ? `, ${numberMatch[0]}` : '';
        const city = viaCep.localidade || 'Fortaleza';
        const uf = viaCep.uf || 'CE';
        if (viaCep.logradouro) {
          candidates.push(
            `${viaCep.logradouro}${numPart}, ${viaCep.bairro || ''}, ${city}, ${uf}, Brasil`
          );
          candidates.push(
            `${viaCep.logradouro}, ${viaCep.bairro || ''}, ${city}, ${uf}, Brasil`
          );
        }
        if (viaCep.bairro) {
          candidates.push(`${viaCep.bairro}, ${city}, ${uf}, Brasil`);
        }
        candidates.push(`${city}, ${uf}, Brasil`);
      }
    } catch {
      // Ignore ViaCEP failures and proceed with raw address
    }
  }

  const explicitLocation = hasExplicitCityOrState(clean);
  if (explicitLocation) {
    candidates.push(`${clean}, Ceará, Brasil`);
    candidates.push(`${clean}, Brasil`);
  } else {
    candidates.push(`${clean}, Ceará, Brasil`);
    candidates.push(`${clean}, Fortaleza, Ceará, Brasil`);
  }

  // Fallback without house number in case OSM doesn't index that exact number
  const withoutNumbers = clean
    .replace(/,\s*\d+[a-zA-Z]?|\b\d{1,5}\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (withoutNumbers && withoutNumbers !== clean) {
    candidates.push(`${withoutNumbers}, Ceará, Brasil`);
    if (!explicitLocation) {
      candidates.push(`${withoutNumbers}, Fortaleza, Ceará, Brasil`);
    }
  }

  const seenQueries = new Set<string>();

  for (const query of candidates) {
    const trimmedQuery = query.replace(/\s*,\s*,/g, ', ').trim();
    if (seenQueries.has(trimmedQuery)) continue;
    seenQueries.add(trimmedQuery);

    const params = new URLSearchParams({
      q: trimmedQuery,
      format: 'json',
      limit: '5',
      countrycodes: 'br',
      viewbox: '-39.15,-3.35,-38.05,-4.35',
    });

    try {
      const results = await fetchJsonWithTimeout<NominatimResult[]>(
        `https://nominatim.openstreetmap.org/search?${params.toString()}`,
        {
          'User-Agent': 'MangustaRestaurante/1.0 (delivery-calculator)',
          'Accept-Language': 'pt-BR,pt;q=0.9',
        },
        6000
      );
      if (Array.isArray(results) && results.length > 0) {
        // Prefer matches located in Ceará / within 200 km of Fortaleza
        const cearaMatch = results.find((item) => {
          const lat = Number(item.lat);
          const lng = Number(item.lon);
          if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
          const dist = haversineMeters(ORIGIN_LAT, ORIGIN_LNG, lat, lng);
          return dist <= 200_000 || stripAccents(item.display_name).includes('ceara');
        });
        if (cearaMatch) {
          return cearaMatch;
        }
      }
    } catch {
      // Try next candidate
    }
  }

  return null;
}

async function startServer() {
  const app = express();
  app.use(express.json());

  app.post('/api/delivery-distance', async (req: Request, res: Response) => {
    const rawAddress = typeof req.body?.address === 'string' ? req.body.address.trim() : '';
    if (rawAddress.length < 5 || rawAddress.length > 200) {
      res.status(400).json({
        ok: false,
        error: 'Informe um endereço completo com rua, número, bairro e cidade.',
      });
      return;
    }

    const match = await geocodeMetropolitanAddress(rawAddress);
    if (!match) {
      res.status(404).json({
        ok: false,
        error:
          'Endereço não localizado em Fortaleza ou região metropolitana. Informe rua, número, bairro e cidade (ou CEP).',
      });
      return;
    }

    const destLat = Number(match.lat);
    const destLng = Number(match.lon);

    if (!Number.isFinite(destLat) || !Number.isFinite(destLng)) {
      res.status(502).json({
        ok: false,
        error: 'Não foi possível determinar as coordenadas do endereço informado.',
      });
      return;
    }

    let distanceMeters = 0;
    let durationMinutes = 0;
    let source: 'route' | 'estimate' = 'route';

    try {
      const osrmUrl = `https://router.project-osrm.org/route/v1/driving/${ORIGIN_LNG},${ORIGIN_LAT};${destLng},${destLat}?overview=false`;
      const routeData = await fetchJsonWithTimeout<OsrmRouteResponse>(
        osrmUrl,
        {'User-Agent': 'MangustaRestaurante/1.0'},
        5500
      );
      if (routeData.code === 'Ok' && routeData.routes && routeData.routes.length > 0) {
        distanceMeters = Math.round(routeData.routes[0].distance);
        durationMinutes = Math.max(1, Math.round(routeData.routes[0].duration / 60));
      } else {
        throw new Error('OSRM returned no routes');
      }
    } catch {
      // Fallback to urban street factor if OSRM is unavailable
      const straightM = haversineMeters(ORIGIN_LAT, ORIGIN_LNG, destLat, destLng);
      distanceMeters = Math.round(straightM * 1.25);
      durationMinutes = Math.max(3, Math.round(distanceMeters / 400));
      source = 'estimate';
    }

    res.json({
      ok: true,
      distanceMeters,
      durationMinutes,
      matchedAddress: match.display_name,
      source,
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found.');
      }
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Mangusta Restaurante server listening on port ${port}`);
  });
}

void startServer();
