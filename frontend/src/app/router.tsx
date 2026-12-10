import { lazy, Suspense } from 'react';
import { createBrowserRouter, Navigate, type RouteObject } from 'react-router-dom';
import { NAV_MODULES } from '@/app/navigation';
import { CopilotSessionProvider } from '@/features/copilot/CopilotSession';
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

const CopilotPage = lazy(() =>
  import('@/features/copilot/CopilotPage').then((module) => ({ default: module.CopilotPage })),
);

const FieldVisitsPage = lazy(() =>
  import('@/features/field-visits/FieldVisitsPage').then((module) => ({
    default: module.FieldVisitsPage,
  })),
);

const ReportsPage = lazy(() =>
  import('@/features/reports/ReportsPage').then((module) => ({ default: module.ReportsPage })),
);

const AlertsPage = lazy(() =>
  import('@/features/alerts/AlertsPage').then((module) => ({ default: module.AlertsPage })),
);

const CitizenSessionProvider = lazy(() =>
  import('@/features/citizen/CitizenSessionContext').then((module) => ({
    default: module.CitizenSessionProvider,
  })),
);

const CitizenLayout = lazy(() =>
  import('@/features/citizen/CitizenLayout').then((module) => ({ default: module.CitizenLayout })),
);

const CitizenHomePage = lazy(() =>
  import('@/features/citizen/CitizenHomePage').then((module) => ({
    default: module.CitizenHomePage,
  })),
);

const CitizenMapPage = lazy(() =>
  import('@/features/citizen/CitizenMapPage').then((module) => ({
    default: module.CitizenMapPage,
  })),
);

const CitizenAlertsPage = lazy(() =>
  import('@/features/citizen/CitizenAlertsPage').then((module) => ({
    default: module.CitizenAlertsPage,
  })),
);

const CitizenProfilePage = lazy(() =>
  import('@/features/citizen/CitizenProfilePage').then((module) => ({
    default: module.CitizenProfilePage,
  })),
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
    path: '/ciudadano',
    element: (
      <Suspense fallback={<div className="route-loading" role="status">Cargando BAQ Citizen…</div>}>
        <CitizenSessionProvider>
          <CitizenLayout />
        </CitizenSessionProvider>
      </Suspense>
    ),
    children: [
      { index: true, element: <CitizenHomePage /> },
      { path: 'mapa', element: <CitizenMapPage /> },
      { path: 'alertas', element: <CitizenAlertsPage /> },
      { path: 'perfil', element: <CitizenProfilePage /> },
    ],
  },
  {
    element: <CopilotSessionProvider><AppShell /></CopilotSessionProvider>,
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
      {
        path: '/visitas-campo',
        element: (
          <Suspense fallback={<div className="route-loading" role="status">Cargando BAQ Field…</div>}>
            <FieldVisitsPage />
          </Suspense>
        ),
      },
      {
        path: '/alertas',
        element: (
          <Suspense fallback={<div className="route-loading" role="status">Cargando BAQ Alerts…</div>}>
            <AlertsPage />
          </Suspense>
        ),
      },
      {
        path: '/copilot',
        element: <Suspense fallback={<div className="route-loading" role="status">Cargando BAQ Copilot…</div>}><CopilotPage /></Suspense>,
      },
      {
        path: '/informes',
        element: <Suspense fallback={<div className="route-loading" role="status">Cargando BAQ Reports…</div>}><ReportsPage /></Suspense>,
      },
      { path: '/reportes', element: <Navigate to="/informes" replace /> },
      ...pendingModuleRoutes,
      {
        path: '*',
        element: <NotFoundPage />,
      },
    ],
  },
];

export const router = createBrowserRouter(appRoutes);
