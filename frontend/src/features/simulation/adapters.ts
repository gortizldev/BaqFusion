import type { Comparison, LocalResult, TwinFixture, TwinResponseV1 } from './types';

export const pairKey = (row: Pick<Comparison, 'id_inmueble' | 'tipo_amenaza'>) =>
  `${row.id_inmueble}:${row.tipo_amenaza}`;

export function adaptFixture(
  baseline: TwinFixture['baseline'],
  profile: TwinFixture['scenarios'][string]['profiles']['intermedio'],
  sensitivity: LocalResult['sensitivity'],
): LocalResult {
  const differences = new Map(profile.overrides.map((row) => [pairKey(row), row]));
  return {
    metadata: profile.metadata,
    indicators: profile.indicators,
    comparisons: baseline.map((row) => differences.get(pairKey(row)) ?? row),
    sensitivity,
  };
}

export function adaptResponse(response: TwinResponseV1) {
  return {
    hypothetical: response.escenario_hipotetico,
    request: response.solicitud,
    assumptions: response.supuestos,
    changes: response.cambios,
    improvedProperties: response.inmuebles_bajan_nivel,
    peopleWithLowerLevel: response.personas_bajan_nivel,
    criticalProperties: {
      before: response.inmuebles_criticos_antes,
      after: response.inmuebles_criticos_despues,
    },
    source: response.meta,
  };
}
