import { fetchJson } from '@/services/apiClient';

export interface RoleInfo { name: string; permissions: string[] }
export interface UserAccount {
  id: number;
  email: string;
  active: boolean;
  roles: string[];
  permissions: string[];
}
export interface AdminUsersResult {
  items: UserAccount[];
  total: number;
  page: number;
  limit: number;
  roles: RoleInfo[];
}
export interface AuditItem {
  id: number;
  actor_id: number;
  action: string;
  target_id: number;
  details: string;
  occurred_at: string;
}

export function listUsers(filters: { q?: string; active?: string; role?: string }) {
  const params = new URLSearchParams();
  if (filters.q?.trim()) params.set('q', filters.q.trim());
  if (filters.active) params.set('active', filters.active);
  if (filters.role) params.set('role', filters.role);
  const query = params.size ? `?${params}` : '';
  return fetchJson<AdminUsersResult>(`/admin/users${query}`);
}

export function setUserActive(id: number, active: boolean) {
  return fetchJson<UserAccount>(`/admin/users/${id}/active`, {
    method: 'PATCH', body: JSON.stringify({ active }),
  });
}

export function setUserRoles(id: number, roles: string[]) {
  return fetchJson<UserAccount>(`/admin/users/${id}/roles`, {
    method: 'PATCH', body: JSON.stringify({ roles }),
  });
}

export function revokeUserSessions(id: number) {
  return fetchJson<{ revoked: number }>(`/admin/users/${id}/revoke-sessions`, { method: 'POST' });
}

export function listAdminAudit() {
  return fetchJson<{ items: AuditItem[]; total: number }>('/admin/audit?limit=50');
}
