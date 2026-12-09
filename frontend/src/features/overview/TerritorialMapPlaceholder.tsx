import { ArrowUpRight, Layers3, Map, Radio, Waves } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { HazardType, UserRole } from '@/types/domain';
import { HAZARD_META } from '@/utils/riskMeta';

interface TerritorialMapPlaceholderProps {
  hazard: HazardType;
  role: UserRole;
}

/** Compact visual gateway into the live map; the artwork is intentionally abstract. */
export function TerritorialMapPlaceholder({ hazard, role }: TerritorialMapPlaceholderProps) {
  const hazardMeta = HAZARD_META[hazard];
  const HazardIcon = hazardMeta.icon;

  return (
    <section className="surface-panel h-full overflow-hidden" aria-labelledby="map-preview-title">
      <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-md border border-border bg-surface-graphite text-brand-coral"><Map className="h-4 w-4" aria-hidden="true" /></span>
          <div><h3 id="map-preview-title" className="text-sm font-medium">Explorador territorial</h3><p className="text-[11px] text-muted-foreground">Mapa geográfico · conjunto sintético</p></div>
        </div>
        <span className="inline-flex items-center gap-1.5 font-mono text-[10px] text-muted-foreground"><span className="h-1.5 w-1.5 rounded-full bg-brand-coral" />2D / 3D</span>
      </div>
      <div className="topographic-field relative min-h-60 overflow-hidden bg-surface-ink p-4 sm:min-h-72">
        <div aria-hidden="true" className="absolute inset-0 opacity-60" style={{backgroundImage:'linear-gradient(28deg, transparent 47%, rgb(99 161 255 / .12) 47.2%, transparent 47.8%), linear-gradient(112deg, transparent 34%, rgb(255 255 255 / .07) 34.2%, transparent 34.7%), linear-gradient(160deg, transparent 68%, rgb(255 99 99 / .18) 68.2%, transparent 68.8%)'}} />
        <div className="relative flex h-full min-h-52 flex-col justify-between sm:min-h-64">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <span className="inline-flex items-center gap-2 rounded-md border border-border bg-surface-obsidian/90 px-2.5 py-1.5 text-xs"><HazardIcon className="h-3.5 w-3.5 text-brand-coral" aria-hidden="true" />{hazardMeta.shortLabel}</span>
            <span className="rounded-md border border-border bg-surface-obsidian/90 px-2.5 py-1.5 text-[10px] text-muted-foreground">{role === 'publico' ? 'Agregado público' : 'Vista operativa demo'}</span>
          </div>
          <div className="mx-auto flex w-full max-w-md flex-1 items-center justify-center py-5" aria-hidden="true">
            <svg viewBox="0 0 420 150" className="h-36 w-full overflow-visible sm:h-44">
              <path d="M7 118 C54 98 62 102 102 69 S159 76 195 45 244 60 278 32 341 44 412 8" fill="none" stroke="rgb(99 161 255 / .58)" strokeWidth="2" strokeDasharray="5 7" />
              <path d="M18 13 C60 29 74 15 119 47 S172 36 209 79 267 68 308 102 365 103 407 140" fill="none" stroke="rgb(255 255 255 / .18)" strokeWidth="1" />
              <path d="M42 108 L82 70 135 82 168 49 220 61 255 37 303 50 343 26 387 37 369 85 333 111 286 101 249 128 197 112 155 137 103 116Z" fill="rgb(255 99 99 / .09)" stroke="rgb(255 99 99 / .48)" strokeWidth="1.2" />
              {[[82,70],[135,82],[168,49],[220,61],[255,37],[303,50],[343,26],[197,112],[286,101],[369,85],[103,116],[249,128]].map(([x,y], index) => <circle key={index} cx={x} cy={y} r={index % 3 === 0 ? 4 : 2.8} fill={index % 3 === 0 ? '#ff6363' : '#d9e1ed'} stroke="#111214" strokeWidth="2" />)}
            </svg>
          </div>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="flex flex-wrap gap-x-4 gap-y-2 text-[10px] text-muted-foreground">
              <span className="inline-flex items-center gap-1.5"><Waves className="h-3 w-3 text-brand-blue" />Cauces</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-brand-coral" />Zonas de amenaza demo</span>
              <span className="inline-flex items-center gap-1.5"><Layers3 className="h-3 w-3" />Capas analíticas</span>
            </div>
            <Link to="/mapa-riesgos" className="inline-flex min-h-9 items-center gap-2 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground transition hover:brightness-110">Abrir explorador<ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" /></Link>
          </div>
        </div>
      </div>
      <div className="flex items-center justify-between gap-3 border-t border-border px-4 py-2.5 text-[10px] text-muted-foreground"><span>Vista previa gráfica, no geográfica; no representa inmuebles reales.</span><span className="inline-flex items-center gap-1.5 font-mono"><Radio className="h-3 w-3" />API-001 pendiente</span></div>
    </section>
  );
}
