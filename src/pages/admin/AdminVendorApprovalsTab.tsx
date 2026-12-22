import { registrationLabel, savedRegistrationProblem, splitRegistration } from '../../utils/registration';
import React, { useEffect, useState } from 'react';
import { AlarmClock, AlertTriangle, BadgeCheck, Eye, EyeOff, Check, CheckCircle2, Clock, HelpCircle, ImagePlus, MapPin, MessageCircle, Phone, PlayCircle, Search, Store, Tag, UserRound, XCircle, FileSearch, ShieldAlert, Wand2, PencilLine, Sparkles, RotateCw, PhoneOff } from 'lucide-react';
import { Provider } from '../../types';
import { request } from '../../api/client';
import { AdminProviderDetails } from './AdminProviderDetails';
import { AdminPhotoDialog } from './AdminPhotoDialog';
import { AdminCopiesDialog } from './AdminCopiesDialog';
import { AdminEditShopDialog } from './AdminEditShopDialog';
import { clock, nextAskAt, noteAsked } from './askAgain';
import { inOthers, placeholderName, suggestCategory } from './shopCategory';
import { communityKind, communityName, communityReady, invitedPhones, sendCommunityInvite, vendorPhone } from './vendorCommunity';
import { acceptedSummary, blockingIssues, checkProfile, fixRequestMessage, onAcceptedChange } from '../../utils/profileQuality';
import { AdmSearch, ConfirmDialog, ReasonDialog, StatusPill, shortDate, typeLabel } from './adminShared';
import { daysLeft, isSuspendedIncomplete, requiredItems } from '../../utils/providerProgress';
import { collapseCopies } from '../../utils/primaryProvider';
import { whatsAppLink } from './followUps';
import { EclatAiLine, EclatAiPanel } from './EclatAiPanel';
import { AdminRemoveNumbersDialog, numbersFix } from './AdminRemoveNumbersDialog';
import { recordDecision } from '../../ai/eclatAi';

/** The request for a brand logo, for shops that used a personal photo as their shop picture */
const logoRequestMessage = (p: Provider) =>
  `Hello, this is ECLAT CONNECT. Thank you for joining. On your page "${p.name}", please change your picture from a personal photo to your brand logo, or a clear photo of your work or products. It helps customers recognise and trust your ${p.type === 'PROFESSIONAL' ? 'work' : 'shop'}. To change it: open your Dashboard, then ${p.type === 'PROFESSIONAL' ? 'My artisan profile' : 'My shop profile'}, then Logo. Thank you.`;

interface AdminVendorApprovalsTabProps {
  providers: Provider[];
  allCount?: number;
  query?: string;
  onQuery?: (q: string) => void;
  typeFilter?: 'ALL' | 'BUSINESS' | 'PROFESSIONAL';
  onTypeFilter?: (t: 'ALL' | 'BUSINESS' | 'PROFESSIONAL') => void;
  focusId?: string | null;
  /** Accounts with an admin role: their shops get an "Admin" label */
  adminIds?: Set<string>;
  onRefresh: () => void;
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
}

type StatusFilter = 'WAITING' | 'DRAFT' | 'APPROVED' | 'INACTIVE' | 'REJECTED' | 'ALL';

export const AdminVendorApprovalsTab: React.FC<AdminVendorApprovalsTabProps> = ({
  providers: allRows,
  query = '',
  onQuery,
  typeFilter = 'ALL',
  onTypeFilter,
  focusId,
  adminIds,
  onRefresh,
  onToast,
}) => {
  // One row per shop: copies of the same shop (same owner, name and type) fold into the main one
  const grouped = collapseCopies(allRows);
  const providers = grouped.map(g => g.provider);
  const copiesOf = new Map(grouped.map(g => [g.provider.id, g.copies]));
  const [status, setStatus] = useState<StatusFilter>('WAITING');
  const [busyId, setBusyId] = useState<string | null>(null);
  // Good enough on a check (in Full details) changes the counts here straight away
  const [, setAcceptTick] = useState(0);
  useEffect(() => onAcceptedChange(() => setAcceptTick(t => t + 1)), []);
  const [dialog, setDialog] = useState<{ provider: Provider; kind: 'MORE_INFO' | 'REJECTED' | 'REACTIVATE'; text?: string } | null>(null);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [photoFor, setPhotoFor] = useState<Provider | null>(null);
  const [numbersFor, setNumbersFor] = useState<Provider[] | null>(null);
  // Tidy a shop's category, type or placeholder name; and a view of the shops sitting in "Others"
  const [editFor, setEditFor] = useState<Provider | null>(null);
  const [othersOnly, setOthersOnly] = useState(false);
  // Re-check every minute, so "Ask again" comes back on its own 2 hours after the last ask
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 60 * 1000);
    return () => window.clearInterval(t);
  }, []);
  const [copiesFor, setCopiesFor] = useState<Provider | null>(null);
  const [confirmAction, setConfirmAction] = useState<{ provider: Provider; kind: 'APPROVE' | 'VERIFY_ON' | 'VERIFY_OFF' } | null>(null);
  // Hide an approved shop from the public (for example an admin's own shop): it stays approved, nothing is deleted
  const [hideFor, setHideFor] = useState<Provider | null>(null);

  // A suspended (missed the 14-day deadline) account back to Draft. Free for now; the note goes to the audit log
  const handleReactivate = async (provider: Provider, paymentReference: string) => {
    setBusyId(provider.id);
    try {
      await request(`/admin/providers/${provider.id}/reactivate`, 'POST', { payment_reference: paymentReference });
      onToast(`${provider.name} is reactivated with 7 days to finish the profile`, 'success');
      onRefresh();
    } catch (err: any) {
      onToast(err.message, 'error');
    } finally {
      setBusyId(null);
    }
  };

  const [deadlineOpen, setDeadlineOpen] = useState(false);
  const runDeadlineCheck = async () => {
    try {
      const r: any = await request('/admin/providers/run-deadline-check', 'POST');
      const parts = r && typeof r === 'object' ? Object.entries(r).filter(([, v]) => typeof v === 'number').map(([k, v]) => `${v} ${k.replace(/_/g, ' ')}`) : [];
      onToast(r?.message || (parts.length ? `Deadline check done: ${parts.join(', ')}.` : 'Deadline check done.'), 'success');
      setDeadlineOpen(false);
      onRefresh();
    } catch (err: any) {
      onToast(err?.message || 'Could not run the deadline check.', 'error');
    }
  };

  const handleUpdateStatus = async (providerId: string, newStatus: string, reason?: string, opts?: { reviewed?: boolean }) => {
    setBusyId(providerId);
    try {
      // Approvals record any checks the admin accepted as good enough
      const accepted = (status: string) => (status === 'APPROVED' && acceptedSummary(providerId) ? ` Accepted by the admin as good enough: ${acceptedSummary(providerId)}.` : '');
      const send = (status: string, anyway = false) =>
        request(`/admin/providers/${providerId}/status${anyway ? '?approve_anyway=true' : ''}`, 'PATCH', {
          status,
          reason: (reason || `Application ${status} by administrator.`) + accepted(status) + (anyway ? ' Approved after review, with the profile not yet complete.' : ''),
          // The server's own switch for an admin who has read the shop: "Supply approve_anyway=true only after review"
          ...(anyway ? { approve_anyway: true } : {}),
        });
      let res: any;
      try {
        res = await send(newStatus);
      } catch (first: any) {
        // Only from the single-shop Approve dialog, where the admin has seen what is missing.
        // The one-tap "Approve the ready shops" never overrides.
        if (newStatus !== 'APPROVED' || !opts?.reviewed || !/approve_anyway|incomplete/i.test(first?.message || '')) throw first;
        res = await send('APPROVED', true);
      }
      // Every decision teaches ECLAT AI (src/ai/eclatAi.ts)
      const decided = allRows.find(p => p.id === providerId);
      if (decided && (newStatus === 'APPROVED' || newStatus === 'REJECTED' || newStatus === 'MORE_INFO')) recordDecision(decided as any, newStatus);
      if (newStatus === 'APPROVED') {
        // New vendors join the vendor community: the invite goes out on WhatsApp as they are approved
        let invite = '';
        const approved = allRows.find(p => p.id === providerId);
        if (approved && communityReady(communityKind(approved)) && vendorPhone(approved)) {
          try {
            const already = await invitedPhones();
            if (!already.has(vendorPhone(approved))) {
              await sendCommunityInvite(approved);
              invite = ` The ${communityName(communityKind(approved))} invite was sent on WhatsApp.`;
            }
          } catch {
            invite = ' The community invite could not be sent: send it from Vendor community.';
          }
        }
        onToast((res?.message || 'Approved. The shop is now live and an approval email has been sent.') + invite, 'success');
      } else if (newStatus === 'MORE_INFO') {
        noteAsked(providerId);
        onToast('Request sent. You can ask again in 2 hours if they have not answered.', 'success');
      } else {
        onToast(res?.message || `Provider status updated to ${newStatus}`, 'success');
      }
      onRefresh();
    } catch (err: any) {
      onToast(err.message, 'error');
    } finally {
      setBusyId(null);
    }
  };

  // Approved shops hidden from customers (active = false): switch them back on
  const handleMakeVisible = async (provider: Provider) => {
    setBusyId(provider.id);
    try {
      try {
        await request(`/admin/providers/${provider.id}/active`, 'PATCH', { active: true });
      } catch (err: any) {
        if (err?.status !== 404 && err?.status !== 405) throw err;
        // No separate switch on this server: approving again switches the shop on
        await request(`/admin/providers/${provider.id}/status`, 'PATCH', { status: 'APPROVED', reason: 'Made visible by administrator' });
      }
      onToast(`${provider.name} is visible to customers again`, 'success');
      onRefresh();
    } catch (err: any) {
      onToast(err?.message || 'Could not make this shop visible.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  // Hide an approved shop from customers. It stays approved; Make visible brings it back.
  /** Delete a spare copy of a shop (quiet: the owner gets no message). True when it worked. */
  const handleDeleteCopy = async (id: string): Promise<boolean> => {
    try {
      await request(`/admin/providers/${id}`, 'DELETE');
      onToast('Spare copy deleted.', 'success');
      return true;
    } catch (err: any) {
      const code = Number(err?.status || err?.response?.status);
      onToast(code === 403 || code === 404 || code === 405 ? 'The server did not let this copy be deleted.' : err?.message || 'Could not delete the copy.', 'error');
      return false;
    }
  };

  const handleHide = async (provider: Provider) => {
    setBusyId(provider.id);
    try {
      await request(`/admin/providers/${provider.id}/active`, 'PATCH', { active: false });
      onToast(`${provider.name} is hidden from the public. Make visible brings it back.`, 'success');
      onRefresh();
    } catch (err: any) {
      onToast(
        err?.status === 404 || err?.status === 405 || err?.status === 403
          ? 'The server does not let admins hide a shop yet.'
          : err?.message || 'Could not hide this shop.',
        'error'
      );
    } finally {
      setBusyId(null);
    }
  };

  // CAC number checked on search.cac.gov.ng: show "CAC registered" on the shop page
  const handleCac = async (provider: Provider) => {
    setBusyId(provider.id);
    try {
      await request(`/admin/providers/${provider.id}/cac`, 'PATCH', { verified: !provider.cac_verified });
      onToast(provider.cac_verified ? 'CAC mark removed.' : `${provider.name}'s number is marked checked. You can now give the Verified badge.`, 'success');
      onRefresh();
    } catch (err: any) {
      onToast(err?.message || 'Could not update the CAC check.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleVerified = async (providerId: string, currentVerified: boolean) => {
    setBusyId(providerId);
    try {
      await request(`/admin/providers/${providerId}/verify`, 'PATCH', {
        verified: !currentVerified,
      });
      onToast(`Verification badge ${!currentVerified ? 'enabled' : 'removed'}`, 'success');
      onRefresh();
    } catch (err: any) {
      onToast(err.message, 'error');
    } finally {
      setBusyId(null);
    }
  };

  // Drafts are still onboarding: listed on their own, never in the approval queue
  const waiting = providers.filter(p => p.status === 'PENDING' || p.status === 'MORE_INFO');
  const drafts = providers.filter(p => p.status === 'DRAFT');
  const approved = providers.filter(p => p.status === 'APPROVED');
  // Approved, but hidden from customers by the backend's active flag
  const inactive = providers.filter(p => p.status === 'APPROVED' && p.active === false);
  const rejected = providers.filter(p => p.status === 'REJECTED' || p.status === 'SUSPENDED');
  const listed = status === 'WAITING' ? waiting : status === 'DRAFT' ? drafts : status === 'APPROVED' ? approved : status === 'INACTIVE' ? inactive : status === 'REJECTED' ? rejected : providers;
  const othersHere = listed.filter(inOthers);
  const shown = listed
    .filter(p => !othersOnly || inOthers(p))
    .slice()
    .sort((a, b) =>
      status === 'DRAFT'
        ? (daysLeft(a) ?? 99) - (daysLeft(b) ?? 99)
        : new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );

  // Automatic check: waiting applications with details missing that stop approval
  const needFix = waiting.filter(
    p =>
      (p.status === 'PENDING' && blockingIssues(checkProfile(p)).length > 0) ||
      // Asked before and still not answered: ask again, once the 2 hours have passed
      (p.status === 'MORE_INFO' && !nextAskAt(p, now))
  );
  const askAgainCount = needFix.filter(p => p.status === 'MORE_INFO').length;
  const askedRecently = waiting.filter(p => p.status === 'MORE_INFO' && nextAskAt(p, now));
  const soonest = askedRecently.map(p => nextAskAt(p, now) as number).sort((a, b) => a - b)[0];
  const messageFor = (p: Provider) =>
    blockingIssues(checkProfile(p)).length > 0 ? fixRequestMessage(p, checkProfile(p)) : (p as any).more_info_reason || (p as any).status_reason || fixRequestMessage(p, checkProfile(p));
  const sendFixRequests = async () => {
    let sent = 0;
    for (const p of needFix) {
      try {
        await request(`/admin/providers/${p.id}/status`, 'PATCH', { status: 'MORE_INFO', reason: messageFor(p) });
        recordDecision(p as any, 'MORE_INFO');
        noteAsked(p.id);
        sent++;
      } catch {
        // keep going; the rest still get their message
      }
    }
    setBulkOpen(false);
    onToast(sent === needFix.length ? `Sent ${sent} fix request${sent === 1 ? '' : 's'}.` : `Sent ${sent} of ${needFix.length}. Try the others again.`, sent ? 'success' : 'error');
    onRefresh();
  };

  // Coming from the overview's Review button: show that application and bring it into view
  useEffect(() => {
    if (!focusId) return;
    const p = providers.find(x => x.id === focusId);
    if (p?.status === 'DRAFT') setStatus('DRAFT');
    else if (p && !(p.status === 'PENDING' || p.status === 'MORE_INFO')) setStatus('ALL');
    const t = setTimeout(() => document.getElementById(`adm-p-${focusId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 150);
    // Coming from a person, a report or the overview: open the full details straight away
    if (p) setDetailId(p.id);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusId]);

  return (
    <div className="adm-stack">
      <div className="adm-toolbar">
        <div className="vd-seg" role="tablist" aria-label="Status">
          {(
            [
              ['WAITING', 'Waiting', waiting.length],
              ['DRAFT', 'Onboarding', drafts.length],
              ['APPROVED', 'Approved', approved.length],
              ['INACTIVE', 'Inactive', inactive.length],
              ['REJECTED', 'Rejected and suspended', rejected.length],
              ['ALL', 'All', providers.length],
            ] as [StatusFilter, string, number][]
          ).map(([v, l, n]) => (
            <button key={v} type="button" role="tab" aria-selected={status === v} className={status === v ? 'is-on' : ''} onClick={() => setStatus(v)}>
              {l} <span>{n}</span>
            </button>
          ))}
        </div>
        <div className="adm-toolbar-right">
          {onTypeFilter && (
            <div className="vd-seg" role="group" aria-label="Type">
              {(
                [
                  ['ALL', 'All types'],
                  ['BUSINESS', 'Businesses'],
                  ['PROFESSIONAL', 'Artisans'],
                ] as ['ALL' | 'BUSINESS' | 'PROFESSIONAL', string][]
              ).map(([v, l]) => (
                <button key={v} type="button" className={typeFilter === v ? 'is-on' : ''} aria-pressed={typeFilter === v} onClick={() => onTypeFilter(v)}>
                  {l}
                </button>
              ))}
            </div>
          )}
          {onQuery && <AdmSearch value={query} onChange={onQuery} placeholder="Search name, category, area or phone" icon={<Search size={16} aria-hidden="true" />} />}
          <button type="button" className="vd-btn vd-btn-outline" onClick={() => setDeadlineOpen(true)} title="Send onboarding reminders now and suspend profiles past 14 days">
            <AlarmClock size={15} aria-hidden="true" /> Run deadline check
          </button>
        </div>
      </div>

      {(() => {
        const dp = detailId ? allRows.find(x => x.id === detailId) : null;
        if (!dp) return null;
        const then = (fn: () => void) => () => {
          setDetailId(null);
          fn();
        };
        return (
          <AdminProviderDetails
            provider={dp}
            busy={busyId === dp.id}
            onClose={() => setDetailId(null)}
            onApprove={then(() => setConfirmAction({ provider: dp, kind: 'APPROVE' }))}
            onMoreInfo={then(() => setDialog({ provider: dp, kind: 'MORE_INFO', text: dp.status === 'MORE_INFO' ? messageFor(dp) : undefined }))}
            askAgainAt={dp.status === 'MORE_INFO' ? nextAskAt(dp, now) : null}
            onAskFix={then(() => setDialog({ provider: dp, kind: 'MORE_INFO', text: fixRequestMessage(dp, checkProfile(dp)) }))}
            onReject={then(() => setDialog({ provider: dp, kind: 'REJECTED' }))}
            onReactivate={then(() => setDialog({ provider: dp, kind: 'REACTIVATE' }))}
            onMakeVisible={() => handleMakeVisible(dp)}
            onHide={then(() => setHideFor(dp))}
            onCac={() => handleCac(dp)}
            onEdit={then(() => setEditFor(dp))}
          />
        );
      })()}

      {deadlineOpen && (
        <ConfirmDialog
          title="Run the 14-day deadline check now?"
          text="This sends the day 3, 7 and 10 reminders and the day 13 final warnings to vendors and artisans with incomplete profiles, and suspends incomplete profiles older than 14 days. The daily job does this anyway; run it now only if you need it today."
          confirmLabel="Run it now"
          tone="danger"
          onConfirm={runDeadlineCheck}
          onCancel={() => setDeadlineOpen(false)}
        />
      )}

      {(() => {
        // Shops (any status) with a phone or WhatsApp number in their description
        const withNumbers = providers.filter(p => numbersFix(p) !== null);
        return withNumbers.length > 0 ? (
          <section className="vd-card adm-fixbar">
            <PhoneOff size={22} aria-hidden="true" />
            <div>
              <b>{withNumbers.length} shop{withNumbers.length === 1 ? ' has' : 's have'} a phone or WhatsApp number in the description</b>
              <p>Customers do not see it (pages hide it), but the vendor's page reads better without it. Remove them for the vendors, after a look at each one.</p>
            </div>
            <button type="button" className="vd-btn vd-btn-royal" onClick={() => setNumbersFor(withNumbers)}>
              <PhoneOff size={16} aria-hidden="true" /> Remove numbers
            </button>
          </section>
        ) : null;
      })()}

      {status === 'WAITING' && (
        <EclatAiPanel
          waiting={waiting}
          all={providers}
          onToast={onToast}
          onApproveMany={async list => {
            for (const p of list) await handleUpdateStatus(p.id, 'APPROVED');
            onToast(`ECLAT AI: ${list.length} shop${list.length === 1 ? '' : 's'} approved.`, 'success');
          }}
        />
      )}

      {status === 'WAITING' && needFix.length > 0 && (
        <section className="vd-card adm-fixbar">
          <ShieldAlert size={22} aria-hidden="true" />
          <div>
            <b>
              {needFix.length} application{needFix.length === 1 ? ' needs' : 's need'} a request to fix their profile
              {askAgainCount > 0 ? ` (${askAgainCount} asked before, no answer yet)` : ''}
            </b>
            <p>
              Missing details such as no logo, the owner's name used as the shop name, or no real description. Each vendor gets a notification, and their dashboard lists exactly what to fix. Vendors who
              have not answered can be asked again every 2 hours.
            </p>
          </div>
          <button type="button" className="vd-btn vd-btn-royal" onClick={() => setBulkOpen(true)}>
            <Wand2 size={16} aria-hidden="true" /> Ask {needFix.length === 1 ? 'them' : `all ${needFix.length}`} to fix
          </button>
        </section>
      )}
      {status === 'WAITING' && needFix.length === 0 && askedRecently.length > 0 && soonest && (
        <p className="adm-askwait" role="status">
          <Clock size={15} aria-hidden="true" /> All {askedRecently.length} vendor{askedRecently.length === 1 ? ' was' : 's were'} asked in the last 2 hours. The button comes back at {clock(soonest)}.
        </p>
      )}
      {bulkOpen && (
        <ConfirmDialog
          title={`Send ${needFix.length} fix request${needFix.length === 1 ? '' : 's'}?`}
          text={`Each vendor moves to "More info needed" and gets a notification. Their dashboard lists exactly what to fix. ${needFix
            .slice(0, 5)
            .map(p => p.name)
            .join(', ')}${needFix.length > 5 ? ` and ${needFix.length - 5} more` : ''}.`}
          confirmLabel="Send fix requests"
          onConfirm={sendFixRequests}
          onCancel={() => setBulkOpen(false)}
        />
      )}

      {(() => {
        const live = othersHere;
        if (!live.length && !othersOnly) return null;
        return (
          <div className="adm-others-bar" role="status">
            <Sparkles size={16} aria-hidden="true" />
            <span>
              {othersOnly
                ? `Showing the ${live.length} shop${live.length === 1 ? '' : 's'} in Others. Use Tidy shop to move each one to its real category.`
                : `${live.length} shop${live.length === 1 ? ' is' : 's are'} in Others. Many belong in a real category, so customers find them.`}
            </span>
            <button type="button" className="vd-btn vd-btn-outline" onClick={() => setOthersOnly(v => !v)} aria-pressed={othersOnly}>
              {othersOnly ? 'Show all shops' : 'Show them'}
            </button>
          </div>
        );
      })()}

      {shown.length === 0 ? (
        <section className="vd-card adm-soon">
          <span className="vd-empty-icon" aria-hidden="true">
            <CheckCircle2 size={28} />
          </span>
          <h2>{status === 'WAITING' ? 'No applications waiting' : status === 'DRAFT' ? 'Nobody is onboarding' : status === 'INACTIVE' ? 'No hidden shops' : 'Nothing here'}</h2>
          <p>
            {query
              ? `No providers match “${query}”.`
              : status === 'WAITING'
                ? 'Profiles appear here once every required item is filled in.'
                : status === 'DRAFT'
                  ? 'New vendors and artisans show here until their profile is complete.'
                  : status === 'INACTIVE'
                    ? 'Approved shops that customers cannot see (inactive) show here.'
                    : 'Try another filter.'}
          </p>
          {/* Every admin sees the same shops; an empty list here is usually just the type filter */}
          {typeFilter !== 'ALL' && onTypeFilter && (
            <p>
              This list only shows {typeFilter === 'PROFESSIONAL' ? 'artisans' : 'businesses'}.{' '}
              <button type="button" className="vd-btn vd-btn-outline" onClick={() => onTypeFilter('ALL')}>
                Show businesses and artisans
              </button>
            </p>
          )}
        </section>
      ) : (
        <ul className="adm-cards">
          {shown.map(p => {
            const busy = busyId === p.id;
            const isDraftP = p.status === 'DRAFT';
            const suspendedIncomplete = isSuspendedIncomplete(p);
            const hidden = p.status === 'APPROVED' && p.active === false;
            const left = isDraftP ? daysLeft(p) : null;
            const fixCount = blockingIssues(checkProfile(p)).length;
            const missing = isDraftP ? requiredItems(p, null, p.type === 'PROFESSIONAL').filter(r => !r.done) : [];
            return (
              <li
                key={p.id}
                id={`adm-p-${p.id}`}
                className={`vd-card adm-app adm-app-click${focusId === p.id ? ' is-focus' : ''}`}
                onClick={e => {
                  // A click on the card (not on a button or link) opens the full details
                  if ((e.target as HTMLElement).closest('button, a, input, select, textarea')) return;
                  setDetailId(p.id);
                }}
              >
                <div className="adm-app-top">
                  <span className="adm-app-avatar" aria-hidden="true">
                    {p.image_url ? <img src={p.image_url} alt="" /> : p.type === 'PROFESSIONAL' ? <UserRound size={22} /> : <Store size={22} />}
                  </span>
                  <div className="adm-app-title">
                    <h3>
                      {p.name}
                      {p.verified && (
                        <span className="adm-verified">
                          <BadgeCheck size={15} aria-hidden="true" /> Verified
                        </span>
                      )}
                    </h3>
                    <div className="adm-app-tags">
                      <StatusPill status={p.status} />
                      <span className="adm-type">{typeLabel(p.type)}</span>
                      {adminIds?.has(String((p as any).owner_id)) && (
                        <span className="adm-type adm-type-admin" title="This shop belongs to an admin account">
                          Admin
                        </span>
                      )}
                      {(copiesOf.get(p.id)?.length || 0) > 0 && (
                        <button
                          type="button"
                          className="adm-copychip"
                          onClick={() => setCopiesFor(p)}
                          title={`The server holds ${(copiesOf.get(p.id)?.length || 0) + 1} copies of this shop: ${[p, ...(copiesOf.get(p.id) || [])]
                            .map(c => `${c.status} ${shortDate(c.created_at)}`)
                            .join(', ')}. Only this one is shown.`}
                        >
                          {(copiesOf.get(p.id)?.length || 0) + 1} copies on the server
                        </button>
                      )}
                      {fixCount > 0 && p.status !== 'APPROVED' && p.status !== 'REJECTED' && (
                        <span className="adm-fixchip">
                          <ShieldAlert size={13} aria-hidden="true" /> {fixCount} to fix
                        </span>
                      )}
                    </div>
                  </div>
                  <span className="adm-app-date">
                    <Clock size={13} aria-hidden="true" /> Applied {shortDate(p.created_at)}
                  </span>
                </div>

                {isDraftP && (
                  <p className={`adm-onboard${left !== null && left <= 3 ? ' is-urgent' : ''}`}>
                    <AlertTriangle size={15} aria-hidden="true" />
                    <span>
                      <b>
                        {left !== null ? `${left} day${left === 1 ? '' : 's'} left` : 'Onboarding'}
                        {' · '}
                        {missing.length ? `${missing.length} item${missing.length === 1 ? '' : 's'} missing` : 'All items filled'}
                      </b>
                      {missing.length > 0 && <>: {missing.map(m => m.label.toLowerCase()).join(', ')}</>}
                    </span>
                  </p>
                )}
                {hidden && (
                  <p className="adm-onboard">
                    <AlertTriangle size={15} aria-hidden="true" />
                    <span>
                      <b>Approved but hidden from customers (inactive).</b>{' '}
                      {p.inactive_reason === 'DORMANT'
                        ? 'Not used for 30 days; it comes back when they sign in.'
                        : 'They do not appear in search or on the public pages.'}
                      {p.last_active_at ? ` Last active ${shortDate(p.last_active_at)}.` : ''}
                    </span>
                  </p>
                )}
                {suspendedIncomplete && (
                  <p className="adm-onboard is-urgent">
                    <AlertTriangle size={15} aria-hidden="true" />
                    <span>
                      <b>Suspended: profile not completed in 14 days.</b> Reactivate when they contact support (free for now).
                    </span>
                  </p>
                )}

                {p.description && <p className="adm-app-desc">{p.description}</p>}

                <div className="adm-app-meta">
                  <span>
                    <Tag size={14} aria-hidden="true" /> {p.category_name || p.category || p.custom_category || 'No category'}
                  </span>
                  <span>
                    <MapPin size={14} aria-hidden="true" /> {p.location_area || p.location || 'No area'}
                    {p.landmark ? ` (${p.landmark})` : ''}
                  </span>
                  {p.phone && (
                    <a href={`tel:${p.phone}`}>
                      <Phone size={14} aria-hidden="true" /> {p.phone}
                    </a>
                  )}
                  {(p.whatsapp || p.phone) && (
                    <span>
                      <MessageCircle size={14} aria-hidden="true" /> {p.whatsapp || p.phone}
                    </span>
                  )}
                  {p.cac_number && (
                    <a
                      href={splitRegistration(p.cac_number).type === 'CAC' ? 'https://search.cac.gov.ng/home' : 'https://smedan.gov.ng'}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Check this number before marking it checked"
                    >
                      <BadgeCheck size={14} aria-hidden="true" /> {registrationLabel(p.cac_number)}
                      {p.cac_verified ? ' (checked)' : ' (check it)'}
                    </a>
                  )}
                  {savedRegistrationProblem(p.cac_number) && (
                    <span role="alert" style={{ color: '#b42318', fontWeight: 700 }} title={savedRegistrationProblem(p.cac_number)}>
                      {splitRegistration(p.cac_number).type} number looks wrong (open to ask them to fix it)
                    </span>
                  )}
                </div>

                {(() => {
                  const sug = inOthers(p) ? suggestCategory(p) : null;
                  const badName = placeholderName(p.name);
                  if (!sug && !badName) return null;
                  return (
                    <button type="button" className="adm-tidy-hint" onClick={() => setEditFor(p)}>
                      <Sparkles size={14} aria-hidden="true" />
                      {sug ? <>In Others, but what they sell points to <b>{sug}</b>.</> : null}
                      {badName ? <> The shop name "{p.name}" is a placeholder.</> : null} Tidy it
                    </button>
                  );
                })()}

                {(p.status === 'PENDING' || p.status === 'MORE_INFO') && <EclatAiLine provider={p} />}

                <div className="adm-app-actions">
                  <button type="button" className="vd-btn vd-btn-royal" onClick={() => setDetailId(p.id)}>
                    <FileSearch size={16} aria-hidden="true" /> Full details
                  </button>
                  <button type="button" className="vd-btn vd-btn-outline" onClick={() => setPhotoFor(p)}>
                    <ImagePlus size={16} aria-hidden="true" /> {p.image_url ? 'Change their photo' : 'Add their photo'}
                  </button>
                  {p.image_url && (
                    <button
                      type="button"
                      className="vd-btn vd-btn-outline"
                      title="They used a personal photo: ask for their brand logo or a photo of their work"
                      onClick={() => {
                        const msg = logoRequestMessage(p);
                        if (p.status !== 'APPROVED') return setDialog({ provider: p, kind: 'MORE_INFO', text: msg });
                        // A live shop stays live: the request goes on WhatsApp instead of putting it on hold
                        const phone = vendorPhone(p);
                        if (phone) window.open(whatsAppLink(phone, msg), '_blank', 'noopener');
                        else navigator.clipboard?.writeText(msg).then(() => onToast('No phone on this shop. The message is copied: send it to them.', 'info'));
                      }}
                    >
                      <ImagePlus size={16} aria-hidden="true" /> Ask for a brand logo
                    </button>
                  )}
                  {numbersFix(p) !== null && (
                    <button type="button" className="vd-btn vd-btn-outline" onClick={() => setNumbersFor([p])}>
                      <PhoneOff size={16} aria-hidden="true" /> Remove numbers
                    </button>
                  )}
                  <button type="button" className="vd-btn vd-btn-outline" onClick={() => setEditFor(p)} title="Category, business or artisan, shop name">
                    <PencilLine size={16} aria-hidden="true" /> Tidy shop
                  </button>
                  {hidden && (
                    <button type="button" className="vd-btn vd-btn-lime" disabled={busy} onClick={() => handleMakeVisible(p)}>
                      <Eye size={16} aria-hidden="true" /> Make visible
                    </button>
                  )}
                  {p.status === 'APPROVED' && !hidden && (
                    <button type="button" className="vd-btn vd-btn-outline" disabled={busy} onClick={() => setHideFor(p)}>
                      <EyeOff size={16} aria-hidden="true" /> Hide from the public
                    </button>
                  )}
                  {suspendedIncomplete && (
                    <button type="button" className="vd-btn vd-btn-royal" disabled={busy} onClick={() => setDialog({ provider: p, kind: 'REACTIVATE' })}>
                      <PlayCircle size={16} aria-hidden="true" /> Reactivate
                    </button>
                  )}
                  {p.status !== 'APPROVED' && !isDraftP && !suspendedIncomplete && (
                    <button type="button" className="vd-btn vd-btn-lime" disabled={busy} onClick={() => setConfirmAction({ provider: p, kind: 'APPROVE' })}>
                      <Check size={16} aria-hidden="true" /> Approve
                    </button>
                  )}
                  {p.status !== 'MORE_INFO' ? (
                    <button type="button" className="vd-btn vd-btn-outline" disabled={busy} onClick={() => setDialog({ provider: p, kind: 'MORE_INFO' })}>
                      <HelpCircle size={16} aria-hidden="true" /> Ask for more info
                    </button>
                  ) : (
                    (() => {
                      const wait = nextAskAt(p, now);
                      return (
                        <button
                          type="button"
                          className="vd-btn vd-btn-outline"
                          disabled={busy || !!wait}
                          title={wait ? `Asked in the last 2 hours. You can ask again at ${clock(wait)}.` : 'They have not answered yet: send the request again'}
                          onClick={() => setDialog({ provider: p, kind: 'MORE_INFO', text: messageFor(p) })}
                        >
                          <RotateCw size={16} aria-hidden="true" /> {wait ? `Ask again at ${clock(wait)}` : 'Ask again'}
                        </button>
                      );
                    })()
                  )}
                  {p.status !== 'REJECTED' && (
                    <button type="button" className="vd-btn vd-btn-outline adm-danger" disabled={busy} onClick={() => setDialog({ provider: p, kind: 'REJECTED' })}>
                      <XCircle size={16} aria-hidden="true" /> Reject
                    </button>
                  )}
                  {p.cac_number && (
                    <button type="button" className="vd-btn vd-btn-outline" disabled={busy} onClick={() => handleCac(p)} title="Check the number and the certificate photo first">
                      <BadgeCheck size={16} aria-hidden="true" /> {p.cac_verified ? 'Undo number check' : `${splitRegistration(p.cac_number).type} number checked`}
                    </button>
                  )}
                  {/* The Verified badge needs a CAC or SMEDAN number our team has checked (approval does not) */}
                  <button
                    type="button"
                    className="vd-btn vd-btn-outline adm-push"
                    disabled={busy || (!p.verified && !(p.cac_number && p.cac_verified))}
                    title={!p.verified && !(p.cac_number && p.cac_verified) ? 'Needs a CAC or SMEDAN number that you have checked' : undefined}
                    onClick={() => setConfirmAction({ provider: p, kind: p.verified ? 'VERIFY_OFF' : 'VERIFY_ON' })}
                  >
                    <BadgeCheck size={16} aria-hidden="true" /> {p.verified ? 'Remove Verified badge' : 'Give Verified badge'}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {dialog?.kind === 'REACTIVATE' && (
        <ReasonDialog
          title={`Reactivate ${dialog.provider.name}?`}
          text="Their account goes back to Draft with 7 days to finish the profile, and they get an email. Reactivation is free for now; the note below is saved in the audit log."
          fieldLabel="Note for the audit log"
          placeholder="e.g. Contacted support by email on 2 December"
          defaultReason="Free reactivation requested through support"
          confirmLabel="Reactivate account"
          onConfirm={async ref => {
            await handleReactivate(dialog.provider, ref);
            setDialog(null);
          }}
          onCancel={() => setDialog(null)}
        />
      )}

      {dialog && dialog.kind !== 'REACTIVATE' && (
        <ReasonDialog
          title={dialog.kind === 'REJECTED' ? `Reject ${dialog.provider.name}?` : `Ask ${dialog.provider.name} for more information`}
          text={
            dialog.kind === 'REJECTED'
              ? 'They will not be able to list on ECLAT CONNECT. Tell them why, so they can fix it and apply again.'
              : 'Their application stays on hold until they reply. Say exactly what you need.'
          }
          defaultReason={dialog.text || (dialog.kind === 'REJECTED' ? 'Does not meet local marketplace criteria' : 'Please upload or provide official business certificate')}
          confirmLabel={dialog.kind === 'REJECTED' ? 'Reject application' : 'Send request'}
          danger={dialog.kind === 'REJECTED'}
          onConfirm={async reason => {
            await handleUpdateStatus(dialog.provider.id, dialog.kind, reason);
            setDialog(null);
          }}
          onCancel={() => setDialog(null)}
        />
      )}

      {copiesFor && (
        <AdminCopiesDialog
          shop={copiesFor}
          copies={copiesOf.get(copiesFor.id) || []}
          onDelete={handleDeleteCopy}
          onClose={() => {
            setCopiesFor(null);
            onRefresh();
          }}
        />
      )}
      {hideFor && (
        <ConfirmDialog
          title={`Hide ${hideFor.name} from the public?`}
          text={`Customers stop seeing this ${hideFor.type === 'PROFESSIONAL' ? 'artisan' : 'shop'} on ECLAT CONNECT: in search, the shop lists and its page. Nothing is deleted, and the account and its admin rights stay as they are. Make visible brings it back at any time.`}
          confirmLabel="Hide from the public"
          tone="royal"
          onConfirm={async () => {
            const p = hideFor;
            setHideFor(null);
            await handleHide(p);
          }}
          onCancel={() => setHideFor(null)}
        />
      )}
      {editFor && (
        <AdminEditShopDialog
          provider={editFor}
          ownerIsAdmin={adminIds?.has(String((editFor as any).owner_id))}
          onDone={onRefresh}
          onClose={() => setEditFor(null)}
          onToast={onToast}
        />
      )}
      {numbersFor && <AdminRemoveNumbersDialog shops={numbersFor} onDone={onRefresh} onClose={() => setNumbersFor(null)} onToast={onToast} />}
      {photoFor && <AdminPhotoDialog provider={photoFor} onDone={onRefresh} onClose={() => setPhotoFor(null)} onToast={onToast} />}
      {confirmAction && (() => {
        // Approving a profile that still fails the check puts an incomplete shop in front of customers
        const problems = confirmAction.kind === 'APPROVE' ? blockingIssues(checkProfile(confirmAction.provider)) : [];
        const stillMissing = (confirmAction.provider.missing_fields || []).filter(Boolean);
        const gaps = stillMissing.length ? stillMissing.map(String) : problems.map(i => i.title);
        const warn = gaps.length
          ? `\n\nStill missing: ${gaps.slice(0, 4).join(', ')}${gaps.length > 4 ? ', and more' : ''}.\n\nYou have read their shop, so you can still approve them now. They stay on People to call until they fill these in.`
          : '';
        return (
        <ConfirmDialog
          title={
            confirmAction.kind === 'APPROVE'
              ? `Approve ${confirmAction.provider.name}?`
              : confirmAction.kind === 'VERIFY_ON'
              ? `Grant Verified badge to ${confirmAction.provider.name}?`
              : `Remove Verified badge from ${confirmAction.provider.name}?`
          }
          text={
            confirmAction.kind === 'APPROVE'
              ? `They go live on ECLAT CONNECT and get an approval email${communityReady(communityKind(confirmAction.provider)) && vendorPhone(confirmAction.provider) ? `, plus the ${communityName(communityKind(confirmAction.provider))} invite on WhatsApp` : ''}.${warn}`
              : confirmAction.kind === 'VERIFY_ON'
              ? 'Only grant the Verified badge after completing identity/business checks. Customers see this trust mark on their profile and listings.'
              : 'Their Verified trust mark will be hidden across the marketplace until granted again.'
          }
          confirmLabel={
            confirmAction.kind === 'APPROVE'
              ? gaps.length ? 'Approve now, finish later' : 'Approve'
              : confirmAction.kind === 'VERIFY_ON'
              ? 'Grant Verified badge'
              : 'Remove badge'
          }
          tone={confirmAction.kind === 'VERIFY_OFF' ? 'danger' : 'lime'}
          onConfirm={async () => {
            if (confirmAction.kind === 'APPROVE') {
              await handleUpdateStatus(confirmAction.provider.id, 'APPROVED', undefined, { reviewed: true });
            } else {
              await handleToggleVerified(confirmAction.provider.id, confirmAction.kind === 'VERIFY_OFF');
            }
            setConfirmAction(null);
          }}
          onCancel={() => setConfirmAction(null)}
        />
        );
      })()}
    </div>
  );
};
