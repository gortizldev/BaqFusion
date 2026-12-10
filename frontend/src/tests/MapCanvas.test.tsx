import type { ComponentProps } from 'react';
import { render, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createInitialLayerVisibility } from '@/features/map-explorer/layersConfig';
import { MapCanvas } from '@/features/map-explorer/MapCanvas';

const { fakeMap, mapLoad } = vi.hoisted(() => ({
  fakeMap: {
    resize: vi.fn(),
    triggerRepaint: vi.fn(),
    easeTo: vi.fn(),
    getZoom: vi.fn(() => 12.15),
    getStyle: vi.fn(() => ({
      sources: { openmaptiles: { type: 'vector' } },
      layers: [{ id: 'place-label', type: 'symbol' }],
    })),
    getLayer: vi.fn(() => undefined),
    addLayer: vi.fn(),
    setLayoutProperty: vi.fn(),
    isStyleLoaded: vi.fn(() => true),
    on: vi.fn(),
    once: vi.fn(),
    off: vi.fn(),
    getCanvas: vi.fn(() => undefined),
  },
  mapLoad: { current: null as null | (() => void) },
}));

vi.mock('react-map-gl/maplibre', async () => {
  const React = await import('react');
  const Map = React.forwardRef<unknown, Record<string, unknown>>((props, ref) => {
    React.useImperativeHandle(ref, () => ({
      getMap: () => fakeMap,
      zoomIn: vi.fn(),
      zoomOut: vi.fn(),
    }));
    React.useEffect(() => {
      mapLoad.current = props.onLoad as (() => void) | undefined ?? null;
    }, [props.onLoad]);
    return React.createElement('div', { 'data-testid': 'mock-map' }, props.children as React.ReactNode);
  });
  return {
    default: Map,
    Layer: ({ children }: { children?: React.ReactNode }) => children ?? null,
    Source: ({ children }: { children?: React.ReactNode }) => children ?? null,
    Popup: () => null,
  };
});

const emptyCollection = {
  type: 'FeatureCollection',
  features: [],
  meta: {
    version_contrato: '1.0.0',
    datos_sinteticos: true,
    fecha_corte: '2026-12-09',
  },
};

const baseProps: ComponentProps<typeof MapCanvas> = {
  role: 'funcionario',
  isDark: false,
  basemap: 'local',
  dimension: '2d',
  vizMode: 'riesgo',
  layers: createInitialLayerVisibility(),
  zones: emptyCollection as ComponentProps<typeof MapCanvas>['zones'],
  propertiesGeoJSON: null,
  cauces: emptyCollection as ComponentProps<typeof MapCanvas>['cauces'],
  estaciones: emptyCollection as ComponentProps<typeof MapCanvas>['estaciones'],
  selectedEntity: null,
  onSelectEntity: vi.fn(),
};

describe('MapCanvas dimension transitions', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    fakeMap.resize.mockClear();
    fakeMap.triggerRepaint.mockClear();
    fakeMap.easeTo.mockClear();
    fakeMap.addLayer.mockClear();
    mapLoad.current = null;
  });

  it('applies 3D camera after load without theme switch and returns the camera to 2D', async () => {
    Object.defineProperty(window, 'WebGLRenderingContext', {
      configurable: true,
      value: function WebGLRenderingContext() {},
    });
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({} as WebGLRenderingContext);

    const { rerender } = render(<MapCanvas {...baseProps} />);
    rerender(
      <MapCanvas
        {...baseProps}
        dimension="3d"
      />,
    );
    // User can switch to 3D while the underlying map is still loading.
    expect(fakeMap.easeTo).not.toHaveBeenCalled();
    mapLoad.current?.();
    await waitFor(() => expect(fakeMap.easeTo).toHaveBeenCalledWith(
      expect.objectContaining({ pitch: 58, bearing: -18, zoom: 14.2 }),
    ));
    expect(fakeMap.resize).toHaveBeenCalled();
    expect(fakeMap.triggerRepaint).toHaveBeenCalled();
    expect(fakeMap.addLayer).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'baq-buildings-3d',
        type: 'fill-extrusion',
        source: 'openmaptiles',
        'source-layer': 'building',
      }),
      'place-label',
    );

    fakeMap.easeTo.mockClear();
    rerender(<MapCanvas {...baseProps} />);
    await waitFor(() => expect(fakeMap.easeTo).toHaveBeenCalledWith(
      expect.objectContaining({ pitch: 0, bearing: 0 }),
    ));
  });
});
