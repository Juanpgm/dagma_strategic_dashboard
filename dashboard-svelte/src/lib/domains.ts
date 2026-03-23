import type { DomainConfig } from './types';

export const DOMAINS: DomainConfig[] = [
	{
		id: 'emergencias',
		name: 'Emergencias Ambientales',
		shortName: 'Emergencias',
		description:
			'Línea ecológica: reportes ciudadanos, gestiones y respuestas ante emergencias ambientales en Cali',
		color: '#ef4444',
		tables: [
			{ db: 'cmua', schema: 'lineaeco', table: 'emergencias_ambientales', label: 'Emergencias' },
			{ db: 'cmua', schema: 'lineaeco', table: 'visitas', label: 'Visitas' },
			{ db: 'cmua', schema: 'lineaeco', table: 'gestiones_ambientales', label: 'Gestiones' },
			{ db: 'cmua', schema: 'lineaeco', table: 'estados', label: 'Estados' }
		]
	},
	{
		id: 'rcd',
		name: 'Residuos de Construcción y Demolición',
		shortName: 'RCD',
		description: 'Generadores, aprovechamiento, disposición final y grandes generadores de RCD',
		color: '#f59e0b',
		tables: [
			{ db: 'rcd', schema: 'rcd', table: 'info_gral', label: 'Generadores' },
			{ db: 'rcd', schema: 'rcd', table: 'reporte_aprovechamiento', label: 'Aprovechamiento' },
			{
				db: 'rcd',
				schema: 'rcd',
				table: 'reporte_disposicion_final',
				label: 'Disposición final'
			},
			{ db: 'rcd', schema: 'rcd', table: 'gran_generador', label: 'Grandes generadores' },
			{ db: 'rcd', schema: 'rcd', table: 'tipo_rcd', label: 'Tipos RCD' }
		]
	},
	{
		id: 'ivc',
		name: 'Inspección, Vigilancia y Control',
		shortName: 'IVC',
		description: 'Visitas de inspección, hallazgos, medidas preventivas y control ambiental',
		color: '#3b82f6',
		tables: [
			{ db: 'cmua', schema: 'alphanumeric', table: 'ivc_visita', label: 'Visitas' },
			{ db: 'cmua', schema: 'alphanumeric', table: 'ivc_detalle', label: 'Detalle' },
			{ db: 'cmua', schema: 'alphanumeric', table: 'ivc_operativo', label: 'Operativos' },
			{
				db: 'cmua',
				schema: 'alphanumeric',
				table: 'ivc_medida_preventiva',
				label: 'Medidas preventivas'
			},
			{
				db: 'cmua',
				schema: 'alphanumeric',
				table: 'ivc_clasificacion',
				label: 'Clasificaciones'
			}
		]
	},
	{
		id: 'sancionatorios',
		name: 'Procesos Sancionatorios',
		shortName: 'Sancionatorios',
		description:
			'Procesos administrativos sancionatorios: etapas, infracciones y sanciones',
		color: '#8b5cf6',
		tables: [
			{
				db: 'cmua',
				schema: 'alphanumeric',
				table: 'ps_proceso_sancionatorio',
				label: 'Procesos'
			},
			{
				db: 'cmua',
				schema: 'alphanumeric',
				table: 'ps_etapa_x_proceso',
				label: 'Etapas por proceso'
			},
			{
				db: 'cmua',
				schema: 'alphanumeric',
				table: 'ps_recurso_afectado',
				label: 'Recursos afectados'
			},
			{
				db: 'cmua',
				schema: 'alphanumeric',
				table: 'ps_tipo_infraccion',
				label: 'Tipos de infracción'
			}
		]
	},
	{
		id: 'recurso-hidrico',
		name: 'Recurso Hídrico Subterráneo',
		shortName: 'Recurso hídrico',
		description:
			'Aguas subterráneas: concesiones, pozos, captaciones, usuarios y monitoreo',
		color: '#06b6d4',
		tables: [
			{ db: 'cmua', schema: 'alphanumeric', table: 'rh_casub_pozo', label: 'Pozos' },
			{ db: 'cmua', schema: 'alphanumeric', table: 'rh_casub_captacion', label: 'Captaciones' },
			{
				db: 'cmua',
				schema: 'alphanumeric',
				table: 'rh_casub_usuario_agua',
				label: 'Usuarios agua'
			},
			{ db: 'cmua', schema: 'alphanumeric', table: 'rh_casub_visita', label: 'Visitas' },
			{ db: 'cmua', schema: 'alphanumeric', table: 'rh_casub_consumo', label: 'Consumo' }
		]
	},
	{
		id: 'gae',
		name: 'Gestión Ambiental Empresarial',
		shortName: 'GAE',
		description:
			'RESPEL, RUA, PCB y sustancias químicas: gestión ambiental del sector productivo',
		color: '#10b981',
		tables: [
			{
				db: 'cmua',
				schema: 'alphanumeric',
				table: 'gae_respel_info_establecimiento_coord',
				label: 'Establecimientos RESPEL'
			},
			{
				db: 'cmua',
				schema: 'alphanumeric',
				table: 'gae_respel_gen_manejo_residuos_desechos_pelig',
				label: 'Manejo residuos peligrosos'
			},
			{
				db: 'cmua',
				schema: 'alphanumeric',
				table: 'gae_rua_info_establecimiento_coord',
				label: 'Establecimientos RUA'
			},
			{
				db: 'cmua',
				schema: 'alphanumeric',
				table: 'gae_rua_vertimiento_tratado',
				label: 'Vertimientos'
			},
			{
				db: 'cmua',
				schema: 'alphanumeric',
				table: 'gae_sq_sustancias_quimicas',
				label: 'Sustancias químicas'
			}
		]
	},
	{
		id: 'territorio',
		name: 'Territorio y Geografía',
		shortName: 'Territorio',
		description:
			'Comunas, corregimientos, barrios, hidrología, geología y distribución territorial',
		color: '#64748b',
		tables: [
			{ db: 'cmua', schema: 'geographic', table: 'comunas', label: 'Comunas' },
			{ db: 'cmua', schema: 'geographic', table: 'corregimientos', label: 'Corregimientos' },
			{ db: 'cmua', schema: 'geographic', table: 'barrios_sectores', label: 'Barrios' },
			{ db: 'cmua', schema: 'geographic', table: 'veredas', label: 'Veredas' },
			{
				db: 'cmua',
				schema: 'geographic',
				table: 'hid_sup_area_drenaje',
				label: 'Áreas de drenaje'
			}
		]
	}
];

export function getDomain(id: string): DomainConfig | undefined {
	return DOMAINS.find((d) => d.id === id);
}
