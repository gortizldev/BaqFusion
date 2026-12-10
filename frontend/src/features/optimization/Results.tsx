import { useState } from 'react';
import { ChartColumn, ListChecks } from 'lucide-react';
import { useInRouterContext, useNavigate } from 'react-router-dom';
import { useAppContext } from '@/app/providers/AppContext';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { AMENAZA_CONTRACT_META, DISPLAY_RISK_META } from '@/utils/contractMeta';
import { InvestmentMap } from './InvestmentMap';
import { formatCOP, formatNumber, groupByCost, objectives, solverLabel, type Algorithm, type Coverage, type OptimizeResult } from './model';
import type { OptimizerData } from './service';
import { prepareTwinHandoff } from './twinHandoff';
import historical from './historical.json';

const profiles = ['conservador', 'intermedio', 'optimista'] as const;
const percent = (value: number | null) => value === null ? 'No aplicable' : `${formatNumber(value)} %`;
const seconds = (value: number | null) => value === null ? 'Sin información' : `${formatNumber(value)} s`;
function people(coverage: Coverage) {
  return coverage.personas === null
    ? `${formatNumber(coverage.personas_conocidas)} conocidas · dato pendiente en ${coverage.inmuebles_con_poblacion_desconocida} inmuebles`
    : formatNumber(coverage.personas);
}

function Bar({ value, max, alternative = false }: { value: number; max: number; alternative?: boolean }) {
  return <div aria-hidden="true" className="h-2 w-full overflow-hidden rounded-full bg-muted">
    <div className={`h-full rounded-full ${alternative ? 'bg-slate-500 dark:bg-slate-400' : 'bg-teal-700 dark:bg-teal-400'}`}
      style={{ width: `${max > 0 ? Math.min(100, Math.max(0, value / max * 100)) : 0}%` }} />
  </div>;
}

function AlgorithmComparison({ result }: { result: OptimizeResult }) {
  const { milp, voraz, limite_solver_segundos } = result.detalle_solver;
  const rows: [string, (algorithm: Algorithm) => string][] = [
    ['Estado', ({ solucion }) => solverLabel(solucion.status)],
    ['Inversión', ({ indicadores }) => formatCOP(indicadores.utilizado_cop)],
    ['Valor objetivo lineal', ({ indicadores }) => formatNumber(indicadores.objetivo_lineal)],
    ['Reducción media lineal (puntos)', ({ indicadores }) => formatNumber(indicadores.reduccion_media_aproximada)],
    ['Reducción media conjunta (puntos)', ({ indicadores }) => formatNumber(indicadores.reduccion_media_reevaluada)],
    ['Inmuebles cubiertos', ({ indicadores }) => formatNumber(indicadores.cobertura_seleccionada.inmuebles)],
    ['Personas potencialmente cubiertas', ({ indicadores }) => people(indicadores.cobertura_seleccionada)],
    ['Medidas', ({ indicadores }) => formatNumber(indicadores.seleccionadas)],
    ['Restricciones verificadas', ({ indicadores }) => indicadores.restricciones_satisfechas ? 'Sí' : 'Sin confirmación'],
    ['Tiempo del solver', ({ indicadores }) => seconds(indicadores.segundos_solver)],
    ['Tiempo de reevaluación', ({ indicadores }) => seconds(indicadores.segundos_reevaluacion)],
    ['Brecha del modelo lineal', ({ indicadores }) => indicadores.brecha_milp === null ? 'Sin información' : percent(indicadores.brecha_milp * 100)],
  ];
  return <Card className="min-w-0">
    <CardHeader><CardTitle className="flex items-center gap-2"><ChartColumn aria-hidden="true" className="size-4" /> MILP y método voraz</CardTitle>
      <CardDescription>Comparación bajo el mismo objetivo, presupuesto y restricciones. Límite de resolución MILP de {limite_solver_segundos} s.</CardDescription></CardHeader>
    <CardContent className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        {([['MILP', milp], ['Voraz', voraz]] as const).map(([label, algorithm], index) => <div key={label} className="space-y-2 rounded-lg border p-3">
          <div className="flex flex-wrap justify-between gap-1 text-sm"><strong>{label}</strong><span>{formatCOP(algorithm.indicadores.utilizado_cop)}</span></div>
          <Bar value={algorithm.indicadores.utilizado_cop} max={result.solicitud.presupuesto_cop} alternative={index === 1} />
          <p className="text-xs text-muted-foreground">Del presupuesto disponible</p>
        </div>)}
      </div>
      <Table aria-label="Comparación de algoritmos">
        <TableHeader><TableRow><TableHead scope="col">Indicador</TableHead><TableHead scope="col">MILP</TableHead><TableHead scope="col">Voraz</TableHead></TableRow></TableHeader>
        <TableBody>{rows.map(([label, value]) => <TableRow key={label}>
          <th scope="row" className="p-2 text-left font-medium whitespace-normal">{label}</th>
          <TableCell className="whitespace-normal">{value(milp)}</TableCell><TableCell className="whitespace-normal">{value(voraz)}</TableCell>
        </TableRow>)}</TableBody>
      </Table>
      <p className="text-sm text-muted-foreground">El criterio lineal aproxima beneficios aislados. BAQ Twin aplica todas las medidas de cada cartera y recalcula el índice en conjunto. Cualquiera de las dos carteras puede obtener un mejor efecto conjunto.</p>
    </CardContent>
  </Card>;
}

function Sensitivity({ result }: { result: OptimizeResult }) {
  return <Card>
    <CardHeader><CardTitle>Sensibilidad de la cartera MILP</CardTitle><CardDescription>Las medidas permanecen fijas. Cambia la eficacia hipotética aplicada a sus componentes.</CardDescription></CardHeader>
    <CardContent className="space-y-3">
      <Table aria-label="Sensibilidad de cartera fija">
        <TableHeader><TableRow><TableHead scope="col">Perfil</TableHead><TableHead scope="col" className="whitespace-normal">Reducción media</TableHead><TableHead scope="col" className="whitespace-normal">Inmuebles que bajan</TableHead><TableHead scope="col" className="whitespace-normal">Pares altos reducidos</TableHead></TableRow></TableHeader>
        <TableBody>{profiles.map((profile) => {
          const detail = result.detalle_solver.sensibilidad[profile];
          return detail && <TableRow key={profile}><th scope="row" className="p-2 text-left capitalize">{profile}</th>
            <TableCell>{formatNumber(detail.reduccion_indice)}</TableCell><TableCell>{formatNumber(detail.inmuebles_bajan)}</TableCell><TableCell>{formatNumber(detail.altas_reducidas)}</TableCell>
          </TableRow>;
        })}</TableBody>
      </Table>
      <p className="text-sm text-muted-foreground">Estos ensayos condicionados muestran cómo cambian los efectos al variar los supuestos. La API evalúa la misma cartera bajo cada perfil. La reoptimización por perfil se muestra en el experimento histórico.</p>
    </CardContent>
  </Card>;
}

export function BudgetHistory() {
  const [budget, setBudget] = useState(250_000_000);
  const historicalCase = historical.rows.find((row) => row.budget === budget) ?? historical.rows[0];
  const max = Math.max(...historical.rows.flatMap(({ milp, greedy }) => [milp, greedy]));
  return <Card className="min-w-0">
    <CardHeader><CardTitle>Presupuesto e impacto</CardTitle><CardDescription>
      Experimento histórico OPT-001 v{historical.version} · snapshot sintético con corte {historical.cutoff}.
      Todas las zonas, objetivo de reducción del índice, perfil {historical.profile}, costos conocidos y visita asumida.
      Límite MILP de {historical.solverLimit} s.
    </CardDescription></CardHeader>
    <CardContent className="space-y-4">
      <p className="text-sm font-medium">Reducción media reevaluada por BAQ Twin (puntos)</p>
      <ul className="space-y-3" aria-label="Resultados históricos en cinco presupuestos">
        {historical.rows.map((row) => <li key={row.budget} className="grid gap-1.5 rounded-lg border p-2.5 sm:grid-cols-[7.5rem_1fr] sm:items-center">
          <Button size="sm" variant="outline" className="aria-pressed:border-primary" aria-pressed={budget === row.budget}
            onClick={() => setBudget(row.budget)}>{formatCOP(row.budget)}</Button>
          <div className="grid gap-1">
            <div className="grid grid-cols-[3rem_1fr_4.5rem] items-center gap-2 text-xs"><span>MILP</span><Bar value={row.milp} max={max} /><span className="text-right">{formatNumber(row.milp)}</span></div>
            <div className="grid grid-cols-[3rem_1fr_4.5rem] items-center gap-2 text-xs"><span>Voraz</span><Bar value={row.greedy} max={max} alternative /><span className="text-right">{formatNumber(row.greedy)}</span></div>
          </div>
        </li>)}
      </ul>
      <details className="rounded-lg border p-3">
        <summary className="cursor-pointer font-medium">Sensibilidad histórica · {formatCOP(historicalCase.budget)}</summary>
        <p className="my-2 text-sm text-muted-foreground">Reducción media en puntos. Reoptimizar permite elegir otras medidas bajo cada perfil. Son escenarios de eficacia hipotética, sin interpretación estadística.</p>
        <Table aria-label="Sensibilidad histórica">
          <TableHeader><TableRow><TableHead scope="col">Perfil</TableHead><TableHead scope="col">Cartera fija</TableHead><TableHead scope="col" className="whitespace-normal">Reoptimización</TableHead></TableRow></TableHeader>
          <TableBody>{profiles.map((profile) => {
            const alternative = historicalCase.sensitivity.reoptimizacion[profile];
            return <TableRow key={profile}><th scope="row" className="p-2 text-left capitalize">{profile}</th>
              <TableCell>{formatNumber(historicalCase.sensitivity.cartera_fija[profile])}</TableCell>
              <TableCell className="whitespace-normal">{formatNumber(alternative.reduccion_media)} · {alternative.cambio_cartera ? 'Cambia la cartera' : 'Misma cartera'}</TableCell>
            </TableRow>;
          })}</TableBody>
        </Table>
      </details>
    </CardContent>
  </Card>;
}

export function Formulation() {
  return <details className="rounded-xl border border-border bg-card p-4 text-sm">
    <summary className="cursor-pointer text-base font-semibold">¿Cómo se optimiza el presupuesto?</summary>
    <div className="mt-3 space-y-3">
      <p>La programación lineal entera mixta (MILP) elige variables binarias xᵢ para medidas, zₖ para líneas físicas de costo y yⱼ para beneficios aislados. Los beneficios representan inmuebles que bajan de nivel o se ponderan por población conocida, según el objetivo.</p>
      <ul className="list-disc space-y-1 pl-5">
        <li>Maximizar Σ wⱼ yⱼ. Una penalización menor a una unidad de beneficio favorece menor costo y menos medidas en los empates.</li>
        <li>Σ cₖ zₖ ≤ B. Cada línea física se cobra una sola vez, con xᵢ ≤ zₖ ≤ Σ xᵢ para las medidas de esa línea.</li>
        <li>yⱼ ≤ Σ xᵢ para las medidas que habilitan ese beneficio.</li>
        <li>Una precedencia exige xᵢ ≤ x_d y una incompatibilidad exige xᵢ + x_l ≤ 1. El motor filtra candidatas por elegibilidad antes de resolver.</li>
      </ul>
      <p>El método voraz prioriza el beneficio incremental por peso, bajo las mismas restricciones. BAQ Twin recalcula los efectos conjuntos y el cambio del índice de priorización. Su interpretación corresponde a un ensayo preventivo sobre datos sintéticos.</p>
      <p>El motor interno también admite reducción del índice, cobertura, cobertura de evaluaciones altas, vulnerabilidad e inspecciones. Su exposición requiere una extensión de la API.</p>
    </div>
  </details>;
}

const riskLevels = ['no_evaluable', 'bajo', 'moderado', 'alto', 'critico'] as const;

function SendPortfolioToTwinButton({
  disabled,
  onSend,
}: {
  disabled: boolean;
  onSend: (navigate: (to: string) => void) => void;
}) {
  const navigate = useNavigate();
  return (
    <Button
      type="button"
      variant="outline"
      disabled={disabled}
      aria-describedby="optimizer-handoff"
      onClick={() => onSend(navigate)}
    >
      Evaluar cartera en BAQ Twin
    </Button>
  );
}

export function Results({ result, data, stale }: { result: OptimizeResult; data: OptimizerData; stale: boolean }) {
  const { setTwinHandoff } = useAppContext();
  const inRouter = useInRouterContext();
  const [selectedId, setSelectedId] = useState('');
  const detail = result.detalle_solver;
  const metrics = detail.milp.indicadores;
  const plan = data.plans.find((item) => item.id_plan === result.solicitud.id_plan);
  const zone = plan?.id_zona ?? '';
  const selected = detail.milp.cartera.find((item) => item.id_intervencion === selectedId) ?? null;
  const planDetails = new Map(plan?.intervenciones.map((item) => [item.id_intervencion, item]));
  const names = new Map(data.catalog.estrategias.flatMap(({ tipos }) => tipos.map(({ id_medida, nombre }) => [id_medida, nombre] as const)));
  const handoff = prepareTwinHandoff(result, data.catalog.snapshot, zone, [...new Set(detail.milp.cartera.map((item) => item.tipo_amenaza))]);
  const indicators = [
    ['Disponible', formatCOP(metrics.presupuesto_cop)],
    ['Utilizado', formatCOP(metrics.utilizado_cop)],
    ['Restante', formatCOP(metrics.restante_cop)],
    ['Utilización', percent(metrics.presupuesto_cop ? metrics.utilizado_cop / metrics.presupuesto_cop * 100 : null)],
    ['Medidas seleccionadas', formatNumber(metrics.seleccionadas)],
    ['Líneas físicas', formatNumber(metrics.lineas_fisicas_seleccionadas)],
    ['Inmuebles únicos cubiertos', formatNumber(metrics.cobertura_seleccionada.inmuebles)],
    ['Personas potencialmente cubiertas', people(metrics.cobertura_seleccionada)],
    ['Reducción media (puntos)', formatNumber(metrics.reduccion_media_reevaluada)],
    ['Evaluaciones que mejoran', formatNumber(detail.milp.evaluaciones_mejoran)],
    ['Inmuebles que bajan de nivel', formatNumber(metrics.evaluacion.inmuebles_bajan)],
    ['Personas que bajan de nivel', formatNumber(metrics.evaluacion.personas_bajan)],
    ['Reducción relativa de pares críticos', percent(metrics.evaluacion.reduccion_criticas.relativa_pct)],
    ['Líneas pendientes del catálogo', formatNumber(metrics.costos_pendientes_catalogo)],
  ];
  return <>
    <Card className="min-w-0">
      <CardHeader>
        <CardTitle>Resultados de la optimización</CardTitle>
        <CardDescription>{zone} · {objectives[result.solicitud.objetivo].label} · Corte {result.meta.fecha_corte}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-primary/10 px-3 py-2 text-sm">
          <strong>{solverLabel(detail.milp.solucion.status)}</strong><span>Objetivo conjunto · {formatNumber(result.valor_objetivo)}</span>
        </div>
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">{indicators.map(([label, value]) => <div key={label} className="min-w-0 rounded-lg border p-2.5">
          <dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-1 text-sm font-semibold wrap-break-word sm:text-base">{value}</dd>
        </div>)}</dl>
        <details>
          <summary className="cursor-pointer text-sm font-semibold">Transiciones de nivel por evaluación</summary>
          <Table aria-label="Transiciones de nivel por evaluación">
            <TableHeader><TableRow><TableHead scope="col">Antes / después</TableHead>{riskLevels.map((level) => <TableHead key={level} scope="col">{DISPLAY_RISK_META[level].label}</TableHead>)}</TableRow></TableHeader>
            <TableBody>{riskLevels.map((before) => <TableRow key={before}>
              <th scope="row" className="p-2 text-left">{DISPLAY_RISK_META[before].label}</th>
              {riskLevels.map((after) => <TableCell key={after}>{formatNumber(metrics.evaluacion.matriz_pares[before]?.[after] ?? null)}</TableCell>)}
            </TableRow>)}</TableBody>
          </Table>
        </details>
        <details>
          <summary className="cursor-pointer text-sm font-semibold">Restricciones activas y supuestos</summary>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
            <li>Tope de {formatCOP(metrics.presupuesto_cop)} COP, ámbito {zone} y costos conocidos.</li>
            {[...new Set([...detail.restricciones, ...result.supuestos])].map((item) => <li key={item}>{item}</li>)}
          </ul>
          {Object.keys(metrics.motivos_exclusion).length > 0 && <dl className="mt-2 text-xs">
            {Object.entries(metrics.motivos_exclusion).map(([reason, count]) => <div key={reason} className="flex flex-wrap justify-between gap-1">
              <dt>{reason.replaceAll('_', ' ')}</dt><dd>{formatNumber(count)}</dd>
            </div>)}
          </dl>}
        </details>
      </CardContent>
    </Card>
    <AlgorithmComparison result={result} />
    <InvestmentMap data={data} zone={zone} portfolio={detail.milp.cartera} changes={detail.milp.cambios} measure={selected} />
    <Card>
      <CardHeader><CardTitle className="flex items-center gap-2"><ListChecks aria-hidden="true" className="size-4" /> Portafolio seleccionado</CardTitle>
        <CardDescription>Medidas MILP agrupadas por costo físico. El beneficio se evalúa para el conjunto de medidas.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {detail.milp.cartera.length === 0 && <p className="text-sm">La cartera está vacía con esta configuración.</p>}
        {selected && <Button size="sm" variant="outline" onClick={() => setSelectedId('')}>Mostrar cartera completa en el mapa</Button>}
        {Array.from(groupByCost(detail.milp.cartera), ([key, items]) => <details key={key} className="rounded-lg border border-border p-3">
          <summary className="cursor-pointer text-sm font-medium">{names.get(items[0].id_medida) ?? items[0].id_medida} · {formatCOP(items[0].costo.costo_estimado_cop)} · {items.length} {items.length === 1 ? 'medida' : 'medidas con costo compartido'}</summary>
          <ul className="mt-3 space-y-3">{items.map((item) => {
            const entry = planDetails.get(item.id_intervencion);
            return <li key={item.id_intervencion} className="space-y-2 rounded-lg bg-muted p-3 text-sm">
              <strong className="wrap-break-word">{item.id_intervencion}</strong>
              <p>{item.id_zona} · {AMENAZA_CONTRACT_META[item.tipo_amenaza].label} · {entry?.tipo.replaceAll('_', ' ') ?? 'Categoría sin información'} · {item.alcance}</p>
              <p>{item.inmuebles_objetivo.length} inmuebles · {formatNumber(entry?.personas_cubiertas ?? null)} personas · {item.estado.replaceAll('_', ' ')}</p>
              <p>{entry?.justificacion ?? item.objetivo}</p>
              {item.revision_profesional && <p>Requiere revisión profesional.</p>}
              {item.dependencias.length > 0 && <p>Dependencias · {item.dependencias.join(', ')}</p>}
              {item.restricciones.length > 0 && <p>Restricciones · {item.restricciones.join(' · ')}</p>}
              {item.incompatible_con.length > 0 && <p>Alternativas incompatibles · {item.incompatible_con.join(', ')}</p>}
              {item.informacion_para_ejecucion.length > 0 && <p>Información requerida · {item.informacion_para_ejecucion.join(' · ')}</p>}
              <Button size="sm" variant="outline" aria-pressed={selectedId === item.id_intervencion}
                onClick={() => setSelectedId((current) => current === item.id_intervencion ? '' : item.id_intervencion)}>Resaltar en el mapa</Button>
            </li>;
          })}</ul>
        </details>)}
        {inRouter ? (
          <SendPortfolioToTwinButton
            disabled={stale || !handoff}
            onSend={(navigate) => {
              if (!handoff || stale) return;
              setTwinHandoff(handoff);
              navigate('/simulador');
            }}
          />
        ) : (
          <Button
            type="button"
            variant="outline"
            disabled={stale || !handoff}
            aria-describedby="optimizer-handoff"
            onClick={() => {
              if (!handoff || stale) return;
              setTwinHandoff(handoff);
            }}
          >
            Evaluar cartera en BAQ Twin
          </Button>
        )}
        <p id="optimizer-handoff" className="text-xs text-muted-foreground">{stale ? 'Actualiza el resultado antes de transferirlo.' :
          handoff ? 'Transfiere esta cartera en memoria hacia BAQ Twin para previsualizarla y simular sus efectos.' :
            'La transferencia requiere una cartera de 1 a 32 medidas.'}</p>
      </CardContent>
    </Card>
    <Sensitivity result={result} />
  </>;
}
