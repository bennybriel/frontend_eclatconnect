/* Business registration: a CAC number (RC/BN) or, for small businesses without CAC, a SMEDAN
   registration number. It is not needed to be approved and trade, but it is needed for a 100%
   profile and for the Verified badge, which our team gives once the number is checked.
   Both kinds are saved in the existing cac_number field; a SMEDAN number starts "SMEDAN ". */

export type RegType = 'CAC' | 'SMEDAN';

export const SMEDAN_PREFIX = 'SMEDAN ';

/** "SMEDAN OY/2024/123" -> { type: 'SMEDAN', number: 'OY/2024/123' }; "RC123" -> CAC */
export function splitRegistration(saved?: string | null): { type: RegType; number: string } {
  const v = String(saved || '').trim();
  if (/^smedan\b/i.test(v)) return { type: 'SMEDAN', number: v.replace(/^smedan[\s:-]*/i, '') };
  return { type: 'CAC', number: v };
}

/** The value to save, or an error message in plain words */
export function joinRegistration(type: RegType, raw: string): { value: string; error: string } {
  const n = raw.trim().toUpperCase().replace(/\s+/g, type === 'CAC' ? '' : ' ');
  if (!n) return { value: '', error: '' };
  if (type === 'CAC') {
    return /^(RC|BN|IT|LP|LLP)?\d{4,8}$/.test(n)
      ? { value: n, error: '' }
      : { value: '', error: 'Check the CAC number. It looks like RC1234567 or BN1234567.' };
  }
  return /^[A-Z0-9][A-Z0-9/ -]{3,23}$/.test(n)
    ? { value: `${SMEDAN_PREFIX}${n}`, error: '' }
    : { value: '', error: 'Check the SMEDAN number: letters, numbers and / only, as printed on your certificate.' };
}

/** "CAC RC1234567" or "SMEDAN OY/2024/123", for admins and badges */
export function registrationLabel(saved?: string | null): string {
  const r = splitRegistration(saved);
  return r.number ? `${r.type} ${r.number}` : '';
}

export const hasRegistration = (p?: { cac_number?: string | null } | null) => Boolean(splitRegistration(p?.cac_number).number);
