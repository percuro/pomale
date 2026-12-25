import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../lib/api';
import { forgetLocalSubscription } from '../lib/push';
import { signedOut } from './useMe';

/** Signs out here; local data is only forgotten when the server agreed. */
export function useLogout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiFetch<void>('/v1/auth/logout', { method: 'POST' }),
    // The server dropped this device's reminders; the browser subscription goes too, so the
    // next account does not inherit it
    onSuccess: async () => {
      await forgetLocalSubscription();
      await signedOut(queryClient);
    },
  });
}
