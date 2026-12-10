import {
  Building2,
  ClipboardList,
  CloudRain,
  FileBarChart2,
  FlaskConical,
  Footprints,
  History,
  LayoutDashboard,
  Map,
  ShieldCheck,
  SlidersHorizontal,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import type { ModuleIconName } from '@/types/navigation';

const MODULE_ICONS: Record<ModuleIconName, LucideIcon> = {
  LayoutDashboard,
  Map,
  Building2,
  ClipboardList,
  SlidersHorizontal,
  Wallet,
  CloudRain,
  History,
  Footprints,
  FileBarChart2,
  FlaskConical,
  ShieldCheck,
  Users,
};

interface ModuleIconProps {
  name: ModuleIconName;
  className?: string;
}

export function ModuleIcon({ name, className = 'h-4 w-4' }: ModuleIconProps) {
  const Icon = MODULE_ICONS[name];
  return <Icon className={className} aria-hidden="true" />;
}
