import { describe, expect, it } from 'vitest';
import { availableHazards, defaultHazards, exploreTerritory } from './territory';

describe('Exploración territorial de SIM-001', () => {
  it.each([
    ['ZI-01', 'inundacion', 95],
    ['ZD-01', 'deslizamiento', 70],
    ['ZF-01', 'incendio_forestal', 50],
  ] as const)('lee geometrías y pares iniciales de %s independientemente de los escenarios', (zone, hazard, count) => {
    const territory = exploreTerritory({ zone, hazards: [hazard] });
    expect(territory.metrics.evaluations).toBe(count);
    expect(territory.rows.every((row) => row.id_zona === zone && row.tipo_amenaza === hazard)).toBe(true);
    expect(territory.zones.features.map((feature) => feature.properties.id_zona)).toEqual([zone, zone]);
    expect(territory.bounds).toBeDefined();
  });

  it('conserva el límite declarado cuando la amenaza secundaria carece de polígonos en esa zona', () => {
    expect(availableHazards('ZI-05')).toEqual(['inundacion', 'deslizamiento']);
    expect(defaultHazards('ZI-05')).toEqual(['inundacion']);
    const secondary = exploreTerritory({ zone: 'ZI-05', hazards: ['deslizamiento'] });
    expect(secondary.metrics.evaluations).toBe(8);
    expect(secondary.zones.features.every((feature) => feature.properties.comparison_boundary_only)).toBe(true);
  });
});
