import { setWorkerUrl } from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';

// Vite must emit MapLibre's worker as a same-origin asset in both dev and build.
setWorkerUrl(workerUrl);
