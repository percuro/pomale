import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '../lib/api';
import type { AdminUser, BackupStatus, Invitation } from '../lib/types';

export const ADMIN_KEY = ['admin'] as const;
export const USERS_KEY = [...ADMIN_KEY, 'users'] as const;
export const INVITATIONS_KEY = [...ADMIN_KEY, 'invitations'] as const;
export const AUDIT_KEY = [...ADMIN_KEY, 'audit'] as const;
export const BACKUPS_KEY = [...ADMIN_KEY, 'backups'] as const;

export function useUsers(enabled = true) {
  return useQuery({ queryKey: USERS_KEY, queryFn: () => apiFetch<AdminUser[]>('/v1/admin/users'), enabled });
}

/** Links that still work: invitations and ways back into an account. */
export function useInvitations(enabled = true) {
  return useQuery({ queryKey: INVITATIONS_KEY, queryFn: () => apiFetch<Invitation[]>('/v1/admin/invitations'), enabled });
}

export function useBackups(enabled = true) {
  return useQuery({ queryKey: BACKUPS_KEY, queryFn: () => apiFetch<BackupStatus>('/v1/admin/backups'), enabled });
}
