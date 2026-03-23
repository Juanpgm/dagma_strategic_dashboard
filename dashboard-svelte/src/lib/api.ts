import type { ChartItem, AggregationResult, FetchedTable, TableConfig, MapMarker, GeoLayerConfig } from './types';

/* ── URL helpers ──────────────────────────────────────── */
const API = '/api/dagma';

export function previewUrl(db: string, schema: string, table: string, limit = 500) {
	return `${API}/v1/table-preview?db=${encodeURIComponent(db)}&schema=${encodeURIComponent(schema)}&table=${encodeURIComponent(table)}&limit=${limit}&offset=0`;
}

export function datasetUrl(dataset: string, limit = 1000) {
	return `${API}/v1/data/${encodeURIComponent(dataset)}?limit=${limit}&offset=0`;
}

export function healthUrl() {
	return `${API}/v1/health`;
}

/* ── Fetch múltiples tablas de un dominio ─────────────── */
export async function fetchDomainTables(tables: TableConfig[]): Promise<FetchedTable[]> {
	const results = await Promise.allSettled(
		tables.map((t) =>
			fetch(previewUrl(t.db, t.schema, t.table, t.limit ?? 500)).then((r) => r.json())
		)
	);

	return tables.map((cfg, i) => {
		const r = results[i];
		if (r.status === 'fulfilled') {
			const payload = r.value;
			return {
				config: cfg,
				columns: Array.isArray(payload.columns) ? payload.columns : [],
				rows: Array.isArray(payload.rows) ? payload.rows : [],
				error: null
			};
		}
		return { config: cfg, columns: [], rows: [], error: String(r.reason) };
	});
}

/* ── Agregaciones ─────────────────────────────────────── */
export function countBy(rows: Record<string, unknown>[], col: string): ChartItem[] {
	const map: Record<string, number> = {};
	for (const row of rows) {
		const val = row[col];
		const key = val == null || val === '' ? 'Sin dato' : String(val).substring(0, 60);
		map[key] = (map[key] || 0) + 1;
	}
	return Object.entries(map)
		.map(([name, count]) => ({ name, count }))
		.sort((a, b) => b.count - a.count);
}

export function countByMonth(rows: Record<string, unknown>[], col: string): ChartItem[] {
	const map: Record<string, number> = {};
	for (const row of rows) {
		const v = row[col];
		if (!v) continue;
		const m = String(v).substring(0, 7);
		if (!/^\d{4}-\d{2}$/.test(m)) continue;
		map[m] = (map[m] || 0) + 1;
	}
	return Object.entries(map)
		.map(([name, count]) => ({ name, count }))
		.sort((a, b) => a.name.localeCompare(b.name));
}

export function topN(data: ChartItem[], n = 10): ChartItem[] {
	return data.slice(0, n);
}

/* ── Auto-detección de columnas para gráficas ─────────── */
const SKIP_RE =
	/^(id|pk|fk|.*_id|identificacion|email|telefono|celular|cels?|ruta_|nombre_pdf|firmadopor|autorizacion|usuario|num_radicado|trdreporfeo)/i;
const TEXT_RE =
	/^(descripcion|asunto|observ|direccion|direccion_|latitud|longitud|lat|lng|lon)/i;
const DATE_RE = /fecha|date|fecrea|feactualiza|timestamp/i;

function columnType(
	rows: Record<string, unknown>[],
	col: string
): 'category' | 'date' | 'number' | 'skip' {
	if (SKIP_RE.test(col) || TEXT_RE.test(col)) return 'skip';

	const sample = rows
		.slice(0, 80)
		.map((r) => r[col])
		.filter((v) => v != null && v !== '');
	if (!sample.length) return 'skip';

	if (DATE_RE.test(col)) {
		const dateCount = sample.filter((v) => /^\d{4}-\d{2}-\d{2}/.test(String(v)));
		if (dateCount.length > sample.length * 0.4) return 'date';
	}

	const uniq = new Set(sample.map(String));
	if (uniq.size >= 1 && uniq.size <= 25 && uniq.size < sample.length * 0.8) return 'category';

	return 'skip';
}

export function autoAggregate(
	rows: Record<string, unknown>[],
	maxCharts = 6
): AggregationResult[] {
	if (!rows.length) return [];
	const cols = Object.keys(rows[0]);
	const results: AggregationResult[] = [];

	for (const col of cols) {
		if (results.length >= maxCharts) break;
		const type = columnType(rows, col);
		const label = col.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

		if (type === 'date') {
			const data = countByMonth(rows, col);
			if (data.length > 1) results.push({ column: col, label, type: 'timeline', data });
		} else if (type === 'category') {
			const data = countBy(rows, col);
			if (data.length > 1)
				results.push({
					column: col,
					label,
					type: data.length <= 6 ? 'pie' : 'bar',
					data: topN(data, 12)
				});
		}
	}
	return results;
}

/* ── Capas geográficas ────────────────────────────────── */
export const GEO_LAYERS: GeoLayerConfig[] = [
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

export function extractMarkers(
	rows: Record<string, unknown>[],
	layer: GeoLayerConfig
): MapMarker[] {
	const markers: MapMarker[] = [];
	for (const row of rows) {
		const lat = parseFloat(String(row[layer.latField] ?? ''));
		const lng = parseFloat(String(row[layer.lngField] ?? ''));
		if (!lat || !lng || lat < 1 || lat > 10 || lng > -70 || lng < -80) continue;

		const popupParts = layer.popupFields
			.filter((f) => row[f] != null && row[f] !== '' && row[f] !== '[NULL]')
			.map((f) => `<b>${f.replace(/_/g, ' ')}:</b> ${String(row[f]).substring(0, 80)}`);

		markers.push({
			lat,
			lng,
			label: layer.label,
			popup: `<div class="text-xs leading-relaxed"><strong>${layer.label}</strong><br/>${popupParts.join('<br/>')}</div>`,
			color: layer.color,
			domain: layer.domain
		});
	}
	return markers;
}

export async function fetchGeoMarkers(layers?: GeoLayerConfig[]): Promise<MapMarker[]> {
	const targets = layers ?? GEO_LAYERS;
	const results = await Promise.allSettled(
		targets.map((layer) =>
			fetch(previewUrl(layer.db, layer.schema, layer.table, 500))
				.then((r) => r.json())
				.then((d) => extractMarkers(d.rows ?? [], layer))
		)
	);
	return results.flatMap((r) => (r.status === 'fulfilled' ? r.value : []));
}

/* ── Geo-aggregate (server-side PiP) ──────────────────── */

export interface GeoAggregateResult {
	choropleth: { name: string; count: number }[];
	markers: MapMarker[];
	total: number;
}

export async function fetchDomainChoropleth(
	domain: string,
	basemap: 'comunas' | 'barrios' = 'comunas'
): Promise<GeoAggregateResult> {
	const qs = new URLSearchParams({ domain, basemap });
	const res = await fetch(`/api/geo-aggregate?${qs}`);
	if (!res.ok) throw new Error(`Geo-aggregate error: ${res.status}`);
	return res.json();
}

/* ── Basemaps ─────────────────────────────────────────── */

export async function getBasemap(name: string) {
	const res = await fetch(`/api/basemaps/${name}`);
	if (!res.ok) throw new Error(`Basemap not found: ${name}`);
	return res.json();
}
