import React, { useState, useEffect } from 'react';
import { Check, CheckCircle2, FolderTree, MapPin, Plus, RefreshCw, Sparkles, X } from 'lucide-react';
import { Category, Location, CategorySuggestion, Provider } from '../../types';
import { request } from '../../api/client';
import { AdminClearCategories } from './AdminClearCategories';

interface AdminTaxonomyTabProps {
  categories: Category[];
  locations: Location[];
  providers: Provider[];
  onRefresh: () => void;
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
}

export const AdminTaxonomyTab: React.FC<AdminTaxonomyTabProps> = ({
  categories,
  locations,
  providers,
  onRefresh,
  onToast,
}) => {
  const [catName, setCatName] = useState('');
  const [catTargetType, setCatTargetType] = useState<'ALL' | 'BUSINESS' | 'ARTISAN' | 'SERVICE' | 'PRODUCT'>('BUSINESS');
  const [activeTypeTab, setActiveTypeTab] = useState<'ALL' | 'BUSINESS' | 'ARTISAN' | 'SERVICE' | 'PRODUCT'>('ALL');
  const [areaName, setAreaName] = useState('');
  const [landmark, setLandmark] = useState('');
  const [submittingCat, setSubmittingCat] = useState(false);
  const [submittingLoc, setSubmittingLoc] = useState(false);

  const [suggestions, setSuggestions] = useState<CategorySuggestion[]>([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const [selectedMergeTargets, setSelectedMergeTargets] = useState<{ [id: string]: string }>({});
  const [processingId, setProcessingId] = useState<string | null>(null);

  const loadSuggestions = async () => {
    setLoadingSuggestions(true);
    try {
      const data = await request<CategorySuggestion[]>('/admin/category-suggestions');
      setSuggestions(data || []);
    } catch {
      setSuggestions([]);
    } finally {
      setLoadingSuggestions(false);
    }
  };

  useEffect(() => {
    loadSuggestions();
  }, []);

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;

    setSubmittingCat(true);
    try {
      await request('/admin/categories', 'POST', {
        name: catName.trim(),
        target_type: catTargetType,
      });
      onToast(`Category "${catName}" (${catTargetType}) added successfully`, 'success');
      setCatName('');
      onRefresh();
    } catch (err: any) {
      onToast(err.message, 'error');
    } finally {
      setSubmittingCat(false);
    }
  };

  const handleApproveSuggestion = async (sugg: CategorySuggestion) => {
    setProcessingId(sugg.id);
    try {
      await request(`/admin/category-suggestions/${sugg.id}/approve`, 'POST', {
        name: sugg.name,
        target_type: sugg.target_type,
      });
      onToast(`Approved "${sugg.name}" as an active ${sugg.target_type} category. Associated items updated!`, 'success');
      await loadSuggestions();
      onRefresh();
    } catch (err: any) {
      onToast(err.message, 'error');
    } finally {
      setProcessingId(null);
    }
  };

  const handleMergeSuggestion = async (sugg: CategorySuggestion) => {
    const targetCatId = selectedMergeTargets[sugg.id];
    if (!targetCatId) {
      onToast('Please select a target category to merge into', 'error');
      return;
    }
    const targetCat = categories.find(c => c.id === targetCatId);
    setProcessingId(sugg.id);
    try {
      await request(`/admin/category-suggestions/${sugg.id}/merge`, 'POST', {
        target_category_id: targetCatId,
      });
      onToast(`Grouped "${sugg.name}" under "${targetCat?.name || 'selected category'}". All matching items re-assigned!`, 'success');
      await loadSuggestions();
      onRefresh();
    } catch (err: any) {
      onToast(err.message, 'error');
    } finally {
      setProcessingId(null);
    }
  };

  const handleRejectSuggestion = async (sugg: CategorySuggestion) => {
    setProcessingId(sugg.id);
    try {
      await request(`/admin/category-suggestions/${sugg.id}/reject`, 'POST', {
        reason: 'Dismissed by administrator',
      });
      onToast(`Dismissed custom suggestion "${sugg.name}"`, 'info');
      await loadSuggestions();
    } catch (err: any) {
      onToast(err.message, 'error');
    } finally {
      setProcessingId(null);
    }
  };

  const handleAddLocation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!areaName.trim()) return;

    setSubmittingLoc(true);
    try {
      await request('/admin/locations', 'POST', {
        area: areaName.trim(),
        landmark: landmark.trim() || undefined,
      });
      onToast(`Campus area "${areaName}" added successfully`, 'success');
      setAreaName('');
      setLandmark('');
      onRefresh();
    } catch (err: any) {
      onToast(err.message, 'error');
    } finally {
      setSubmittingLoc(false);
    }
  };

  const filteredCategories = categories.filter(c => {
    if (activeTypeTab === 'ALL') return true;
    const t = (c.target_type || 'ALL').toUpperCase();
    return t === activeTypeTab || t === 'ALL';
  });

  const pendingSuggestions = suggestions.filter(s => s.status === 'PENDING');

  return (
    <div className="adm-stack">
      <AdminClearCategories categories={categories} providers={providers} onRefresh={onRefresh} onToast={onToast} />

      {/* Pending Custom Category Submissions */}
      <section className="vd-card">
        <header className="vd-card-head">
          <h2>
            <Sparkles size={19} aria-hidden="true" /> Custom category submissions
            {pendingSuggestions.length > 0 && <span className="adm-count is-hot">{pendingSuggestions.length}</span>}
          </h2>
          <button type="button" className="vd-btn vd-btn-outline adm-sm" onClick={loadSuggestions} disabled={loadingSuggestions}>
            <RefreshCw size={14} aria-hidden="true" /> {loadingSuggestions ? 'Refreshing…' : 'Refresh'}
          </button>
        </header>
        <p className="adm-page-sub" style={{ marginBottom: 14 }}>
          When users select &ldquo;Others&rdquo; and enter a custom category, their submissions appear here. Approve them to make them official searchable categories, or merge them into an existing one.
        </p>

        {pendingSuggestions.length === 0 ? (
          <div className="adm-clear">
            <CheckCircle2 size={20} aria-hidden="true" />
            <p>
              <strong>All reviewed.</strong> No pending custom category submissions right now.
            </p>
          </div>
        ) : (
          <ul className="adm-cards">
            {pendingSuggestions.map(sugg => (
              <li key={sugg.id} className="adm-role-card">
                <div className="adm-role-card-head">
                  <strong>{sugg.name}</strong>
                  <span className="adm-type">{sugg.target_type}</span>
                </div>
                <p>
                  Submitted by <strong>{sugg.submitted_by_name || sugg.submitted_by_email || 'Community member'}</strong>
                  {sugg.provider_name ? ` · Provider: ${sugg.provider_name}` : ''}
                  {sugg.listing_name ? ` · Item: ${sugg.listing_name}` : ''}
                  {sugg.request_title ? ` · Request: ${sugg.request_title}` : ''}
                </p>

                <div className="adm-app-actions" style={{ marginTop: 10, paddingTop: 10 }}>
                  <button
                    type="button"
                    className="vd-btn vd-btn-lime adm-sm"
                    disabled={processingId === sugg.id}
                    onClick={() => handleApproveSuggestion(sugg)}
                  >
                    <Check size={15} aria-hidden="true" /> Approve as category
                  </button>

                  <select
                    className="adm-select"
                    aria-label={`Merge ${sugg.name} under existing category`}
                    value={selectedMergeTargets[sugg.id] || ''}
                    onChange={e => setSelectedMergeTargets(prev => ({ ...prev, [sugg.id]: e.target.value }))}
                  >
                    <option value="">Group under existing category…</option>
                    {categories
                      .filter(c => c.name.toLowerCase() !== 'others')
                      .map(c => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({c.target_type || 'ALL'})
                        </option>
                      ))}
                  </select>
                  <button
                    type="button"
                    className="vd-btn vd-btn-outline adm-sm"
                    disabled={processingId === sugg.id || !selectedMergeTargets[sugg.id]}
                    onClick={() => handleMergeSuggestion(sugg)}
                  >
                    Merge
                  </button>

                  <button
                    type="button"
                    className="vd-btn vd-btn-outline adm-danger adm-sm adm-push"
                    disabled={processingId === sugg.id}
                    onClick={() => handleRejectSuggestion(sugg)}
                  >
                    <X size={15} aria-hidden="true" /> Dismiss
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Categories & Campus Locations Grid */}
      <div className="adm-2col">
        {/* Categories */}
        <section className="vd-card adm-form-stack">
          <header className="vd-card-head" style={{ marginBottom: 0 }}>
            <h2>
              <FolderTree size={19} aria-hidden="true" /> Marketplace categories <small>{categories.length}</small>
            </h2>
          </header>
          <p className="adm-page-sub" style={{ marginTop: 0 }}>
            Category taxonomies mapped to Businesses, Artisans, Services, and Products.
          </p>

          <div className="vd-seg" role="tablist" aria-label="Category type filter" style={{ maxWidth: '100%', overflowX: 'auto' }}>
            {(['ALL', 'BUSINESS', 'ARTISAN', 'SERVICE', 'PRODUCT'] as const).map(type => (
              <button
                key={type}
                type="button"
                role="tab"
                aria-selected={activeTypeTab === type}
                className={activeTypeTab === type ? 'is-on' : ''}
                onClick={() => setActiveTypeTab(type)}
              >
                {type === 'ALL' ? 'All' : type === 'BUSINESS' ? 'Businesses' : type === 'ARTISAN' ? 'Artisans' : type === 'SERVICE' ? 'Services' : 'Products'}
              </button>
            ))}
          </div>

          <form onSubmit={handleAddCategory} className="adm-form-stack">
            <div className="adm-form-row">
              <label className="vd-sr" htmlFor="adm-cat-name">New category name</label>
              <input
                id="adm-cat-name"
                className="vd-input"
                placeholder="New category name…"
                value={catName}
                onChange={e => setCatName(e.target.value)}
              />
              <label className="vd-sr" htmlFor="adm-cat-type">Category type</label>
              <select
                id="adm-cat-type"
                className="adm-select"
                value={catTargetType}
                onChange={e => setCatTargetType(e.target.value as any)}
              >
                <option value="BUSINESS">Businesses</option>
                <option value="ARTISAN">Artisans</option>
                <option value="SERVICE">Services</option>
                <option value="PRODUCT">Products</option>
                <option value="ALL">All Types</option>
              </select>
            </div>
            <button type="submit" className="vd-btn vd-btn-lime adm-sm" disabled={submittingCat || !catName.trim()} style={{ alignSelf: 'flex-start' }}>
              <Plus size={15} aria-hidden="true" /> Add category
            </button>
          </form>

          <div className="adm-tax-chips">
            {filteredCategories.map(c => {
              const isOthers = c.name.toLowerCase() === 'others';
              return (
                <span key={c.id} className={`adm-tax-chip${isOthers ? ' is-others' : ''}`}>
                  <strong>{c.name}</strong>
                  <span>{c.target_type || 'ALL'}</span>
                </span>
              );
            })}
          </div>
        </section>

        {/* Campus Locations */}
        <section className="vd-card adm-form-stack">
          <header className="vd-card-head" style={{ marginBottom: 0 }}>
            <h2>
              <MapPin size={19} aria-hidden="true" /> LAUTECH &amp; Ogbomoso zones <small>{locations.length}</small>
            </h2>
          </header>
          <p className="adm-page-sub" style={{ marginTop: 0 }}>
            General campus and town zones used to protect private addresses while enabling area-based search.
          </p>

          <form onSubmit={handleAddLocation} className="adm-form-stack">
            <label className="vd-sr" htmlFor="adm-zone-area">Campus area</label>
            <input
              id="adm-zone-area"
              className="vd-input"
              placeholder="Campus area (e.g. Stadium Road, Adenike, Under G)"
              value={areaName}
              onChange={e => setAreaName(e.target.value)}
            />
            <div className="adm-form-row">
              <label className="vd-sr" htmlFor="adm-zone-landmark">Landmark</label>
              <input
                id="adm-zone-landmark"
                className="vd-input"
                placeholder="Landmark (e.g. Near Bovas, Main Gate)"
                value={landmark}
                onChange={e => setLandmark(e.target.value)}
              />
              <button type="submit" className="vd-btn vd-btn-lime adm-sm" disabled={submittingLoc || !areaName.trim()}>
                <Plus size={15} aria-hidden="true" /> Add zone
              </button>
            </div>
          </form>

          <ul className="adm-zone-list">
            {locations.map(loc => (
              <li key={loc.id} className="adm-zone-item">
                <strong>{loc.area}</strong> {loc.landmark && <span>({loc.landmark})</span>}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
};
