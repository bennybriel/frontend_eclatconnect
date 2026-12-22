import { tidyLocations } from '../utils/areas';
import { numberInTextProblem } from '../chat/offPlatform';
import { REMOTE_LINE, canWorkRemotely, serverHasRemoteField, setRemoteLine } from '../utils/remote';
import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Check,
  ClipboardList,
  Hammer,
  Home,
  Hourglass,
  Globe,
  Images,
  LayoutDashboard,
  MapPin,
  Megaphone,
  MessageCircle,
  Package,
  Phone,
  Plus,
  Store,
  Tag,
  Users,
  Wrench,
} from 'lucide-react';
import { request } from '../api/client';
import { createShopOnce } from '../api/createShop';
import { Category, Location, User } from '../types';
import { getCategoriesForType } from './CategorySelect';
import { MultiImageUpload } from './MultiImageUpload';
import { saveHomeArea } from '../utils/preferences';
import { ContactNotice } from './ContactNotice';

/* Onboarding for the two kinds of provider, right after sign-up (or the first time
   they open their dashboard without a profile). A vendor sets up a SHOP that sells
   products; an artisan sets up their TRADE and offers a skill. Each gets its own
   wording, questions, categories and prompts, and both end with their profile
   submitted for review, then their own dashboard.
   It sends exactly what the business form sends: POST /providers. */

type Role = 'VENDOR' | 'ARTISAN';
type WorkMode = '' | 'travel' | 'workshop' | 'both' | 'online';

interface ProviderOnboardingProps {
  user: User;
  role: Role;
  /** Categories and areas when the page already has them; fetched otherwise */
  categories?: Category[];
  locations?: Location[];
  /** Called once the profile is saved, so the app can reload the user's providers */
  onSubmitted?: () => void;
  /** Leave the onboarding: to a page (the dashboard by default) */
  onDone: (target?: string) => void;
  /** 'auth' sits in the sign-up card; 'page' fills the dashboard */
  variant?: 'auth' | 'page';
}

const DRAFT_KEY = 'eclat_provider_draft';

const phoneOk = (v: string) => {
  const d = v.replace(/\D/g, '');
  return /^0[789][01]\d{8}$/.test(d) || /^234[789][01]\d{8}$/.test(d);
};

// Everything that changes between a shop and a trade, in one place
const COPY = {
  VENDOR: {
    dash: 'vendor dashboard',
    icon: <Store size={30} />,
    hello: (n: string) => `Welcome, ${n}. Let's get your shop online.`,
    intro: 'Set up your shop profile in about 3 minutes. Students and residents can find you as soon as our team approves it.',
    path: [
      { icon: <Store size={18} />, t: 'Tell us about your shop', d: 'Name, what you sell, where you are' },
      { icon: <BadgeCheck size={18} />, t: 'We review it', d: 'Our team checks every shop before it goes live' },
      { icon: <Package size={18} />, t: 'Add your products', d: 'Photos and prices, from your dashboard' },
      { icon: <Users size={18} />, t: 'Customers reach you', d: 'Chats, calls and requests for what you sell' },
    ],
    start: 'Set up my shop',
    s1: { title: 'About your shop', sub: 'This is the name and type of shop customers will see.' },
    nameLabel: 'Shop name',
    namePh: 'e.g. Gadget Corner',
    catLabel: 'What do you mainly sell?',
    s2: { title: 'Where customers find you', sub: 'Your shop’s area and how customers can reach you.' },
    landmarkPh: 'e.g. Opposite the main gate, Under G',
    s3: { title: 'Tell customers about your shop', sub: 'A clear description and a photo of your shop get far more calls.' },
    descPh: 'What you sell, brands you stock, opening hours, delivery and warranty.',
    prompts: ['What I sell: ', 'Brands I stock: ', 'Opening hours: ', 'Delivery: ', 'Warranty: '],
    photoLabel: 'Photo of your shop front (optional)',
    photoHint: 'A clear photo of your shop or stall in daylight.',
    s4: { title: 'This is how customers will see your shop', sub: 'Check it, then send it to our team for review.' },
    submit: 'Submit my shop for review',
    doneTitle: 'Your shop is with our team',
    doneSub: 'We review every shop before it goes live. We will email you as soon as it is approved.',
    next: [
      { icon: <Package size={18} />, t: 'Get your product photos ready', d: 'You can add products the moment you are approved.' },
      { icon: <Megaphone size={18} />, t: 'See what people are asking for', d: 'Customer requests show what sells around campus.' },
      { icon: <Tag size={18} />, t: 'Sell a used item meanwhile', d: 'Used item listings do not need approval.' },
    ],
  },
  ARTISAN: {
    dash: 'artisan dashboard',
    icon: <Wrench size={30} />,
    hello: (n: string) => `Welcome, ${n}. Let's get your skills booked.`,
    intro: 'Set up your artisan profile in about 3 minutes. Customers can find and book you as soon as our team approves it.',
    path: [
      { icon: <Hammer size={18} />, t: 'Tell us about your trade', d: 'Your skill, where you work, how to reach you' },
      { icon: <BadgeCheck size={18} />, t: 'We review it', d: 'Our team checks every artisan before they go live' },
      { icon: <Images size={18} />, t: 'Add services and past work', d: 'Show what you do and what it costs' },
      { icon: <ClipboardList size={18} />, t: 'Get jobs', d: 'Reply to customer requests and receive calls' },
    ],
    start: 'Set up my artisan profile',
    s1: { title: 'About your trade', sub: 'Customers search by skill, so pick the one you are best at.' },
    nameLabel: 'Your name or work name',
    namePh: 'e.g. Tunde Electricals',
    catLabel: 'What is your main skill?',
    s2: { title: 'Where you work', sub: 'Your base area, how you work, and how customers can reach you.' },
    landmarkPh: 'e.g. Behind Bovas, Under G',
    s3: { title: 'Tell customers about your work', sub: 'Experience, what you charge and a photo of your work win jobs.' },
    descPh: 'Years of experience, the jobs you do, what you charge, when you are available.',
    prompts: ['Years of experience: ', 'Jobs I do: ', 'What I charge: ', 'Available: ', 'Tools and materials: '],
    photoLabel: 'A photo of your work (optional)',
    photoHint: 'A finished job you are proud of: a wiring panel, an outfit, a hairstyle.',
    s4: { title: 'This is how customers will see you', sub: 'Check it, then send it to our team for review.' },
    submit: 'Submit my profile for review',
    doneTitle: 'Your profile is with our team',
    doneSub: 'We review every artisan before they go live. We will email you as soon as you are approved.',
    next: [
      { icon: <Images size={18} />, t: 'Gather photos of your past work', d: 'Your portfolio opens the moment you are approved.' },
      { icon: <Megaphone size={18} />, t: 'Look at customer requests', d: 'See the jobs people around campus need done.' },
      { icon: <Wrench size={18} />, t: 'List your services and prices', d: 'From your dashboard, once approved.' },
    ],
  },
} as const;

const WORK_MODES: { id: Exclude<WorkMode, ''>; label: string; line: string; icon: React.ReactNode }[] = [
  { id: 'travel', label: 'I go to customers', line: 'Home service: I come to you', icon: <Home size={18} /> },
  { id: 'workshop', label: 'Customers come to me', line: 'Workshop: customers come to me', icon: <Store size={18} /> },
  { id: 'both', label: 'Both', line: 'Home service and workshop available', icon: <Check size={18} /> },
  // Remote work: web developers, designers, writers... the job is agreed and sent in the app
  { id: 'online', label: 'Online only', line: REMOTE_LINE, icon: <Globe size={18} /> },
];

export const ProviderOnboarding: React.FC<ProviderOnboardingProps> = ({
  user,
  role,
  categories: givenCategories,
  locations: givenLocations,
  onSubmitted,
  onDone,
  variant = 'auth',
}) => {
  const c = COPY[role];
  const first = (user.name || '').trim().split(/\s+/)[0] || 'there';

  const [step, setStep] = useState(0);
  const [categories, setCategories] = useState<Category[]>(givenCategories || []);
  const [locations, setLocations] = useState<Location[]>(givenLocations || []);

  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [customCategory, setCustomCategory] = useState('');
  const [locationId, setLocationId] = useState('');
  const [landmark, setLandmark] = useState('');
  const [phone, setPhone] = useState(user.phone || '');
  const [whatsapp, setWhatsapp] = useState('');
  const [sameWhatsapp, setSameWhatsapp] = useState(true);
  const [workMode, setWorkMode] = useState<WorkMode>('');
  // Also takes jobs online, on top of working in person (artisans and service businesses)
  const [alsoOnline, setAlsoOnline] = useState(false);
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [problem, setProblem] = useState<{ field: string; msg: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Categories and areas: use the page's when given, else load them
  useEffect(() => {
    if (!givenCategories?.length) request<Category[]>('/public/categories').then(d => setCategories(Array.isArray(d) ? d : [])).catch(() => {});
    if (!givenLocations?.length) request<Location[]>('/public/locations').then(d => setLocations(tidyLocations(d))).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (givenCategories?.length) setCategories(givenCategories);
  }, [givenCategories]);
  useEffect(() => {
    if (givenLocations?.length) setLocations(givenLocations);
  }, [givenLocations]);

  // Keep a draft on this device so nothing is lost if they close the page halfway
  useEffect(() => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (!raw) return;
      const d = JSON.parse(raw);
      if (d.userId !== user.id) return;
      setName(d.name || '');
      setCategoryId(d.categoryId || '');
      setCustomCategory(d.customCategory || '');
      setLocationId(d.locationId || '');
      setLandmark(d.landmark || '');
      if (d.phone) setPhone(d.phone);
      setWhatsapp(d.whatsapp || '');
      setSameWhatsapp(d.sameWhatsapp !== false);
      setWorkMode(d.workMode || '');
      setAlsoOnline(d.alsoOnline === true);
      setDescription(d.description || '');
      setImageUrl(d.imageUrl || '');
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    try {
      localStorage.setItem(
        DRAFT_KEY,
        JSON.stringify({ userId: user.id, name, categoryId, customCategory, locationId, landmark, phone, whatsapp, sameWhatsapp, workMode, alsoOnline, description, imageUrl })
      );
    } catch {}
  }, [user.id, name, categoryId, customCategory, locationId, landmark, phone, whatsapp, sameWhatsapp, workMode, alsoOnline, description, imageUrl]);

  useEffect(() => setProblem(null), [name, categoryId, customCategory, locationId, phone, whatsapp, workMode, description]);

  const cats = useMemo(() => getCategoriesForType(categories, role === 'VENDOR' ? 'BUSINESS' : 'ARTISAN'), [categories, role]);
  const areas = useMemo(() => {
    const seen = new Set<string>();
    return locations.filter(l => {
      const k = (l.area || '').trim().toLowerCase();
      if (!k || seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }, [locations]);
  const chosenCat = categories.find(x => x.id === categoryId);
  const isOthers = chosenCat?.name?.trim().toLowerCase() === 'others';
  const area = locations.find(l => l.id === locationId);
  const modeLine = workMode === 'online' ? '' : WORK_MODES.find(m => m.id === workMode)?.line || '';
  // Who may offer online work: every artisan, and businesses whose work can be sent (design, writing, tech)
  const onlineAllowed = canWorkRemotely({ type: role === 'VENDOR' ? 'BUSINESS' : 'PROFESSIONAL' }, isOthers ? customCategory : chosenCat?.name);
  const worksOnline = onlineAllowed && (workMode === 'online' || alsoOnline);

  const go = (n: number) => {
    setStep(n);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  /** Check one step before moving on; problems show next to the field */
  const check = (n: number): boolean => {
    if (n === 1) {
      if (name.trim().length < 2) return fail('name', role === 'VENDOR' ? 'Type your shop name.' : 'Type your name or work name.');
      if (!categoryId) return fail('category', role === 'VENDOR' ? 'Pick what you mainly sell.' : 'Pick your main skill.');
      if (isOthers && !customCategory.trim()) return fail('category', 'Type your category.');
    }
    if (n === 2) {
      if (!locationId) return fail('area', 'Choose your area.');
      if (role === 'ARTISAN' && !workMode) return fail('mode', 'Tell customers how you work.');
      if (!phoneOk(phone)) return fail('phone', 'Enter a Nigerian phone number, for example 0803 123 4567.');
      if (!sameWhatsapp && whatsapp && !phoneOk(whatsapp)) return fail('whatsapp', 'Check your WhatsApp number.');
    }
    if (n === 3) {
      if (description.trim().length < 30) return fail('desc', 'Write at least a couple of sentences (30 characters or more).');
      const bad = numberInTextProblem(name, description);
      if (bad) return fail('desc', bad);
    }
    return true;
  };
  const fail = (field: string, msg: string) => {
    setProblem({ field, msg });
    requestAnimationFrame(() => document.getElementById(`po-${field}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
    return false;
  };
  const next = (n: number) => {
    if (check(n)) go(n + 1);
  };

  const fullDescription = () => {
    const d = description.trim();
    const withMode = role === 'ARTISAN' && modeLine && !d.includes(modeLine) ? `${d}\n${modeLine}` : d;
    return setRemoteLine(withMode, worksOnline);
  };

  const submit = async () => {
    if (!check(1) || !check(2) || !check(3)) return;
    setSubmitting(true);
    try {
      const cleanPhone = phone.replace(/\s/g, '');
      const payload = {
        type: role === 'VENDOR' ? 'BUSINESS' : 'PROFESSIONAL',
        name: name.trim(),
        category_id: categoryId || undefined,
        custom_category: customCategory.trim() || undefined,
        location_id: locationId || undefined,
        location: area ? `${area.area}, Ogbomoso` : 'Ogbomoso',
        landmark: landmark.trim() || undefined,
        phone: cleanPhone,
        whatsapp: (sameWhatsapp ? cleanPhone : whatsapp.replace(/\s/g, '')) || cleanPhone,
        image_url: imageUrl.split(',')[0]?.trim() || undefined,
        description: fullDescription(),
        // The server's own setting, once it has one (until then the description line carries it)
        ...(serverHasRemoteField() ? { works_remotely: worksOnline } : {}),
      };
      // One account, one shop: if it already has one, update that instead of making a copy
      const res = await createShopOnce(payload);
      if (!res.created && res.id) await request(`/providers/${res.id}`, 'PUT', payload);
      if (area) saveHomeArea({ id: area.id, area: area.area });
      try {
        localStorage.removeItem(DRAFT_KEY);
      } catch {}
      onSubmitted?.();
      go(5);
    } catch (err: any) {
      setProblem({ field: 'submit', msg: err?.message || 'Something went wrong. Please try again.' });
    } finally {
      setSubmitting(false);
    }
  };

  const err = (field: string) =>
    problem?.field === field ? (
      <p className="fl-hint is-bad po-error" role="alert">
        <AlertCircle size={14} aria-hidden="true" /> {problem.msg}
      </p>
    ) : null;

  const addPrompt = (p: string) => {
    setDescription(d => (d.trim() ? `${d.replace(/\s+$/, '')}\n${p}` : p));
    requestAnimationFrame(() => {
      const ta = document.getElementById('po-desc-input') as HTMLTextAreaElement | null;
      if (ta) {
        ta.focus();
        ta.setSelectionRange(ta.value.length, ta.value.length);
      }
    });
  };

  const leaveLabel = variant === 'auth' ? `Skip for now, open my ${c.dash}` : 'Back to the marketplace';
  const leave = () => onDone(variant === 'auth' ? 'Vendor Workspace' : 'Home');

  const Progress = () =>
    step >= 1 && step <= 4 ? (
      <div className="po-progress" aria-label={`Step ${step} of 4`}>
        <div className="wf-dots">
          {[1, 2, 3, 4].map(i => (
            <span key={i} className={i === step ? 'is-on' : i < step ? 'is-done' : ''} />
          ))}
        </div>
        <em>Step {step} of 4</em>
      </div>
    ) : null;

  return (
    <div className={`po po-${role.toLowerCase()} po-${variant} fl-anim`} key={step}>
      {/* Top row: back + progress */}
      {step >= 1 && step <= 4 && (
        <div className="wf-top">
          <button type="button" className="fl-link wf-back" onClick={() => go(step - 1)}>
            <ArrowLeft size={15} aria-hidden="true" /> Back
          </button>
          <Progress />
          <span />
        </div>
      )}

      {/* 0. Welcome: what happens, as a path */}
      {step === 0 && (
        <>
          <span className="po-role">
            {role === 'VENDOR' ? <Store size={14} aria-hidden="true" /> : <Wrench size={14} aria-hidden="true" />}
            {role === 'VENDOR' ? 'Vendor account' : 'Artisan account'}
          </span>
          <span className="wf-icon po-icon" aria-hidden="true">
            {c.icon}
          </span>
          <h2 className="fl-title">{c.hello(first)}</h2>
          <p className="fl-sub">{c.intro}</p>
          <ol className="po-path">
            {c.path.map((p, i) => (
              <li key={p.t}>
                <span className="po-path-num" aria-hidden="true">
                  {i + 1}
                </span>
                <span className="po-path-icon" aria-hidden="true">
                  {p.icon}
                </span>
                <div>
                  <strong>{p.t}</strong>
                  <span>{p.d}</span>
                </div>
              </li>
            ))}
          </ol>
          <button type="button" className="fl-btn fl-btn-lime fl-btn-block" onClick={() => go(1)}>
            {c.start} <ArrowRight size={18} aria-hidden="true" />
          </button>
          <button type="button" className="fl-btn fl-btn-outline fl-btn-block" style={{ marginTop: 10 }} onClick={leave}>
            {leaveLabel}
          </button>
        </>
      )}

      {/* 1. Name and category */}
      {step === 1 && (
        <>
          <h2 className="fl-title">{c.s1.title}</h2>
          <p className="fl-sub">{c.s1.sub}</p>

          <div className="fl-field" id="po-name">
            <label className="fl-label" htmlFor="po-name-input">
              {c.nameLabel}
            </label>
            <div className={`fl-input${problem?.field === 'name' ? ' is-bad' : ''}`}>
              {role === 'VENDOR' ? <Store size={18} aria-hidden="true" /> : <Wrench size={18} aria-hidden="true" />}
              <input id="po-name-input" maxLength={80} placeholder={c.namePh} value={name} onChange={e => setName(e.target.value)} autoComplete="organization" />
            </div>
            {err('name')}
          </div>

          <div className="fl-field" id="po-category">
            <span className="fl-label">{c.catLabel}</span>
            {cats.length ? (
              <div className="po-chips" role="radiogroup" aria-label={c.catLabel}>
                {cats.map(cat => (
                  <button
                    key={cat.id}
                    type="button"
                    role="radio"
                    aria-checked={categoryId === cat.id}
                    className={`po-chip${categoryId === cat.id ? ' is-on' : ''}`}
                    onClick={() => setCategoryId(cat.id)}
                  >
                    {categoryId === cat.id && <Check size={14} strokeWidth={3} aria-hidden="true" />} {cat.name}
                  </button>
                ))}
              </div>
            ) : (
              <p className="fl-hint">Loading categories…</p>
            )}
            {isOthers && (
              <div className="fl-input" style={{ marginTop: 10 }}>
                <Tag size={18} aria-hidden="true" />
                <input placeholder={role === 'VENDOR' ? 'What do you sell?' : 'What is your skill?'} aria-label="Your category" value={customCategory} onChange={e => setCustomCategory(e.target.value)} />
              </div>
            )}
            {err('category')}
          </div>

          <button type="button" className="fl-btn fl-btn-lime fl-btn-block" onClick={() => next(1)}>
            Continue <ArrowRight size={18} aria-hidden="true" />
          </button>
        </>
      )}

      {/* 2. Area, how they work, contact */}
      {step === 2 && (
        <>
          <h2 className="fl-title">{c.s2.title}</h2>
          <p className="fl-sub">{c.s2.sub}</p>

          <div className="fl-field" id="po-area">
            <span className="fl-label">{role === 'VENDOR' ? 'Where is your shop?' : 'Where are you based?'}</span>
            {areas.length ? (
              <div className="wf-areas" role="radiogroup" aria-label="Area">
                {areas.map(loc => (
                  <button
                    key={loc.id}
                    type="button"
                    role="radio"
                    aria-checked={locationId === loc.id}
                    className={`wf-area${locationId === loc.id ? ' is-on' : ''}`}
                    onClick={() => setLocationId(loc.id)}
                  >
                    <strong>{loc.area}</strong>
                    {loc.landmark && <span>{loc.landmark}</span>}
                    {locationId === loc.id && <Check size={15} strokeWidth={3} className="wf-tick" aria-hidden="true" />}
                  </button>
                ))}
              </div>
            ) : (
              <p className="fl-hint">Loading areas…</p>
            )}
            {err('area')}
          </div>

          <div className="fl-field">
            <label className="fl-label" htmlFor="po-landmark">
              Landmark <span className="fl-label-note">Optional</span>
            </label>
            <div className="fl-input">
              <MapPin size={18} aria-hidden="true" />
              <input id="po-landmark" maxLength={120} placeholder={c.landmarkPh} value={landmark} onChange={e => setLandmark(e.target.value)} />
            </div>
          </div>

          {role === 'ARTISAN' && (
            <div className="fl-field" id="po-mode">
              <span className="fl-label">How do you work?</span>
              <div className="po-modes" role="radiogroup" aria-label="How do you work?">
                {WORK_MODES.map(m => (
                  <button
                    key={m.id}
                    type="button"
                    role="radio"
                    aria-checked={workMode === m.id}
                    className={`po-mode${workMode === m.id ? ' is-on' : ''}`}
                    onClick={() => setWorkMode(m.id)}
                  >
                    <span aria-hidden="true">{m.icon}</span>
                    {m.label}
                  </button>
                ))}
              </div>
              <p className="fl-hint">We add this to your profile so customers know what to expect.</p>
              {err('mode')}
            </div>
          )}

          {onlineAllowed && workMode !== 'online' && (
            <label className="fl-toggle po-toggle" htmlFor="po-online">
              <input type="checkbox" id="po-online" checked={alsoOnline} onChange={e => setAlsoOnline(e.target.checked)} />
              <span className="fl-toggle-track" aria-hidden="true" />
              <span className="fl-toggle-text">
                <strong>I also take jobs online</strong>
                For work you can do and send without meeting, like design, writing or tech. Clients anywhere can find you under Remote work.
              </span>
            </label>
          )}

          <div className="fl-field" id="po-phone">
            <label className="fl-label" htmlFor="po-phone-input">
              Phone number customers can call
            </label>
            <div className={`fl-input${problem?.field === 'phone' ? ' is-bad' : ''}`}>
              <Phone size={18} aria-hidden="true" />
              <input id="po-phone-input" type="tel" inputMode="tel" autoComplete="tel" placeholder="0803 123 4567" value={phone} onChange={e => setPhone(e.target.value)} />
            </div>
            {err('phone')}
          </div>

          <label className="fl-toggle po-toggle" htmlFor="po-same-wa">
            <input type="checkbox" id="po-same-wa" checked={sameWhatsapp} onChange={e => setSameWhatsapp(e.target.checked)} />
            <span className="fl-toggle-track" aria-hidden="true" />
            <span className="fl-toggle-text">
              <strong>My WhatsApp is the same number</strong>
              We send WhatsApp alerts here when customers message you in the app.
            </span>
          </label>

          {!sameWhatsapp && (
            <div className="fl-field" id="po-whatsapp">
              <label className="fl-label" htmlFor="po-wa-input">
                WhatsApp number
              </label>
              <div className={`fl-input${problem?.field === 'whatsapp' ? ' is-bad' : ''}`}>
                <MessageCircle size={18} aria-hidden="true" />
                <input id="po-wa-input" type="tel" inputMode="tel" placeholder="0803 123 4567" value={whatsapp} onChange={e => setWhatsapp(e.target.value)} />
              </div>
              {err('whatsapp')}
            </div>
          )}

          <button type="button" className="fl-btn fl-btn-lime fl-btn-block" onClick={() => next(2)}>
            Continue <ArrowRight size={18} aria-hidden="true" />
          </button>
        </>
      )}

      {/* 3. Description and photo */}
      {step === 3 && (
        <>
          <h2 className="fl-title">{c.s3.title}</h2>
          <p className="fl-sub">{c.s3.sub}</p>

          <div className="fl-field" id="po-desc">
            <label className="fl-label" htmlFor="po-desc-input">
              Description <span className="fl-counter">{description.length}/1000</span>
            </label>
            <div className={`fl-input is-area${problem?.field === 'desc' ? ' is-bad' : ''}`}>
              <textarea id="po-desc-input" maxLength={1000} placeholder={c.descPh} value={description} onChange={e => setDescription(e.target.value)} />
            </div>
            <ContactNotice text={`${name} ${description}`} />
            {err('desc')}
            <div className="po-prompts" aria-label="Add to your description">
              <span>Not sure what to write? Add:</span>
              {c.prompts.map(p => (
                <button key={p} type="button" className="po-prompt" onClick={() => addPrompt(p)}>
                  <Plus size={13} aria-hidden="true" /> {p.replace(/:\s*$/, '')}
                </button>
              ))}
            </div>
          </div>

          <MultiImageUpload label={c.photoLabel} hint={c.photoHint} maxImages={1} value={imageUrl} onChange={setImageUrl} />

          <button type="button" className="fl-btn fl-btn-lime fl-btn-block" onClick={() => next(3)}>
            Preview my profile <ArrowRight size={18} aria-hidden="true" />
          </button>
        </>
      )}

      {/* 4. Preview and submit */}
      {step === 4 && (
        <>
          <h2 className="fl-title">{c.s4.title}</h2>
          <p className="fl-sub">{c.s4.sub}</p>

          <article className="po-preview">
            <div className="po-preview-media">
              {imageUrl ? <img src={imageUrl.split(',')[0]} alt="" /> : role === 'VENDOR' ? <Store size={40} aria-hidden="true" /> : <Wrench size={40} aria-hidden="true" />}
              <span className="po-preview-badge">
                <Hourglass size={12} aria-hidden="true" /> Under review after you submit
              </span>
            </div>
            <div className="po-preview-body">
              <span className="po-preview-type">{role === 'VENDOR' ? 'Shop' : 'Artisan'}</span>
              <h3>{name.trim()}</h3>
              <p className="po-preview-meta">
                <span>
                  <Tag size={13} aria-hidden="true" /> {isOthers && customCategory ? customCategory : chosenCat?.name}
                </span>
                <span>
                  <MapPin size={13} aria-hidden="true" /> {area?.area}
                  {landmark.trim() ? ` · ${landmark.trim()}` : ''}
                </span>
              </p>
              <p className="po-preview-desc">{fullDescription()}</p>
              <div className="po-preview-contact">
                <span>
                  <Phone size={14} aria-hidden="true" /> Call
                </span>
                <span className="is-wa">
                  <MessageCircle size={14} aria-hidden="true" /> Chat now
                </span>
              </div>
            </div>
          </article>

          <div className="po-edit-row">
            <button type="button" className="fl-link" onClick={() => go(1)}>
              Edit name and {role === 'VENDOR' ? 'category' : 'skill'}
            </button>
            <button type="button" className="fl-link" onClick={() => go(2)}>
              Edit area and phone
            </button>
            <button type="button" className="fl-link" onClick={() => go(3)}>
              Edit description
            </button>
          </div>

          {err('submit')}

          <button type="button" className="fl-btn fl-btn-lime fl-btn-block" onClick={submit} disabled={submitting}>
            {submitting ? (
              <>
                <span className="fl-spinner" aria-hidden="true" /> Submitting…
              </>
            ) : (
              <>
                {c.submit} <ArrowRight size={18} aria-hidden="true" />
              </>
            )}
          </button>
          <p className="fl-legal">Free to join. You can change any of this later from your dashboard.</p>
        </>
      )}

      {/* 5. Submitted */}
      {step === 5 && (
        <>
          <span className="wf-icon po-icon is-done" aria-hidden="true">
            <Hourglass size={30} />
          </span>
          <h2 className="fl-title">{c.doneTitle}</h2>
          <p className="fl-sub">{c.doneSub}</p>
          <p className="po-next-title">While you wait</p>
          <ul className="po-path is-next">
            {c.next.map(n => (
              <li key={n.t}>
                <span className="po-path-icon" aria-hidden="true">
                  {n.icon}
                </span>
                <div>
                  <strong>{n.t}</strong>
                  <span>{n.d}</span>
                </div>
              </li>
            ))}
          </ul>
          <button type="button" className="fl-btn fl-btn-lime fl-btn-block" onClick={() => onDone('Vendor Workspace')}>
            <LayoutDashboard size={18} aria-hidden="true" /> Open my {c.dash}
          </button>
        </>
      )}
    </div>
  );
};
