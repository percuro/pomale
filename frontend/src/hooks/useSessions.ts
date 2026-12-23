import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '../lib/api';
import type { SessionInfo } from '../lib/types';

export const SESSIONS_KEY = ['account', 'sessions'] as const;

/** Where this account is signed in; not in the demo, whose account is shared. */
export function useSessions(enabled = true) {
  return useQuery({ queryKey: SESSIONS_KEY, queryFn: () => apiFetch<SessionInfo[]>('/v1/account/sessions'), enabled });
}
