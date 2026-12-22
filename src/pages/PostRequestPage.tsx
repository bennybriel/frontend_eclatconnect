import { addressToSave, keptLocationId } from '../utils/areas';
import React, { useState, useEffect, useRef } from 'react';
import { Category, Location, RequestKind, AvailabilityStatus } from '../types';
import { MultiImageUpload } from '../components/MultiImageUpload';
import { getCategoriesForType } from '../components/CategorySelect';
import { readHomeArea } from '../utils/preferences';
import { request } from '../api/client';
import { preloadShopCategories, shopCategoryFor } from '../utils/shopCategory';
import { useAuth } from '../context/AuthContext';
import { AlertCircle, ArrowLeft, ArrowRight, Check, Clock, Eye, Home, ImagePlus, Info, Lock, MapPin, Megaphone, Package, Pencil, Phone, Plus, Search, ShoppingBag, Sparkles, Tag, Wrench } from 'lucide-react';
import '../styles/flows.css';
import '../styles/post.css';
import { Pop } from '../components/PopShell';
import { RequestMatches } from './RequestMatches';
import { ContactNotice } from '../components/ContactNotice';

interface PostRequestPageProps {
  categories: Category[];
  locations: Location[];
  onSuccess: () => void;
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
  onNavigate: (page: string) => void;
  defaultMode?: RequestKind;
  initialLookingForPreowned?: boolean;
  currentPage?: string;
}

const DRAFT_KEY = 'eclat_post_draft';
export const RETURN_TO_KEY = 'eclat_return_to';

export const PostRequestPage: React.FC<PostRequestPageProps> = ({
  categories,
  locations,
  onSuccess,
  onToast,
  onNavigate,
  defaultMode = 'SERVICE',
  initialLookingForPreowned = false,
  currentPage,
}) => {
  const { isAuthenticated, user } = useAuth();

  // Resolve request type strictly based on current page / mode
  const resolveType = (): RequestKind => {
    if (currentPage === 'Sell Pre-owned Item' || defaultMode === 'PREOWNED_SALE') return 'PREOWNED_SALE';
    if (currentPage === 'Post Pre-owned Request' || defaultMode === 'PREOWNED_REQUEST' || initialLookingForPreowned) return 'PREOWNED_REQUEST';
    if (currentPage === 'Post Product Request' || defaultMode === 'PRODUCT') return 'PRODUCT';
    return 'SERVICE';
  };

  const [requestType, setRequestType] = useState<RequestKind>(resolveType());
  const [title, setTitle] = useState('');
  const [categoryId, setCategoryId] = useState('');
  useEffect(() => preloadShopCategories(), []);
  const [customCategory, setCustomCategory] = useState('');
  const [locationId, setLocationId] = useState('');
  const [generalArea, setGeneralArea] = useState('');
  const [privateAddress, setPrivateAddress] = useState('');
  const [shareAddressAgreed, setShareAddressAgreed] = useState(false);
  const [priceOrBudget, setPriceOrBudget] = useState('');
  const [condition, setCondition] = useState('Used - Good Condition');
  const [availabilityStatus, setAvailabilityStatus] = useState<AvailabilityStatus>('AVAILABLE');
  const [images, setImages] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // The form is one page; 'review' opens the preview pop-up over it
  const [view, setView] = useState<1 | 2 | 3 | 'review'>(1);
  const formTopRef = useRef<HTMLDivElement>(null);

  // Inline hint for the first missing field (presentation only; the request sent is unchanged)
  const [problem, setProblem] = useState<{ field: string; msg: string } | null>(null);
  useEffect(() => {
    setProblem(null);
  }, [title, categoryId, customCategory, description, locationId, priceOrBudget]);

  useEffect(() => {
    setRequestType(resolveType());
  }, [currentPage, defaultMode, initialLookingForPreowned]);

  // Start from the area the visitor chose when they joined (remembered on this device)
  useEffect(() => {
    if (locationId) return;
    const home = readHomeArea();
    if (home && locations.some(l => l.id === home.id)) {
      setLocationId(home.id);
      setGeneralArea(home.area);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locations]);

  // Restore a draft saved before the visitor was asked to sign in
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(DRAFT_KEY);
      if (!raw) return;
      const d = JSON.parse(raw);
      if (d.page && currentPage && d.page !== currentPage) return;
      setTitle(d.title || '');
      setCategoryId(d.categoryId || '');
      setCustomCategory(d.customCategory || '');
      setLocationId(keptLocationId(d.locationId));
      if (d.generalArea) setGeneralArea(d.generalArea);
      setPrivateAddress(d.privateAddress || '');
      setShareAddressAgreed(Boolean(d.shareAddressAgreed));
      setPriceOrBudget(d.priceOrBudget || '');
      if (d.condition) setCondition(d.condition);
      if (d.availabilityStatus) setAvailabilityStatus(d.availabilityStatus);
      setImages(d.images || '');
      setDescription(d.description || '');
      if (isAuthenticated) sessionStorage.removeItem(DRAFT_KEY);
    } catch {}
  }, [currentPage, isAuthenticated]);

  const saveDraftAndSignIn = () => {
    try {
      sessionStorage.setItem(
        DRAFT_KEY,
        JSON.stringify({
          page: currentPage,
          title,
          categoryId,
          customCategory,
          locationId,
          generalArea,
          privateAddress,
          shareAddressAgreed,
          priceOrBudget,
          condition,
          availabilityStatus,
          images,
          description,
        })
      );
      if (currentPage) sessionStorage.setItem(RETURN_TO_KEY, currentPage);
    } catch {}
    onNavigate('Auth');
  };

  const isPreownedSale = requestType === 'PREOWNED_SALE';
  const isPreownedRequest = requestType === 'PREOWNED_REQUEST';
  const isProduct = requestType === 'PRODUCT';
  const isService = requestType === 'SERVICE' || requestType === 'REQUEST';

  // Dynamic Page Content unique to each page
  let pageHeading = 'Post What I Need';
  let pageSubtitle = 'Tell providers around LAUTECH and Ogbomoso what you need. They come to you with quotes.';
  let switchOffer: { text: string; actionText: string; targetPage: string } | null = {
    text: 'Looking to buy or sell a used item instead?',
    actionText: 'Used items →',
    targetPage: 'Pre-owned',
  };

  if (isPreownedSale) {
    pageHeading = 'Sell a used item';
    pageSubtitle = 'List a gadget, appliance, textbook or hostel item. Buyers nearby chat with you in the app.';
    switchOffer = {
      text: 'Looking to buy a used item instead of selling?',
      actionText: 'Request a Used Item →',
      targetPage: 'Post Pre-owned Request',
    };
  } else if (isPreownedRequest) {
    pageHeading = 'Find a used item';
    pageSubtitle = 'Tell students and residents what second-hand item you want to buy.';
    switchOffer = {
      text: 'Have a used item to sell instead?',
      actionText: 'Sell a used item →',
      targetPage: 'Sell Pre-owned Item',
    };
  } else if (isProduct) {
    pageHeading = 'Find a product';
    pageSubtitle = 'Tell shops around campus what you want to buy. They reply with prices.';
    switchOffer = {
      text: 'Looking for an artisan or service instead?',
      actionText: 'Post What I Need →',
      targetPage: 'Post What I Need',
    };
  }

  // Vendors post what their shop needs and artisans what their work needs: same form, their own words
  if (!isPreownedSale && !isPreownedRequest && !isProduct) {
    if (user?.role === 'VENDOR') {
      pageHeading = 'Post a supply request';
      pageSubtitle = 'Stock, packaging, repairs or a service for your shop. Suppliers and providers nearby send you quotes.';
    } else if (user?.role === 'ARTISAN') {
      pageHeading = 'Post what your work needs';
      pageSubtitle = 'Tools, materials or a helping hand for a job. People nearby send you quotes.';
    }
  }

  const handleSubmit = async (e?: { preventDefault: () => void }) => {
    e?.preventDefault();
    if (!isAuthenticated) {
      onToast('Your details are saved. Sign in or create an account to publish.', 'info');
      saveDraftAndSignIn();
      return;
    }

    if (!title.trim() || !description.trim() || !categoryId) {
      onToast('Title, category and description are required', 'error');
      return;
    }

    const chosenCat = categories.find(c => c.id === categoryId);
    const isOthers = chosenCat?.name?.trim().toLowerCase() === 'others';
    if (isOthers && !customCategory.trim()) {
      onToast('Please specify your category in the text field', 'error');
      return;
    }

    // Extract cover image as primary image_url if images are provided
    const imageList = images.split(',').map(s => s.trim()).filter(Boolean);
    const primaryImage = imageList[0] || '';

    setSubmitting(true);
    try {
      // A request goes to the copy of its category that the shops are in, so they are told about it
      // (an item for sale is not sent to shops, so it keeps the category picked)
      const sendCategoryId = isPreownedSale ? categoryId : await shopCategoryFor(categoryId, categories);
      await request('/requests', 'POST', {
        title: title.trim(),
        category_id: sendCategoryId,
        custom_category: customCategory.trim() || undefined,
        location_id: locationId || undefined,
        location: addressToSave(locationId, generalArea),
        private_address: privateAddress.trim() || undefined,
        share_address_agreed: shareAddressAgreed,
        budget: priceOrBudget ? Number(priceOrBudget) : undefined,
        request_type: requestType,
        availability_status: isPreownedSale ? availabilityStatus : 'AVAILABLE',
        condition: (isPreownedSale || isPreownedRequest) ? condition : undefined,
        image_url: primaryImage || undefined,
        images: images || undefined,
        description: description.trim(),
      });

      if (isPreownedSale) {
        onToast('Your used item is now live for buyers across LAUTECH & Ogbomoso!', 'success');
      } else if (isPreownedRequest) {
        onToast('Your request for a used item is published! Sellers in the area will reach out.', 'success');
      } else if (isProduct) {
        onToast('Your product request has been published. Sellers can now see it and send quotes.', 'success');
      } else {
        onToast('Your request has been published. Providers can now see it and send quotes.', 'success');
      }
      onSuccess();
    } catch (err: any) {
      onToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const relevantCategories = getCategoriesForType(
    categories,
    isProduct || isPreownedSale || isPreownedRequest ? 'PRODUCT' : 'SERVICE'
  );
  const chosenCategory = categories.find(c => c.id === categoryId);
  const isOthersCategory = chosenCategory?.name?.trim().toLowerCase() === 'others';
  const categoryLabel = isOthersCategory && customCategory.trim() ? customCategory.trim() : chosenCategory?.name;
  const previewImage = images.split(',').map(s => s.trim()).filter(Boolean)[0];
  const needsCondition = isPreownedSale || isPreownedRequest;
  const typeTag = isPreownedSale ? 'For sale' : isPreownedRequest ? 'Wanted · used' : isProduct ? 'Wanted · product' : 'Wanted · service';
  const priceText = priceOrBudget ? `₦${Number(priceOrBudget).toLocaleString('en-NG')}` : '';
  const statusText: Record<string, string> = { AVAILABLE: 'Available', RESERVED: 'Reserved', SOLD: 'Sold' };

  const step1Done = Boolean(title.trim() && categoryId && (!isOthersCategory || customCategory.trim()));
  const step2Done = Boolean(locationId) && (!isPreownedSale || Boolean(priceOrBudget));
  const step3Done = Boolean(description.trim());
  const doneCount = [step1Done, step2Done, step3Done].filter(Boolean).length;

  const suggestions = isPreownedSale
    ? ['Laptop', 'Android phone', 'Reading table', 'Gas cylinder', 'Textbooks', 'Mattress']
    : isPreownedRequest
    ? ['Used laptop', 'Small fridge', 'Reading table', 'Standing fan', 'Gas cylinder', 'Mattress']
    : isProduct
    ? ['Rechargeable fan', 'Power bank', 'Phone charger', 'Electric kettle', 'Textbook', 'Extension box']
    : ['Laundry pickup', 'Phone screen repair', 'Hair braiding', 'Tailor for an outfit', 'Generator repair', 'Plumber'];

  const tips = isPreownedSale
    ? ['How long I have used it: ', 'Any faults: ', 'Why I am selling: ', 'Pickup or delivery: ']
    : isPreownedRequest || isProduct
    ? ['Brand or model: ', 'Quantity: ', 'When I need it: ', 'Delivery: ']
    : ['What needs doing: ', 'When I need it: ', 'How urgent: ', 'Anything else: '];

  const amounts = isPreownedSale ? [5000, 10000, 20000, 50000] : [2000, 5000, 10000, 20000];

  const TYPES = [
    { kind: 'SERVICE', label: 'I need a service', sub: 'Repairs, laundry, hair…', icon: <Wrench size={18} />, page: 'Post What I Need', on: isService },
    { kind: 'PRODUCT', label: 'I want to buy', sub: 'A new product', icon: <ShoppingBag size={18} />, page: 'Post Product Request', on: isProduct },
    { kind: 'PREOWNED_REQUEST', label: 'I want a used item', sub: 'Second-hand', icon: <Search size={18} />, page: 'Post Pre-owned Request', on: isPreownedRequest },
    { kind: 'PREOWNED_SALE', label: "I'm selling", sub: 'Something I own', icon: <Tag size={18} />, page: 'Sell Pre-owned Item', on: isPreownedSale },
  ];

  /** First thing still missing, with the field to jump to. */
  const firstProblem = (): { field: string; msg: string } | null => {
    if (!title.trim()) return { field: 'title', msg: isPreownedSale ? 'Give your item a name.' : 'Tell us what you need in a few words.' };
    if (!categoryId) return { field: 'category', msg: 'Choose a category.' };
    if (isOthersCategory && !customCategory.trim()) return { field: 'category', msg: 'Type your category.' };
    if (!locationId) return { field: 'area', msg: 'Choose your area.' };
    if (isPreownedSale && !priceOrBudget) return { field: 'price', msg: 'Add your asking price.' };
    if (!description.trim()) return { field: 'desc', msg: isPreownedSale ? 'Describe your item.' : 'Add a short description.' };
    return null;
  };

  // Optional extras (photos, exact address, privacy) live behind one fold-out
  const [moreOpen, setMoreOpen] = useState(false);
  const isPreview = view === 'review';

  /** Show what is missing: scroll to it, put the cursor there, open the fold-out when it is inside */
  const showProblem = (p: { field: string; msg: string }) => {
    setProblem(p);
    setView(1);
    requestAnimationFrame(() => {
      const el = document.getElementById(`pw-field-${p.field}`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el?.querySelector<HTMLElement>('input, textarea, button')?.focus({ preventScroll: true });
    });
  };

  const openPreview = () => {
    const p = firstProblem();
    if (p) {
      showProblem(p);
      return;
    }
    setView('review');
  };

  const onFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    openPreview();
  };

  const fieldError = (field: string) =>
    problem?.field === field ? (
      <p className="pw-error" role="alert">
        <AlertCircle size={14} aria-hidden="true" /> {problem.msg}
      </p>
    ) : null;

  const addTip = (prefix: string) => {
    setDescription(d => (d.trim() ? `${d.replace(/\s+$/, '')}\n${prefix}` : prefix));
    requestAnimationFrame(() => {
      const ta = document.getElementById('pw-desc') as HTMLTextAreaElement | null;
      if (ta) {
        ta.focus();
        ta.setSelectionRange(ta.value.length, ta.value.length);
      }
    });
  };

  /** A tapped suggestion also picks the matching category, when one is obvious and none is chosen yet */
  const HINTS: [RegExp, RegExp][] = [
    [/laundry|wash/i, /laundry|cleaning/i],
    [/hair|braid|barb|nail|make ?up/i, /hair|beauty/i],
    [/tailor|outfit|sew|cloth/i, /tailor|fashion/i],
    [/plumb|tap|toilet|pipe/i, /plumb/i],
    [/generator|wiring|electric|socket|inverter/i, /electric/i],
    [/screen|repair|fix/i, /repair/i],
    [/phone|charger|power bank|laptop|fan|kettle|fridge|extension/i, /electronic|gadget|phone/i],
    [/textbook|book/i, /book/i],
    [/table|chair|mattress|furniture/i, /furniture|home/i],
    [/print|binding/i, /print/i],
    [/food|rice|cake/i, /food/i],
  ];
  const guessCategory = (text: string) => {
    for (const [want, catRe] of HINTS) {
      if (!want.test(text)) continue;
      const hit = relevantCategories.find(c => catRe.test(c.name));
      if (hit) return hit.id;
    }
    return '';
  };
  const pickSuggestion = (sg: string) => {
    setTitle(sg);
    if (!categoryId) {
      const id = guessCategory(sg);
      if (id) setCategoryId(id);
    }
  };

  const submitText = isPreownedSale ? 'Publish my item' : 'Post my request';
  const noun = isPreownedSale ? 'listing' : 'request';
  const imageList = images.split(',').map(s => s.trim()).filter(Boolean);
  const requiredCount = 3;

  const howSteps = isPreownedSale
    ? [
        ['You list it', 'Your item shows in Used items with your general area.'],
        ['Buyers reach out', 'Interested buyers chat with you in the app.'],
        ['Meet and sell', 'Meet in a public place and get paid.'],
      ]
    : [
        ['You post it', 'Providers around you see your request.'],
        ['They send quotes', 'Shops and artisans reply with prices.'],
        ['You choose', 'Compare, pick one and get it done.'],
      ];

  const previewCard = (label: string) => (
    <div className="fl-preview">
      <div className="fl-preview-label">
        <span className="fl-live" aria-hidden="true" />
        {label}
      </div>
      <div className="fl-preview-media">
        {previewImage ? <img src={previewImage} alt="" /> : isPreownedSale ? <Package size={44} /> : <Megaphone size={44} />}
      </div>
      <div className="fl-preview-body">
        <div className="fl-preview-tags">
          <span className="fl-preview-tag">{typeTag}</span>
          {categoryLabel && <span className="fl-preview-tag is-muted">{categoryLabel}</span>}
          {needsCondition && <span className="fl-preview-tag is-muted">{condition}</span>}
          {isPreownedSale && availabilityStatus !== 'AVAILABLE' && (
            <span className="fl-preview-tag is-muted">{statusText[availabilityStatus]}</span>
          )}
        </div>
        <h3 className={`fl-preview-title${title.trim() ? '' : ' is-empty'}`}>{title.trim() || 'Your title shows here'}</h3>
        <p className={`fl-preview-desc${description.trim() ? '' : ' is-empty'}`}>
          {description.trim() || 'Your description shows here, so people know exactly what you mean.'}
        </p>
        <div className="fl-preview-meta">
          <span>
            <MapPin size={14} aria-hidden="true" /> {locationId ? generalArea : 'Your area'}
          </span>
          <span>
            <Clock size={14} aria-hidden="true" /> Just now
          </span>
          {priceText && <span className="fl-preview-price">{isPreownedSale ? priceText : `Budget ${priceText}`}</span>}
        </div>
      </div>
    </div>
  );

  const howBox = (
    <div className="fl-how">
      <h3 className="fl-how-title">What happens next</h3>
      <ol>
        {howSteps.map(([t, d], i) => (
          <li key={t}>
            <b>{i + 1}</b>
            <span>
              <strong>{t}</strong>
              {d}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );

  const progress = (
    <div className="pw-progress" aria-label={`${doneCount} of ${requiredCount} parts done`}>
      {[step1Done, step2Done, step3Done].map((d, i) => (
        <span key={i} className={d ? 'is-done' : ''} />
      ))}
    </div>
  );

  const previewButtonLabel = (
    <>
      <Eye size={18} aria-hidden="true" /> Preview
    </>
  );

  const conditionChips = (
    <div className="pw-chips">
      {[
        'Used - Like New',
        'Used - Good Condition',
        'Fairly Used',
        'Any Working Condition',
        ...(isPreownedSale ? ['Brand New / Sealed', 'For Parts or Repair'] : []),
      ].map(c => (
        <button key={c} type="button" className={`pw-chip is-small${condition === c ? ' is-on' : ''}`} aria-pressed={condition === c} onClick={() => setCondition(c)}>
          {c}
        </button>
      ))}
      {isPreownedSale && /brand new/i.test(condition) && (
        <p className="pw-new-note" role="note">
          Brand-new items show with Products, not Used items. Selling new things often? Open a free shop so customers can find all of them in one place.
        </p>
      )}
    </div>
  );

  const photoField = isAuthenticated ? (
    <MultiImageUpload
      label={isPreownedSale ? 'Photos of your item (up to 5)' : 'Photos (optional)'}
      hint={isPreownedSale ? 'Take photos from different angles in good light.' : 'A sample, the broken item or a reference picture helps a lot.'}
      maxImages={5}
      value={images}
      onChange={setImages}
    />
  ) : (
    <div className="pw-signin-photos">
      <ImagePlus size={26} aria-hidden="true" />
      <p>
        <strong>Want to add photos?</strong>
        Sign in first. We'll keep everything you've typed.
      </p>
      <button type="button" className="fl-btn fl-btn-outline" onClick={saveDraftAndSignIn}>
        Sign in
      </button>
    </div>
  );

  // What the fold-out holds differs a little per type
  const moreBits = [
    !isPreownedSale && 'photos',
    isPreownedRequest && 'condition',
    isPreownedSale && 'availability',
    'exact address',
    'privacy',
  ].filter(Boolean) as string[];

  return (
    <section className="fl pw" aria-labelledby="fl-post-title">
      <header className="fl-head pw-head">
        <button type="button" className="fl-back" onClick={() => onNavigate('Home')}>
          <ArrowLeft size={16} /> Back to home
        </button>
        <h1 className="fl-head-title" id="fl-post-title">{pageHeading}</h1>
        <p className="fl-head-note">{pageSubtitle}</p>

        <div className="pw-types" role="group" aria-label="What would you like to do?">
          {TYPES.map(t => (
            <button
              key={t.kind}
              type="button"
              className={`pw-type${t.on ? ' is-on' : ''}`}
              aria-pressed={t.on}
              onClick={() => !t.on && onNavigate(t.page)}
            >
              <span className="pw-type-icon" aria-hidden="true">{t.icon}</span>
              <span>
                <strong>{t.label}</strong>
                <span>{t.sub}</span>
              </span>
            </button>
          ))}
        </div>

        {!isAuthenticated && (
          <p className="pw-guest-line">
            <Info size={16} aria-hidden="true" />
            <span>No account yet? Fill this in first. When you post, we'll ask you to sign in and keep everything.</span>
          </p>
        )}
      </header>

      <form className="fl-post pw-quick" onSubmit={onFormSubmit} noValidate>
        <div className="fl-steps">
          <div className="fl-step pw-card">
            {/* What */}
            <div className="pw-q" id="pw-field-title">
              <label className="pw-q-label" htmlFor="fl-post-title-input">
                <span className="pw-q-num">1</span>
                {isPreownedSale
                  ? 'What are you selling?'
                  : isPreownedRequest
                  ? 'What used item do you want?'
                  : isProduct
                  ? 'What do you want to buy?'
                  : 'What do you need done?'}
              </label>
              <div className={`fl-input pw-big${problem?.field === 'title' ? ' is-bad' : ''}`}>
                <Sparkles size={20} aria-hidden="true" />
                <input
                  id="fl-post-title-input"
                  maxLength={100}
                  placeholder={
                    isPreownedSale
                      ? 'e.g. HP laptop, Core i5, 8GB RAM'
                      : isPreownedRequest
                      ? 'e.g. Small fridge for my hostel room'
                      : isProduct
                      ? 'e.g. Rechargeable standing fan'
                      : 'e.g. Fix my generator at Peace Lodge'
                  }
                  value={title}
                  onChange={e => setTitle(e.target.value)}
                />
              </div>
              {fieldError('title')}
              <div className="pw-chips pw-scroll" aria-label="Popular">
                {suggestions.map(sg => (
                  <button key={sg} type="button" className={`pw-chip is-small${title === sg ? ' is-on' : ''}`} onClick={() => pickSuggestion(sg)}>
                    {sg}
                  </button>
                ))}
              </div>
            </div>

            {/* Category */}
            <div className="pw-q" id="pw-field-category">
              <span className="pw-q-label">
                <span className="pw-q-num">2</span>Category
              </span>
              {relevantCategories.length > 0 ? (
                <div className="pw-chips">
                  {relevantCategories.map(c => (
                    <button
                      key={c.id}
                      type="button"
                      className={`pw-chip${categoryId === c.id ? ' is-on' : ''}`}
                      aria-pressed={categoryId === c.id}
                      onClick={() => setCategoryId(c.id)}
                    >
                      {categoryId === c.id && <Check size={14} strokeWidth={3} />}
                      {c.name}
                    </button>
                  ))}
                </div>
              ) : (
                <p className="fl-hint">Loading categories…</p>
              )}
              {isOthersCategory && (
                <div className="fl-input" style={{ marginTop: 10 }}>
                  <Tag size={18} aria-hidden="true" />
                  <input placeholder="Type your category" aria-label="Your category" value={customCategory} onChange={e => setCustomCategory(e.target.value)} />
                </div>
              )}
              {fieldError('category')}
              {isPreownedSale && (
                <div className="pw-sub">
                  <span className="pw-sub-label">Condition</span>
                  {conditionChips}
                </div>
              )}
            </div>

            {/* Area and money */}
            <div className="pw-q pw-q-row">
              <div id="pw-field-area">
                <span className="pw-q-label">
                  <span className="pw-q-num">3</span>Your area
                </span>
                <div className="pw-chips">
                  {locations.map(loc => (
                    <button
                      key={loc.id}
                      type="button"
                      className={`pw-chip${locationId === loc.id ? ' is-on' : ''}`}
                      aria-pressed={locationId === loc.id}
                      title={loc.landmark || undefined}
                      onClick={() => {
                        setLocationId(loc.id);
                        setGeneralArea(loc.area);
                      }}
                    >
                      <MapPin size={13} aria-hidden="true" /> {loc.area}
                    </button>
                  ))}
                </div>
                {fieldError('area')}
              </div>

              <div id="pw-field-price">
                <span className="pw-q-label">
                  {isPreownedSale ? 'Asking price' : 'Budget'}
                  {!isPreownedSale && <span className="fl-label-note">Optional</span>}
                </span>
                <div className="pw-money">
                  <div className={`fl-input${problem?.field === 'price' ? ' is-bad' : ''}`}>
                    <span aria-hidden="true" style={{ fontWeight: 900, fontSize: 17 }}>₦</span>
                    <input
                      type="number"
                      min="0"
                      inputMode="numeric"
                      aria-label={isPreownedSale ? 'Asking price in naira' : 'Budget in naira'}
                      placeholder={isPreownedSale ? '45000' : '5000'}
                      value={priceOrBudget}
                      onChange={e => setPriceOrBudget(e.target.value)}
                    />
                  </div>
                  <div className="pw-chips">
                    {amounts.map(a => (
                      <button key={a} type="button" className={`pw-chip is-small${Number(priceOrBudget) === a ? ' is-on' : ''}`} onClick={() => setPriceOrBudget(String(a))}>
                        ₦{a.toLocaleString('en-NG')}
                      </button>
                    ))}
                  </div>
                </div>
                {fieldError('price')}
              </div>
            </div>

            {/* Details */}
            <div className="pw-q" id="pw-field-desc">
              <label className="pw-q-label" htmlFor="pw-desc">
                <span className="pw-q-num">4</span>
                {isPreownedSale ? 'Describe your item' : 'A few details'}
                <span className={`fl-counter${description.length > 1800 ? ' is-near' : ''}`}>{description.length}/2000</span>
              </label>
              <div className={`fl-input is-area pw-desc${problem?.field === 'desc' ? ' is-bad' : ''}`}>
                <textarea
                  id="pw-desc"
                  maxLength={2000}
                  rows={3}
                  placeholder={
                    isPreownedSale
                      ? 'How long you have used it, any faults, and pickup or delivery.'
                      : isPreownedRequest
                      ? 'Brand, model and when you need it.'
                      : isProduct
                      ? 'Quantity, brand, and whether you need delivery.'
                      : 'What needs doing and when.'
                  }
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                />
              </div>
              <ContactNotice text={`${title} ${description}`} who="customer" />
              {fieldError('desc')}
              <div className="pw-tips">
                {tips.map(t => (
                  <button key={t} type="button" className="pw-tip" onClick={() => addTip(t)}>
                    <Plus size={13} aria-hidden="true" /> {t.replace(/:\s*$/, '')}
                  </button>
                ))}
              </div>
              {isPreownedSale && <div className="pw-sub">{photoField}</div>}
            </div>

            {!isPreownedSale && <RequestMatches title={title} description={description} categoryId={categoryId || undefined} />}

            {/* Everything optional, out of the way */}
            <div className={`pw-more${moreOpen ? ' is-open' : ''}`}>
              <button type="button" className="pw-more-toggle" aria-expanded={moreOpen} onClick={() => setMoreOpen(o => !o)}>
                <span>
                  <strong>Add more</strong> <span className="fl-label-note">Optional</span>
                  <small>{moreBits.join(', ')}</small>
                </span>
                <Plus size={18} aria-hidden="true" className="pw-more-icon" />
              </button>
              {moreOpen && (
                <div className="pw-more-body">
                  {!isPreownedSale && photoField}

                  {isPreownedRequest && (
                    <div className="pw-sub">
                      <span className="pw-sub-label">Condition you will accept</span>
                      {conditionChips}
                    </div>
                  )}

                  {isPreownedSale && (
                    <div className="pw-sub">
                      <span className="pw-sub-label">Availability</span>
                      <div className="pw-chips">
                        {(['AVAILABLE', 'RESERVED', 'SOLD'] as AvailabilityStatus[]).map(s => (
                          <button key={s} type="button" className={`pw-chip is-small${availabilityStatus === s ? ' is-on' : ''}`} aria-pressed={availabilityStatus === s} onClick={() => setAvailabilityStatus(s)}>
                            {statusText[s]}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="pw-sub">
                    <label className="pw-sub-label" htmlFor="fl-post-address">
                      Hostel, lodge or street{' '}
                      <span className="fl-private">
                        <Lock size={12} aria-hidden="true" /> Private
                      </span>
                    </label>
                    <div className="fl-input">
                      <Home size={18} aria-hidden="true" />
                      <input id="fl-post-address" placeholder="e.g. Peace Lodge, behind Bovas" value={privateAddress} onChange={e => setPrivateAddress(e.target.value)} />
                    </div>
                  </div>

                  <label className="fl-toggle" htmlFor="privacyConsent">
                    <input type="checkbox" id="privacyConsent" checked={shareAddressAgreed} onChange={e => setShareAddressAgreed(e.target.checked)} />
                    <span className="fl-toggle-track" aria-hidden="true" />
                    <span className="fl-toggle-text">
                      <strong>Keep my details private</strong>
                      Show only {locationId ? generalArea : 'your general area'} in public. Share my exact address and contact only with a provider I choose.
                    </span>
                  </label>
                </div>
              )}
            </div>

            {isPreownedSale && (
              <div className="fl-notice pw-phone-note">
                <Phone size={18} />
                <div className="fl-notice-body">
                  <strong>Buyers will see your phone number</strong>
                  Signed-in buyers can also call you{user?.phone ? <> on <b>{user.phone}</b></> : null}. Most will chat with you in the app.
                  {isAuthenticated && !user?.phone && ' Your account has no phone number yet, so buyers may not be able to reach you.'}
                </div>
              </div>
            )}

            {/* Larger screens: the Preview button sits under the form too */}
            <button type="submit" className="fl-btn fl-btn-lime fl-btn-block pw-preview-btn">
              {previewButtonLabel}
            </button>
          </div>

          {/* Phones: Preview stays in reach at the bottom */}
          <div className="pw-mbar">
            <div className="pw-mbar-left">
              {progress}
              <span>{doneCount === requiredCount ? 'Ready to preview' : `${doneCount} of ${requiredCount} done`}</span>
            </div>
            <button type="submit" className="fl-btn fl-btn-lime">
              {previewButtonLabel}
            </button>
          </div>
        </div>

        <aside className="fl-aside" aria-label="Live preview">
          {previewCard('What people will see')}

          <div className="fl-submit-bar pw-submit">
            {progress}
            <button type="submit" className="fl-btn fl-btn-lime fl-btn-block">
              {previewButtonLabel}
            </button>
            <p className="fl-submit-note">
              {doneCount === requiredCount ? (
                <>
                  <Check size={14} aria-hidden="true" /> All set. Preview it, then post.
                </>
              ) : (
                `${doneCount} of ${requiredCount} parts done · Free to post`
              )}
            </p>
          </div>

          {howBox}
        </aside>
      </form>

      {isPreview && (
        <Pop
          icon={<Eye size={22} />}
          title={`Preview your ${noun}`}
          sub="This is how it will look. Check it, then post."
          width={520}
          onClose={() => setView(1)}
          footer={
            <>
              <button type="button" className="pp-btn pp-btn-quiet" onClick={() => setView(1)} disabled={submitting}>
                <Pencil size={16} aria-hidden="true" /> Edit
              </button>
              <button type="button" className="pp-btn pp-btn-main" onClick={() => handleSubmit()} disabled={submitting}>
                {submitting ? (
                  <>
                    <span className="pp-spinner" aria-hidden="true" /> Posting…
                  </>
                ) : !isAuthenticated ? (
                  <>
                    Sign in to {isPreownedSale ? 'publish' : 'post'} <ArrowRight size={18} aria-hidden="true" />
                  </>
                ) : (
                  <>
                    {submitText} <ArrowRight size={18} aria-hidden="true" />
                  </>
                )}
              </button>
            </>
          }
        >
          <div className="pw-pop">
            {previewCard('How it will look')}
            <dl className="pw-mini">
              <div>
                <dt>Area</dt>
                <dd>{generalArea}</dd>
              </div>
              <div>
                <dt>{isPreownedSale ? 'Asking price' : 'Budget'}</dt>
                <dd>{priceText || 'Not set, providers will suggest a price'}</dd>
              </div>
              {privateAddress.trim() && (
                <div>
                  <dt>Exact address</dt>
                  <dd>
                    {privateAddress.trim()} <span className="pw-sum-lock"><Lock size={12} aria-hidden="true" /> Private</span>
                  </dd>
                </div>
              )}
              <div>
                <dt>Photos</dt>
                <dd>{imageList.length ? `${imageList.length} added` : 'None'}</dd>
              </div>
              {isPreownedSale && (
                <div>
                  <dt>Buyers reach you on</dt>
                  <dd>{user?.phone || 'No phone number on your account'}</dd>
                </div>
              )}
            </dl>
          </div>
        </Pop>
      )}
    </section>
  );
};
