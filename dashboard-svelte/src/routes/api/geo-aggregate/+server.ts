import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { env } from '$env/dynamic/private';
import type { RequestHandler } from './$types';

/* ── Types ────────────────────────────────────────────── */

interface GeoLayerConfig {
	db: string;
	schema: string;
	table: string;
	label: string;
	color: string;
	domain: string;
	latField: string;
	lngField: string;
	popupFields: string[];
}

interface MapMarker {
	lat: number;
	lng: number;
	label: string;
	popup: string;
	color: string;
	domain: string;
}

interface ChoroplethEntry {
	name: string;
	count: number;
}

/* ── Layer configs (mirrors $lib/api GEO_LAYERS) ─────── */

const GEO_LAYERS: GeoLayerConfig[] = [
	{
		db: 'cmua', schema: 'lineaeco', table: 'emergencias_ambientales',
		label: 'Emergencias ambientales', color: '#ef4444', domain: 'emergencias',
		latField: 'latitud', lngField: 'longitud',
		popupFields: ['tipo_impacto', 'estado', 'direccion', 'fecha_registro']
	},
	{
		db: 'cmua', schema: 'alphanumeric', table: 'ivc_visita',
		label: 'Visitas IVC', color: '#3b82f6', domain: 'ivc',
		latField: 'latitud', lngField: 'longitud',
		popupFields: ['jornada', 'direccion', 'fecha_visita', 'tecnico_realiza_visita']
	},
	{
		db: 'cmua', schema: 'alphanumeric', table: 'rh_casub_captacion',
		label: 'Captaciones hídricas', color: '#06b6d4', domain: 'recurso-hidrico',
		latField: 'latitud', lngField: 'longitud',
		popupFields: ['numero_pozo', 'numero_expediente', 'zona', 'prefijo_codigo_pozo']
	},
	{
		db: 'cmua', schema: 'alphanumeric', table: 'gae_respel_info_establecimiento_coord',
		label: 'Establecimientos RESPEL', color: '#10b981', domain: 'gae',
		latField: 'latitud', lngField: 'longitud',
		popupFields: ['nomestable', 'barrio', 'direccion', 'actecociiu']
	},
	{
		db: 'cmua', schema: 'alphanumeric', table: 'gae_rua_info_establecimiento_coord',
		label: 'Establecimientos RUA', color: '#8b5cf6', domain: 'gae',
		latField: 'latitud', lngField: 'longitud',
		popupFields: ['nomestable', 'barrio', 'direccion', 'clasifsuel']
	}
];

const BASEMAP_FILES: Record<string, string> = {
	comunas: 'comunas_corregimientos.geojson',
	barrios: 'barrios_veredas.geojson'
};

const PROP_KEYS: Record<string, string> = {
	comunas: 'comuna_corregimiento',
	barrios: 'barrio_vereda'
};

/* ── Point-in-polygon (ray casting) ──────────────────── */

function pointInRing(x: number, y: number, ring: number[][]): boolean {
	let inside = false;
	for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
		const xi = ring[i][0], yi = ring[i][1];
		const xj = ring[j][0], yj = ring[j][1];
		if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) {
			inside = !inside;
		}
	}
	return inside;
}

function pointInPolygon(lng: number, lat: number, coordinates: number[][][]): boolean {
	if (!pointInRing(lng, lat, coordinates[0])) return false;
	for (let i = 1; i < coordinates.length; i++) {
		if (pointInRing(lng, lat, coordinates[i])) return false;
	}
	return true;
}

/* ── Marker extraction ───────────────────────────────── */

function extractMarkers(rows: Record<string, unknown>[], layer: GeoLayerConfig): MapMarker[] {
	const markers: MapMarker[] = [];
	for (const row of rows) {
		const lat = parseFloat(String(row[layer.latField] ?? ''));
		const lng = parseFloat(String(row[layer.lngField] ?? ''));
		if (!lat || !lng || lat < 1 || lat > 10 || lng > -70 || lng < -80) continue;

		const popupParts = layer.popupFields
			.filter((f) => row[f] != null && row[f] !== '' && row[f] !== '[NULL]')
			.map((f) => `<b>${f.replace(/_/g, ' ')}:</b> ${String(row[f]).substring(0, 80)}`);

		markers.push({
			lat, lng,
			label: layer.label,
			popup: `<div class="text-xs leading-relaxed"><strong>${layer.label}</strong><br/>${popupParts.join('<br/>')}</div>`,
			color: layer.color,
			domain: layer.domain
		});
	}
	return markers;
}

/* ── Choropleth computation (PiP aggregation) ────────── */

function computeChoropleth(
	markers: Array<{ lat: number; lng: number }>,
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	geojson: { features: any[] },
	propertyKey: string
): ChoroplethEntry[] {
	const counts = new Map<number, number>();

	for (const m of markers) {
		for (let fi = 0; fi < geojson.features.length; fi++) {
			const geom = geojson.features[fi].geometry;
			let matched = false;

			if (geom.type === 'Polygon') {
				matched = pointInPolygon(m.lng, m.lat, geom.coordinates);
			} else if (geom.type === 'MultiPolygon') {
				for (const poly of geom.coordinates) {
					if (pointInPolygon(m.lng, m.lat, poly)) { matched = true; break; }
				}
			}

			if (matched) {
				counts.set(fi, (counts.get(fi) || 0) + 1);
				break;
			}
		}
	}

	return geojson.features.map((f: any, i: number) => ({
		name: String(f.properties[propertyKey] ?? `Área ${i + 1}`),
		count: counts.get(i) || 0
	}));
}

/* ── In-memory cache ─────────────────────────────────── */

interface CacheEntry {
	data: unknown;
	ts: number;
}

const cache = new Map<string, CacheEntry>();
const CACHE_TTL = 5 * 60 * 1000; // 5 min

function getCached(key: string): unknown | null {
	const entry = cache.get(key);
	if (entry && Date.now() - entry.ts < CACHE_TTL) return entry.data;
	cache.delete(key);
	return null;
}

function setCache(key: string, data: unknown): void {
	cache.set(key, { data, ts: Date.now() });
}

/* ── Basemap loading ─────────────────────────────────── */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const basemapCache = new Map<string, any>();

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function loadBasemap(name: string): any {
	if (basemapCache.has(name)) return basemapCache.get(name);
	const filePath = resolve('..', 'basemaps', name);
	const data = JSON.parse(readFileSync(filePath, 'utf-8'));
	basemapCache.set(name, data);
	return data;
}

/* ── Remote API fetch ────────────────────────────────── */

async function fetchLayerRows(layer: GeoLayerConfig): Promise<Record<string, unknown>[]> {
	const BASE_URL = env.DATOSDAGMA_BASE_URL || 'https://cmuadev.cali.gov.co/datosDagma/api';
	const API_KEY = env.DATOSDAGMA_API_KEY || 'datosDagmaApi_2026#';

	const qs = new URLSearchParams({
		db: layer.db,
		schema: layer.schema,
		table: layer.table,
		limit: '500',
		offset: '0'
	});

	const url = `${BASE_URL}/v1/table-preview?${qs}`;
	const headers: HeadersInit = { Accept: 'application/json' };
	if (API_KEY) headers['X-API-Key'] = API_KEY;

	const res = await fetch(url, { headers });
	if (!res.ok) return [];

	const body = await res.json();
	return Array.isArray(body.rows) ? body.rows : [];
}

/* ── GET handler ─────────────────────────────────────── */

export const GET: RequestHandler = async ({ url }) => {
	const domain = url.searchParams.get('domain');
	const basemap = url.searchParams.get('basemap') || 'comunas';

	if (!domain) {
		return new Response(JSON.stringify({ error: 'Missing "domain" param' }), {
			status: 400,
			headers: { 'Content-Type': 'application/json' }
		});
	}

	if (!(basemap in BASEMAP_FILES)) {
		return new Response(JSON.stringify({ error: 'Invalid basemap. Use "comunas" or "barrios"' }), {
			status: 400,
			headers: { 'Content-Type': 'application/json' }
		});
	}

	const cacheKey = `${domain}:${basemap}`;
	const cached = getCached(cacheKey);
	if (cached) {
		return new Response(JSON.stringify(cached), {
			headers: {
				'Content-Type': 'application/json',
				'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
				'X-Cache': 'HIT'
			}
		});
	}

	try {
		// 1) Load basemap GeoJSON from disk
		const geoJson = loadBasemap(BASEMAP_FILES[basemap]);
		const propKey = PROP_KEYS[basemap];

		// 2) Determine target layers
		const layers = domain === 'all'
			? GEO_LAYERS
			: GEO_LAYERS.filter((l) => l.domain === domain);

		if (layers.length === 0) {
			return new Response(JSON.stringify({ error: `No layers for domain "${domain}"` }), {
				status: 404,
				headers: { 'Content-Type': 'application/json' }
			});
		}

		// 3) Fetch rows and extract markers in parallel
		const layerResults = await Promise.allSettled(
			layers.map(async (layer) => {
				const rows = await fetchLayerRows(layer);
				return extractMarkers(rows, layer);
			})
		);

		const markers: MapMarker[] = layerResults.flatMap((r) =>
			r.status === 'fulfilled' ? r.value : []
		);

		// 4) Compute choropleth (point-in-polygon) on the server
		const choropleth = computeChoropleth(markers, geoJson, propKey);

		const result = { choropleth, markers, total: markers.length };

		setCache(cacheKey, result);

		return new Response(JSON.stringify(result), {
			headers: {
				'Content-Type': 'application/json',
				'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
				'X-Cache': 'MISS'
			}
		});
	} catch (err) {
		return new Response(
			JSON.stringify({ error: 'Error computing aggregation', detail: String(err) }),
			{ status: 500, headers: { 'Content-Type': 'application/json' } }
		);
	}
};
