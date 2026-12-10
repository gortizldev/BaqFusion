import type { UserRole } from './domain';

export type NavGroupId = 'panorama' | 'decisiones' | 'seguimiento' | 'gestion';

export type ModuleStatus = 'implemented' | 'pending';

export type ModuleIconName =
  | 'LayoutDashboard'
  | 'Map'
  | 'Building2'
  | 'ClipboardList'
  | 'SlidersHorizontal'
  | 'Wallet'
  | 'CloudRain'
  | 'History'
  | 'Footprints'
  | 'FileBarChart2'
  | 'FlaskConical'
  | 'ShieldCheck'
  | 'Users';

export interface NavModuleItem {
  id: string;
  path: string;
  label: string;
  shortDescription: string;
  group: NavGroupId;
  status: ModuleStatus;
  iconName: ModuleIconName;
  allowedRoles: UserRole[];
  requiredPermission?: string;
  roadmapTask?: string;
  plannedCapabilities?: string[];
  integrationNote?: string;
}

export interface NavGroupMeta {
  id: NavGroupId;
  label: string;
}
