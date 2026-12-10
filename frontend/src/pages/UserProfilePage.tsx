import { useAppContext } from '@/app/providers/AppContext';

export function UserProfilePage() {
  const { session } = useAppContext();
  return <section className="mx-auto max-w-2xl space-y-4">
    <h1 className="text-2xl font-semibold">Mi perfil</h1>
    <dl className="grid gap-3 rounded-lg border border-border bg-card p-5">
      <div><dt className="text-sm text-muted-foreground">Correo</dt><dd>{session?.user.email}</dd></div>
      <div><dt className="text-sm text-muted-foreground">Tipo de cuenta</dt><dd>{session?.user.portal === 'citizen' ? 'Ciudadanía' : 'Funcionario'}</dd></div>
      <div><dt className="text-sm text-muted-foreground">Roles</dt><dd>{session?.roles.join(', ')}</dd></div>
    </dl>
  </section>;
}
