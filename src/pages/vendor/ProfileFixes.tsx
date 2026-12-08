import React, { useState } from 'react';
import { AlertTriangle, ArrowRight, ChevronDown, Lightbulb, ShieldCheck } from 'lucide-react';
import { Provider } from '../../types';
import { blockingIssues, checkProfile } from '../../utils/profileQuality';

/* Vendor dashboard: the same automatic check the admin team sees, so vendors fix problems
   themselves before review instead of waiting for a message. */

interface Props {
  provider: Provider;
  ownerName?: string;
  onEditField: (fieldId?: string) => void;
}

export const ProfileFixes: React.FC<Props> = ({ provider, ownerName, onEditField }) => {
  const [open, setOpen] = useState(false);
  if (provider.status === 'APPROVED' || provider.status === 'REJECTED') return null;
  const issues = checkProfile(provider, ownerName);
  // The team's own message, when the server returns it with a "more info" request
  const x = provider as Provider & Record<string, any>;
  const teamNote: string | undefined = provider.status === 'MORE_INFO' ? x.status_reason || x.review_note || x.admin_note || undefined : undefined;
  if (!issues.length && !teamNote) return null;
  const fixes = blockingIssues(issues);
  const tips = issues.filter(i => i.level === 'tip');
  return (
    <section className={`vd-card vd-fixes${fixes.length ? ' is-bad' : ''}${open ? ' is-open' : ''}`}>
      <button type="button" className="vd-fixes-toggle" aria-expanded={open} aria-controls="vd-fixes-body" onClick={() => setOpen(o => !o)}>
        <span className="vd-fixes-toggle-icon" aria-hidden="true">
          {fixes.length ? <AlertTriangle size={18} /> : <ShieldCheck size={18} />}
        </span>
        <span className="vd-fixes-toggle-text">
          <strong>
            {fixes.length
              ? `Before we can approve you: ${fixes.length} thing${fixes.length === 1 ? '' : 's'} to fix`
              : 'Your profile can be approved. Tips to get more customers'}
          </strong>
          <span>{teamNote ? 'Our team sent you a message. ' : ''}{open ? 'Tap to close' : 'Tap to see the list'}</span>
        </span>
        <ChevronDown size={20} className="vd-fixes-chev" aria-hidden="true" />
      </button>
      {open && (
        <div id="vd-fixes-body" className="vd-fixes-body">
          {teamNote && (
            <div className="vd-fixes-note">
              <b>Message from our team</b>
              <p>{teamNote}</p>
            </div>
          )}
          <p className="vd-hint">Our team checks every shop before customers can see it. Fix these and save; we review it again straight away.</p>
          <ul>
            {[...fixes, ...tips].map(i => (
              <li key={i.key} className={`is-${i.level}`}>
                {i.level === 'fix' ? <AlertTriangle size={16} aria-hidden="true" /> : <Lightbulb size={16} aria-hidden="true" />}
                <span>
                  <b>{i.title}.</b> {i.how}
                </span>
                {i.fieldId && (
                  <button type="button" className="vd-btn vd-btn-outline" onClick={() => onEditField(i.fieldId)}>
                    Fix <ArrowRight size={14} aria-hidden="true" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
};

export default ProfileFixes;
