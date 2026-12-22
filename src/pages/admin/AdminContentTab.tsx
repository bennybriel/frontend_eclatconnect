import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { allPublicListings } from '../../utils/publicShops';
import { ExternalLink, EyeOff, ImageOff, MessageSquareQuote, Package, RefreshCw, RotateCcw, Search, ShieldCheck, Star } from 'lucide-react';
import { request } from '../../api/client';
import { Provider } from '../../types';
import { naira } from '../../utils/time';
import { pathFor, sectionPageFor } from '../../routing';
import { AdmSearch, ReasonDialog, shortDate } from './adminShared';

/* Hide content: take a listing, a request (including pre-owned sales) or a review off the
   marketplace, with a reason that goes to the audit log.
     PATCH /admin/moderate/{table}/{id}  { status: "HIDDEN", reason }
   Hidden items leave the public lists, so this page keeps the ones hidden in this visit,
   with Restore, until the backend offers a list of hidden content. */

type Kind = 'listings' | 'requests' | 'reviews';

interface Item {
  kind: Kind;
  id: string;
  title: string;
  by: string;
  detail: string;
  image?: string | null;
  date?: string;
  /** Where it shows on the marketplace, to look before hiding */
  href?: string;
}

const linkTo = (item: any, id: string) => `${pathFor(sectionPageFor(item))}?open=${encodeURIComponent(id)}`;

const TABLE: Record<Kind, string> = { listings: 'listings', requests: 'requests', reviews: 'reviews' };
/* Each kind of post has its own status words on the server. "HIDDEN" only exists for listings:
   a request is taken down with REMOVED (the word the owner's own Remove uses). Sending HIDDEN for
   a request made the server answer 409 (16-17 December). Reviews have no public status yet, so a
   few likely words are tried in turn. */
const HIDE_STATUS: Record<Kind, string[]> = { listings: ['HIDDEN'], requests: ['REMOVED'], reviews: ['HIDDEN', 'REMOVED', 'REJECTED'] };
const RESTORE_STATUS: Record<Kind, string[]> = { listings: ['ACTIVE'], requests: ['OPEN'], reviews: ['APPROVED', 'PUBLISHED', 'ACTIVE'] };

/** Send the first status word the server accepts; a 400 or 409 means "not that word" */
async function moderate(kind: Kind, id: string, words: string[], reason: string) {
  let last: any = null;
  for (const status of words) {
    try {
      return await request(`/admin/moderate/${TABLE[kind]}/${encodeURIComponent(id)}`, 'PATCH', { status, reason });
    } catch (err: any) {
      last = err;
      if (err?.status !== 400 && err?.status !== 409 && err?.status !== 422) throw err;
    }
  }
  throw last;
}
const KIND_LABEL: Record<Kind, string> = { listings: 'Listing', requests: 'Request', reviews: 'Review' };

/** `images` may be a list, a JSON list in a string, or comma-separated URLs */
const firstImage = (images: unknown): string | null => {
  if (Array.isArray(images)) return images[0] || null;
  if (typeof images !== 'string' || !images.trim()) return null;
  try {
    const parsed = JSON.parse(images);
    if (Array.isArray(parsed)) return parsed[0] || null;
  } catch {
    // not JSON
  }
  return images.split(',')[0].trim() || null;
};

const listOf = (r: any): any[] => (Array.isArray(r) ? r : Array.isArray(r?.items) ? r.items : Array.isArray(r?.content) ? r.content : []);

interface Props {
  providers: Provider[];
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
  /** Open with one item ready to hide (from a report) */
  focus?: { kind: Kind; id: string } | null;
}

export const AdminContentTab: React.FC<Props> = ({ providers, onToast, focus }) => {
  const [kind, setKind] = useState<Kind>(focus?.kind || 'listings');
  const [items, setItems] = useState<Record<Kind, Item[] | null>>({ listings: null, requests: null, reviews: null });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [q, setQ] = useState('');
  const [toHide, setToHide] = useState<Item | null>(null);
  const [hidden, setHidden] = useState<(Item & { reason: string })[]>([]);
  const [restoring, setRestoring] = useState<string | null>(null);

  const load = useCallback(
    async (k: Kind) => {
      setLoading(true);
      setError('');
      try {
        let rows: Item[] = [];
        if (k === 'listings') {
          rows = listOf(await allPublicListings()).map((l: any) => ({
            kind: 'listings',
            id: l.id,
            title: l.name || l.title || 'Untitled listing',
            by: l.provider_name || 'Unknown seller',
            detail: [l.price != null ? naira(l.price) : null, l.category_name, l.location_area].filter(Boolean).join(' · '),
            image: l.image_url || firstImage(l.images),
            date: l.created_at,
            href: linkTo(l, l.id),
          }));
        } else if (k === 'requests') {
          rows = listOf(await request('/public/requests')).map((r: any) => ({
            kind: 'requests',
            id: r.id,
            title: r.title || 'Untitled request',
            by: r.customer_name || (r.request_type === 'PREOWNED_SALE' ? 'Used item seller' : 'Customer'),
            detail: [r.request_type === 'PREOWNED_SALE' ? 'Used item sale' : 'Request', r.budget != null ? naira(r.budget) : null, r.location_area].filter(Boolean).join(' · '),
            image: r.image_url || null,
            date: r.created_at,
            href: linkTo(r, r.id),
          }));
        } else {
          const approved = providers.filter(p => p.status === 'APPROVED');
          const lists = await Promise.all(
            approved.map(p =>
              request(`/public/providers/${encodeURIComponent(p.id)}/reviews`)
                .then(r => listOf(r).map((v: any) => ({ ...v, _provider: p.name, _href: linkTo(p, p.id) })))
                .catch(() => [])
            )
          );
          rows = lists.flat().map((v: any) => ({
            kind: 'reviews',
            id: v.id,
            title: v.comment || v.text || '(No comment)',
            by: v.reviewer_name || v.customer_name || 'Customer',
            detail: `${v.rating ?? '?'} of 5 for ${v._provider}`,
            date: v.created_at,
            href: v._href,
          }));
        }
        rows.sort((a, b) => new Date(b.date || 0).getTime() - new Date(a.date || 0).getTime());
        setItems(prev => ({ ...prev, [k]: rows }));
      } catch (err: any) {
        setError(err?.message || 'Could not load this list.');
      } finally {
        setLoading(false);
      }
    },
    [providers]
  );

  useEffect(() => {
    if (items[kind] === null) load(kind);
  }, [kind, items, load]);

  const shown = useMemo(() => {
    const term = q.trim().toLowerCase();
    const hiddenIds = new Set(hidden.map(h => `${h.kind}:${h.id}`));
    return (items[kind] || [])
      .filter(i => !hiddenIds.has(`${i.kind}:${i.id}`))
      .filter(i => !term || `${i.title} ${i.by} ${i.detail}`.toLowerCase().includes(term))
      .sort((a, b) => (focus && a.id === focus.id ? -1 : focus && b.id === focus.id ? 1 : 0));
  }, [items, kind, q, hidden, focus]);

  const hide = async (item: Item, reason: string) => {
    try {
      await moderate(item.kind, item.id, HIDE_STATUS[item.kind], reason);
      setHidden(h => [{ ...item, reason }, ...h]);
      onToast(`${KIND_LABEL[item.kind]} hidden from the marketplace.`, 'success');
      setToHide(null);
    } catch (err: any) {
      onToast(
        err?.status === 409 || err?.status === 400
          ? `The server would not hide this ${KIND_LABEL[item.kind].toLowerCase()}. This is with the developer.`
          : err?.message || 'Could not hide it. Please try again.',
        'error'
      );
    }
  };

  const restore = async (item: Item) => {
    setRestoring(item.id);
    try {
      await moderate(item.kind, item.id, RESTORE_STATUS[item.kind], 'Restored by an administrator');
      setHidden(h => h.filter(x => !(x.kind === item.kind && x.id === item.id)));
      onToast(`${KIND_LABEL[item.kind]} is back on the marketplace.`, 'success');
    } catch (err: any) {
      onToast(err?.message || 'Could not restore it. Please try again.', 'error');
    } finally {
      setRestoring(null);
    }
  };

  const counts: Record<Kind, number | null> = {
    listings: items.listings?.length ?? null,
    requests: items.requests?.length ?? null,
    reviews: items.reviews?.length ?? null,
  };

  return (
    <div className="adm-stack">
      <div className="adm-toolbar">
        <div className="vd-seg" role="tablist" aria-label="Content type">
          {(
            [
              ['listings', 'Listings', Package],
              ['requests', 'Requests and used items', MessageSquareQuote],
              ['reviews', 'Reviews', Star],
            ] as [Kind, string, any][]
          ).map(([k, l, Icon]) => (
            <button key={k} type="button" role="tab" aria-selected={kind === k} className={kind === k ? 'is-on' : ''} onClick={() => setKind(k)}>
              <Icon size={15} aria-hidden="true" /> {l} {counts[k] != null && <span>{counts[k]}</span>}
            </button>
          ))}
        </div>
        <div className="adm-toolbar-right">
          <AdmSearch value={q} onChange={setQ} placeholder="Search items or sellers" icon={<Search size={16} aria-hidden="true" />} />
          <button type="button" className="vd-btn vd-btn-outline" onClick={() => load(kind)} disabled={loading}>
            <RefreshCw size={15} aria-hidden="true" /> Refresh
          </button>
        </div>
      </div>

      <p className="adm-note">
        <ShieldCheck size={15} aria-hidden="true" /> Hiding takes an item off the marketplace at once. The reason is saved in the audit log, and the
        owner is not deleted.
      </p>

      {hidden.length > 0 && (
        <section className="vd-card adm-hidden-list" aria-label="Hidden in this visit">
          <h3>Hidden in this visit</h3>
          <ul>
            {hidden.map(h => (
              <li key={`${h.kind}:${h.id}`}>
                <EyeOff size={15} aria-hidden="true" />
                <span>
                  <strong>{KIND_LABEL[h.kind]}:</strong> {h.title} <em>({h.reason})</em>
                </span>
                <button type="button" className="vd-btn vd-btn-outline" onClick={() => restore(h)} disabled={restoring === h.id}>
                  <RotateCcw size={14} aria-hidden="true" /> {restoring === h.id ? 'Restoring…' : 'Restore'}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {loading && items[kind] === null ? (
        <section className="vd-card adm-soon">
          <p>Loading…</p>
        </section>
      ) : error ? (
        <section className="vd-card adm-soon">
          <h2>Could not load this list</h2>
          <p>{error}</p>
          <button type="button" className="vd-btn vd-btn-lime" onClick={() => load(kind)}>
            Try again
          </button>
        </section>
      ) : shown.length === 0 ? (
        <section className="vd-card adm-soon">
          <span className="vd-empty-icon" aria-hidden="true">
            <ShieldCheck size={28} />
          </span>
          <h2>Nothing to show</h2>
          <p>{q ? `Nothing matches “${q}”.` : 'There is nothing here yet.'}</p>
        </section>
      ) : (
        <ul className="adm-cards adm-content-list">
          {shown.map(i => (
            <li key={`${i.kind}:${i.id}`} className={`vd-card adm-content-card${focus && i.id === focus.id ? ' is-focus' : ''}`}>
              <span className="adm-content-thumb" aria-hidden="true">
                {i.image ? <img src={i.image} alt="" loading="lazy" /> : i.kind === 'reviews' ? <Star size={20} /> : <ImageOff size={20} />}
              </span>
              <div className="adm-content-body">
                <h3>{i.title}</h3>
                <p>
                  {i.by}
                  {i.detail ? ` · ${i.detail}` : ''}
                  {i.date ? ` · ${shortDate(i.date)}` : ''}
                </p>
              </div>
              <div className="adm-content-actions">
                {i.href && (
                  <a className="vd-btn vd-btn-outline" href={i.href} target="_blank" rel="noopener noreferrer" aria-label={`View ${i.title} on the marketplace (opens a new tab)`}>
                    <ExternalLink size={15} aria-hidden="true" /> View
                  </a>
                )}
                <button type="button" className="vd-btn adm-btn-danger-soft" onClick={() => setToHide(i)} aria-label={`Hide ${i.title}`}>
                  <EyeOff size={15} aria-hidden="true" /> Hide
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {toHide && (
        <ReasonDialog
          title={`Hide this ${KIND_LABEL[toHide.kind].toLowerCase()}?`}
          text={`“${toHide.title}” by ${toHide.by} will be taken off the marketplace. You can restore it from this page during this visit.`}
          defaultReason="Breaks the marketplace rules"
          fieldLabel="Reason (saved in the audit log)"
          confirmLabel="Hide it"
          danger
          onConfirm={reason => hide(toHide, reason)}
          onCancel={() => setToHide(null)}
        />
      )}
    </div>
  );
};
