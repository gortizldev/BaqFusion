import { useState } from 'react';
import { LogOut, UserCheck } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useCitizenSession } from './CitizenSessionContext';
import { CITIZEN_LOCALITIES, type CitizenLocalityName } from './types';

export function CitizenProfilePage() {
  const {
    citizenToken,
    profile,
    selectedLocality,
    sseState,
    savePreferences,
    clearCitizenSession,
  } = useCitizenSession();
  const [savedNotice, setSavedNotice] = useState('');

  const handleSave = async (locality: CitizenLocalityName, consent: boolean) => {
    await savePreferences({ locality, consent_enabled: consent });
    setSavedNotice('Preferencias actualizadas en el servidor.');
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <UserCheck className="h-5 w-5 text-primary" aria-hidden="true" />
            Preferencias territoriales y consentimiento
          </CardTitle>
          <CardDescription>
            Configura tu localidad de interés y si autorizas recibir simulacros en tiempo real
            mediante SSE mientras el portal esté abierto.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {profile ? (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <Badge variant="petrol">{profile.citizen_id}</Badge>
              <Badge variant="info">SSE: {sseState}</Badge>
              <Badge variant={profile.consent_enabled ? 'info' : 'pending'}>
                {profile.consent_enabled ? 'Consentimiento activo' : 'Alertas pausadas'}
              </Badge>
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">
              Modo consulta pública sin dispositivo autenticado. La preferencia de localidad solo
              aplica para esta navegación hasta conectar tu credencial en Centro de alertas.
            </p>
          )}

          {savedNotice ? (
            <p role="status" className="rounded-lg border border-petrol-300 bg-accent/50 p-2.5 text-xs">
              {savedNotice}
            </p>
          ) : null}

          <label className="block space-y-1 text-xs">
            <span className="font-medium text-foreground">Localidad suscrita</span>
            <select
              aria-label="Localidad suscrita"
              value={profile?.locality ?? selectedLocality}
              onChange={(e) =>
                void handleSave(
                  e.target.value as CitizenLocalityName,
                  profile?.consent_enabled ?? true,
                )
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

          {profile ? (
            <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border border-border bg-muted/25 px-3 text-xs text-foreground">
              <input
                type="checkbox"
                checked={profile.consent_enabled}
                onChange={(e) =>
                  void handleSave(profile.locality, e.target.checked)
                }
                className="h-4 w-4 accent-primary"
              />
              <span>
                Autorizo recibir notificaciones educativas de simulacro BAQ Fusion para la localidad
                seleccionada.
              </span>
            </label>
          ) : null}

          {citizenToken ? (
            <Button
              type="button"
              variant="outline"
              onClick={clearCitizenSession}
              className="min-h-11 gap-2"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Desconectar dispositivo ciudadano
            </Button>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
