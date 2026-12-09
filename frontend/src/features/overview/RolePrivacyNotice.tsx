import { Lock, Shield, Users } from 'lucide-react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

export function RolePrivacyNotice() {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <Lock
            className="h-4 w-4 text-primary dark:text-petrol-300"
            aria-hidden="true"
          />
          <CardTitle>Privacidad por diseño y control de acceso</CardTitle>
        </div>
        <CardDescription>
          Separación clara entre operación institucional y consulta ciudadana, con
          autorización real prevista en FastAPI (API-001).
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4 md:grid-cols-2">
        <div className="rounded-lg border border-border bg-background p-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <Shield
              className="h-4 w-4 text-primary dark:text-petrol-300"
              aria-hidden="true"
            />
            Rol Funcionario
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
            Accede a módulos operativos (priorización de inmuebles, gemelo digital,
            optimización, visitas de campo e informes) mediante autenticación en servidor.
          </p>
        </div>

        <div className="rounded-lg border border-border bg-background p-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <Users
              className="h-4 w-4 text-primary dark:text-petrol-300"
              aria-hidden="true"
            />
            Rol Consulta pública
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
            Muestra exclusivamente resúmenes agregados por zona o barrio. Nunca expone
            nombres, teléfonos ni registros individuales de hogares.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
