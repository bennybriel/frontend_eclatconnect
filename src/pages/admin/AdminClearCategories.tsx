import React, { useMemo, useState } from 'react';
import { ArrowRight, Plus, Wand2 } from 'lucide-react';
import { request } from '../../api/client';
import { Category, Provider } from '../../types';
import { CLEAR_CATEGORIES, clearCategoryFor, rememberCategories } from './shopCategory';

/* Clear categories: cakes, catering, perfume, nails and the rest get a category of their own
   instead of sharing Food or Fashion. Two steps, both reviewed by the admin:
   1. add the categories that are missing;
   2. move shops into them, from what each shop says it sells. Nothing is ticked for moving. */

interface Props {
  categories: Category[];
  providers: Provider[];
  onRefresh: () => void;
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export const AdminClearCategories: React.FC<Props> = ({ categories, providers, onRefresh, onToast }) => {
  // The list as last read here: fresher than the page's own copy just after adding
  const [fresh, setFresh] = useState<Category[] | null>(null);
  const [skip, setSkip] = useState<Set<string>>(new Set());
  const [ticked, setTicked] = useState<Set<string>>(new Set());
  const [moved, setMoved] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState('');
  const cats = fresh || categories;

  const groups = useMemo(() => {
    const live = providers.filter(p => ['APPROVED', 'PENDING', 'MORE_INFO'].includes(String(p.status)));
    return CLEAR_CATEGORIES.map(name => ({
      name,
      shops: live.filter(p => clearCategoryFor(p) === name && !same(String(p.category_name || (p as any).category || ''), name)),
    }));
  }, [providers]);

  if (!categories.length) return null; // still loading: never offer to add one that may exist

  const idOf = (name: string) => cats.find(c => same(c.name, name))?.id;
  const missing = groups.filter(g => !idOf(g.name));
  const toAdd = missing.filter(g => !skip.has(g.name));
  const toMove = groups
    .filter(g => idOf(g.name))
    .map(g => ({ ...g, shops: g.shops.filter(p => !moved.has(String(p.id)) && String(p.category_id || '') !== String(idOf(g.name))) }))
    .filter(g => g.shops.length);
  const chosen = toMove.flatMap(g => g.shops.filter(p => ticked.has(String(p.id))).map(p => ({ p, name: g.name })));

  if (!missing.length && !toMove.length) return null;

  const toggle = (set: Set<string>, keys: string[], on: boolean) => {
    const next = new Set(set);
    keys.forEach(k => (on ? next.add(k) : next.delete(k)));
    return next;
  };

  const addAll = async () => {
    let done = 0;
    let problem = '';
    for (const g of toAdd) {
      setBusy(`Adding ${g.name}…`);
      try {
        await request('/admin/categories', 'POST', { name: g.name, target_type: 'ALL' });
        done += 1;
      } catch (err: any) {
        problem = `${g.name}: ${err?.message || 'could not be added'}`;
        break;
      }
    }
    const list = await request<Category[]>('/public/categories').catch(() => null);
    if (Array.isArray(list)) {
      setFresh(list);
      rememberCategories(list.map(c => c.name));
    }
    setBusy('');
    onToast(problem ? `${done} added, then it stopped. ${problem}` : `${done} categories added. Now choose the shops to move.`, problem ? 'error' : 'success');
    onRefresh();
  };

  const moveAll = async () => {
    const ok: string[] = [];
    const failed: string[] = [];
    for (const { p, name } of chosen) {
      setBusy(`Moving ${ok.length + failed.length + 1} of ${chosen.length}…`);
      try {
        await request(`/providers/${p.id}`, 'PATCH', { category_id: idOf(name) });
        ok.push(String(p.id));
      } catch {
        failed.push(p.name || 'a shop');
      }
    }
    setMoved(m => toggle(m, ok, true));
    setTicked(t => toggle(t, ok, false));
    setBusy('');
    onToast(failed.length ? `${ok.length} moved. Not moved: ${failed.join(', ')}.` : `${ok.length} shop${ok.length === 1 ? '' : 's'} moved.`, failed.length ? 'error' : 'success');
    onRefresh();
  };

  return (
    <section className="vd-card adm-clear-cats">
      <header className="vd-card-head">
        <h2>
          <Wand2 size={19} aria-hidden="true" /> Clear categories
        </h2>
      </header>

      {missing.length > 0 && (
        <>
          <p className="adm-page-sub">
            <b>Step 1.</b> Give these their own category, so someone looking for a cake does not have to pass rice and drinks first. Untick any you do not want.
          </p>
          <div className="adm-cc-picks">
            {missing.map(g => (
              <label key={g.name} className="adm-cc-pick">
                <input type="checkbox" checked={!skip.has(g.name)} disabled={!!busy} onChange={e => setSkip(s => toggle(s, [g.name], !e.target.checked))} />
                <span>
                  <strong>{g.name}</strong>
                  <small>{g.shops.length ? `${g.shops.length} ${g.shops.length === 1 ? 'shop fits' : 'shops fit'}` : 'No shop yet'}</small>
                </span>
              </label>
            ))}
          </div>
          <button type="button" className="vd-btn vd-btn-lime adm-sm" disabled={!!busy || !toAdd.length} onClick={addAll}>
            <Plus size={15} aria-hidden="true" /> {busy || `Add ${toAdd.length} categor${toAdd.length === 1 ? 'y' : 'ies'}`}
          </button>
        </>
      )}

      {toMove.length > 0 && (
        <>
          <p className="adm-page-sub adm-cc-step">
            <b>{missing.length ? 'Step 2.' : 'Move shops.'}</b> These shops look like they belong in a clearer category. Read what they sell, tick the right ones, then move them.
          </p>
          {toMove.map(g => {
            const ids = g.shops.map(p => String(p.id));
            const all = ids.every(id => ticked.has(id));
            return (
              <div key={g.name} className="adm-cc-group">
                <div className="adm-cc-head">
                  <h3>
                    {g.name} <small>{g.shops.length}</small>
                  </h3>
                  <button type="button" className="vd-link" disabled={!!busy} onClick={() => setTicked(t => toggle(t, ids, !all))}>
                    {all ? 'Untick all' : 'Tick all'}
                  </button>
                </div>
                {g.shops.map(p => (
                  <label key={p.id} className="adm-cc-shop">
                    <input type="checkbox" checked={ticked.has(String(p.id))} disabled={!!busy} onChange={e => setTicked(t => toggle(t, [String(p.id)], e.target.checked))} />
                    <span>
                      <strong>{p.name}</strong> <em>now in {p.category_name || (p as any).category || 'no category'}</em>
                      <small>{String(p.description || '').slice(0, 140)}</small>
                    </span>
                  </label>
                ))}
              </div>
            );
          })}
          <button type="button" className="vd-btn vd-btn-royal adm-sm" disabled={!!busy || !chosen.length} onClick={moveAll}>
            {busy || `Move ${chosen.length} shop${chosen.length === 1 ? '' : 's'}`} <ArrowRight size={15} aria-hidden="true" />
          </button>
        </>
      )}
    </section>
  );
};
