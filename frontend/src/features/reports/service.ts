import type { Objective, OptimizeRequest } from '@/features/optimization/model';
import type { Profile } from '@/features/simulation/types';
import { ApiError, fetchJson, getApiBaseUrl } from '@/services/apiClient';
import type { AmenazaCodigo } from '@/types/contracts';
import { buildBearerHeaders } from '@/types/session';

export type ReportType = 'diagnostico' | 'prevencion' | 'inmueble' | 'simulacion' | 'optimizacion' | 'evidencia';
type CsvType = Exclude<ReportType, 'diagnostico' | 'inmueble' | 'evidencia'> | 'ranking';

export interface ReportHandoff {
  tipo: ReportType;
  snapshot?: string;
  id_zona?: string;
  id_inmueble?: string;
  amenaza?: AmenazaCodigo;
  localidad?: string;
  escenario?: Scenario;
  presupuesto_cop?: number;
  objetivo?: Objective;
}

interface Scenario {
  snapshot: string;
  id_zona: string | null;
  amenazas: AmenazaCodigo[];
  ids_intervencion: string[];
  ids_estrategia: string[];
  perfil: Profile;
  aceptar_validacion_condicionada: boolean;
}

export interface ReportsCatalog {
  snapshot: string;
  fecha_corte: string;
  aviso: string;
  informes: {
    tipo: ReportType;
    titulo: string;
    descripcion: string;
    contenido: string[];
    exportacion: CsvType | null;
  }[];
  zonas: {
    id_zona: string;
    nombre: string;
    localidad: string;
    amenazas: AmenazaCodigo[];
    id_plan: string | null;
  }[];
  version_optimizacion: string | null;
  puede_generar: boolean;
}

interface TerritorialInput {
  snapshot: string;
  id_zona?: string;
  amenaza?: AmenazaCodigo;
  localidad?: string;
  barrio?: string;
}

export type ReportRequest =
  | (TerritorialInput & { tipo: 'diagnostico' | 'ranking'; nivel?: string })
  | { tipo: 'prevencion'; snapshot: string; id_zona: string; amenaza: AmenazaCodigo }
  | { tipo: 'inmueble'; snapshot: string; id_inmueble: string; amenaza?: AmenazaCodigo }
  | { tipo: 'simulacion'; escenario: Scenario }
  | { tipo: 'evidencia'; snapshot: string }
  | { tipo: 'optimizacion'; snapshot: string; parametros: Omit<OptimizeRequest, 'version_configuracion'> & { version_configuracion: string } };

export function loadReports(token: string, signal: AbortSignal) {
  return fetchJson<ReportsCatalog>('/reports/catalogo', {
    headers: buildBearerHeaders(token),
    signal: AbortSignal.any([signal, AbortSignal.timeout(15_000)]),
  });
}

export interface ReportFile { blob: Blob; filename: string }

export async function requestReport(body: ReportRequest, format: 'pdf' | 'csv', token: string,
  signal: AbortSignal): Promise<ReportFile> {
  const endpoint = format === 'pdf' ? 'generar' : 'exportar';
  const mime = format === 'pdf' ? 'application/pdf' : 'text/csv';
  const response = await fetch(`${getApiBaseUrl()}/reports/${endpoint}`, {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { ...buildBearerHeaders(token), Accept: mime, 'Content-Type': 'application/json' },
    signal: AbortSignal.any([signal, AbortSignal.timeout(45_000)]),
  }).catch((error: unknown) => {
    if (error instanceof TypeError) throw new Error('No se pudo conectar con FastAPI.');
    if (error instanceof DOMException && error.name === 'TimeoutError') {
      throw new Error('La generación superó el tiempo de espera.');
    }
    throw error;
  });
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    throw new ApiError(response.status, typeof error?.mensaje === 'string'
      ? error.mensaje : `No se pudo generar el archivo (código ${response.status}).`);
  }
  const filename = response.headers.get('Content-Disposition')?.match(/filename="([A-Za-z0-9._-]+)"/i)?.[1];
  if (!filename?.endsWith(`.${format}`) || response.headers.get('Content-Type')?.split(';')[0] !== mime) {
    throw new Error('FastAPI devolvió un archivo con tipo o nombre inesperado.');
  }
  return { blob: await response.blob(), filename };
}

export function downloadReport(file: ReportFile) {
  const url = URL.createObjectURL(file.blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.filename;
  document.body.append(link);
  try {
    link.click();
  } finally {
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
