import React, { useEffect, useState } from 'react';
import { request } from '../../api/client';
import { CalendarDays, CheckCircle2, Clock, Eye, EyeOff, FileSearch, Hash, Hourglass, Mail, MapPin, Phone, ShieldCheck, Store, UserRound, Wrench, X } from 'lucide-react';
import { Provider, User } from '../../types';
import { StatusPill, shortDate, typeLabel } from './adminShared';
import { lockScroll } from '../../utils/scrollLock';
import { registrationLabel } from '../../utils/registration';

/* One person's full record for admins, opened by clicking anyone in the Users list: their
   account, and every shop or artisan page they own with a button to that page's full details
   (where approving, asking for information and the rest happen). */

interface Props {
  user: User;
  roleLabel: string;
  /** Every shop and artisan page the admin console has loaded */
  providers: Provider[];
  onClose: () => void;
  /** Opens the shop's full details in Shop approvals */
  onOpenShop?: (providerId: string) => void;
  /** For hiding the person from the public (their shops and open requests) */
  onToast?: (msg: string, type?: 'info' | 'success' | 'error') => void;
  onRefresh?: () => void;
}

const Row: React.FC<{ icon: React.ComponentType<any>; label: string; children: React.ReactNode }> = ({ icon: Icon, label, children }) => (
  <div className="adm-pd-row">
    <dt>
      <Icon size={15} aria-hidden="true" /> {label}
    </dt>
    <dd>{children}</dd>
  </div>
);

/** The pages this person owns: by owner id, else by the owner's email when the list carries it */
export function shopsOf(user: User, providers: Provider[]): Provider[] {
  const email = (user.email || '').trim().toLowerCase();
  return providers
    .filter(p => {
      const x = p as Provider & Record<string, any>;
      if (p.owner_id && p.owner_id === user.id) return true;
      if (x.user_id && x.user_id === user.id) return true;
      const ownerEmail = String(x.owner_email || x.email || '').trim().toLowerCase();
      return Boolean(email && ownerEmail && ownerEmail === email);
    })
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
}

export const AdminPersonDetails: React.FC<Props> = ({ user: u, roleLabel, providers, onClose, onOpenShop, onToast, onRefresh }) => {
  const shops = shopsOf(u, providers);
  // Hide the person from everything the public sees: their approved shops, and their open requests
  const showing = shops.filter(p => p.status === 'APPROVED' && p.active !== false);
  const hiddenByAdmin = shops.filter(p => p.status === 'APPROVED' && p.active === false && (p as any).inactive_reason === 'ADMIN');
  const [hideStep, setHideStep] = useState<'idle' | 'sure' | 'busy'>('idle');
  // The server's own switch (PATCH /admin/users/{id}/public): hides their shop, listings, pre-owned
  // items and reviewer name, now and for anything they post later. Their sign-in is not affected.
  const [publicHidden, setPublicHidden] = useState<boolean>(Boolean((u as any).public_hidden));
  const setServerHidden = async (hidden: boolean): Promise<boolean> => {
    try {
      await request(`/admin/users/${encodeURIComponent(u.id)}/public`, 'PATCH', { hidden, public_hidden: hidden });
      // Read it back: only trust the switch if the server kept it
      const fresh: any = await request(`/admin/users/${encodeURIComponent(u.id)}`);
      return Boolean((fresh?.user || fresh)?.public_hidden) === hidden;
    } catch {
      return false;
    }
  };
  // Their open "wanted" requests: the switch covers shops and pre-owned items, so these are taken down
  const takeDownRequests = async () => {
    let done = 0;
    let failed = 0;
    try {
      const all: any = await request('/public/requests');
      const list: any[] = Array.isArray(all) ? all : all?.content || [];
      for (const r of list.filter(r => r.customer_id === u.id && r.status === 'OPEN' && r.request_type !== 'PREOWNED_SALE')) {
        try {
          await request(`/admin/moderate/requests/${encodeURIComponent(r.id)}`, 'PATCH', { status: 'REMOVED', reason: 'Hidden from the public by an administrator' });
          done++;
        } catch {
          failed++;
        }
      }
    } catch {
      failed++;
    }
    return { done, failed };
  };
  const hidePerson = async () => {
    if (hideStep === 'idle') return setHideStep('sure');
    setHideStep('busy');
    const who = u.name || 'This person';
    if (await setServerHidden(true)) {
      setPublicHidden(true);
      const { done, failed } = await takeDownRequests();
      setHideStep('idle');
      onToast?.(
        failed
          ? `${who} is hidden from the public, but ${failed} of their requests could not be taken down. Try again.`
          : `${who} is hidden from the public: their shop, listings and pre-owned items${done ? `, and ${done} open request${done === 1 ? '' : 's'}` : ''}. Anything they post later stays hidden too.`,
        failed ? 'error' : 'success'
      );
      onRefresh?.();
      return;
    }
    // The server switch did not take: hide what is public now, one by one
    let shopsDone = 0;
    let failed = 0;
    for (const p of showing) {
      try {
        await request(`/admin/providers/${p.id}/active`, 'PATCH', { active: false });
        shopsDone++;
      } catch {
        failed++;
      }
    }
    const req = await takeDownRequests();
    failed += req.failed;
    setHideStep('idle');
    const parts = [shopsDone ? `${shopsDone} shop${shopsDone === 1 ? '' : 's'}` : '', req.done ? `${req.done} request${req.done === 1 ? '' : 's'}` : ''].filter(Boolean).join(' and ');
    onToast?.(
      failed ? `Hid ${parts || 'nothing'}; ${failed} could not be hidden. Try again or tell the developer.` : parts ? `${who} is hidden from the public (${parts}).` : 'Nothing of theirs was public.',
      failed ? 'error' : 'success'
    );
    onRefresh?.();
  };
  const showPerson = async () => {
    setHideStep('busy');
    let ok = true;
    if (publicHidden) {
      ok = await setServerHidden(false);
      if (ok) setPublicHidden(false);
    }
    let done = 0;
    for (const p of hiddenByAdmin) {
      try {
        await request(`/admin/providers/${p.id}/active`, 'PATCH', { active: true });
        done++;
      } catch {
        ok = false;
      }
    }
    setHideStep('idle');
    onToast?.(ok ? `${u.name || 'This person'} is visible to the public again. Requests that were taken down stay down.` : 'Some of it could not be shown again. Try again.', ok ? 'success' : 'error');
    onRefresh?.();
  };
  const x = u as User & Record<string, any>;
  const lastSeen = x.last_active_at || x.last_login_at || x.last_seen_at;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    const unlock = lockScroll();
    return () => {
      window.removeEventListener('keydown', onKey);
      unlock();
    };
  }, [onClose]);

  return (
    <div className="adm-overlay" role="presentation" onMouseDown={e => e.target === e.currentTarget && onClose()}>
      <div className="adm-dialog adm-pd" role="dialog" aria-modal="true" aria-labelledby="adm-person-title">
        <header className="adm-pd-head">
          <span className="adm-pd-photo" aria-hidden="true">
            <UserRound size={30} />
          </span>
          <div className="adm-pd-title">
            <h2 id="adm-person-title">{u.name || u.email}</h2>
            <div className="adm-app-tags">
              <span className="adm-type">{roleLabel}</span>
              {u.activated === false ? (
                <span className="adm-pill is-pending">
                  <Hourglass size={12} aria-hidden="true" /> Email not confirmed
                </span>
              ) : (
                <span className="adm-pill is-approved">
                  <CheckCircle2 size={12} aria-hidden="true" /> Email confirmed
                </span>
              )}
            </div>
            <p className="adm-pd-sub">
              <Clock size={13} aria-hidden="true" /> {u.created_at ? `Joined ${shortDate(u.created_at)}` : 'Join date not sent by the server'}
            </p>
          </div>
          <button type="button" className="adm-dialog-close" onClick={onClose} aria-label="Close">
            <X size={18} aria-hidden="true" />
          </button>
        </header>

        <div className="adm-pd-body">
          <section className="adm-pd-sec">
            <h3>Account</h3>
            <dl className="adm-pd-list">
              <Row icon={Mail} label="Email">
                <a href={`mailto:${u.email}`}>{u.email}</a>
              </Row>
              <Row icon={Phone} label="Phone">
                {u.phone ? <a href={`tel:${u.phone}`}>{u.phone}</a> : <span className="adm-pd-none">Not given</span>}
              </Row>
              <Row icon={ShieldCheck} label="Role">
                {roleLabel}
              </Row>
              <Row icon={CalendarDays} label="Email confirmed">
                {u.activated === false ? 'Not yet' : u.activated_at ? shortDate(u.activated_at) : 'Yes'}
              </Row>
              {lastSeen && (
                <Row icon={Clock} label="Last active">
                  {shortDate(lastSeen)}
                </Row>
              )}
              <Row icon={Hash} label="Account ID">
                <code>{u.id}</code>
              </Row>
            </dl>
          </section>

          <section className="adm-pd-sec">
            <h3>Shop and artisan pages ({shops.length})</h3>
            {shops.length === 0 ? (
              <p className="adm-pd-note">
                {/vendor|professional|artisan/i.test(roleLabel)
                  ? 'No shop page found for this account. They may not have started their profile yet.'
                  : 'This person has no shop or artisan page.'}
              </p>
            ) : (
              <ul className="adm-person-shops">
                {shops.map(p => (
                  <li key={p.id}>
                    <span className="adm-person-shop-icon" aria-hidden="true">
                      {p.image_url ? <img src={p.image_url} alt="" /> : p.type === 'PROFESSIONAL' ? <Wrench size={18} /> : <Store size={18} />}
                    </span>
                    <div className="adm-person-shop-text">
                      <strong>{p.name}</strong>
                      <span>
                        {typeLabel(p.type)}
                        {p.location_area || p.location ? (
                          <>
                            {' · '}
                            <MapPin size={12} aria-hidden="true" /> {p.location_area || p.location}
                          </>
                        ) : null}
                        {' · '}since {shortDate(p.created_at)}
                      </span>
                      {p.cac_number && <span>{registrationLabel(p.cac_number)}{p.cac_verified ? ' (checked)' : ''}</span>}
                      <StatusPill status={p.status} />
                    </div>
                    {onOpenShop && (
                      <button type="button" className="vd-btn vd-btn-royal" onClick={() => onOpenShop(p.id)}>
                        <FileSearch size={16} aria-hidden="true" /> Full details
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>

          {onToast && (
            <section className="adm-pd-sec">
              <h3>What the public sees</h3>
              <p className="adm-pd-note">
                {publicHidden
                  ? 'Hidden from the public: their shop, listings, pre-owned items and reviewer name are not shown, including anything they post later. Their account still works.'
                  : showing.length
                  ? `${showing.length} shop${showing.length === 1 ? ' is' : 's are'} public. Hiding takes their shops off the marketplace and takes down their open requests. Their account still works; to stop them signing in, use Suspend.`
                  : 'None of their shops are public now. Hiding still takes down any open requests they posted.'}
              </p>
              <div className="adm-person-hide">
                {!publicHidden && (
                <button type="button" className={`vd-btn ${hideStep === 'sure' ? 'vd-btn-danger' : 'vd-btn-outline'}`} disabled={hideStep === 'busy'} onClick={hidePerson}>
                  <EyeOff size={16} aria-hidden="true" /> {hideStep === 'busy' ? 'Hiding…' : hideStep === 'sure' ? 'Yes, hide them from the public' : 'Hide from the public'}
                </button>
                )}
                {hideStep === 'sure' && (
                  <button type="button" className="vd-btn vd-btn-outline" onClick={() => setHideStep('idle')}>
                    Cancel
                  </button>
                )}
                {(publicHidden || hiddenByAdmin.length > 0) && hideStep !== 'sure' && (
                  <button type="button" className="vd-btn vd-btn-lime" onClick={showPerson} disabled={hideStep === 'busy'}>
                    <Eye size={16} aria-hidden="true" /> {publicHidden ? 'Show them to the public again' : 'Make their shops visible'}
                  </button>
                )}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};

export default AdminPersonDetails;
