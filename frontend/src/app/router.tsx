import { lazy, Suspense } from 'react';
import { createBrowserRouter, type RouteObject } from 'react-router-dom';
import { NAV_MODULES } from '@/app/navigation';
import { AppShell } from '@/layouts/AppShell';
import { AuthPage } from '@/pages/AuthPage';
import { LandingPage } from '@/pages/LandingPage';
import { ModulePlaceholderPage } from '@/pages/ModulePlaceholderPage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { OverviewPage } from '@/pages/OverviewPage';
import { PropertiesPage } from '@/pages/PropertiesPage';
import { PublicLookupPage } from '@/pages/PublicLookupPage';

const MapExplorerPage = lazy(() =>
  import('@/pages/MapExplorerPage').then((module) => ({ default: module.MapExplorerPage })),
);

const SimulationPage = lazy(() =>
  import('@/features/simulation/SimulationPage').then((module) => ({ default: module.SimulationPage })),
);

const PreventionPlannerPage = lazy(() =>
  import('@/pages/PreventionPlannerPage').then((module) => ({ default: module.PreventionPlannerPage })),
);

const OptimizationPage = lazy(() =>
  import('@/features/optimization/OptimizationPage').then((module) => ({ default: module.OptimizationPage })),
);

const MonitorPage = lazy(() =>
  import('@/features/monitoring/MonitorPage').then((module) => ({ default: module.MonitorPage })),
);

const TimeLensPage = lazy(() =>
  import('@/features/timelens/TimeLensPage').then((module) => ({ default: module.TimeLensPage })),
);

const MlLabPage = lazy(() =>
  import('@/features/ml-lab/MlLabPage').then((module) => ({ default: module.MlLabPage })),
);

const pendingModuleRoutes: RouteObject[] = NAV_MODULES.filter(
  (item) => item.status === 'pending',
).map((item) => ({
  path: item.path.replace(/^\//, ''),
  element: <ModulePlaceholderPage module={item} />,
}));

export const appRoutes: RouteObject[] = [
  {
    path: '/',
    element: <LandingPage />,
  },
  {
    path: '/acceso',
    element: <AuthPage />,
  },
  {
    element: <AppShell />,
    children: [
      {
        path: '/panorama',
        element: <OverviewPage />,
      },
      {
        path: '/mapa-riesgos',
        element: (
          <Suspense fallback={<div className="route-loading" role="status">Cargando explorador territorial…</div>}>
            <MapExplorerPage />
          </Suspense>
        ),
      },
      {
        path: '/inmuebles',
        element: <PropertiesPage />,
      },
      {
        path: '/inmuebles/:id',
        element: <PropertiesPage />,
      },
      {
        path: '/consulta-publica',
        element: <PublicLookupPage />,
      },
      {
        path: '/planes-prevencion',
        element: (
          <Suspense fallback={<div className="route-loading" role="status">Cargando BAQ Planner…</div>}>
            <PreventionPlannerPage />
          </Suspense>
        ),
      },
      {
        path: '/simulador',
        element: (
          <Suspense fallback={<div className="route-loading" role="status">Cargando BAQ Twin…</div>}>
            <SimulationPage />
          </Suspense>
        ),
      },
      {
        path: '/optimizacion',
        element: (
          <Suspense fallback={<div className="route-loading" role="status">Cargando BAQ Optimizer…</div>}>
            <OptimizationPage />
          </Suspense>
        ),
      },
      {
        path: '/monitoreo',
        element: <Suspense fallback={<div className="route-loading" role="status">Cargando BAQ Monitor…</div>}><MonitorPage /></Suspense>,
      },
      {
        path: '/analisis-historico',
        element: <Suspense fallback={<div className="route-loading" role="status">Cargando BAQ TimeLens…</div>}><TimeLensPage /></Suspense>,
      },
      {
        path: '/laboratorio-ml',
        element: <Suspense fallback={<div className="route-loading" role="status">Cargando BAQ Intelligence Lab…</div>}><MlLabPage /></Suspense>,
      },
      ...pendingModuleRoutes,
      {
        path: '*',
        element: <NotFoundPage />,
      },
    ],
  },
];

export const router = createBrowserRouter(appRoutes);
