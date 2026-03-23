/* ── Point-in-polygon (ray casting) & choropleth utilities ── */

/* ── Ray casting ──────────────────────────────────────── */

function pointInRing(x: number, y: number, ring: number[][]): boolean {
	let inside = false;
	for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
		const xi = ring[i][0],
			yi = ring[i][1];
		const xj = ring[j][0],
			yj = ring[j][1];
		if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) {
			inside = !inside;
		}
	}
	return inside;
}

export function pointInPolygon(lng: number, lat: number, coordinates: number[][][]): boolean {
	if (!pointInRing(lng, lat, coordinates[0])) return false;
	for (let i = 1; i < coordinates.length; i++) {
		if (pointInRing(lng, lat, coordinates[i])) return false;
	}
	return true;
}

/* ── Choropleth computation ──────────────────────────── */

export interface ChoroplethEntry {
	name: string;
	count: number;
}

interface GeoFeature {
	properties: Record<string, unknown>;
	geometry: { type: string; coordinates: number[][][] | number[][][][] };
}

export function computeChoropleth(
	markers: Array<{ lat: number; lng: number }>,
	geojson: { features: GeoFeature[] },
	propertyKey: string
): ChoroplethEntry[] {
	const counts = new Map<number, number>();

	for (const m of markers) {
		for (let fi = 0; fi < geojson.features.length; fi++) {
			const geom = geojson.features[fi].geometry;
			let matched = false;

			if (geom.type === 'Polygon') {
				matched = pointInPolygon(m.lng, m.lat, geom.coordinates as number[][][]);
			} else if (geom.type === 'MultiPolygon') {
				for (const poly of geom.coordinates as number[][][][]) {
					if (pointInPolygon(m.lng, m.lat, poly)) {
						matched = true;
						break;
					}
				}
			}

			if (matched) {
				counts.set(fi, (counts.get(fi) || 0) + 1);
				break;
			}
		}
	}

	return geojson.features.map((f, i) => ({
		name: String(f.properties[propertyKey] ?? `Área ${i + 1}`),
		count: counts.get(i) || 0
	}));
}

/* ── Choropleth from GeoJSON property (e.g. area) ────── */

export function choroplethFromProperty(
	geojson: { features: GeoFeature[] },
	nameKey: string,
	valueKey: string = 'area'
): ChoroplethEntry[] {
	return geojson.features.map((f, i) => ({
		name: String(f.properties[nameKey] ?? `Área ${i + 1}`),
		count: Math.round(Number(f.properties[valueKey] ?? 0) / 10000) // m² → hectáreas
	}));
}

/* ── Color scale (sequential greens) ─────────────────── */

const SCALE = [
	'#f7fcf5',
	'#e5f5e0',
	'#c7e9c0',
	'#a1d99b',
	'#74c476',
	'#41ab5d',
	'#238b45',
	'#005a32'
];

export function choroplethColor(count: number, max: number): string {
	if (count === 0) return '#f7f7f7';
	const ratio = count / Math.max(max, 1);
	const idx = Math.min(Math.floor(ratio * (SCALE.length - 1)) + 1, SCALE.length - 1);
	return SCALE[idx];
}

export const COLOR_SCALE = ['#f7f7f7', ...SCALE];
