import { createBrowserRouter, type RouteObject } from 'react-router-dom';
import { NAV_MODULES } from '@/app/navigation';
import { AppShell } from '@/layouts/AppShell';
import { ModulePlaceholderPage } from '@/pages/ModulePlaceholderPage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { OverviewPage } from '@/pages/OverviewPage';
import { PublicLookupPage } from '@/pages/PublicLookupPage';

const pendingModuleRoutes: RouteObject[] = NAV_MODULES.filter(
  (item) => item.status === 'pending',
).map((item) => ({
  path: item.path.replace(/^\//, ''),
  element: <ModulePlaceholderPage module={item} />,
}));

export const appRoutes: RouteObject[] = [
  {
    path: '/',
    element: <AppShell />,
    children: [
      {
        index: true,
        element: <OverviewPage />,
      },
      {
        path: 'consulta-publica',
        element: <PublicLookupPage />,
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
