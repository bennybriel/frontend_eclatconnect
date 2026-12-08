import React from 'react';
import { AlertTriangle, ArrowRight, Lightbulb, ShieldCheck } from 'lucide-react';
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
  if (provider.status === 'APPROVED' || provider.status === 'REJECTED') return null;
  const issues = checkProfile(provider, ownerName);
  // The team's own message, when the server returns it with a "more info" request
  const x = provider as Provider & Record<string, any>;
  const teamNote: string | undefined = provider.status === 'MORE_INFO' ? x.status_reason || x.review_note || x.admin_note || undefined : undefined;
  if (!issues.length && !teamNote) return null;
  const fixes = blockingIssues(issues);
  const tips = issues.filter(i => i.level === 'tip');
  return (
    <section className={`vd-card vd-fixes${fixes.length ? ' is-bad' : ''}`} aria-labelledby="vd-fixes-title">
      <h2 id="vd-fixes-title">
        {fixes.length ? <AlertTriangle size={20} aria-hidden="true" /> : <ShieldCheck size={20} aria-hidden="true" />}
        {fixes.length
          ? `Before we can approve you: ${fixes.length} thing${fixes.length === 1 ? '' : 's'} to fix`
          : 'Your profile can be approved. A few tips to get more customers'}
      </h2>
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
    </section>
  );
};

export default ProfileFixes;
