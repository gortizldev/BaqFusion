import { Panel } from '@/features/territorial-observations/workspace';
import {
  integer,
  metricValue,
  MODEL_LABELS,
  MODEL_ORDER,
  number,
  SPLIT_LABELS,
  threatLabel,
} from '../model';
import type { MlLab, Plot } from '../types';
import { PlotFigure } from './PlotFigure';

export function ValidationTab({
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
  const { cortes, modelos } = data;
  const selected = plots.filter((item) =>
    ['observado-estimado', 'residuos', 'error-por-amenaza', 'aprendizaje-temporal'].includes(item.id),
  );
  return (
    <div className="ml-lab-stack">
      <Panel title="Generalización temporal">
        <div className="ml-lab-table-wrap">
          <table className="ml-lab-table">
            <caption>Bloques de validación. El ajuste precede a la validación y la prueba.</caption>
            <thead>
              <tr>
                <th scope="col">Bloque</th>
                <th scope="col">Ajuste</th>
                <th scope="col">Validación</th>
                <th scope="col">Ajuste desde–hasta</th>
                <th scope="col">Validación desde–hasta</th>
              </tr>
            </thead>
            <tbody>
              {cortes.folds.map((fold, index) => (
                <tr key={index}>
                  <th scope="row">{index + 1}</th>
                  <td>{integer(fold.train.n)}</td>
                  <td>{integer(fold.validation.n)}</td>
                  <td>
                    {fold.train.desde ?? '—'} – {fold.train.hasta ?? '—'}
                  </td>
                  <td>
                    {fold.validation.desde ?? '—'} – {fold.validation.hasta ?? '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-sm text-muted-foreground">
          Las fronteras son cronológicas y no aleatorias. La selección exige vencer a la mediana en la
          mayoría de bloques, reducir el MAE relativo al menos {number(data.configuracion.minimum_mae_gain_fraction * 100)} %
          y no presentar advertencias de convergencia.
        </p>
        <div className="ml-lab-splits">
          {(['train', 'validation', 'test'] as const).map((key) => (
            <div key={key}>
              <span>{SPLIT_LABELS[key]}</span>
              <strong>{integer(cortes[key].n)} eventos</strong>
              <small>
                {cortes[key].desde ?? '—'} – {cortes[key].hasta ?? '—'}
              </small>
            </div>
          ))}
        </div>
      </Panel>

      <Panel title="Zonas no vistas y error por amenaza">
        <h3 className="ml-lab-subtitle">Zonas retenidas fuera del ajuste</h3>
        <div className="ml-lab-table-wrap">
          <table className="ml-lab-table">
            <thead>
              <tr>
                <th scope="col">Modelo</th>
                <th scope="col">Registros</th>
                <th scope="col">Zonas</th>
                <th scope="col">MAE</th>
                <th scope="col">RMSE</th>
                <th scope="col">R²</th>
                <th scope="col">Sesgo</th>
              </tr>
            </thead>
            <tbody>
              {MODEL_ORDER.filter((key) => modelos[key]).map((key) => {
                const metric = modelos[key].unseen_zones;
                return (
                  <tr key={key}>
                    <th scope="row">{MODEL_LABELS[key] ?? key}</th>
                    <td>{integer(metric.n)}</td>
                    <td>{integer(metric.zones)}</td>
                    <td>{number(metric.mae)}</td>
                    <td>{number(metric.rmse)}</td>
                    <td>{number(metric.r2)}</td>
                    <td>{number(metric.mean_error)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="text-sm text-muted-foreground">
          Mide el desempeño en zonas ausentes del ajuste. La selección de zonas retenidas puede
          exponer información y esta prueba no se usa para elegir hiperparámetros.
        </p>

        <h3 className="ml-lab-subtitle">MAE de prueba por amenaza</h3>
        <div className="ml-lab-table-wrap">
          <table className="ml-lab-table">
            <thead>
              <tr>
                <th scope="col">Modelo</th>
                {Object.keys(data.auditoria.por_amenaza).map((threat) => (
                  <th key={threat} scope="col">
                    {threatLabel(threat)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {MODEL_ORDER.filter((key) => modelos[key]).map((key) => (
                <tr key={key}>
                  <th scope="row">{MODEL_LABELS[key] ?? key}</th>
                  {Object.keys(data.auditoria.por_amenaza).map((threat) => (
                    <td key={threat}>
                      {metricValue(modelos[key].test_by_threat[threat], 'mae')}
                      <small className="ml-lab-cell-note">
                        n={integer(modelos[key].test_by_threat[threat]?.n)}
                      </small>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <Panel title="Curvas de aprendizaje temporal">
        <div className="ml-lab-details">
          {MODEL_ORDER.filter((key) => modelos[key]).map((key) => (
            <details key={key}>
              <summary>{MODEL_LABELS[key] ?? key}</summary>
              <div className="ml-lab-table-wrap">
                <table className="ml-lab-table">
                  <thead>
                    <tr>
                      <th scope="col">Prefijo</th>
                      <th scope="col">Hasta</th>
                      <th scope="col">MAE ajuste</th>
                      <th scope="col">MAE validación</th>
                    </tr>
                  </thead>
                  <tbody>
                    {modelos[key].learning_curve.map((point, index) => (
                      <tr key={index}>
                        <td>{integer(point.n)}</td>
                        <td>{point.hasta ?? '—'}</td>
                        <td>{number(point.train_mae)}</td>
                        <td>{number(point.validation_mae)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          ))}
        </div>
        <p className="text-sm text-muted-foreground">
          El MAE de prueba y las curvas describen este lote sintético. No demuestran capacidad
          predictiva sobre desastres futuros.
        </p>
      </Panel>

      <div className="ml-lab-grid ml-lab-grid--plots">
        {selected.map((item) => (
          <PlotFigure key={item.id} plot={item} token={token} onUnauthorized={onUnauthorized} />
        ))}
      </div>
    </div>
  );
}
