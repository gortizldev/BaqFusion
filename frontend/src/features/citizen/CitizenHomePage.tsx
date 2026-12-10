import { useEffect, useState } from 'react';
import { Bell, Info, MapPin, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ErrorState } from '@/components/feedback/ErrorState';
import { LoadingState } from '@/components/feedback/LoadingState';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { AMENAZA_CONTRACT_META } from '@/utils/contractMeta';
import type { IndicadorPublicoItemDTO } from '@/types/contracts';
import { loadPublicLocalityData } from './service';
import { useCitizenSession } from './CitizenSessionContext';
import { CITIZEN_LOCALITIES, type CitizenLocalityName } from './types';

export function CitizenHomePage() {
  const { selectedLocality, savePreferences, unreadCount, citizenToken } =
    useCitizenSession();
  const [indicators, setIndicators] = useState<IndicadorPublicoItemDTO[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    void loadPublicLocalityData(selectedLocality)
      .then((res) => {
        if (!cancelled) setIndicators(res.indicators);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : 'No se pudieron consultar los indicadores públicos.',
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedLocality]);

  const localityMeta = CITIZEN_LOCALITIES.find((item) => item.name === selectedLocality);

  return (
    <div className="space-y-5">
      {/* Bienvenida + selector de localidad */}
      <Card>
        <CardContent className="space-y-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Badge variant="petrol">Consulta pública agregada</Badge>
            <Link
              to="/ciudadano/alertas"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-[#0F4C5C] px-3.5 text-xs font-medium text-white hover:brightness-110"
            >
              <Bell className="h-3.5 w-3.5" aria-hidden="true" />
              Centro de alertas ({unreadCount} sin leer)
            </Link>
          </div>

          <div className="space-y-1">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Información preventiva para tu localidad
            </h1>
            <p className="text-sm text-muted-foreground">
              Consulta el estado agregado de amenazas y recomendaciones ciudadanas. Por privacidad,
              este portal nunca muestra viviendas, hogares ni datos personales.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 sm:items-end">
            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-foreground">Localidad de Barranquilla</span>
              <select
                aria-label="Localidad de Barranquilla"
                value={selectedLocality}
                onChange={(e) =>
                  void savePreferences({ locality: e.target.value as CitizenLocalityName })
                }
                className="min-h-11 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground"
              >
                {CITIZEN_LOCALITIES.map((loc) => (
                  <option key={loc.name} value={loc.name}>
                    {loc.name}
                  </option>
                ))}
              </select>
            </label>
            <div className="rounded-lg border border-border bg-muted/30 px-3.5 py-2.5 text-xs text-muted-foreground">
              <strong className="text-foreground">{selectedLocality}:</strong>{' '}
              {localityMeta?.summary}{' '}
              {!citizenToken ? (
                <Link to="/ciudadano/alertas" className="underline text-primary">
                  Conecta tu dispositivo de prueba
                </Link>
              ) : null}
            </div>
          </div>
        </CardContent>
      </Card>

      {loading ? <LoadingState title="Consultando indicadores públicos agregados…" /> : null}
      {error ? (
        <ErrorState
          title="No fue posible consultar los datos públicos"
          detail={error}
          onRetry={() => void savePreferences({ locality: selectedLocality })}
        />
      ) : null}

      {/* Indicadores públicos agregados por zona */}
      {!loading && !error ? (
        <section aria-labelledby="public-zones-heading" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="public-zones-heading" className="text-base font-semibold text-foreground">
              Zonas en {selectedLocality} ({indicators.length})
            </h2>
            <Link to="/ciudadano/mapa" className="text-xs font-medium text-primary underline">
              Ver mapa público de zonas
            </Link>
          </div>

          {indicators.length === 0 ? (
            <Card>
              <CardContent className="p-6 text-sm text-muted-foreground">
                No hay zonas registradas para esta localidad en el corte actual.
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {indicators.map((zone) => {
                const threatMeta = AMENAZA_CONTRACT_META[zone.tipo_amenaza];
                const isSuppressed = zone.estado === 'suprimido';
                return (
                  <Card key={`${zone.id_zona}-${zone.tipo_amenaza}`}>
                    <CardHeader className="pb-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Badge variant="outline">{zone.id_zona}</Badge>
                        <Badge variant="petrol">{threatMeta.shortLabel}</Badge>
                      </div>
                      <CardTitle className="text-base">{zone.nombre_zona}</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2 text-xs">
                      {isSuppressed ? (
                        <div className="flex items-start gap-2 rounded-lg border border-amber-300/60 bg-amber-50/70 p-2.5 text-foreground dark:border-amber-800 dark:bg-amber-950/30">
                          <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300" aria-hidden="true" />
                          <p>
                            <strong>Cifras suprimidas por privacidad:</strong> esta zona agrupa
                            pocos predios y el servidor omite conteos para evitar identificación
                            indirecta.
                          </p>
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 gap-2">
                          <div className="rounded-md bg-muted/40 p-2">
                            <span className="text-muted-foreground">Inmuebles agregados</span>
                            <p className="tabular-nums text-sm font-bold text-foreground">
                              {zone.inmuebles ?? 'No publicado'}
                            </p>
                          </div>
                          <div className="rounded-md bg-muted/40 p-2">
                            <span className="text-muted-foreground">Personas agregadas</span>
                            <p className="tabular-nums text-sm font-bold text-foreground">
                              {zone.personas ?? 'No publicado'}
                            </p>
                          </div>
                        </div>
                      )}
                      <p className="text-muted-foreground">
                        Recomendación: mantener despejados canales de drenaje y atender avisos de
                        simulacro preventivos.
                      </p>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </section>
      ) : null}

      {/* Recomendaciones preventivas */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" />
            Recomendaciones preventivas para la comunidad
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-2 text-xs text-muted-foreground sm:grid-cols-3">
          <div className="rounded-lg border border-border p-3">
            <p className="font-semibold text-foreground">Antes de lluvias fuertes</p>
            <p className="mt-1">Evita arrojar residuos en cauces y arroyos cercanos; verifica bajantes y desagües.</p>
          </div>
          <div className="rounded-lg border border-border p-3">
            <p className="font-semibold text-foreground">En zonas de ladera</p>
            <p className="mt-1">Reporta grietas nuevas o filtraciones en muros a las autoridades locales competentes.</p>
          </div>
          <div className="rounded-lg border border-border p-3">
            <p className="font-semibold text-foreground">Durante simulacros BAQ</p>
            <p className="mt-1">
              <MapPin className="mr-1 inline h-3 w-3 text-primary" aria-hidden="true" />
              Verifica siempre la etiqueta de simulacro antes de actuar y confirma lectura en tu celular.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
