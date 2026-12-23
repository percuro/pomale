import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '../lib/api';
import type { ApiToken } from '../lib/types';

export const TOKENS_KEY = ['account', 'tokens'] as const;

/** This account's API keys, revoked and expired ones included (see activeTokens). */
export function useTokens(enabled = true) {
  return useQuery({ queryKey: TOKENS_KEY, queryFn: () => apiFetch<ApiToken[]>('/v1/account/tokens'), enabled });
}
