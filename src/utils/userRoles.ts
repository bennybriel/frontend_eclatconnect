/**
 * A person's roles, read the same way everywhere.
 *
 * The server keeps a role in two places: the old single `role` field ("CUSTOMER") and the
 * newer `roles` list (names, or objects with a name). An admin's change may land in only one
 * of them, so the app reads both: a change shows as soon as either has it, and a mismatch
 * between them is shown to admins instead of being hidden.
 */

export const ROLE_LABEL: Record<string, string> = {
  CUSTOMER: 'Customer',
  VENDOR: 'Business',
  ARTISAN: 'Professional',
  ADMIN: 'Admin',
  ADMINISTRATOR: 'Admin',
  SUPER_ADMIN: 'Super admin',
};

export const roleLabel = (name?: string | null) => {
  const k = String(name || '').trim().toUpperCase();
  return ROLE_LABEL[k] || (k ? k.charAt(0) + k.slice(1).toLowerCase().replace(/_/g, ' ') : 'Customer');
};

const upper = (v: unknown) => String(v || '').trim().toUpperCase();

/** Names in the `roles` list, upper case ("ARTISAN"), in the server's order */
export function listedRoles(u: any): string[] {
  const list = Array.isArray(u?.roles) ? u.roles : [];
  return list
    .map((r: any) => upper(typeof r === 'string' ? r : r?.name || r?.role || r?.code))
    .filter(Boolean);
}

/** Every role the person holds, from both places */
export function roleNamesOf(u: any): string[] {
  const out = new Set<string>();
  const one = upper(u?.role);
  if (one) out.add(one);
  listedRoles(u).forEach(r => out.add(r));
  return [...out];
}

export const isAdminRoleName = (name?: string | null) => /ADMIN/.test(upper(name));

/** The role to show: the list's first entry when the two disagree (it is the newer store) */
export function mainRole(u: any): string {
  const list = listedRoles(u);
  const one = upper(u?.role);
  if (list.length && one && !list.includes(one)) return list[0];
  return one || list[0] || 'CUSTOMER';
}

/** True when the old field and the list say different things */
export function rolesDisagree(u: any): boolean {
  const list = listedRoles(u);
  const one = upper(u?.role);
  return Boolean(list.length && one && !list.includes(one));
}

/** Whether the person now holds this role (by name, or by id when the list carries ids) */
export function holdsRole(u: any, role: { id?: string; name?: string }): boolean {
  const want = upper(role?.name);
  if (want && roleNamesOf(u).includes(want)) return true;
  const ids = (Array.isArray(u?.roles) ? u.roles : []).map((r: any) => String(r?.id || '')).filter(Boolean);
  if (role?.id && (ids.includes(String(role.id)) || String(u?.role_id || '') === String(role.id))) return true;
  return false;
}
