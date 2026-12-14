import React, { useEffect, useMemo, useState } from 'react';
import {
  AlarmClock,
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  PhoneCall,
  Send,
  Store,
  UserRound,
  Wrench,
  XCircle,
} from 'lucide-react';
import { Provider } from '../../types';
import { request } from '../../api/client';
import {
  Caller,
  CallOutcome,
  CallRecord,
  DEFAULT_REMINDERS,
  FollowGroup,
  FollowUp,
  OUTCOMES,
  ReminderSettings,
  callerMessage,
  followUps,
  isToday,
  loadCaller,
  loadCalls,
  loadReminderPrefs,
  phoneOk,
  saveCaller,
  saveCalls,
  saveReminderPrefs,
  whatsAppLink,
} from './followUps';
import './followUps.css';

/* People to call: everyone who signed up but has not finished their profile.
   The platform reminds them automatically; after a few days they go on the call list,
   and one tap sends the list, with what each person is missing, to the person who calls. */

interface Props {
  shops: Provider[];
  onOpenShop: (providerId: string) => void;
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
  /** Tells the menu and the Today page how many people to call */
  onSettings?: (s: ReminderSettings) => void;
}

const GROUPS: { key: FollowGroup; label: string; help: string }[] = [
  { key: 'call', label: 'Call now', help: 'Reminders did not work. Send them to your caller.' },
  { key: 'reminders', label: 'Getting reminders', help: 'Signed up recently. The platform reminds them automatically.' },
  { key: 'approved', label: 'Approved, still finishing', help: 'Live on the site, but their profile still has gaps.' },
  { key: 'ready', label: 'Ready to review', help: 'Everything is filled in. Open and approve them.' },
];

const timeLabel = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  if (Number.isNaN(h)) return t;
  const am = h < 12;
  const hh = h % 12 || 12;
  return `${hh}${m ? `:${String(m).padStart(2, '0')}` : ''} ${am ? 'AM' : 'PM'}`;
};

const ago = (iso: string) => {
  const d = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  return d <= 0 ? 'today' : d === 1 ? 'yesterday' : `${d} days ago`;
};

export const AdminFollowUpTab: React.FC<Props> = ({ shops, onOpenShop, onToast, onSettings }) => {
  const [caller, setCaller] = useState<Caller>(loadCaller);
  const [editingCaller, setEditingCaller] = useState(() => !loadCaller().phone);
  const [draft, setDraft] = useState<Caller>(loadCaller);
  const [calls, setCalls] = useState<Record<string, CallRecord>>(loadCalls);
  const [settings, setSettings] = useState<ReminderSettings>(loadReminderPrefs);
  const [serverReminders, setServerReminders] = useState<'unknown' | 'yes' | 'no'>('unknown');
  const [savingReminders, setSavingReminders] = useState(false);
  const [group, setGroup] = useState<FollowGroup>('call');
  const [marking, setMarking] = useState<string | null>(null);

  // The reminder times the server uses, if it has them yet
  useEffect(() => {
    let alive = true;
    request<any>('/admin/reminders/settings')
      .then(r => {
        if (!alive) return;
        const s: ReminderSettings = {
          enabled: r?.enabled !== false,
          times: Array.isArray(r?.times) && r.times.length ? r.times : DEFAULT_REMINDERS.times,
          call_after_days: Number(r?.call_after_days) || DEFAULT_REMINDERS.call_after_days,
        };
        setSettings(s);
        saveReminderPrefs(s);
        onSettings?.(s);
        setServerReminders('yes');
      })
      .catch(() => alive && setServerReminders('no'));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const list = useMemo(() => followUps(shops, settings.call_after_days), [shops, settings.call_after_days]);
  const counts = useMemo(() => {
    const c: Record<FollowGroup, number> = { call: 0, reminders: 0, approved: 0, ready: 0 };
    list.forEach(f => (c[f.group] += 1));
    return c;
  }, [list]);
  const shown = list.filter(f => f.group === group);
  // Call list: people not yet called today come first
  const toCall = shown.filter(f => !isToday(calls[f.provider.id]?.at));
  const calledToday = shown.filter(f => isToday(calls[f.provider.id]?.at));

  const callerReady = Boolean(caller.phone && phoneOk(caller.phone));

  const saveCallerNow = () => {
    if (!draft.name.trim()) return onToast('Type the name of the person who makes the calls.', 'error');
    if (!phoneOk(draft.phone)) return onToast('Type their WhatsApp number, for example 0803 123 4567.', 'error');
    const c = { name: draft.name.trim(), phone: draft.phone.trim() };
    setCaller(c);
    saveCaller(c);
    setEditingCaller(false);
    onToast(`Saved. Call lists go to ${c.name} on WhatsApp.`, 'success');
  };

  const sendToCaller = (people: FollowUp[]) => {
    if (!callerReady) {
      setEditingCaller(true);
      onToast('First add the person who makes the calls.', 'info');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    window.open(whatsAppLink(caller.phone, callerMessage(caller.name, people)), '_blank', 'noopener');
  };

  const copy = async (people: FollowUp[]) => {
    try {
      await navigator.clipboard.writeText(callerMessage(caller.name, people));
      onToast('Copied. Paste it in any chat.', 'success');
    } catch {
      onToast('Could not copy. Use Send to caller instead.', 'error');
    }
  };

  const mark = (id: string, outcome: CallOutcome) => {
    const next = { ...calls, [id]: { at: new Date().toISOString(), outcome } };
    setCalls(next);
    saveCalls(next);
    setMarking(null);
    onToast('Call noted.', 'success');
  };

  const saveReminders = async (next: ReminderSettings) => {
    setSettings(next);
    saveReminderPrefs(next);
    onSettings?.(next);
    if (serverReminders !== 'yes') return;
    setSavingReminders(true);
    try {
      await request('/admin/reminders/settings', 'PUT', next);
      onToast('Reminder times saved.', 'success');
    } catch (err: any) {
      onToast(err?.message || 'Could not save the reminder times.', 'error');
    } finally {
      setSavingReminders(false);
    }
  };

  const setTime = (i: number, t: string) => {
    const times = [...settings.times];
    times[i] = t;
    saveReminders({ ...settings, times });
  };

  return (
    <div className="fu">
      {/* ---------- Who makes the calls ---------- */}
      <section className="vd-card fu-card">
        <div className="fu-card-head">
          <span className="fu-icon" aria-hidden="true">
            <PhoneCall size={20} />
          </span>
          <div>
            <h2>Who makes the calls</h2>
            <p>The call list goes to this person on WhatsApp. You do not have to call anyone yourself.</p>
          </div>
        </div>
        {editingCaller ? (
          <div className="fu-caller-form">
            <label>
              <span>Their name</span>
              <input value={draft.name} onChange={e => setDraft({ ...draft, name: e.target.value })} placeholder="e.g. Tolu" autoComplete="off" />
            </label>
            <label>
              <span>Their WhatsApp number</span>
              <input value={draft.phone} onChange={e => setDraft({ ...draft, phone: e.target.value })} placeholder="e.g. 0803 123 4567" inputMode="tel" autoComplete="off" />
            </label>
            <div className="fu-row">
              <button type="button" className="vd-btn vd-btn-royal" onClick={saveCallerNow}>Save</button>
              {caller.phone && (
                <button type="button" className="vd-btn vd-btn-outline" onClick={() => { setDraft(caller); setEditingCaller(false); }}>Cancel</button>
              )}
            </div>
            <p className="fu-small">Saved on this device. Each admin can choose their own caller.</p>
          </div>
        ) : (
          <div className="fu-caller">
            <span>
              <b>{caller.name}</b> · {caller.phone}
            </span>
            <button type="button" className="vd-btn vd-btn-outline" onClick={() => { setDraft(caller); setEditingCaller(true); }}>Change</button>
          </div>
        )}
      </section>

      {/* ---------- Automatic reminders ---------- */}
      <section className="vd-card fu-card">
        <div className="fu-card-head">
          <span className="fu-icon" aria-hidden="true">
            <AlarmClock size={20} />
          </span>
          <div>
            <h2>Automatic reminders</h2>
            <p>
              Every day at {settings.times.map(timeLabel).join(', ').replace(/, ([^,]*)$/, ' and $1')}, everyone with an unfinished profile gets a
              reminder that lists what they still need to fill in. After {settings.call_after_days} day{settings.call_after_days === 1 ? '' : 's'}, they also
              appear under Call now.
            </p>
          </div>
        </div>
        <div className="fu-times">
          {settings.times.map((t, i) => (
            <label key={i}>
              <span>{i === 0 ? 'Morning' : i === 1 ? 'Afternoon' : 'Night'}</span>
              <input type="time" value={t} onChange={e => setTime(i, e.target.value)} disabled={savingReminders} />
            </label>
          ))}
          <label>
            <span>Call after</span>
            <select value={settings.call_after_days} onChange={e => saveReminders({ ...settings, call_after_days: Number(e.target.value) })} disabled={savingReminders}>
              {[1, 2, 3, 4, 5, 7].map(d => (
                <option key={d} value={d}>{d} day{d === 1 ? '' : 's'}</option>
              ))}
            </select>
          </label>
        </div>
        {serverReminders === 'no' && (
          <p className="fu-note">
            <AlertTriangle size={15} aria-hidden="true" /> The server does not send these three daily reminders yet. It still sends its own reminders on days 3, 7
            and 10. Your times are saved here, and the developer has the details to switch this on.
          </p>
        )}
      </section>

      {/* ---------- The lists ---------- */}
      <div className="fu-tabs" role="tablist" aria-label="Lists">
        {GROUPS.map(g => (
          <button
            key={g.key}
            type="button"
            role="tab"
            aria-selected={group === g.key}
            className={`fu-tab${group === g.key ? ' is-on' : ''}${g.key === 'call' && counts.call ? ' is-hot' : ''}`}
            onClick={() => setGroup(g.key)}
          >
            {g.label}
            <span className="fu-count">{counts[g.key]}</span>
          </button>
        ))}
      </div>
      <p className="fu-help">{GROUPS.find(g => g.key === group)?.help}</p>

      {group === 'call' && toCall.length > 1 && (
        <div className="fu-bulk">
          <button type="button" className="vd-btn vd-btn-royal" onClick={() => sendToCaller(toCall)}>
            <Send size={16} aria-hidden="true" /> Send all {toCall.length} to {caller.name ? caller.name.split(' ')[0] : 'the caller'}
          </button>
          <button type="button" className="vd-btn vd-btn-outline" onClick={() => copy(toCall)}>
            <Copy size={16} aria-hidden="true" /> Copy the list
          </button>
        </div>
      )}

      {shown.length === 0 ? (
        <section className="vd-card fu-empty">
          <CheckCircle2 size={28} aria-hidden="true" />
          <h2>Nobody here</h2>
          <p>{group === 'call' ? 'No one needs a call right now.' : 'This list is empty.'}</p>
        </section>
      ) : (
        <ul className="fu-list">
          {[...toCall, ...calledToday].map(f => {
            const p = f.provider;
            const rec = calls[p.id];
            const owner = (p as any).owner_name as string | undefined;
            return (
              <li key={p.id} className={`vd-card fu-person${isToday(rec?.at) ? ' is-done' : ''}`}>
                <div className="fu-person-head">
                  <span className="fu-icon" aria-hidden="true">
                    {p.type === 'PROFESSIONAL' ? <Wrench size={18} /> : <Store size={18} />}
                  </span>
                  <div className="fu-person-name">
                    <h3>{p.name}</h3>
                    <p>
                      {owner && owner.trim().toLowerCase() !== String(p.name || '').trim().toLowerCase() && (
                        <>
                          <UserRound size={13} aria-hidden="true" /> {owner} ·{' '}
                        </>
                      )}
                      {p.type === 'PROFESSIONAL' ? 'Artisan' : 'Business'}
                      {p.location_area ? ` · ${p.location_area}` : ''}
                    </p>
                  </div>
                </div>

                <p className="fu-when">
                  Signed up {ago(p.created_at)}.{' '}
                  {f.paused ? (
                    <b className="fu-bad">Account paused: profile not finished in time.</b>
                  ) : f.daysLeft != null && group !== 'approved' && group !== 'ready' ? (
                    <b className={f.daysLeft <= 3 ? 'fu-bad' : ''}>
                      {f.daysLeft} day{f.daysLeft === 1 ? '' : 's'} left before the account is paused.
                    </b>
                  ) : null}
                </p>

                {f.missing.length > 0 && (
                  <div className="fu-missing">
                    <span>Still missing</span>
                    <ul>
                      {f.missing.map(m => (
                        <li key={m}>
                          <XCircle size={14} aria-hidden="true" /> {m}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {rec && (
                  <p className="fu-called">
                    <ClipboardCheck size={14} aria-hidden="true" /> Called {ago(rec.at)}: {OUTCOMES.find(o => o.key === rec.outcome)?.label.toLowerCase()}
                  </p>
                )}

                <div className="fu-actions">
                  {group === 'ready' ? (
                    <button type="button" className="vd-btn vd-btn-royal" onClick={() => onOpenShop(p.id)}>Open and review</button>
                  ) : (
                    <>
                      <button type="button" className="vd-btn vd-btn-royal" onClick={() => sendToCaller([f])}>
                        <Send size={15} aria-hidden="true" /> Send to {caller.name ? caller.name.split(' ')[0] : 'caller'}
                      </button>
                      {p.phone && (
                        <a className="vd-btn vd-btn-outline" href={`tel:${p.phone}`}>
                          <PhoneCall size={15} aria-hidden="true" /> Call
                        </a>
                      )}
                      <button type="button" className="vd-btn vd-btn-outline" onClick={() => setMarking(marking === p.id ? null : p.id)} aria-expanded={marking === p.id}>
                        <ClipboardCheck size={15} aria-hidden="true" /> How did the call go?
                      </button>
                      <button type="button" className="vd-btn vd-btn-ghost" onClick={() => onOpenShop(p.id)}>Open</button>
                    </>
                  )}
                </div>

                {marking === p.id && (
                  <div className="fu-outcomes" role="group" aria-label="How did the call go?">
                    {OUTCOMES.map(o => (
                      <button key={o.key} type="button" className="fu-outcome" onClick={() => mark(p.id, o.key)}>
                        {o.label}
                      </button>
                    ))}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};
