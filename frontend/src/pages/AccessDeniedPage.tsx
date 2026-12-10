import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { useAppContext } from '@/app/providers/AppContext';

export function AccessDeniedPage() {
  const { session, logout } = useAppContext();
  return <main className="mx-auto grid min-h-[60vh] max-w-xl content-center gap-4 px-5">
    <h1 className="text-3xl font-semibold">Acceso denegado</h1>
    <p className="text-muted-foreground">La cuenta {session?.user.email ?? ''} no tiene permiso para abrir este módulo. Solicita acceso a un administrador.</p>
    <div className="flex flex-wrap gap-2">
      <Button asChild><Link to={session?.user.portal === 'citizen' ? '/consulta-publica' : '/panorama'}>Volver a un módulo autorizado</Link></Button>
      <Button variant="outline" onClick={() => void logout().catch(() => undefined)}>Cerrar sesión</Button>
    </div>
  </main>;
}
