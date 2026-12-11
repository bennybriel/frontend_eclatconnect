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

export const REG_EXAMPLE: Record<RegType, string> = {
  CAC: 'RC1234567 (a company) or BN1234567 (a business name)',
  SMEDAN: 'the registration number printed on your SMEDAN certificate',
};

/** A Nigerian phone number typed into the wrong box: 08031234567, +234 803 123 4567, 8031234567 */
export function looksLikePhone(raw: string): boolean {
  const d = String(raw || '').replace(/[\s().+-]/g, '');
  return /^(?:0[789][01]\d{8}|234[789][01]\d{8}|[789][01]\d{8})$/.test(d);
}

/** Small slips fixed by the app itself: spaces, dashes, "rc 123", "RC: 123" */
export function tidyRegistration(type: RegType, raw: string): string {
  const n = String(raw || '').trim().toUpperCase();
  if (type === 'CAC') return n.replace(/^(RC|BN|IT|LP|LLP)[\s:.#/-]*/, '$1').replace(/[\s-]+/g, '');
  return n.replace(/^SMEDAN[\s:-]*/, '').replace(/\s+/g, ' ');
}

/** What is wrong with a registration number, in plain words, with an example; '' when it looks right */
export function registrationProblem(type: RegType, raw: string): string {
  const n = tidyRegistration(type, raw);
  if (!n) return '';
  if (looksLikePhone(n)) return `This is a phone number, not a ${type} number. Type ${REG_EXAMPLE[type]}.`;
  if (/@/.test(n)) return `This is an email address, not a ${type} number. Type ${REG_EXAMPLE[type]}.`;
  if (type === 'CAC')
    return /^(RC|BN|IT|LP|LLP)?\d{4,8}$/.test(n) ? '' : `Check the CAC number. It looks like ${REG_EXAMPLE.CAC}.`;
  return /^[A-Z0-9][A-Z0-9/ -]{3,23}$/.test(n) && /\d/.test(n)
    ? ''
    : 'Check the SMEDAN number: letters, numbers and / only, as printed on your SMEDAN certificate.';
}

/** The value to save, or an error message in plain words */
export function joinRegistration(type: RegType, raw: string): { value: string; error: string } {
  const n = tidyRegistration(type, raw);
  if (!n) return { value: '', error: '' };
  const error = registrationProblem(type, n);
  if (error) return { value: '', error };
  return { value: type === 'SMEDAN' ? `${SMEDAN_PREFIX}${n}` : n, error: '' };
}

/** A saved number (from the server) checked the same way */
export function savedRegistrationProblem(saved?: string | null): string {
  const r = splitRegistration(saved);
  return r.number ? registrationProblem(r.type, r.number) : '';
}

/** "CAC RC1234567" or "SMEDAN OY/2024/123", for admins and badges */
export function registrationLabel(saved?: string | null): string {
  const r = splitRegistration(saved);
  return r.number ? `${r.type} ${r.number}` : '';
}

export const hasRegistration = (p?: { cac_number?: string | null } | null) => Boolean(splitRegistration(p?.cac_number).number);
