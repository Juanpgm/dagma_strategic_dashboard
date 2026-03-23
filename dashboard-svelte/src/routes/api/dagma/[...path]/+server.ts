import { env } from '$env/dynamic/private';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ params, url }) => {
	const BASE_URL = env.DATOSDAGMA_BASE_URL || 'https://cmuadev.cali.gov.co/datosDagma/api';
	const API_KEY = env.DATOSDAGMA_API_KEY || 'datosDagmaApi_2026#';

	const upstream = params.path;
	const qs = url.searchParams.toString();
	const target = `${BASE_URL}/${upstream}${qs ? `?${qs}` : ''}`;

	const headers: HeadersInit = { Accept: 'application/json' };
	if (API_KEY) {
		headers['X-API-Key'] = API_KEY;
	}

	try {
		const res = await fetch(target, { headers });
		const body = await res.text();

		return new Response(body, {
			status: res.status,
			headers: {
				'Content-Type': 'application/json',
				'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600'
			}
		});
	} catch {
		return new Response(JSON.stringify({ error: 'Error al conectar con la API datosDagma' }), {
			status: 502,
			headers: { 'Content-Type': 'application/json' }
		});
	}
};
