/* ── Tipos compartidos ───────────────────────────────────── */

export interface TablePreviewResponse {
	columns?: string[];
	rows?: Record<string, unknown>[];
	total?: number;
	[key: string]: unknown;
}

export interface TableConfig {
	db: string;
	schema: string;
	table: string;
	label: string;
	limit?: number;
}

export interface DomainConfig {
	id: string;
	name: string;
	shortName: string;
	description: string;
	color: string;
	tables: TableConfig[];
}

export interface ChartItem {
	name: string;
	count: number;
}

export interface AggregationResult {
	column: string;
	label: string;
	type: 'bar' | 'pie' | 'timeline';
	data: ChartItem[];
}

export interface FetchedTable {
	config: TableConfig;
	columns: string[];
	rows: Record<string, unknown>[];
	error: string | null;
}

export interface MapMarker {
	lat: number;
	lng: number;
	label: string;
	popup: string;
	color: string;
	domain: string;
}

export interface GeoLayerConfig {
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
