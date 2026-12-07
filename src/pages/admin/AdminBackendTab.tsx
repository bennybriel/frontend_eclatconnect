import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, CircleDashed, ClipboardCheck, Hand, RefreshCw, XCircle } from 'lucide-react';
import { request } from '../../api/client';
import { CHECKLIST, CheckItem } from './backendChecklist';

/* Admin console: Backend checklist. Shows, live, which backend pieces the senior developer has
   finished: each item is tested against the real server (a safe GET, nothing is changed), or
   ticked by hand after a manual test. Use it to follow progress and agree what is next. */

interface Props {
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
}

type State = 'checking' | 'ready' | 'missing' | 'error' | 'unknown' | 'manual' | 'manual-done';
interface Result {
  state: State;
  note?: string;
}

const MANUAL_KEY = 'eclat_backend_manual';
const readManual = (): Record<string, string> => {
  try {
    return JSON.parse(localStorage.getItem(MANUAL_KEY) || '{}');
  } catch {
    return {};
  }
};

const first = (r: any) => (Array.isArray(r) ? r[0] : Array.isArray(r?.items) ? r.items[0] : Array.isArray(r?.content) ? r.content[0] : r);
const list = (r: any): any[] => (Array.isArray(r) ? r : Array.isArray(r?.items) ? r.items : Array.isArray(r?.content) ? r.content : []);

const run = async (item: CheckItem): Promise<Result> => {
  // Special: approved shops must be switched on
  if (item.id === 'approve-active') {
    try {
      const rows = list(await request('/admin/providers'));
      const hidden = rows.filter(p => String(p.status).toUpperCase() === 'APPROVED' && p.active === false);
      if (!rows.length) return { state: 'unknown', note: 'No shops yet to check' };
      return hidden.length ? { state: 'missing', note: `${hidden.length} approved shop${hidden.length === 1 ? ' is' : 's are'} still hidden` } : { state: 'ready', note: 'Every approved shop is switched on' };
    } catch {
      return { state: 'error', note: 'Could not load shops' };
    }
  }
  if (!item.probe) return { state: 'manual' };
  try {
    const r = await request(item.probe);
    if (!item.field) return { state: 'ready' };
    const row = first(r);
    if (!row) return { state: 'unknown', note: 'No data yet to check' };
    return item.field in row ? { state: 'ready' } : { state: 'missing', note: `Answer has no "${item.field}" yet` };
  } catch (err: any) {
    const s = err?.status;
    if (s === 404 || s === 405 || s === 501) return { state: 'missing' };
    // A refusal can also come from a security rule on a path that is not built, so don't call it ready
    if (s === 401 || s === 403) return { state: 'unknown', note: 'The server refused this account; test by hand' };
    if (s === 400 || s === 422) return { state: 'ready', note: 'Built (answered, but wants other details)' };
    return { state: 'error', note: s ? `Server error ${s}` : 'No answer from the server' };
  }
};

const LABEL: Record<State, string> = {
  checking: 'Checking…',
  ready: 'Ready',
  missing: 'Not yet',
  error: 'Error',
  unknown: 'Cannot tell yet',
  manual: 'Test by hand',
  'manual-done': 'Tested',
};

export const AdminBackendTab: React.FC<Props> = ({ onToast }) => {
  const [results, setResults] = useState<Record<string, Result>>({});
  const [manual, setManual] = useState<Record<string, string>>(readManual);
  const [checkedAt, setCheckedAt] = useState<Date | null>(null);

  const checkAll = useCallback(async () => {
    const all = CHECKLIST.flatMap(g => g.items);
    setResults(Object.fromEntries(all.map(i => [i.id, { state: 'checking' as State }])));
    await Promise.all(
      all.map(async i => {
        const r = await run(i);
        setResults(prev => ({ ...prev, [i.id]: r }));
      })
    );
    setCheckedAt(new Date());
  }, []);

  useEffect(() => {
    checkAll();
  }, [checkAll]);

  const toggleManual = (id: string) => {
    const next = { ...manual };
    if (next[id]) delete next[id];
    else next[id] = new Date().toISOString();
    setManual(next);
    try {
      localStorage.setItem(MANUAL_KEY, JSON.stringify(next));
    } catch {
      // private browsing
    }
    onToast(next[id] ? 'Marked as tested.' : 'Tick removed.', 'info');
  };

  const stateOf = (i: CheckItem): Result => {
    const r = results[i.id] || { state: 'checking' };
    if (r.state === 'manual' && manual[i.id]) return { state: 'manual-done', note: `Ticked ${new Date(manual[i.id]).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' })}` };
    return r;
  };

  const all = CHECKLIST.flatMap(g => g.items);
  const done = all.filter(i => ['ready', 'manual-done'].includes(stateOf(i).state)).length;
  const pct = Math.round((done / all.length) * 100);

  return (
    <div className="adm-stack adm-be">
      <section className="vd-card adm-be-head">
        <div>
          <h2>
            <ClipboardCheck size={20} aria-hidden="true" /> {done} of {all.length} backend items ready
          </h2>
          <p className="adm-amb-muted">
            Each item is tested against the live server (read-only: nothing is changed). Items marked “Test by hand” need a real try; tick them once they work.
            {checkedAt ? ` Last checked ${checkedAt.toLocaleTimeString('en-NG', { hour: '2-digit', minute: '2-digit' })}.` : ''}
          </p>
          <div className="adm-act-bar adm-be-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label="Backend progress">
            <span style={{ width: `${Math.max(2, pct)}%` }} />
          </div>
        </div>
        <button type="button" className="vd-btn vd-btn-lime" onClick={checkAll}>
          <RefreshCw size={15} aria-hidden="true" /> Check again
        </button>
      </section>

      {CHECKLIST.map(g => {
        const gDone = g.items.filter(i => ['ready', 'manual-done'].includes(stateOf(i).state)).length;
        return (
          <section key={g.title} className="vd-card adm-pts-section">
            <h2>
              {g.title}
              <span className={`adm-be-prio is-${g.priority.toLowerCase()}`}>{g.priority}</span>
              <span className="adm-be-count">
                {gDone}/{g.items.length}
              </span>
            </h2>
            <ul className="adm-be-list">
              {g.items.map(i => {
                const r = stateOf(i);
                const Icon = r.state === 'ready' || r.state === 'manual-done' ? CheckCircle2 : r.state === 'missing' || r.state === 'error' ? XCircle : r.state === 'manual' ? Hand : CircleDashed;
                return (
                  <li key={i.id} className={`is-${r.state}`}>
                    <Icon size={18} aria-hidden="true" className="adm-be-icon" />
                    <div>
                      <b>{i.title}</b>
                      <small>
                        {i.doc}
                        {r.note ? ` · ${r.note}` : ''}
                      </small>
                      {i.how && <small className="adm-be-how">How to test: {i.how}</small>}
                    </div>
                    <span className="adm-be-state">{LABEL[r.state]}</span>
                    {(r.state === 'manual' || r.state === 'manual-done') && (
                      <button type="button" className="vd-btn vd-btn-outline adm-be-tick" onClick={() => toggleManual(i.id)}>
                        {r.state === 'manual-done' ? 'Untick' : 'It works'}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
};

export default AdminBackendTab;
