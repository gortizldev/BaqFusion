import { useRef, type FormEvent } from 'react';
import { BellRing, Check, CheckCheck, KeyRound, RefreshCw, ShieldAlert } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useCitizenSession } from './CitizenSessionContext';

export function CitizenAlertsPage() {
  const {
    citizenToken,
    setCitizenToken,
    deliveries,
    unreadCount,
    sseState,
    authError,
    loading,
    refreshAlerts,
    markAsRead,
  } = useCitizenSession();

  const tokenRef = useRef<HTMLInputElement>(null);

  function handleConnect(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const raw = tokenRef.current?.value.trim() ?? '';
    if (!raw) return;
    setCitizenToken(raw);
    if (tokenRef.current) tokenRef.current.value = '';
  }

  if (!citizenToken) {
    return (
      <Card className="mx-auto max-w-lg">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <KeyRound className="h-5 w-5 text-primary" aria-hidden="true" />
            Conectar dispositivo ciudadano autorizado
          </CardTitle>
          <CardDescription>
            Ingresa el token Bearer ciudadano configurado en el servidor (<code>BAQ_CITIZEN_TOKENS</code>)
            para abrir el canal SSE en tiempo real sin almacenar credenciales en URL ni localStorage.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {authError ? (
            <div role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-xs text-foreground">
              {authError}
            </div>
          ) : null}
          <form onSubmit={handleConnect} className="space-y-3">
            <label className="block space-y-1 text-xs">
              <span className="font-medium text-foreground">Credencial de dispositivo ciudadano</span>
              <Input
                ref={tokenRef}
                type="password"
                autoComplete="off"
                placeholder="Token Bearer ciudadano"
                aria-label="Credencial de dispositivo ciudadano"
                className="min-h-11"
              />
            </label>
            <Button type="submit" variant="primary" className="min-h-11 w-full">
              Conectar canal SSE de alertas
            </Button>
          </form>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-lg">
                <BellRing className="h-5 w-5 text-primary" aria-hidden="true" />
                Centro ciudadano de alertas ({unreadCount} sin leer)
              </CardTitle>
              <CardDescription>
                Canal SSE activo en segundo plano mientras esta vista permanezca abierta.
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant={sseState === 'connected' ? 'info' : 'pending'}>
                SSE: {sseState}
              </Badge>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void refreshAlerts()}
                disabled={loading}
                className="min-h-10 gap-1.5"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                Actualizar
              </Button>
            </div>
          </div>
        </CardHeader>
      </Card>

      {deliveries.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center text-sm text-muted-foreground">
            No tienes alertas de simulacro registradas todavía. Mantén esta pantalla abierta para
            recibir avisos en vivo cuando el centro operativo envíe uno a tu localidad.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {deliveries.map((item) => {
            const isRead = item.delivery_status === 'leida';
            return (
              <Card
                key={item.delivery_id}
                className={isRead ? 'opacity-90' : 'border-2 border-amber-500/80'}
              >
                <CardContent className="space-y-3 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="pending" className="gap-1 whitespace-normal text-left leading-snug">
                        <ShieldAlert className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span>{item.alert.drill_label}</span>
                      </Badge>
                      <Badge variant="outline">{item.alert.locality}</Badge>
                      <Badge variant="petrol" className="uppercase">
                        {item.alert.level}
                      </Badge>
                    </div>
                    <Badge variant={isRead ? 'info' : 'pending'}>
                      {isRead ? (
                        <span className="inline-flex items-center gap-1">
                          <CheckCheck className="h-3 w-3" aria-hidden="true" />
                          Leída
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1">
                          <Check className="h-3 w-3" aria-hidden="true" />
                          Recibida (pendiente lectura)
                        </span>
                      )}
                    </Badge>
                  </div>

                  <div>
                    <h2 className="text-base font-bold text-foreground">{item.alert.title}</h2>
                    <p className="mt-1 text-sm text-foreground">{item.alert.message}</p>
                    {item.alert.source_context?.es_reproduccion_sintetica ? (
                      <p className="mt-1.5 text-[11px] text-muted-foreground">
                        Origen: Reproducción histórica sintética (RAIN-001) · Zona{' '}
                        {item.alert.source_context.zona ?? '—'} · Estación{' '}
                        {item.alert.source_context.estacion ?? '—'}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2.5 text-xs text-muted-foreground">
                    <span>
                      Recibida: {item.received_at?.slice(0, 19).replace('T', ' ') ?? 'Confirmando…'}
                      {item.read_at
                        ? ` · Leída: ${item.read_at.slice(0, 19).replace('T', ' ')}`
                        : ''}
                    </span>

                    {!isRead ? (
                      <Button
                        type="button"
                        variant="primary"
                        onClick={() => void markAsRead(item.alert.id)}
                        className="min-h-11 w-full sm:w-auto"
                      >
                        Marcar como leída
                      </Button>
                    ) : null}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
