import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ params }) => {
	const allowed = ['comunas_corregimientos.geojson', 'barrios_veredas.geojson'];
	const name = params.name;

	if (!allowed.includes(name)) {
		return new Response(JSON.stringify({ error: 'Not found' }), { status: 404 });
	}

	const filePath = resolve('..', 'basemaps', name);
	try {
		const data = readFileSync(filePath, 'utf-8');
		return new Response(data, {
			headers: {
				'Content-Type': 'application/json',
				'Cache-Control': 'public, max-age=86400'
			}
		});
	} catch {
		return new Response(JSON.stringify({ error: 'File not found' }), { status: 404 });
	}
};
