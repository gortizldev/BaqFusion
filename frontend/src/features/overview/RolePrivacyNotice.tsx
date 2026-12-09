import { Lock, Shield, Users } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card';

export function RolePrivacyNotice() {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <Lock className="h-4 w-4 text-petrol-800" aria-hidden="true" />
          <CardTitle>Privacidad por diseño y control de acceso</CardTitle>
        </div>
        <CardDescription>
          Separación clara entre la operación institucional y la consulta ciudadana.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4 md:grid-cols-2">
        <div className="rounded-lg border border-border bg-canvas p-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-ink">
            <Shield className="h-4 w-4 text-petrol-800" aria-hidden="true" />
            Rol Funcionario
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
            Accede a módulos operativos (priorización de inmuebles, simulación,
            optimización, visitas de campo y reportes) con autorización verificada en el
            servidor.
          </p>
        </div>

        <div className="rounded-lg border border-border bg-canvas p-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-ink">
            <Users className="h-4 w-4 text-petrol-800" aria-hidden="true" />
            Rol Consulta pública
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
            Muestra exclusivamente resúmenes agregados por zona o barrio. Nunca expone
            nombres, teléfonos ni registros individuales de hogares.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
