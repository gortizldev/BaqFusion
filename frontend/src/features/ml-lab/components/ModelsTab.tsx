import { Panel } from '@/features/territorial-observations/workspace';
import {
  bestTestMae,
  integer,
  metricValue,
  MODEL_LABELS,
  MODEL_ORDER,
  number,
  parameters,
  seconds,
} from '../model';
import type { MlLab, Plot } from '../types';
import { PlotFigure } from './PlotFigure';

export function ModelsTab({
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
  const best = bestTestMae(data.modelos);
  const plot = plots.filter((item) => item.id === 'comparacion-errores');
  return (
    <div className="ml-lab-stack">
      <Panel title="Comparación de modelos">
        <p className="text-sm text-muted-foreground">
          Error medido sobre viviendas afectadas sintéticas. El mejor MAE de prueba se marca como
          referencia descriptiva, no como aprobación operativa.
        </p>
        <div className="ml-lab-table-wrap">
          <table className="ml-lab-table">
            <caption>Métricas por modelo y corte. MAE y RMSE en viviendas afectadas.</caption>
            <thead>
              <tr>
                <th scope="col">Modelo</th>
                <th scope="col">MAE ajuste</th>
                <th scope="col">MAE validación</th>
                <th scope="col">MAE prueba</th>
                <th scope="col">RMSE prueba</th>
                <th scope="col">R² prueba</th>
                <th scope="col">Sesgo prueba</th>
                <th scope="col">Negativos</th>
              </tr>
            </thead>
            <tbody>
              {MODEL_ORDER.filter((key) => data.modelos[key]).map((key) => {
                const model = data.modelos[key];
                return (
                  <tr key={key} className={key === best ? 'ml-lab-row--best' : undefined}>
                    <th scope="row">
                      {MODEL_LABELS[key] ?? key}
                      {key === best && <span className="ml-lab-tag">Mejor MAE de prueba</span>}
                    </th>
                    <td>{metricValue(model.train, 'mae')}</td>
                    <td>{metricValue(model.validation, 'mae')}</td>
                    <td>
                      <strong>{metricValue(model.test, 'mae')}</strong>
                    </td>
                    <td>{metricValue(model.test, 'rmse')}</td>
                    <td>{metricValue(model.test, 'r2')}</td>
                    <td>{metricValue(model.test, 'mean_error')}</td>
                    <td>{integer(model.test.negative_predictions)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="text-sm text-muted-foreground">
          Un R² negativo indica que el modelo predice peor que la media del corte; se muestra sin
          recortes. Los negativos se tratan con recorte a cero para el reporte principal, y el error
          previo al recorte queda disponible en la evidencia.
        </p>
      </Panel>

      <Panel title="Costo computacional observado">
        <div className="ml-lab-table-wrap">
          <table className="ml-lab-table">
            <thead>
              <tr>
                <th scope="col">Modelo</th>
                <th scope="col">Ajuste</th>
                <th scope="col">Lote de prueba</th>
                <th scope="col">Mediana por registro</th>
              </tr>
            </thead>
            <tbody>
              {MODEL_ORDER.filter((key) => data.modelos[key]).map((key) => {
                const model = data.modelos[key];
                return (
                  <tr key={key}>
                    <th scope="row">{MODEL_LABELS[key] ?? key}</th>
                    <td>{seconds(model.fit_s)}</td>
                    <td>{seconds(model.test_batch_s)}</td>
                    <td>{seconds(model.single_median_s)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="text-sm text-muted-foreground">
          Tiempos de referencia del informe; dependen del equipo y no constituyen un compromiso de
          latencia de servicio.
        </p>
      </Panel>

      <Panel title="Hiperparámetros y búsqueda de candidatos">
        <div className="ml-lab-details">
          {MODEL_ORDER.filter((key) => data.modelos[key]).map((key) => {
            const candidates = data.candidatos[key] ?? [];
            return (
              <details key={key} open={key === 'dummy'}>
                <summary>
                  {MODEL_LABELS[key] ?? key} · {integer(candidates.length)} candidato
                  {candidates.length === 1 ? '' : 's'}
                </summary>
                <div className="ml-lab-details__body">
                  <dl className="ml-lab-pairs">
                    {parameters(data.modelos[key].params).map(([name, value]) => (
                      <div key={name}>
                        <dt>{name}</dt>
                        <dd>{value}</dd>
                      </div>
                    ))}
                  </dl>
                  {candidates.length > 0 && (
                    <div className="ml-lab-table-wrap">
                      <table className="ml-lab-table">
                        <thead>
                          <tr>
                            <th scope="col">Semilla</th>
                            <th scope="col">Parámetros</th>
                            <th scope="col">MAE validación</th>
                            <th scope="col">MAE por bloque</th>
                          </tr>
                        </thead>
                        <tbody>
                          {candidates.map((candidate, index) => (
                            <tr key={`${key}-${index}`}>
                              <td>{candidate.seed ?? '—'}</td>
                              <td>
                                {parameters(candidate.params)
                                  .map(([name, value]) => `${name}: ${value}`)
                                  .join(' · ')}
                              </td>
                              <td>{metricValue(candidate.validation, 'mae')}</td>
                              <td>
                                {candidate.folds.length
                                  ? candidate.folds.map((fold) => number(fold.metrics.mae)).join(' · ')
                                  : '—'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                  <p className="text-sm text-muted-foreground">
                    Advertencias de convergencia:{' '}
                    {data.modelos[key].convergence_warnings.length
                      ? data.modelos[key].convergence_warnings.join('; ')
                      : 'ninguna reportada'}
                    .
                  </p>
                </div>
              </details>
            );
          })}
        </div>
      </Panel>

      <div className="ml-lab-grid ml-lab-grid--plots">
        {plot.map((item) => (
          <PlotFigure key={item.id} plot={item} token={token} onUnauthorized={onUnauthorized} />
        ))}
      </div>
    </div>
  );
}
