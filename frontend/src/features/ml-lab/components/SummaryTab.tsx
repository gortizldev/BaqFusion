import { Metrics, Panel } from '@/features/territorial-observations/workspace';
import { integer, metricValue, MODEL_ORDER, number, SPLIT_LABELS, threatLabel } from '../model';
import type { MlLab, Plot } from '../types';
import { PlotFigure } from './PlotFigure';

export function SummaryTab({
  data,
  plots,
  token,
  onUnauthorized,
}: {
  data: MlLab;
  plots: Plot[];
  token: string;
  onUnauthorized: (message: string) => void;
}) {
  const { auditoria, cortes, modelos } = data;
  const selected = plots.filter((plot) => ['objetivo', 'eventos-por-anio'].includes(plot.id));
  return (
    <div className="ml-lab-stack">
      <div className="ml-lab-status" role="status">
        <div>
          <span className="ml-lab-status__label">Estado operativo</span>
          <strong>{data.operational_enabled ? 'Habilitado' : 'Deshabilitado'}</strong>
          <span>Solo lectura experimental; no hay inferencia ni respaldo operativo.</span>
        </div>
        <div>
          <span className="ml-lab-status__label">Selección en validación</span>
          <strong>Ningún candidato elegible</strong>
          <span>La mediana histórica conserva el mejor MAE de validación y prueba.</span>
        </div>
      </div>

      <Panel title="Panorama del experimento ML-001">
        <p className="text-sm text-muted-foreground">{data.objetivo}</p>
        <Metrics
          items={[
            ['Eventos sintéticos', integer(auditoria.n)],
            ['Zonas', integer(Object.keys(auditoria.por_zona).length)],
            ['Familias evaluadas', integer(Object.keys(modelos).length)],
            ['Candidatos', integer(Object.values(data.candidatos).reduce((sum, list) => sum + list.length, 0))],
            ['Desde', auditoria.desde],
            ['Hasta', auditoria.hasta],
            ['Días con evento', integer(auditoria.dias)],
            ['Semilla', integer(data.configuracion.seed)],
          ]}
        />
        <p className="text-sm text-muted-foreground">
          {auditoria.dias_con_multiples_eventos} días con múltiples eventos,{' '}
          {auditoria.pares_zona_dia_repetidos} pares zona-día repetidos y{' '}
          {auditoria.duplicados_exactos_sin_id} duplicados exactos sin identificador. Las métricas se
          reportan sin imputar ni ocultar valores negativos de R².
        </p>
      </Panel>

      <div className="ml-lab-grid">
        <Panel title="Cortes cronológicos">
          <div className="ml-lab-table-wrap">
            <table className="ml-lab-table">
              <caption>Fronteras de ajuste, validación, prueba y reajuste.</caption>
              <thead>
                <tr>
                  <th scope="col">Corte</th>
                  <th scope="col">Eventos</th>
                  <th scope="col">Desde</th>
                  <th scope="col">Hasta</th>
                  <th scope="col">Días</th>
                </tr>
              </thead>
              <tbody>
                {(['train', 'validation', 'test', 'refit'] as const).map((key) => {
                  const split = cortes[key];
                  return (
                    <tr key={key}>
                      <th scope="row">{SPLIT_LABELS[key]}</th>
                      <td>{integer(split.n)}</td>
                      <td>{split.desde ?? '—'}</td>
                      <td>{split.hasta ?? '—'}</td>
                      <td>{integer(split.dias)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="text-sm text-muted-foreground">
            Validación temporal con {cortes.folds.length} bloques. El reajuste ocurre después de
            congelar la configuración y no se usa para volver a elegir el modelo.
          </p>
        </Panel>

        <Panel title="Distribución del objetivo">
          <div className="ml-lab-table-wrap">
            <table className="ml-lab-table">
              <caption>Estadísticas de las etiquetas sintéticas ({data.variable_objetivo}).</caption>
              <thead>
                <tr>
                  <th scope="col">Etiqueta</th>
                  <th scope="col">Mín.</th>
                  <th scope="col">Mediana</th>
                  <th scope="col">Media</th>
                  <th scope="col">Máx.</th>
                  <th scope="col">Varianza</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(auditoria.etiquetas).map(([name, stats]) => (
                  <tr key={name}>
                    <th scope="row">{name === data.variable_objetivo ? `${name} (objetivo)` : name}</th>
                    <td>{number(stats.min)}</td>
                    <td>{number(stats.median)}</td>
                    <td>{number(stats.mean)}</td>
                    <td>{number(stats.max)}</td>
                    <td>{number(stats.sample_variance)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-sm text-muted-foreground">
            La muestra y sus impactos son sintéticos. No se interpretan como viviendas reales ni como
            probabilidad de desastre.
          </p>
        </Panel>
      </div>

      <div className="ml-lab-grid ml-lab-grid--plots">
        {selected.map((plot) => (
          <PlotFigure key={plot.id} plot={plot} token={token} onUnauthorized={onUnauthorized} />
        ))}
      </div>

      <Panel title="Eventos por amenaza">
        <div className="ml-lab-table-wrap">
          <table className="ml-lab-table">
            <thead>
              <tr>
                <th scope="col">Amenaza</th>
                <th scope="col">Eventos</th>
                <th scope="col">MAE de prueba del baseline</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(auditoria.por_amenaza).map(([threat, count]) => (
                <tr key={threat}>
                  <th scope="row">{threatLabel(threat)}</th>
                  <td>{integer(count)}</td>
                  <td>{metricValue(modelos.dummy.test_by_threat[threat], 'mae')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-sm text-muted-foreground">
          Los grupos pequeños solo reportan tamaño muestral; el laboratorio no completa valores
          suprimidos. Modelos evaluados: {MODEL_ORDER.map((key) => data.modelos[key] && key).filter(Boolean).join(', ')}.
        </p>
      </Panel>

      <Panel title="Cómo leer este laboratorio">
        <ul className="ml-lab-list">
          <li>
            <strong>Índice territorial de riesgo:</strong> prioriza zonas e inmuebles con base en
            amenaza, vulnerabilidad y exposición.
          </li>
          <li>
            <strong>Estimación experimental de viviendas afectadas:</strong> es una salida supervisada
            del experimento ML-001; no equivale al índice de riesgo.
          </li>
          <li>
            <strong>Probabilidad de desastre:</strong> no se reporta. La etiqueta modelada es un impacto
            sintético condicionado a eventos ya registrados.
          </li>
          <li>
            <strong>Comparación válida:</strong> todos los modelos usan los mismos cortes temporales y
            la misma métrica de error de viviendas afectadas.
          </li>
        </ul>
        {data.limitaciones.length > 0 && (
          <p className="text-sm text-muted-foreground">
            Limitaciones completas en la pestaña <strong>Evidencia y reproducibilidad</strong>.
          </p>
        )}
      </Panel>
    </div>
  );
}
