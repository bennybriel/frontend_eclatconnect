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
  ARTISAN: 'Artisan',
  ADMIN: 'Admin',
  ADMINISTRATOR: 'Admin',
  SUPER_ADMIN: 'Super admin',
};

export const roleLabel = (name?: string | null) => {
  const k = String(name || '').trim().toUpperCase();
  return ROLE_LABEL[k] || (k ? k.charAt(0) + k.slice(1).toLowerCase().replace(/_/g, ' ') : 'Customer');
};

const upper = (v: unknown) => String(v || '').trim().toUpperCase();

/** The `roles` list as an array. Since 10 December `GET /admin/users` sends it as a raw database
 * value: { "type": "json", "null": false, "value": "[{\"id\": \"…\", \"name\": \"ARTISAN\"}]" }
 * (the list as text inside an object). Read that too, and a plain JSON string, so changes show. */
export function rolesList(u: any): any[] {
  let raw = u?.roles;
  if (raw && typeof raw === 'object' && !Array.isArray(raw) && 'value' in raw) raw = raw.null ? [] : raw.value;
  if (typeof raw === 'string') {
    try {
      raw = JSON.parse(raw);
    } catch {
      raw = raw.split(',');
    }
  }
  return Array.isArray(raw) ? raw : [];
}

/** Names in the `roles` list, upper case ("ARTISAN"), in the server's order */
export function listedRoles(u: any): string[] {
  const list = rolesList(u);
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
  const ids = rolesList(u).map((r: any) => String(r?.id || '')).filter(Boolean);
  if (role?.id && (ids.includes(String(role.id)) || String(u?.role_id || '') === String(role.id))) return true;
  return false;
}
