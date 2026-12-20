import { apiFetch } from './api';

/**
 * Start a sign-in at the OIDC provider: the API remembers the flow and answers with the
 * provider's URL; the browser leaves the app and comes back through /api/v1/auth/oidc/callback.
 */
export async function startOidc(path: string, body: Record<string, unknown>): Promise<void> {
  const { authorize_url } = await apiFetch<{ authorize_url: string }>(path, {
    method: 'POST',
    body: JSON.stringify(body),
  });
  window.location.assign(authorize_url);
}

/** "error=oidc.no_account&reauth=ok" → {error: "oidc.no_account", reauth: "ok"}; the leading # is optional */
export function parseHashParams(hash: string): Record<string, string> {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  return Object.fromEntries(params.entries());
}

/** Remove the fragment from the address bar (without a navigation), so a reload does not show it again. */
export function clearHashParams(): void {
  if (!window.location.hash) return;
  window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
}
/** Where a login at the provider comes back to: this page, when the server takes it (a plain path). */
export function loginReturnPath(pathname: string): string {
  return /^\/(?![/\\])[A-Za-z0-9._~/-]{0,63}$/.test(pathname) ? pathname : '/';
}
