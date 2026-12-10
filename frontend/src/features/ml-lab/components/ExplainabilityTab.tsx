import { Panel } from '@/features/territorial-observations/workspace';
import { coefficientLabel, MODEL_LABELS, number } from '../model';
import type { MlLab, Plot } from '../types';
import { PlotFigure } from './PlotFigure';

export function ExplainabilityTab({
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
  const poisson = data.modelos.poisson?.poisson;
  const coefficients = poisson
    ? Object.entries(poisson.coefficients)
        .sort((left, right) => Math.abs(right[1].log) - Math.abs(left[1].log))
        .slice(0, 20)
    : [];
  const permutationModels = ['forest', 'mlp'].filter((key) => data.modelos[key]?.permutation);
  const selected = plots.filter((item) => item.id === 'importancia-permutacion');

  return (
    <div className="ml-lab-stack">
      <Panel title="Coeficientes del modelo Poisson">
        <p className="text-sm text-muted-foreground">
          Modelo regularizado con referencia categórica omitida. El coeficiente es un efecto
          condicionado al resto de variables del modelo; no es causalidad ni elasticidad directa.
        </p>
        {poisson ? (
          <>
            <dl className="ml-lab-pairs ml-lab-pairs--inline">
              <div>
                <dt>Intercepto (log)</dt>
                <dd>{number(poisson.intercept_log)}</dd>
              </div>
              <div>
                <dt>Multiplicador base</dt>
                <dd>{number(Math.exp(poisson.intercept_log))}</dd>
              </div>
              <div>
                <dt>Términos</dt>
                <dd>{number(Object.keys(poisson.coefficients).length)}</dd>
              </div>
            </dl>
            <div className="ml-lab-table-wrap">
              <table className="ml-lab-table">
                <caption>Las 20 contribuciones de mayor magnitud absoluta.</caption>
                <thead>
                  <tr>
                    <th scope="col">Término</th>
                    <th scope="col">log</th>
                    <th scope="col">Multiplicador</th>
                    <th scope="col">Dirección</th>
                  </tr>
                </thead>
                <tbody>
                  {coefficients.map(([name, value]) => (
                    <tr key={name}>
                      <th scope="row">{coefficientLabel(name)}</th>
                      <td>{number(value.log)}</td>
                      <td>{number(value.multiplicador)}</td>
                      <td>{value.log >= 0 ? 'Aumenta la estimación' : 'Reduce la estimación'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {Object.keys(poisson.coefficients).length > coefficients.length && (
              <p className="text-sm text-muted-foreground">
                Se muestran 20 de {number(Object.keys(poisson.coefficients).length)} términos. El
                informe completo conserva todos los coeficientes para auditoría.
              </p>
            )}
          </>
        ) : (
          <p role="status">El informe no contiene coeficientes Poisson.</p>
        )}
      </Panel>

      <Panel title="Importancia por permutación">
        <p className="text-sm text-muted-foreground">
          Cambio medio de MAE en prueba al permutar cada variable, con{' '}
          {number(data.configuracion.permutation_repeats)} repeticiones. Un valor positivo indica que
          la permutación empeora el error. La importancia describe dependencia del modelo y no
          causalidad ni incertidumbre estadística.
        </p>
        {permutationModels.length === 0 && <p role="status">No hay importancias registradas.</p>}
        {permutationModels.map((key) => {
          const values = Object.entries(data.modelos[key].permutation ?? {})
            .sort((left, right) => right[1].mean - left[1].mean);
          return (
            <div key={key}>
              <h3 className="ml-lab-subtitle">{MODEL_LABELS[key] ?? key}</h3>
              <div className="ml-lab-table-wrap">
                <table className="ml-lab-table">
                  <thead>
                    <tr>
                      <th scope="col">Variable</th>
                      <th scope="col">Δ MAE medio</th>
                      <th scope="col">Desviación</th>
                    </tr>
                  </thead>
                  <tbody>
                    {values.map(([name, value]) => (
                      <tr key={name}>
                        <th scope="row">{name}</th>
                        <td>{number(value.mean)}</td>
                        <td>{number(value.std)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })}
      </Panel>

      <Panel title="Alcance de la explicabilidad">
        <ul className="ml-lab-list">
          <li>El laboratorio presenta explicaciones globales agregadas; no explica un inmueble individual.</li>
          <li>No se calculan valores SHAP ni intervalos de confianza para estas contribuciones.</li>
          <li>Una variable importante para el modelo no implica que sea una causa del impacto.</li>
          <li>
            En Poisson, zona y amenaza comparten categorías; sus coeficientes deben leerse con el
            conjunto completo de referencia y regularización.
          </li>
        </ul>
      </Panel>

      <div className="ml-lab-grid ml-lab-grid--plots">
        {selected.map((item) => (
          <PlotFigure key={item.id} plot={item} token={token} onUnauthorized={onUnauthorized} />
        ))}
      </div>
    </div>
  );
}
