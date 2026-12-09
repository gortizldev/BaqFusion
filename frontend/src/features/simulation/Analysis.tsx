import { Activity, ArrowDownRight, Building2, CircleDollarSign, GitCompareArrows, Users } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { DISPLAY_RISK_META } from '@/utils/contractMeta';
import { measureNames, profileNames } from './configuration';
import { cop, display, percent } from './formatting';
import { levels, profiles, type Indicators, type LocalResult } from './types';

export function Metrics({ indicators: data }: { indicators: Indicators }) {
  const transitionCount = levels.reduce((sum, before) => sum + levels
    .filter((after) => before !== after && before !== 'no_evaluable' && after !== 'no_evaluable')
    .reduce((subtotal, after) => subtotal + data.matriz_pares[before][after], 0), 0);
  const delta = data.indice.reduccion_absoluta;
  const values = [
    { label: 'Índice promedio', value: `${display(data.indice.media_antes)} → ${display(data.indice.media_despues)}`,
      hint: delta === null ? 'Sin pares comparables' : `Reducción de ${display(delta)} puntos · ${percent(data.indice.reduccion_relativa_pct)}`, icon: Activity },
    { label: 'Evaluaciones que cambian de nivel', value: display(transitionCount),
      hint: `${display(data.indice.pares_comparables)} pares comparables`, icon: GitCompareArrows },
    { label: 'Inmuebles que bajan de nivel', value: display(data.inmuebles_bajan),
      hint: 'Conteo único según el peor nivel evaluable', icon: Building2 },
    { label: 'Personas potencialmente cubiertas', value: display(data.cobertura_potencial.personas),
      hint: `${display(data.cobertura_potencial.inmuebles)} inmuebles únicos · ${data.cobertura_potencial.inmuebles_con_poblacion_desconocida} sin población registrada`, icon: Users },
    { label: 'Subtotal conocido', value: cop(data.costos.lineas_conocidas ? data.costos.subtotal_conocido_cop : data.costos.costo_total_cop),
      hint: `Líneas pendientes: ${data.costos.lineas_pendientes} · Total ${cop(data.costos.costo_total_cop)}`, icon: CircleDollarSign },
    { label: 'Reducción de evaluaciones críticas', value: percent(data.reduccion_criticas.relativa_pct),
      hint: data.antes.pares.critico ? `${data.reduccion_criticas.absoluta} evaluaciones críticas menos` : 'Cero evaluaciones críticas al inicio', icon: ArrowDownRight },
  ];

  return (
    <section aria-label="Indicadores comparativos" className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
      {values.map(({ label, value, hint, icon: Icon }) => (
        <Card key={label}>
          <CardContent className="grid gap-1 px-3 py-3">
            <h3 className="flex items-start gap-1.5 text-xs font-medium text-muted-foreground">
              <Icon className="mt-px size-3.5 shrink-0 text-petrol-700 dark:text-petrol-300" aria-hidden="true" />{label}
            </h3>
            <p className="text-lg font-semibold tracking-tight tabular-nums">{value}</p>
            <p className="text-xs text-muted-foreground">{hint}</p>
          </CardContent>
        </Card>
      ))}
      <p className="rounded-md border border-border px-3 py-2 text-xs text-muted-foreground sm:col-span-2 xl:col-span-3">
        Evaluaciones no evaluables antes y después · {display(data.antes.pares.no_evaluable ?? 0)} → {display(data.despues.pares.no_evaluable ?? 0)}
      </p>
    </section>
  );
}

function Distribution({ data }: { data: Indicators }) {
  const max = Math.max(1, ...levels.map((level) => Math.max(data.antes.pares[level] ?? 0, data.despues.pares[level] ?? 0)));
  return (
    <Card className="min-w-0">
      <CardHeader>
        <CardTitle>Distribución por nivel</CardTitle>
        <CardDescription>Evaluaciones por inmueble y amenaza</CardDescription>
      </CardHeader>
      <CardContent>
        <figure className="space-y-3">
          <figcaption className="text-xs text-muted-foreground">Contorno = antes · Relleno = después</figcaption>
          {levels.map((level) => (
            <div key={level} className="grid gap-1">
              <strong className="text-xs">{DISPLAY_RISK_META[level].label}</strong>
              {(['antes', 'despues'] as const).map((phase) => {
                const count = data[phase].pares[level] ?? 0;
                const color = DISPLAY_RISK_META[level].colorHex;
                return <div key={phase} className="grid grid-cols-[3.4rem_minmax(0,1fr)_2.4rem] items-center gap-2 text-xs">
                  <span>{phase === 'antes' ? 'Antes' : 'Después'}</span>
                  <span className="h-2 rounded bg-muted" aria-hidden="true">
                    <span className="block h-full rounded" style={{
                      width: `${count / max * 100}%`,
                      background: phase === 'despues' ? color : undefined,
                      outline: phase === 'antes' && count > 0 ? `1px solid ${color}` : undefined,
                    }} />
                  </span>
                  <span className="text-right tabular-nums">{count}</span>
                </div>;
              })}
            </div>
          ))}
        </figure>
      </CardContent>
    </Card>
  );
}

export function Analysis({ result }: { result: LocalResult }) {
  const { metadata, indicators, sensitivity } = result;
  return (
    <section aria-label="Análisis de resultados" className="grid min-w-0 gap-3">
      <div className="grid min-w-0 gap-3 2xl:grid-cols-[1fr_1.4fr]">
        <Distribution data={indicators} />
        <Card className="min-w-0">
          <CardHeader>
            <CardTitle>Transiciones de nivel</CardTitle>
            <CardDescription>Nivel inicial en filas y nivel simulado en columnas</CardDescription>
          </CardHeader>
          <CardContent className="min-w-0">
            <div tabIndex={0} role="region" aria-label="Matriz de transiciones, desplazable" className="overflow-x-auto focus-visible:outline-2 focus-visible:outline-ring">
              <Table>
                <caption className="sr-only">Transiciones por evaluación</caption>
                <TableHeader><TableRow>
                  <TableHead scope="col">Antes / después</TableHead>
                  {levels.map((level) => <TableHead scope="col" key={level}>{DISPLAY_RISK_META[level].label}</TableHead>)}
                </TableRow></TableHeader>
                <TableBody>
                  {levels.map((before) => <TableRow key={before}>
                    <TableHead scope="row">{DISPLAY_RISK_META[before].label}</TableHead>
                    {levels.map((after) => <TableCell key={after} className={before === after ? 'bg-muted tabular-nums' : 'tabular-nums'}>
                      {indicators.matriz_pares[before][after]}
                    </TableCell>)}
                  </TableRow>)}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </div>
      <Card className="min-w-0">
        <CardHeader>
          <CardTitle>Medidas aplicadas y costos</CardTitle>
          <CardDescription>Referencias sintéticas de PLAN-001 en pesos colombianos</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {metadata.intervenciones.length ? (
            <div tabIndex={0} role="region" aria-label="Costos por medida, desplazable" className="overflow-x-auto focus-visible:outline-2 focus-visible:outline-ring">
              <Table>
                <caption className="sr-only">Costo de referencia y costo estimado por medida</caption>
                <TableHeader><TableRow>
                  {['Medida', 'Zona', 'Referencia unitaria', 'Cantidad', 'Costo estimado'].map((label) => <TableHead scope="col" key={label}>{label}</TableHead>)}
                </TableRow></TableHeader>
                <TableBody>
                  {metadata.intervenciones.map((measure) => <TableRow key={measure.id_intervencion}>
                    <TableHead scope="row">{measureNames[measure.id_medida]}</TableHead>
                    <TableCell>{measure.id_zona}</TableCell>
                    <TableCell>{cop(measure.costo.costo_unitario_cop)}{measure.costo.unidad && ` / ${measure.costo.unidad}`}</TableCell>
                    <TableCell>{display(measure.costo.cantidad)}</TableCell>
                    <TableCell>{cop(measure.costo.costo_estimado_cop)}</TableCell>
                  </TableRow>)}
                </TableBody>
              </Table>
            </div>
          ) : <p className="text-sm text-muted-foreground">El escenario de control tiene una selección vacía.</p>}
          <dl className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
            <div><dt>Líneas con costo conocido</dt><dd className="font-medium">{indicators.costos.lineas_conocidas}</dd></div>
            <div><dt>Líneas con costo pendiente</dt><dd className="font-medium">{indicators.costos.lineas_pendientes}</dd></div>
            <div><dt>Costo total</dt><dd className="font-medium">{cop(indicators.costos.costo_total_cop)}</dd></div>
          </dl>
        </CardContent>
      </Card>
      <Card className="min-w-0">
        <CardHeader><CardTitle>Sensibilidad a los supuestos</CardTitle>
          <CardDescription>Los perfiles exploran distintas magnitudes hipotéticas. El rango depende de los supuestos ensayados.</CardDescription>
        </CardHeader>
        <CardContent>
          <div tabIndex={0} role="region" aria-label="Sensibilidad por perfil, desplazable" className="overflow-x-auto focus-visible:outline-2 focus-visible:outline-ring">
            <Table>
              <caption className="sr-only">Resultados de los tres perfiles de sensibilidad</caption>
              <TableHeader><TableRow>
                {['Perfil', 'Reducción media (puntos)', 'Inmuebles que bajan', 'Evaluaciones altas menos'].map((label) => (
                  <TableHead scope="col" key={label}>{label}</TableHead>
                ))}
              </TableRow></TableHeader>
              <TableBody>
                {profiles.map((profile) => <TableRow key={profile}>
                  <TableHead scope="row">{profileNames[profile]}</TableHead>
                  <TableCell>{display(sensitivity[profile].reduccion_indice)}</TableCell>
                  <TableCell>{sensitivity[profile].inmuebles_bajan}</TableCell>
                  <TableCell>{sensitivity[profile].altas_reducidas}</TableCell>
                </TableRow>)}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Restricciones e incertidumbre</CardTitle></CardHeader>
        <CardContent className="space-y-2 text-sm text-muted-foreground">
          <p>Los efectos de las medidas son hipotéticos y requieren validación técnica antes de orientar una ejecución. El riesgo se expresa como índice de priorización de 0 a 100.</p>
          {metadata.restricciones.map((note) => <p key={note}>{note}</p>)}
          {metadata.dependencias_hipoteticas.map((note) => <p key={note}>Dependencia asumida · {note}</p>)}
          {metadata.intervenciones.map((measure) => measure.informacion_para_ejecucion.length > 0 && (
            <p key={measure.id_intervencion}><strong>{measureNames[measure.id_medida]}</strong> · Información requerida en campo: {measure.informacion_para_ejecucion.join(', ')}.</p>
          ))}
          {Object.entries(metadata.supuestos).map(([id, effect]) => <p key={id}>
            <strong>{measureNames[id]}</strong> · {effect.justificacion}
          </p>)}
          {indicators.poblacion.trasladada_con_destino_desconocido > 0 && <p>
            El ensayo retira la exposición en el origen. El riesgo en destino sigue desconocido para {indicators.poblacion.trasladada_con_destino_desconocido} personas trasladadas hipotéticamente.
          </p>}
        </CardContent>
      </Card>
    </section>
  );
}
