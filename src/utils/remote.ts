/* Remote work: freelancers who take jobs online (web developers, designers, writers, video
   editors, tutors), so client and freelancer never need to meet.

   A shop works online when any of these is true, so it keeps working as the server grows:
   1. the server's own setting `works_remotely: true` (asked for in Part 10; used once it exists);
   2. its description carries the line the app writes, "Works online: ..." (set from the app, so a
      freelancer keeps their real town);
   3. its area is the "Online / Remote" area an admin can add in Admin, Categories and areas.

   Only artisans and service businesses can choose it: shops that sell products stay local. */

import { areaName, locationName } from './areas';

/** The line the app adds to a description; customers read it, and the app looks for it */
export const REMOTE_LINE = 'Works online: clients anywhere, the work is agreed and delivered through ECLAT CONNECT';
const REMOTE_LINE_RE = /^[ \t]*works online:[^\n]*\n?/gim;

/** An area meant for online work: "Online", "Remote", "Online / Remote" */
export const isRemoteArea = (name?: string | null): boolean => /\b(online|remote)\b/i.test(String(name || ''));

/** Does the server send the works_remotely setting yet? Learnt from the shops it returns. */
let serverField = false;
export const serverHasRemoteField = () => serverField;
export function noteRemoteField(list: any): void {
  if (serverField || !Array.isArray(list)) return;
  serverField = list.some(p => p && typeof p === 'object' && 'works_remotely' in p);
}

export const hasRemoteLine = (text?: string | null): boolean => {
  REMOTE_LINE_RE.lastIndex = 0;
  return REMOTE_LINE_RE.test(String(text || ''));
};

/** The description without the app's "Works online" line (for checks and short previews) */
export const withoutRemoteLine = (text?: string | null): string =>
  String(text || '').replace(REMOTE_LINE_RE, '').replace(/\n{3,}/g, '\n\n').trim();

/** The description with the line added or taken out */
export function setRemoteLine(text: string | null | undefined, on: boolean): string {
  const base = withoutRemoteLine(text);
  return on ? (base ? `${base}\n${REMOTE_LINE}` : REMOTE_LINE) : base;
}

/** Does this shop (or a listing carrying its shop's details) take jobs online? */
export function isRemote(item: any): boolean {
  if (!item || typeof item !== 'object') return false;
  if (item.works_remotely === true || item.provider_works_remotely === true) return true;
  if (hasRemoteLine(item.description) && ['PROFESSIONAL', 'ARTISAN', 'BUSINESS'].includes(item.type)) return true;
  const area = areaName(item.location_area) || locationName(item.location_id);
  return isRemoteArea(area);
}

/** Work that can be done and sent online; shops selling products do not get the option */
const ONLINE_SKILL =
  /\b(web|website|apps?\b|software|tech|computer|it\b|developer|coding|programm|graphic|design|logo|brand|ui|ux|writ|academic|research|project|thesis|cv|resume|editing|edit|video|photo|media|animation|content|social media|marketing|digital|data|excel|typing|translat|tutor|lesson|teach|coach|consult|music|voice|audio)/i;
/** Hands-on work that sounds like a skill above ("Fashion design") but needs meeting */
const IN_PERSON = /\b(fashion|cloth|tailor|food|cake|hair|beauty|salon|makeup|nail|shoe|furniture)/i;

export function canWorkRemotely(provider: { type?: string; category_name?: string; category?: string; custom_category?: string } | null | undefined, categoryName?: string): boolean {
  if (!provider) return false;
  if (provider.type === 'PROFESSIONAL' || provider.type === 'ARTISAN') return true;
  const cat = categoryName || provider.custom_category || provider.category_name || provider.category || '';
  return ONLINE_SKILL.test(cat) && !IN_PERSON.test(cat);
}

/** The first "Online / Remote" area in the list, if an admin has added one */
export const remoteArea = <T extends { area: string }>(locations: T[]): T | undefined => locations.find(l => isRemoteArea(l.area));
