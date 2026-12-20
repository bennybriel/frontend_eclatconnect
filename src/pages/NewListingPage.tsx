import { addressToSave } from '../utils/areas';
import { numberInTextProblem } from '../chat/offPlatform';
import React, { useEffect, useState } from 'react';
import { Ban, Hourglass, MapPin, Package, PlusCircle, ShoppingBag, Store, Tag, Wrench } from 'lucide-react';
import { Category, Location, Provider } from '../types';
import { MultiImageUpload } from '../components/MultiImageUpload';
import { getCategoriesForType } from '../components/CategorySelect';
import { request } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { ApEmpty, ApHead } from '../components/AccountShell';
import { PpField, PpNotice } from '../components/PopShell';
import { naira } from '../utils/time';
import '../styles/popups.css';
import { ContactNotice } from '../components/ContactNotice';

interface NewListingPageProps {
  categories: Category[];
  locations: Location[];
  myProviders: Provider[];
  onSuccess: () => void;
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
  onNavigate: (page: string) => void;
}

export const NewListingPage: React.FC<NewListingPageProps> = ({ categories, locations, myProviders, onSuccess, onToast, onNavigate }) => {
  const { user, isCustomer, isVendor, isAdmin } = useAuth();
  const approvedProviders = myProviders.filter(p => p.status === 'APPROVED');
  const [providerId, setProviderId] = useState(approvedProviders[0]?.id || myProviders[0]?.id || '');
  // The shop list can arrive after this opens: pick the shop then, or the post goes out without one
  useEffect(() => {
    if (!providerId || !myProviders.some(p => p.id === providerId)) setProviderId(approvedProviders[0]?.id || myProviders[0]?.id || '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [myProviders]);

  // Role rules: businesses list products, professionals list services; admins can do both
  const role = String(user?.role || '').toUpperCase();
  const allowed: ('PRODUCT' | 'SERVICE')[] = isAdmin ? ['PRODUCT', 'SERVICE'] : role === 'ARTISAN' ? ['SERVICE'] : role === 'VENDOR' ? ['PRODUCT'] : ['PRODUCT', 'SERVICE'];
  const [kind, setKind] = useState<'PRODUCT' | 'SERVICE'>(allowed[0]);

  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [customCategory, setCustomCategory] = useState('');
  const [locationId, setLocationId] = useState('');
  const [locationText, setLocationText] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [problem, setProblem] = useState<{ field: string; msg: string } | null>(null);

  const canPublish = approvedProviders.length > 0;
  const cats = getCategoriesForType(categories, kind);
  const chosenCat = categories.find(c => c.id === categoryId);
  const isOthers = chosenCat?.name?.trim().toLowerCase() === 'others';
  const area = locations.find(l => l.id === locationId)?.area;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!providerId) {
      setProblem({ field: 'profile', msg: 'Choose the profile this listing belongs to.' });
      return;
    }
    if (!name.trim()) {
      setProblem({ field: 'name', msg: kind === 'PRODUCT' ? 'Give your product a name.' : 'Give your service a name.' });
      document.getElementById('ppf-name')?.focus();
      return;
    }
    { const bad = numberInTextProblem(name, description); if (bad) { setProblem({ field: 'description', msg: bad }); return; } }

    setSubmitting(true);
    try {
      await request('/listings', 'POST', {
        provider_id: providerId,
        kind,
        name: name.trim(),
        price: price ? Number(price) : undefined,
        category_id: categoryId || undefined,
        custom_category: customCategory.trim() || undefined,
        location_id: locationId || undefined,
        location: addressToSave(locationId, locationText),
        image_url: imageUrl.split(',')[0]?.trim() || undefined,
        description: description.trim(),
      });
      onToast('Listing published successfully!', 'success');
      onSuccess();
    } catch (err: any) {
      onToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const back = () => onNavigate('Vendor Workspace');

  if (isCustomer && myProviders.length === 0 && !isAdmin && !isVendor) {
    return (
      <section className="ap" aria-labelledby="ap-title">
        <ApHead icon={<PlusCircle size={26} />} title="New listing" sub="Add a product or service to your page." onBack={() => onNavigate('Account')} />
        <ApEmpty
          icon={<Ban size={30} />}
          title="Listings are for businesses and professionals"
          text="Run a shop or offer a skill? Set up your business profile and you can list products or services once it is approved."
        >
          <button type="button" className="ap-btn ap-btn-lime" onClick={() => onNavigate('Provider Application')}>
            <Store size={16} aria-hidden="true" /> List your business
          </button>
          <button type="button" className="ap-btn ap-btn-outline" onClick={() => onNavigate('Home')}>
            Back to the marketplace
          </button>
        </ApEmpty>
      </section>
    );
  }

  const noun = kind === 'PRODUCT' ? 'product' : 'service';

  return (
    <section className="ap ppf" aria-labelledby="ap-title">
      <ApHead
        icon={<PlusCircle size={26} />}
        title={allowed.length === 1 ? `Add a ${noun}` : 'New listing'}
        sub={kind === 'PRODUCT' ? 'Customers nearby see it on your page and in Products.' : 'Customers nearby see it on your page and in Services.'}
        onBack={back}
        backLabel="My dashboard"
      />

      {myProviders.length === 0 ? (
        <PpNotice
          tone="warn"
          icon={<Store size={20} />}
          title="Set up your business profile first"
          action={
            <button type="button" className="pp-btn pp-btn-main" onClick={() => onNavigate('Provider Application')}>
              Set it up
            </button>
          }
        >
          Every listing belongs to a business or professional profile.
        </PpNotice>
      ) : !canPublish ? (
        <PpNotice tone="warn" icon={<Hourglass size={20} />} title="Your profile is being reviewed">
          You can fill this in now. Publishing opens as soon as the ECLAT CONNECT team approves your profile.
        </PpNotice>
      ) : null}

      <form className="ppf-wrap" onSubmit={handleSubmit}>
        <div className="ppf-card">
          <div className="ppf-section">
            <h2 className="ppf-section-title">What you are listing</h2>

            {myProviders.length > 1 && (
              <PpField label="Profile" error={problem?.field === 'profile' ? problem.msg : null}>
                <div className="pp-choices" role="radiogroup" aria-label="Profile">
                  {myProviders.map(p => (
                    <button
                      key={p.id}
                      type="button"
                      role="radio"
                      aria-checked={providerId === p.id}
                      className={`pp-choice${providerId === p.id ? ' is-on' : ''}`}
                      onClick={() => setProviderId(p.id)}
                    >
                      <span className="pp-radio" aria-hidden="true" />
                      <span className="pp-choice-text">
                        {p.name}
                        <small>{p.status === 'APPROVED' ? 'Approved' : 'Under review'}</small>
                      </span>
                    </button>
                  ))}
                </div>
              </PpField>
            )}

            {allowed.length > 1 && (
              <PpField label="Type">
                <div className="ppf-seg" role="radiogroup" aria-label="Type">
                  {allowed.map(k => (
                    <button
                      key={k}
                      type="button"
                      role="radio"
                      aria-checked={kind === k}
                      className={`pp-choice${kind === k ? ' is-on' : ''}`}
                      onClick={() => {
                        setKind(k);
                        setCategoryId('');
                      }}
                    >
                      {k === 'PRODUCT' ? <ShoppingBag size={20} aria-hidden="true" /> : <Wrench size={20} aria-hidden="true" />}
                      <span className="pp-choice-text">
                        {k === 'PRODUCT' ? 'Product' : 'Service'}
                        <small>{k === 'PRODUCT' ? 'Something you sell' : 'Work you do'}</small>
                      </span>
                    </button>
                  ))}
                </div>
              </PpField>
            )}

            <PpField
              label="Name"
              htmlFor="ppf-name"
              note={<span className="pp-counter">{name.length}/160</span>}
              error={problem?.field === 'name' ? problem.msg : null}
            >
              <div className={`pp-input${problem?.field === 'name' ? ' is-bad' : ''}`}>
                <input
                  id="ppf-name"
                  maxLength={160}
                  placeholder={kind === 'PRODUCT' ? 'e.g. Oraimo 20,000mAh power bank' : 'e.g. Laptop screen replacement'}
                  value={name}
                  onChange={e => {
                    setName(e.target.value);
                    setProblem(null);
                  }}
                />
              </div>
            </PpField>

            <PpField label="Price" htmlFor="ppf-price" note="Optional">
              <div className="pp-input">
                <span className="pp-naira" aria-hidden="true">
                  ₦
                </span>
                <input id="ppf-price" type="number" min="0" inputMode="numeric" placeholder="e.g. 15000" value={price} onChange={e => setPrice(e.target.value)} />
              </div>
              <p className="pp-hint">Leave it empty if the price depends on the job. Customers will see “Ask for price”.</p>
            </PpField>

            <PpField label="Category" note="Optional">
              {cats.length > 0 ? (
                <div className="pp-chips" style={{ marginTop: 0 }}>
                  {cats.map(c => (
                    <button
                      key={c.id}
                      type="button"
                      className={`pp-chip${categoryId === c.id ? ' is-on' : ''}`}
                      aria-pressed={categoryId === c.id}
                      onClick={() => setCategoryId(categoryId === c.id ? '' : c.id)}
                    >
                      {c.name}
                    </button>
                  ))}
                </div>
              ) : (
                <p className="pp-hint">Loading categories…</p>
              )}
              {isOthers && (
                <div className="pp-input" style={{ marginTop: 10 }}>
                  <Tag size={18} aria-hidden="true" />
                  <input placeholder="Type your category" aria-label="Your category" value={customCategory} onChange={e => setCustomCategory(e.target.value)} />
                </div>
              )}
            </PpField>
          </div>

          <div className="ppf-section">
            <h2 className="ppf-section-title">Where and how it looks</h2>
            <PpField label="Area">
              <div className="ppf-areas" role="radiogroup" aria-label="Area">
                {locations.map(loc => (
                  <button
                    key={loc.id}
                    type="button"
                    role="radio"
                    aria-checked={locationId === loc.id}
                    className={`ppf-area${locationId === loc.id ? ' is-on' : ''}`}
                    onClick={() => {
                      setLocationId(loc.id);
                      setLocationText(`${loc.area}, Ogbomoso`);
                    }}
                  >
                    <strong>
                      <MapPin size={13} aria-hidden="true" /> {loc.area}
                    </strong>
                    <span>Ogbomoso</span>
                  </button>
                ))}
              </div>
            </PpField>

            <MultiImageUpload
              label={kind === 'PRODUCT' ? 'Photo of the product' : 'Photo of your work'}
              hint="A clear photo in good light gets far more calls."
              maxImages={1}
              value={imageUrl}
              onChange={setImageUrl}
            />

            <PpField label="Description" htmlFor="ppf-desc" note="Optional">
              <div className="pp-input is-area">
                <textarea
                  id="ppf-desc"
                  maxLength={2000}
                  placeholder={kind === 'PRODUCT' ? 'Brand, size or model, warranty, and delivery.' : 'What is included, how long it takes, and any warranty.'}
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                />
              </div>
              <ContactNotice text={`${name} ${description}`} />
            </PpField>
          </div>
        </div>

        <aside className="ppf-side" aria-label="Preview and publish">
          <div className="ppf-preview">
            <div className="ppf-preview-label">How customers see it</div>
            <div className="ppf-preview-media">
              {imageUrl ? <img src={imageUrl.split(',')[0]} alt="" /> : kind === 'PRODUCT' ? <Package size={40} aria-hidden="true" /> : <Wrench size={40} aria-hidden="true" />}
            </div>
            <div className="ppf-preview-body">
              <span className="pp-tag">{chosenCat ? (isOthers && customCategory ? customCategory : chosenCat.name) : kind === 'PRODUCT' ? 'Product' : 'Service'}</span>
              <h3 className={name.trim() ? '' : 'is-empty'}>{name.trim() || `Your ${noun} name`}</h3>
              <p className={description.trim() ? '' : 'is-empty'}>{description.trim() || 'Your description shows here.'}</p>
              <div className="pp-summary-meta" style={{ marginTop: 0 }}>
                <span className="ppf-preview-price">{price ? naira(Number(price)) : 'Ask for price'}</span>
                <span>
                  <MapPin size={14} aria-hidden="true" /> {area || 'Your area'}
                </span>
              </div>
            </div>
          </div>

          <div className="ppf-submit">
            <button type="submit" className="pp-btn pp-btn-main" disabled={submitting || !canPublish}>
              {submitting ? (
                <>
                  <span className="pp-spinner" aria-hidden="true" /> Publishing…
                </>
              ) : !canPublish ? (
                <>
                  <Hourglass size={17} aria-hidden="true" /> Waiting for approval
                </>
              ) : (
                <>
                  <PlusCircle size={18} aria-hidden="true" /> Publish {noun}
                </>
              )}
            </button>
            <button type="button" className="pp-btn pp-btn-quiet" onClick={back} disabled={submitting}>
              Cancel
            </button>
            <p>Free to list. You can edit or remove it from your dashboard.</p>
          </div>
        </aside>
      </form>
    </section>
  );
};
