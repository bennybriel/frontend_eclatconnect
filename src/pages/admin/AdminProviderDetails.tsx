import { registrationLabel, savedRegistrationProblem, splitRegistration } from '../../utils/registration';
import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BadgeCheck,
  Check,
  Clock,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  HelpCircle,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Send,
  ShieldCheck,
  PlayCircle,
  Store,
  Tag,
  UserRound,
  X,
  XCircle,
  PencilLine,
} from 'lucide-react';
import { Provider } from '../../types';
import { StatusPill, shortDate, typeLabel } from './adminShared';
import { OVERLOOKABLE, blockingIssues, checkProfile, onAcceptedChange, setAccepted } from '../../utils/profileQuality';
import { daysLeft, isSuspendedIncomplete, requiredItems } from '../../utils/providerProgress';
import { lockScroll } from '../../utils/scrollLock';

/* Admin: everything we know about a vendor or artisan, in one pop-up, so the team can decide
   before approving. Opens when an application card is clicked. The decision buttons call the
   same actions as the card. */

interface Props {
  provider: Provider;
  busy: boolean;
  onClose: () => void;
  onApprove: () => void;
  onMoreInfo: () => void;
  /** Ask for more info with the automatic list of fixes filled in */
  onAskFix: () => void;
  onReject: () => void;
  onReactivate: () => void;
  onMakeVisible: () => void;
  /** Hide an approved shop from the public (it stays approved) */
  onHide: () => void;
  onCac: () => void;
  /** Tidy the shop: category, business or artisan, name */
  onEdit?: () => void;
  /** Waiting for their answer: when Ask again is allowed (null = now) */
  askAgainAt?: number | null;
}

const Row: React.FC<{ icon: React.ComponentType<any>; label: string; children: React.ReactNode }> = ({ icon: Icon, label, children }) => (
  <div className="adm-pd-row">
    <dt>
      <Icon size={15} aria-hidden="true" /> {label}
    </dt>
    <dd>{children}</dd>
  </div>
);

const Missing: React.FC<{ text?: string }> = ({ text = 'Not given' }) => <span className="adm-pd-none">{text}</span>;

export const AdminProviderDetails: React.FC<Props> = ({ provider: p, busy, onClose, onApprove, onMoreInfo, onAskFix, onReject, onReactivate, onMakeVisible, onHide, onCac, onEdit, askAgainAt }) => {
  const [bigPhoto, setBigPhoto] = useState<string | null>(null);
  const x = p as Provider & Record<string, any>;
  const isArtisan = p.type === 'PROFESSIONAL';
  const isDraft = p.status === 'DRAFT';
  const suspended = isSuspendedIncomplete(p);
  const hidden = p.status === 'APPROVED' && p.active === false;
  const left = isDraft ? daysLeft(p) : null;
  const items = requiredItems(p, null, isArtisan);
  const missing = items.filter(i => !i.done);
  const cacDoc: string | undefined = x.cac_document_url || x.cac_certificate_url;
  const desc = (p.description || '').trim();
  const [, setTick] = useState(0);
  useEffect(() => onAcceptedChange(() => setTick(t => t + 1)), []);
  const issues = checkProfile(p);
  const fixes = blockingIssues(issues);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (bigPhoto) setBigPhoto(null);
      else if (!busy) onClose();
    };
    window.addEventListener('keydown', onKey);
    const unlock = lockScroll();
    return () => {
      window.removeEventListener('keydown', onKey);
      unlock();
    };
  }, [bigPhoto, busy, onClose]);

  return (
    <div className="adm-overlay" role="presentation" onMouseDown={e => e.target === e.currentTarget && !busy && onClose()}>
      <div className="adm-dialog adm-pd" role="dialog" aria-modal="true" aria-labelledby="adm-pd-title">
        <header className="adm-pd-head">
          <button
            type="button"
            className="adm-pd-photo"
            onClick={() => p.image_url && setBigPhoto(p.image_url)}
            disabled={!p.image_url}
            aria-label={p.image_url ? 'Open the shop photo' : 'No shop photo'}
          >
            {p.image_url ? <img src={p.image_url} alt="" /> : isArtisan ? <UserRound size={30} /> : <Store size={30} />}
          </button>
          <div className="adm-pd-title">
            <h2 id="adm-pd-title">
              {p.name}
              {p.verified && (
                <span className="adm-verified">
                  <BadgeCheck size={15} aria-hidden="true" /> Verified
                </span>
              )}
            </h2>
            <div className="adm-app-tags">
              <StatusPill status={p.status} />
              <span className="adm-type">{typeLabel(p.type)}</span>
            </div>
            <p className="adm-pd-sub">
              <Clock size={13} aria-hidden="true" /> Applied {shortDate(p.created_at)}
              {p.submitted_at ? ` · sent for review ${shortDate(p.submitted_at)}` : ''}
            </p>
          </div>
          <button type="button" className="adm-dialog-close" onClick={onClose} aria-label="Close" disabled={busy}>
            <X size={18} aria-hidden="true" />
          </button>
        </header>

        <div className="adm-pd-body">
          {(isDraft || suspended || hidden || p.status === 'MORE_INFO') && (
            <p className={`adm-onboard${suspended || (left !== null && left <= 3) ? ' is-urgent' : ''}`}>
              <AlertTriangle size={15} aria-hidden="true" />
              <span>
                {suspended
                  ? 'Suspended: the profile was not completed in 14 days.'
                  : hidden
                    ? `Approved but hidden from customers${p.inactive_reason === 'DORMANT' ? ' (not used for 30 days)' : ''}.`
                    : p.status === 'MORE_INFO'
                      ? 'Waiting for the applicant to add the information you asked for.'
                      : `Still onboarding${left !== null ? `: ${left} day${left === 1 ? '' : 's'} left` : ''}.`}
              </span>
            </p>
          )}

          <section className={`adm-pd-sec adm-pd-check${fixes.length ? ' is-bad' : ' is-ok'}`}>
            <h3>
              <ShieldCheck size={15} aria-hidden="true" /> Automatic check
            </h3>
            {issues.length === 0 ? (
              <p className="adm-pd-note">Nothing missing. Ready for your review.</p>
            ) : (
              <>
                <p className="adm-pd-note">
                  {fixes.length
                    ? `${fixes.length} thing${fixes.length === 1 ? '' : 's'} to fix before approval${issues.length > fixes.length ? `, plus ${issues.length - fixes.length} suggestion${issues.length - fixes.length === 1 ? '' : 's'}` : ''}.`
                    : 'Nothing blocks approval. A few suggestions:'}
                </p>
                <ul className="adm-pd-issues">
                  {issues.map(i => (
                    <li key={i.key} className={`is-${i.accepted ? 'ok' : i.level}`}>
                      {i.accepted ? <ShieldCheck size={14} aria-hidden="true" /> : i.level === 'fix' ? <AlertTriangle size={14} aria-hidden="true" /> : <HelpCircle size={14} aria-hidden="true" />}
                      <span>
                        <b>{i.title}.</b> {i.accepted ? 'You accepted this as good enough for this shop.' : i.how}
                      </span>
                      {p.status !== 'APPROVED' && OVERLOOKABLE[i.key] && (i.level === 'fix' || i.accepted) && (
                        <button
                          type="button"
                          className="adm-pd-accept"
                          disabled={busy}
                          onClick={() => setAccepted(p.id, i.key, !i.accepted)}
                          title={i.accepted ? 'Count this as a problem again' : 'You read it and it is clear enough for customers'}
                        >
                          {i.accepted ? 'Undo' : 'Good enough'}
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
                {fixes.length > 0 && p.status !== 'APPROVED' && (
                  <button type="button" className="vd-btn vd-btn-royal" disabled={busy} onClick={onAskFix}>
                    <Send size={15} aria-hidden="true" /> Ask them to fix {fixes.length === 1 ? 'this' : `these ${fixes.length}`}
                  </button>
                )}
              </>
            )}
          </section>

          <section className="adm-pd-sec">
            <h3>About the {isArtisan ? 'work' : 'business'}</h3>
            {desc ? <p className="adm-pd-desc">{desc}</p> : <p className="adm-pd-desc"><Missing text="No description yet" /></p>}
            <dl className="adm-pd-list">
              <Row icon={Tag} label={isArtisan ? 'Skill' : 'Category'}>
                {p.category_name || p.category || <Missing />}
                {p.custom_category ? <span className="adm-pd-note"> · suggested: “{p.custom_category}”</span> : null}
              </Row>
              <Row icon={MapPin} label="Area">
                {p.location_area || <Missing />}
              </Row>
              <Row icon={MapPin} label="Landmark">
                {p.landmark || <Missing />}
              </Row>
              <Row icon={MapPin} label="Address">
                {p.location || <Missing />}
              </Row>
            </dl>
          </section>

          <section className="adm-pd-sec">
            <h3>Owner and contact</h3>
            <dl className="adm-pd-list">
              <Row icon={UserRound} label="Owner">
                {x.owner_name || <Missing />}
              </Row>
              <Row icon={Mail} label="Email">
                {x.owner_email ? <a href={`mailto:${x.owner_email}`}>{x.owner_email}</a> : <Missing />}
              </Row>
              <Row icon={Phone} label="Phone">
                {p.phone ? <a href={`tel:${p.phone}`}>{p.phone}</a> : <Missing />}
              </Row>
              <Row icon={MessageCircle} label="WhatsApp">
                {p.whatsapp ? (
                  <a href={`https://wa.me/${p.whatsapp.replace(/\D/g, '').replace(/^0/, '234')}`} target="_blank" rel="noopener noreferrer">
                    {p.whatsapp}
                  </a>
                ) : (
                  <Missing />
                )}
              </Row>
              {p.last_active_at && (
                <Row icon={Clock} label="Last active">
                  {shortDate(p.last_active_at)}
                </Row>
              )}
            </dl>
          </section>

          <section className="adm-pd-sec">
            <h3>Business registration (CAC or SMEDAN)</h3>
            <dl className="adm-pd-list">
              <Row icon={FileText} label="Registration number">
                {p.cac_number ? (
                  <>
                    <b>{registrationLabel(p.cac_number)}</b>{' '}
                    <span className={`adm-pd-cac${p.cac_verified ? ' is-ok' : ''}`}>{p.cac_verified ? 'Checked' : 'Not checked yet'}</span>
                    {savedRegistrationProblem(p.cac_number) && (
                      <span role="alert" style={{ display: 'block', marginTop: 6, color: '#b42318', fontWeight: 700 }}>
                        Wrong number: {savedRegistrationProblem(p.cac_number)} Use "Ask to fix" to send them this, with an example.
                      </span>
                    )}
                  </>
                ) : (
                  <Missing text="No CAC or SMEDAN number yet (needed for the Verified badge, not for approval)" />
                )}
              </Row>
            </dl>
            {cacDoc ? (
              <button type="button" className="adm-pd-doc" onClick={() => setBigPhoto(cacDoc)}>
                <img src={cacDoc} alt="Registration certificate uploaded by the applicant" />
                <span>Open the certificate photo</span>
              </button>
            ) : (
              p.cac_number && <p className="adm-pd-note">No certificate photo uploaded.</p>
            )}
            {p.cac_number && (
              <div className="adm-pd-cac-actions">
                {splitRegistration(p.cac_number).type === 'CAC' && (
                  <a className="vd-btn vd-btn-outline" href="https://search.cac.gov.ng/home" target="_blank" rel="noopener noreferrer">
                    <ExternalLink size={15} aria-hidden="true" /> Check on CAC search
                  </a>
                )}
                <button type="button" className="vd-btn vd-btn-outline" disabled={busy} onClick={onCac}>
                  <BadgeCheck size={15} aria-hidden="true" /> {p.cac_verified ? 'Undo number check' : `${splitRegistration(p.cac_number).type} number checked`}
                </button>
              </div>
            )}
          </section>

          <section className="adm-pd-sec">
            <h3>Profile checklist</h3>
            <ul className="adm-pd-checks">
              {items.map(i => (
                <li key={i.key} className={i.done ? 'is-done' : 'is-missing'}>
                  {i.done ? <Check size={14} aria-hidden="true" /> : <X size={14} aria-hidden="true" />} {i.label}
                </li>
              ))}
            </ul>
            <p className="adm-pd-note">
              {missing.length ? `${missing.length} item${missing.length === 1 ? '' : 's'} missing.` : 'Every required item is filled.'}
              {typeof x.views_count === 'number' ? ` ${x.views_count.toLocaleString()} profile views.` : ''}
              {p.review_count ? ` Rated ${Number(p.avg_rating || 0).toFixed(1)} from ${p.review_count} review${p.review_count === 1 ? '' : 's'}.` : ''}
            </p>
          </section>
        </div>

        <footer className="adm-pd-actions">
          {onEdit && (
            <button type="button" className="vd-btn vd-btn-outline" disabled={busy} onClick={onEdit}>
              <PencilLine size={16} aria-hidden="true" /> Tidy shop
            </button>
          )}
          {hidden && (
            <button type="button" className="vd-btn vd-btn-lime" disabled={busy} onClick={onMakeVisible}>
              <Eye size={16} aria-hidden="true" /> Make visible
            </button>
          )}
          {p.status === 'APPROVED' && !hidden && (
            <button type="button" className="vd-btn vd-btn-outline" disabled={busy} onClick={onHide}>
              <EyeOff size={16} aria-hidden="true" /> Hide from the public
            </button>
          )}
          {suspended && (
            <button type="button" className="vd-btn vd-btn-royal" disabled={busy} onClick={onReactivate}>
              <PlayCircle size={16} aria-hidden="true" /> Reactivate
            </button>
          )}
          {p.status !== 'APPROVED' && !isDraft && !suspended && (
            <button type="button" className="vd-btn vd-btn-lime" disabled={busy} onClick={onApprove}>
              <Check size={16} aria-hidden="true" /> Approve
            </button>
          )}
          {p.status !== 'MORE_INFO' ? (
            <button type="button" className="vd-btn vd-btn-outline" disabled={busy} onClick={onMoreInfo}>
              <HelpCircle size={16} aria-hidden="true" /> Ask for more info
            </button>
          ) : (
            <button type="button" className="vd-btn vd-btn-outline" disabled={busy || !!askAgainAt} onClick={onMoreInfo}>
              <HelpCircle size={16} aria-hidden="true" />{' '}
              {askAgainAt ? `Ask again at ${new Date(askAgainAt).toLocaleTimeString('en-NG', { hour: 'numeric', minute: '2-digit', hour12: true })}` : 'Ask again'}
            </button>
          )}
          {p.status !== 'REJECTED' && (
            <button type="button" className="vd-btn vd-btn-outline adm-danger" disabled={busy} onClick={onReject}>
              <XCircle size={16} aria-hidden="true" /> Reject
            </button>
          )}
        </footer>
      </div>

      {bigPhoto && (
        <div className="adm-pd-viewer" role="dialog" aria-modal="true" aria-label="Photo" onMouseDown={() => setBigPhoto(null)}>
          <img src={bigPhoto} alt="" onMouseDown={e => e.stopPropagation()} />
          <button type="button" className="adm-dialog-close" onClick={() => setBigPhoto(null)} aria-label="Close photo">
            <X size={18} aria-hidden="true" />
          </button>
          <a href={bigPhoto} target="_blank" rel="noopener noreferrer" onMouseDown={e => e.stopPropagation()}>
            Open full size <ExternalLink size={14} aria-hidden="true" />
          </a>
        </div>
      )}
    </div>
  );
};

export default AdminProviderDetails;
