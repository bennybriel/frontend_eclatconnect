import React, { useEffect, useState } from 'react';
import { BadgeCheck, Check, CheckCircle2, Clock, HelpCircle, MapPin, MessageCircle, Phone, Search, Store, Tag, UserRound, XCircle } from 'lucide-react';
import { Provider } from '../../types';
import { request } from '../../api/client';
import { AdmSearch, ReasonDialog, StatusPill, shortDate, typeLabel } from './adminShared';

interface AdminVendorApprovalsTabProps {
  providers: Provider[];
  allCount?: number;
  query?: string;
  onQuery?: (q: string) => void;
  typeFilter?: 'ALL' | 'BUSINESS' | 'PROFESSIONAL';
  onTypeFilter?: (t: 'ALL' | 'BUSINESS' | 'PROFESSIONAL') => void;
  focusId?: string | null;
  onRefresh: () => void;
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
}

type StatusFilter = 'WAITING' | 'APPROVED' | 'REJECTED' | 'ALL';

export const AdminVendorApprovalsTab: React.FC<AdminVendorApprovalsTabProps> = ({
  providers,
  query = '',
  onQuery,
  typeFilter = 'ALL',
  onTypeFilter,
  focusId,
  onRefresh,
  onToast,
}) => {
  const [status, setStatus] = useState<StatusFilter>('WAITING');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [dialog, setDialog] = useState<{ provider: Provider; kind: 'MORE_INFO' | 'REJECTED' } | null>(null);

  const handleUpdateStatus = async (providerId: string, newStatus: string, reason?: string) => {
    setBusyId(providerId);
    try {
      await request(`/admin/providers/${providerId}/status`, 'PATCH', {
        status: newStatus,
        reason: reason || `Application ${newStatus} by administrator`,
      });
      onToast(`Provider status updated to ${newStatus}`, 'success');
      onRefresh();
    } catch (err: any) {
      onToast(err.message, 'error');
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

  const waiting = providers.filter(p => p.status === 'PENDING' || p.status === 'MORE_INFO' || p.status === 'DRAFT');
  const approved = providers.filter(p => p.status === 'APPROVED');
  const rejected = providers.filter(p => p.status === 'REJECTED' || p.status === 'SUSPENDED');
  const shown = (status === 'WAITING' ? waiting : status === 'APPROVED' ? approved : status === 'REJECTED' ? rejected : providers)
    .slice()
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

  // Coming from the overview's Review button: show that application and bring it into view
  useEffect(() => {
    if (!focusId) return;
    const p = providers.find(x => x.id === focusId);
    if (p && !(p.status === 'PENDING' || p.status === 'MORE_INFO' || p.status === 'DRAFT')) setStatus('ALL');
    const t = setTimeout(() => document.getElementById(`adm-p-${focusId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 150);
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
              ['APPROVED', 'Approved', approved.length],
              ['REJECTED', 'Rejected', rejected.length],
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
                  ['PROFESSIONAL', 'Professionals'],
                ] as ['ALL' | 'BUSINESS' | 'PROFESSIONAL', string][]
              ).map(([v, l]) => (
                <button key={v} type="button" className={typeFilter === v ? 'is-on' : ''} aria-pressed={typeFilter === v} onClick={() => onTypeFilter(v)}>
                  {l}
                </button>
              ))}
            </div>
          )}
          {onQuery && <AdmSearch value={query} onChange={onQuery} placeholder="Search name, category, area or phone" icon={<Search size={16} aria-hidden="true" />} />}
        </div>
      </div>

      {shown.length === 0 ? (
        <section className="vd-card adm-soon">
          <span className="vd-empty-icon" aria-hidden="true">
            <CheckCircle2 size={28} />
          </span>
          <h2>{status === 'WAITING' ? 'No applications waiting' : 'Nothing here'}</h2>
          <p>{query ? `No providers match “${query}”.` : status === 'WAITING' ? 'New business and professional applications will appear here.' : 'Try another filter.'}</p>
        </section>
      ) : (
        <ul className="adm-cards">
          {shown.map(p => {
            const busy = busyId === p.id;
            return (
              <li key={p.id} id={`adm-p-${p.id}`} className={`vd-card adm-app${focusId === p.id ? ' is-focus' : ''}`}>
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
                    </div>
                  </div>
                  <span className="adm-app-date">
                    <Clock size={13} aria-hidden="true" /> Applied {shortDate(p.created_at)}
                  </span>
                </div>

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
                </div>

                <div className="adm-app-actions">
                  {p.status !== 'APPROVED' && (
                    <button type="button" className="vd-btn vd-btn-lime" disabled={busy} onClick={() => handleUpdateStatus(p.id, 'APPROVED')}>
                      <Check size={16} aria-hidden="true" /> Approve
                    </button>
                  )}
                  {p.status !== 'MORE_INFO' && (
                    <button type="button" className="vd-btn vd-btn-outline" disabled={busy} onClick={() => setDialog({ provider: p, kind: 'MORE_INFO' })}>
                      <HelpCircle size={16} aria-hidden="true" /> Ask for more info
                    </button>
                  )}
                  {p.status !== 'REJECTED' && (
                    <button type="button" className="vd-btn vd-btn-outline adm-danger" disabled={busy} onClick={() => setDialog({ provider: p, kind: 'REJECTED' })}>
                      <XCircle size={16} aria-hidden="true" /> Reject
                    </button>
                  )}
                  <button type="button" className="vd-btn vd-btn-outline adm-push" disabled={busy} onClick={() => handleToggleVerified(p.id, p.verified)}>
                    <BadgeCheck size={16} aria-hidden="true" /> {p.verified ? 'Remove Verified badge' : 'Give Verified badge'}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {dialog && (
        <ReasonDialog
          title={dialog.kind === 'REJECTED' ? `Reject ${dialog.provider.name}?` : `Ask ${dialog.provider.name} for more information`}
          text={
            dialog.kind === 'REJECTED'
              ? 'They will not be able to list on ECLAT CONNECT. Tell them why, so they can fix it and apply again.'
              : 'Their application stays on hold until they reply. Say exactly what you need.'
          }
          defaultReason={dialog.kind === 'REJECTED' ? 'Does not meet local marketplace criteria' : 'Please upload or provide official business certificate'}
          confirmLabel={dialog.kind === 'REJECTED' ? 'Reject application' : 'Send request'}
          danger={dialog.kind === 'REJECTED'}
          onConfirm={async reason => {
            await handleUpdateStatus(dialog.provider.id, dialog.kind, reason);
            setDialog(null);
          }}
          onCancel={() => setDialog(null)}
        />
      )}
    </div>
  );
};
