import { useCallback, useEffect, useState } from 'react';
import { Search, ShieldCheck, UserRoundCog } from 'lucide-react';
import { useAppContext } from '@/app/providers/AppContext';
import { ApiError } from '@/services/apiClient';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { AuditItem, listAdminAudit, listUsers, revokeUserSessions, setUserActive, setUserRoles, type AdminUsersResult, type UserAccount } from '@/features/administration/adminService';

export function AdministrationPage() {
  const { permissions, session } = useAppContext();
  const [data, setData] = useState<AdminUsersResult | null>(null);
  const [audit, setAudit] = useState<AuditItem[]>([]);
  const [query, setQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [roleDrafts, setRoleDrafts] = useState<Record<number, string[]>>({});
  const [busyId, setBusyId] = useState<number | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const result = await listUsers({ q: query, active: activeFilter, role: roleFilter });
      setData(result);
      if (permissions.has('audit:read')) {
        const auditResult = await listAdminAudit();
        setAudit(auditResult.items);
      } else setAudit([]);
      setRoleDrafts(Object.fromEntries(result.items.map((user) => [user.id, user.roles])));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No fue posible consultar las cuentas.');
    }
  }, [query, activeFilter, roleFilter, permissions]);

  useEffect(() => { void load(); }, [load]);

  async function updateUser(user: UserAccount, action: () => Promise<unknown>, success: string) {
    setBusyId(user.id); setError(''); setMessage('');
    try { await action(); setMessage(success); await load(); }
    catch (cause) {
      const detail = cause instanceof ApiError ? cause.detail : cause instanceof Error ? cause.message : 'La acción no se completó.';
      setError(detail);
    } finally { setBusyId(null); }
  }

  return <div className="space-y-6">
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div><h1 className="text-3xl font-semibold tracking-tight">BAQ Access Control</h1>
        <p className="mt-1 text-sm text-muted-foreground">Usuarios, permisos, sesiones y auditoría administrativa.</p></div>
      <Badge variant="info"><ShieldCheck className="mr-1 size-3.5" aria-hidden="true" />Acceso autorizado por FastAPI</Badge>
    </header>

    <Card>
      <CardHeader><CardTitle className="flex items-center gap-2"><UserRoundCog className="size-5" aria-hidden="true" />Usuarios</CardTitle>
        <CardDescription>{data ? `${data.total} cuentas` : 'Cargando cuentas…'}</CardDescription></CardHeader>
      <CardContent className="space-y-4">
        <form className="grid gap-2 sm:grid-cols-[minmax(12rem,1fr)_10rem_12rem_auto]" onSubmit={(event) => { event.preventDefault(); void load(); }}>
          <label className="sr-only" htmlFor="user-search">Buscar correo</label>
          <div className="relative"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input id="user-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar por correo" className="pl-9" /></div>
          <label className="sr-only" htmlFor="active-filter">Filtrar estado</label>
          <select id="active-filter" className="min-h-10 rounded-md border border-input bg-background px-3" value={activeFilter} onChange={(event) => setActiveFilter(event.target.value)}>
            <option value="">Todos los estados</option><option value="true">Activas</option><option value="false">Desactivadas</option>
          </select>
          <label className="sr-only" htmlFor="role-filter">Filtrar rol</label>
          <select id="role-filter" className="min-h-10 rounded-md border border-input bg-background px-3" value={roleFilter} onChange={(event) => setRoleFilter(event.target.value)}>
            <option value="">Todos los roles</option>{data?.roles.map((role) => <option key={role.name} value={role.name}>{role.name}</option>)}
          </select>
          <Button type="submit" variant="outline">Buscar</Button>
        </form>
        {message && <p role="status" className="text-sm text-emerald-700">{message}</p>}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full min-w-[800px] text-left text-sm">
            <thead className="bg-secondary/60"><tr><th className="p-3">Cuenta</th><th className="p-3">Roles</th><th className="p-3">Permisos</th><th className="p-3">Estado</th><th className="p-3">Acciones</th></tr></thead>
            <tbody>{data?.items.map((user) => {
              const draft = roleDrafts[user.id] ?? user.roles;
              return <tr key={user.id} className="border-t border-border align-top">
                <td className="p-3"><span className="font-medium">{user.email}</span><span className="mt-1 block text-xs text-muted-foreground">ID {user.id}{user.id === Number(session?.user.id) ? ' · tu cuenta' : ''}</span></td>
                <td className="p-3"><fieldset disabled={!permissions.has('roles:manage') || user.id === Number(session?.user.id) || busyId === user.id} className="grid gap-1">
                  <legend className="sr-only">Roles de {user.email}</legend>
                  {data.roles.map((role) => <label key={role.name} className="flex items-center gap-2 text-xs"><input type="checkbox" checked={draft.includes(role.name)} onChange={(event) => setRoleDrafts((current) => ({ ...current, [user.id]: event.target.checked ? [...draft, role.name] : draft.filter((name) => name !== role.name) }))} />{role.name}</label>)}
                  {permissions.has('roles:manage') && user.id !== Number(session?.user.id) && JSON.stringify(draft) !== JSON.stringify(user.roles) && <Button size="sm" className="mt-1" disabled={busyId === user.id || !draft.length} onClick={() => void updateUser(user, () => setUserRoles(user.id, draft), 'Roles actualizados.')}>Guardar roles</Button>}
                </fieldset></td>
                <td className="max-w-64 p-3"><details><summary className="cursor-pointer">{user.permissions.length} permisos</summary><ul className="mt-2 grid gap-1 text-xs text-muted-foreground">{user.permissions.map((permission) => <li key={permission}>{permission}</li>)}</ul></details></td>
                <td className="p-3"><Badge variant={user.active ? 'info' : 'secondary'}>{user.active ? 'Activa' : 'Desactivada'}</Badge></td>
                <td className="p-3"><div className="flex flex-col items-start gap-2">
                  <Button variant="outline" size="sm" disabled={busyId === user.id || user.id === Number(session?.user.id)} onClick={() => void updateUser(user, () => setUserActive(user.id, !user.active), user.active ? 'Cuenta desactivada y sesiones revocadas.' : 'Cuenta activada.')}>{user.active ? 'Desactivar' : 'Activar'}</Button>
                  <Button variant="ghost" size="sm" disabled={busyId === user.id} onClick={() => void updateUser(user, () => revokeUserSessions(user.id), 'Sesiones revocadas.')}>Revocar sesiones</Button>
                </div></td>
              </tr>;
            })}</tbody>
          </table>
        </div>
      </CardContent>
    </Card>

    {permissions.has('audit:read') && <Card><CardHeader><CardTitle>Registro de acciones</CardTitle><CardDescription>Actor, acción, objetivo y fecha registrados por el servidor.</CardDescription></CardHeader>
      <CardContent><div className="overflow-x-auto rounded-lg border border-border"><table className="w-full min-w-[600px] text-left text-sm"><thead className="bg-secondary/60"><tr><th className="p-3">Fecha UTC</th><th className="p-3">Actor</th><th className="p-3">Acción</th><th className="p-3">Objetivo</th><th className="p-3">Detalle</th></tr></thead><tbody>{audit.map((entry) => <tr key={entry.id} className="border-t border-border"><td className="p-3">{new Date(entry.occurred_at).toLocaleString()}</td><td className="p-3">{entry.actor_id}</td><td className="p-3">{entry.action}</td><td className="p-3">{entry.target_id}</td><td className="p-3">{entry.details}</td></tr>)}</tbody></table></div></CardContent></Card>}
  </div>;
}
