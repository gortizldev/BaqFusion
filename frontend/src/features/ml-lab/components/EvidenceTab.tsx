import { Panel } from '@/features/territorial-observations/workspace';
import { integer, number, seconds } from '../model';
import type { MlLab } from '../types';

export function EvidenceTab({ data }: { data: MlLab }) {
  const { procedencia, configuracion, auditoria } = data;
  return (
    <div className="ml-lab-stack">
      <Panel title="Procedencia del informe">
        <dl className="ml-lab-pairs">
          <div>
            <dt>Contrato del laboratorio</dt>
            <dd>{data.contrato}</dd>
          </div>
          <div>
            <dt>Versión experimental</dt>
            <dd>{data.version}</dd>
          </div>
          <div>
            <dt>Entrenado en</dt>
            <dd>{procedencia.trained_at}</dd>
          </div>
          <div>
            <dt>Fecha de corte del lote</dt>
            <dd>{procedencia.fecha_corte ?? '—'}</dd>
          </div>
          <div>
            <dt>Manifiesto del experimento (SHA-256)</dt>
            <dd className="ml-lab-hash">{procedencia.manifest_sha256}</dd>
          </div>
          <div>
            <dt>Manifiesto del conjunto de datos</dt>
            <dd className="ml-lab-hash">{procedencia.dataset_manifest_sha256 ?? '—'}</dd>
          </div>
          <div>
            <dt>Duración del entrenamiento</dt>
            <dd>{seconds(procedencia.run_s)}</dd>
          </div>
          <div>
            <dt>Uso operativo</dt>
            <dd>{data.operational_enabled ? 'Habilitado' : 'Deshabilitado'}</dd>
          </div>
        </dl>
        <p className="text-sm text-muted-foreground">
          El manifiesto identifica la ejecución y sus artefactos. No certifica calidad predictiva ni
          autoriza el uso operativo.
        </p>
      </Panel>

      <div className="ml-lab-grid">
        <Panel title="Configuración reproducible">
          <dl className="ml-lab-pairs">
            <div>
              <dt>Semilla principal</dt>
              <dd>{integer(configuracion.seed)}</dd>
            </div>
            <div>
              <dt>Semillas de sensibilidad MLP</dt>
              <dd>{configuracion.mlp_sensitivity_seeds.join(' · ')}</dd>
            </div>
            <div>
              <dt>Fracción de ajuste</dt>
              <dd>{number(configuracion.train_fraction)}</dd>
            </div>
            <div>
              <dt>Fracción de desarrollo</dt>
              <dd>{number(configuracion.development_fraction)}</dd>
            </div>
            <div>
              <dt>Bloques de validación</dt>
              <dd>{integer(configuracion.validation_folds)}</dd>
            </div>
            <div>
              <dt>Tamaño mínimo de grupo</dt>
              <dd>{integer(configuracion.minimum_group_size)}</dd>
            </div>
            <div>
              <dt>Ganancia mínima de MAE</dt>
              <dd>{number(configuracion.minimum_mae_gain_fraction)}</dd>
            </div>
            <div>
              <dt>Repeticiones de permutación</dt>
              <dd>{integer(configuracion.permutation_repeats)}</dd>
            </div>
          </dl>
        </Panel>

        <Panel title="Huellas del conjunto de datos">
          <dl className="ml-lab-pairs">
            {Object.entries(procedencia.dataset_sha256).map(([file, hash]) => (
              <div key={file}>
                <dt>{file}</dt>
                <dd className="ml-lab-hash">{hash}</dd>
              </div>
            ))}
            {Object.keys(procedencia.dataset_sha256).length === 0 && (
              <div>
                <dt>Archivos</dt>
                <dd>El informe no declara huellas por archivo.</dd>
              </div>
            )}
          </dl>
          <p className="text-sm text-muted-foreground">
            {integer(auditoria.n)} eventos entre {auditoria.desde} y {auditoria.hasta}. Las huellas son
            SHA-256 de los archivos sintéticos usados por el experimento.
          </p>
        </Panel>
      </div>

      <Panel title="Dependencias registradas">
        <div className="ml-lab-table-wrap">
          <table className="ml-lab-table">
            <thead>
              <tr>
                <th scope="col">Componente</th>
                <th scope="col">Versión observada</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(procedencia.dependencies).map(([name, version]) => (
                <tr key={name}>
                  <th scope="row">{name}</th>
                  <td>{version}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-sm text-muted-foreground">
          Versiones reportadas por el entorno de entrenamiento; no se verifica su compatibilidad con
          este servidor.
        </p>
      </Panel>

      <Panel title="Limitaciones declaradas">
        <ul className="ml-lab-list">
          {data.limitaciones.map((limitation) => (
            <li key={limitation}>{limitation}</li>
          ))}
        </ul>
      </Panel>

      <Panel title="Evidencia que este módulo no produce">
        <ul className="ml-lab-list">
          <li>No reentrena modelos ni ejecuta inferencia sobre el lote operativo.</li>
          <li>No modifica el informe, los datasets originales ni las gráficas.</li>
          <li>No expone rutas absolutas, registros individuales ni datos personales.</li>
          <li>No declara compatibilidad con QVAC ni resultados de ingeniería validados.</li>
        </ul>
      </Panel>
    </div>
  );
}
