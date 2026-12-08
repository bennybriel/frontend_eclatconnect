import { request } from '../api/client';

/* Email confirmation. The email has a button link (…/?activate=TOKEN) and a 6-digit code.
   Servers differ in which of the two they accept and where they read it from, so try every
   documented way before giving up:
   1. POST /auth/activate with the token in the body and in the query;
   2. GET /auth/activate?token= (the API's "from an email link" route).
   If all fail, the person is sent to "Activate with a code" with a clear message. */

export const AUTH_TAB_KEY = 'eclat_auth_tab';

/** The token from a confirmation link, in any of the shapes emails use */
export function activationTokenFromUrl(loc: Location = window.location): string | null {
  const q = new URLSearchParams(loc.search);
  const raw = q.get('activate') || (/\/(activate|verify|verify-email|confirm-email)\/?$/i.test(loc.pathname) ? q.get('token') || q.get('code') : null);
  if (!raw) return null;
  // URLSearchParams turns "+" into a space; tokens never contain spaces
  return raw.trim().replace(/ /g, '+');
}

export async function activateAccount(token: string): Promise<{ message?: string }> {
  const t = token.trim();
  const enc = encodeURIComponent(t);
  let firstError: any;
  try {
    return (await request<{ message?: string }>(`/auth/activate?token=${enc}`, 'POST', { token: t })) || {};
  } catch (err: any) {
    firstError = err;
  }
  try {
    return (await request<{ message?: string }>(`/auth/activate?token=${enc}`)) || {};
  } catch {
    throw firstError;
  }
}
