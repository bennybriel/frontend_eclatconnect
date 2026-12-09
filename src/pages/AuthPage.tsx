import React, { useEffect, useRef, useState } from 'react';
import { AUTH_TAB_KEY, activateAccount, cleanActivationCode } from '../utils/activation';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  ClipboardList,
  Hammer,
  Check,
  Eye,
  Gift,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  MailCheck,
  MailOpen,
  MessageSquareQuote,
  Phone,
  ShieldCheck,
  ShoppingBag,
  Store,
  Tag,
  User as UserIcon,
  Wrench,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { request } from '../api/client';
import { Category, RoleName, User } from '../types';
import { EclatLogo } from '../components/EclatLogo';
import { WelcomeFlow } from '../components/WelcomeFlow';
import { getCategoriesForType } from '../components/CategorySelect';
import { PROFILE_DEADLINE_DAYS } from '../utils/providerProgress';
import { cleanCode, clearReferral, readReferral } from '../ambassador/referral';
import { savePendingShop } from '../utils/pendingShop';
import { SIGNUP_ROLE_KEY } from '../utils/access';
import { EMAIL_RE, emailProblem, suggestEmail } from '../utils/emailCheck';
import '../styles/flows.css';
import '../styles/auth.css';

interface AuthPageProps {
  /** Signed in. `target` = the page to open next (from the welcome flow), else the app decides */
  onSuccess: (user?: User, target?: string) => void;
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
}

const MIN_PASSWORD = 10;

/** Plain-language choices; each maps to an existing account role. */
const CHOICES: { id: RoleName; icon: React.ReactNode; title: string; desc: string; tag?: string; badge: string; promise: string; cta: string }[] = [
  {
    id: 'CUSTOMER',
    icon: <ShoppingBag size={22} />,
    title: 'I want to buy or hire',
    desc: 'Find shops, products and artisans, and post what you need.',
    tag: 'Most people',
    badge: 'Customer',
    promise: 'Start browsing and posting right after this step.',
    cta: 'Create my account',
  },
  {
    id: 'VENDOR',
    icon: <Store size={22} />,
    title: 'I sell products',
    desc: 'Run a shop or store? Get a business page customers can find.',
    badge: 'Vendor · shop or store',
    promise: 'Set up your account, then add your shop and products.',
    cta: 'Register my business',
  },
  {
    id: 'ARTISAN',
    icon: <Wrench size={22} />,
    title: 'I offer a skill or trade',
    desc: 'Tailor, electrician, stylist, repairs, laundry and more.',
    badge: 'Artisan · skill or trade',
    promise: 'Set up your account, then show your work and get requests.',
    cta: 'Register my skill',
  },
];

const LAST_EMAIL_KEY = 'eclat_last_email';
const readLastEmail = (): string => {
  try {
    return localStorage.getItem(LAST_EMAIL_KEY) || '';
  } catch {
    return '';
  }
};
/** Words the backend uses when sign-in is refused because the email was never confirmed */
/**
 * The red line under an email box: what is wrong with the address, or "Did you mean ...?" for a
 * mistyped provider, with buttons to take the fix or keep what was typed.
 */
const EmailHint: React.FC<{ value: string; show: boolean; onUse: (v: string) => void; kept?: boolean; onKeep?: () => void; id: string }> = ({ value, show, onUse, kept, onKeep, id }) => {
  const problem = value.trim() ? emailProblem(value) : '';
  const fix = suggestEmail(value);
  if (show && problem) return <p className="fl-hint is-bad" id={id} role="alert">{problem}</p>;
  if (fix && !kept)
    return (
      <p className="fl-hint is-bad" id={id} role="status">
        Check your email. Did you mean <b>{fix}</b>?{' '}
        <button type="button" className="fl-link" onClick={() => onUse(fix)}>Use it</button>
        {onKeep && (
          <>
            {' '}·{' '}
            <button type="button" className="fl-link" onClick={onKeep}>Mine is correct</button>
          </>
        )}
      </p>
    );
  return null;
};
/** True when the email box should be outlined in red */
const emailLooksBad = (value: string, show: boolean, kept?: boolean) =>
  Boolean(value.trim() && ((show && emailProblem(value)) || (suggestEmail(value) && !kept)));
const NOT_CONFIRMED_RE = /activat|confirm|verif|not enabled|inactive/i;
/** Nigerian mobile numbers: 080..., 070..., 090..., 081..., 091... or the same with 234 / +234 */
const phoneOk = (v: string) => {
  const d = v.replace(/\D/g, '');
  return /^0[789][01]\d{8}$/.test(d) || /^234[789][01]\d{8}$/.test(d);
};
/** 08012345678 -> 0801 234 5678 (display only; the number is stored without spaces) */
const formatPhone = (v: string) => {
  if (!/^0\d*$/.test(v)) return v;
  const a = v.slice(0, 4), b = v.slice(4, 7), c = v.slice(7, 11);
  return [a, b, c].filter(Boolean).join(' ');
};
/** A shortcut to the visitor's inbox, for the common email providers */
const inboxFor = (mail: string): { label: string; href: string } | null => {
  const domain = mail.split('@')[1]?.toLowerCase() || '';
  if (domain === 'gmail.com' || domain === 'googlemail.com') return { label: 'Open Gmail', href: 'https://mail.google.com/mail/u/0/#inbox' };
  if (domain.startsWith('yahoo.')) return { label: 'Open Yahoo Mail', href: 'https://mail.yahoo.com' };
  if (/^(outlook|hotmail|live)\./.test(domain)) return { label: 'Open Outlook', href: 'https://outlook.live.com/mail/' };
  return null;
};

/** 0 = empty, 1 = too short, 2 = okay, 3 = good, 4 = strong */
function strengthOf(pw: string): number {
  if (!pw) return 0;
  if (pw.length < MIN_PASSWORD) return 1;
  let score = 2;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw) && /\d/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw) || pw.length >= 16) score++;
  return Math.min(score, 4);
}

const STRENGTH_TEXT = ['', 'Too short', 'Okay', 'Good', 'Strong'];

/** A password box with a show or hide button. */
const PasswordInput: React.FC<{
  id: string;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  autoComplete: string;
  minLength?: number;
}> = ({ id, value, onChange, placeholder, autoComplete, minLength }) => {
  const [show, setShow] = useState(false);
  const [caps, setCaps] = useState(false);
  const checkCaps = (e: React.KeyboardEvent<HTMLInputElement>) => setCaps(Boolean(e.getModifierState?.('CapsLock')));
  return (
    <>
    <div className="fl-input">
      <Lock size={18} aria-hidden="true" />
      <input
        id={id}
        type={show ? 'text' : 'password'}
        required
        minLength={minLength}
        autoComplete={autoComplete}
        placeholder={placeholder}
        value={value}
        onChange={e => onChange(e.target.value)}
        onKeyDown={checkCaps}
        onKeyUp={checkCaps}
        onBlur={() => setCaps(false)}
      />
      <button
        type="button"
        className="fl-eye"
        onClick={() => setShow(s => !s)}
        aria-label={show ? 'Hide password' : 'Show password'}
        aria-pressed={show}
      >
        {show ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
    </div>
    {caps && (
      <p className="fl-hint is-warn" role="status">
        <AlertTriangle size={14} aria-hidden="true" /> Caps Lock is on
      </p>
    )}
    </>
  );
};

const Strength: React.FC<{ value: string }> = ({ value }) => {
  const level = strengthOf(value);
  if (!level) {
    return <p className="fl-hint">At least {MIN_PASSWORD} characters. Mix letters, numbers and symbols.</p>;
  }
  return (
    <>
      <div className="fl-strength" data-level={level} aria-hidden="true">
        <span />
        <span />
        <span />
        <span />
      </div>
      <p className={`fl-hint${level >= 3 ? ' is-good' : ''}`} aria-live="polite">
        {level >= 3 && <Check size={14} />}
        {STRENGTH_TEXT[level]}
        {level === 1 && ` · ${MIN_PASSWORD - value.length} more character${MIN_PASSWORD - value.length === 1 ? '' : 's'}`}
      </p>
    </>
  );
};

export const AuthPage: React.FC<AuthPageProps> = ({ onSuccess, onToast }) => {
  const { login, register } = useAuth();
  const [tab, setTab] = useState<'login' | 'register' | 'recover' | 'activate' | 'fixemail'>(() => {
    // A failed confirmation link sends people here to type the code instead
    try {
      if (sessionStorage.getItem(AUTH_TAB_KEY) === 'activate') return 'activate';
    } catch {
      // private browsing
    }
    return 'login';
  });

  // Form states
  const [email, setEmail] = useState(readLastEmail);
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState<RoleName>('CUSTOMER');
  // Vendors and artisans: shop or work name and category, asked at sign-up
  const [businessName, setBusinessName] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [customCategory, setCustomCategory] = useState('');
  const [categories, setCategories] = useState<Category[]>([]);
  // Ambassador referral: from a /join?ref= link, or typed in
  const [referralCode, setReferralCode] = useState(readReferral);

  // Recovery states
  const [recoverEmail, setRecoverEmail] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [tokenReceived, setTokenReceived] = useState(false);
  const [newPassword, setNewPassword] = useState('');

  // Fix a mistyped email (unconfirmed accounts): phone and password from sign-up, then the right email
  const [fixPhone, setFixPhone] = useState('');
  const [fixPassword, setFixPassword] = useState('');
  const [fixEmail, setFixEmail] = useState('');
  const [fixNotFound, setFixNotFound] = useState(false);

  // Activation states
  const [activationTokenInput, setActivationTokenInput] = useState('');
  const [registeredVendorInfo, setRegisteredVendorInfo] = useState<{
    email: string;
    roleName?: string;
  } | null>(null);

  const [loading, setLoading] = useState(false);
  const [registerStep, setRegisterStep] = useState<'role' | 'details'>('role');
  // New customers get a short welcome flow before going anywhere
  const [welcomeUser, setWelcomeUser] = useState<User | null>(null);
  // Shown inside the form as well as in the toast, so the message stays next to the fields
  const [formError, setFormError] = useState('');
  const [touched, setTouched] = useState<{ email?: boolean; phone?: boolean; login?: boolean; recover?: boolean; fix?: boolean }>({});
  // An address the person says is right even though it looks like a slip ("mail.com" users)
  const [keptEmail, setKeptEmail] = useState('');
  const isKept = (v: string) => keptEmail !== '' && keptEmail === v.trim().toLowerCase();
  /** Stops a form with a bad email: says what is wrong under the box and puts the cursor there */
  const emailBlocks = (value: string, fieldId: string, key: 'email' | 'login' | 'recover' | 'fix', askAboutSlips: boolean) => {
    const problem = emailProblem(value);
    const fix = askAboutSlips && !isKept(value) ? suggestEmail(value) : null;
    if (!problem && !fix) return false;
    setTouched(t => ({ ...t, [key]: true }));
    setFormError(problem || `Check your email. Did you mean ${fix}?`);
    document.getElementById(fieldId)?.focus();
    return true;
  };
  // After a vendor or artisan registers: a full "check your email" screen
  const [checkEmail, setCheckEmail] = useState(false);

  // Move focus to the first field whenever the view changes, so keyboard users land in the form.
  const formRef = useRef<HTMLDivElement>(null);
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    setFormError('');
    const field = formRef.current?.querySelector<HTMLInputElement>('input:not([disabled])');
    field?.focus({ preventScroll: true });
  }, [tab, registerStep]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (emailBlocks(email, 'fl-login-email', 'login', false)) return;
    setLoading(true);
    try {
      setFormError('');
      const u = await login(email.trim(), password);
      try {
        localStorage.setItem(LAST_EMAIL_KEY, email.trim());
      } catch {
        // private browsing: nothing to remember
      }
      onToast(`Welcome back, ${u.name}!`, 'success');
      onSuccess(u);
    } catch (err: any) {
      onToast(err.message, 'error');
      setFormError(err.message || 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (emailBlocks(email, 'fl-reg-email', 'email', true)) return;
    if (isProviderRole) {
      if (businessName.trim().length < 2) {
        setFormError(role === 'ARTISAN' ? 'Type your name or work name.' : 'Type your shop name.');
        document.getElementById('fl-reg-business')?.focus();
        return;
      }
      if (isOthersCategory && !customCategory.trim()) {
        setFormError(role === 'ARTISAN' ? 'Type your skill.' : 'Type what you sell.');
        return;
      }
    }
    if (isProviderRole && !phoneOk(phone)) {
      setFormError('Add your phone number, e.g. 0801 234 5678. If your email is ever mistyped, it is how you get your account back.');
      setTouched(t => ({ ...t, phone: true }));
      document.getElementById('fl-reg-phone')?.focus();
      return;
    }
    if (password.length < 10) {
      onToast('Password must be at least 10 characters long', 'error');
      setFormError('Your password needs at least 10 characters.');
      return;
    }

    setLoading(true);
    try {
      const res = await register({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim() || undefined,
        password,
        role,
        ...(cleanCode(referralCode) ? { referral_code: cleanCode(referralCode) } : {}),
        ...(isProviderRole
          ? {
              business_name: businessName.trim(),
              category_id: categoryId || undefined,
              custom_category: isOthersCategory ? customCategory.trim() : undefined,
            }
          : {}),
      });

      clearReferral();

      // Keep the shop details on this device: the dashboard creates the shop from them on first
      // open, so the vendor goes straight in without setup steps
      if (isProviderRole) {
        savePendingShop({
          email: email.trim(),
          role: role === 'ARTISAN' ? 'ARTISAN' : 'VENDOR',
          name: businessName.trim(),
          category_id: categoryId || undefined,
          custom_category: isOthersCategory ? customCategory.trim() : undefined,
          phone: phone.trim() || undefined,
        });
      }

      // Vendors and artisans go straight into their dashboard once signed in
      if (isProviderRole && localStorage.getItem('token') && !res.activation_required) {
        onToast(`Welcome, ${res.user.name.split(' ')[0]}. ${businessName.trim()} is set up.`, 'success');
        onSuccess(res.user, 'Vendor Workspace');
        return;
      }

      if (res.activation_required) {
        setRegisteredVendorInfo({
          email: res.user.email,
          roleName: res.user.role || role,
        });
        setTab('login');
        setCheckEmail(true);
        onToast(`${role === 'ARTISAN' ? 'Artisan' : 'Vendor'} account created. Check your email and confirm it, then sign in.`, 'success');
      } else {
        onToast('Your account has been created.', 'success');
        setWelcomeUser(res.user);
        window.scrollTo({ top: 0 });
      }
    } catch (err: any) {
      onToast(err.message, 'error');
      setFormError(err.message || 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleActivateToken = async (e?: React.FormEvent, customToken?: string) => {
    if (e) e.preventDefault();
    const tokenToUse = cleanActivationCode(customToken || activationTokenInput);
    if (!tokenToUse) {
      onToast('Please enter your activation code', 'error');
      return;
    }

    setLoading(true);
    try {
      const res = await activateAccount(tokenToUse);
      onToast(res.message || 'Your email is confirmed. You can sign in now.', 'success');
      setTab('login');
      setRegisteredVendorInfo(null);
      setActivationTokenInput('');
    } catch (err: any) {
      onToast(err.message, 'error');
      setFormError(err.message || 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleRecover = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!tokenReceived && emailBlocks(recoverEmail, 'fl-rec-email', 'recover', false)) return;
    setLoading(true);
    try {
      if (!tokenReceived) {
        const res = await request<{ message: string }>('/auth/recover', 'POST', {
          email: recoverEmail.trim(),
        });
        onToast(res.message || 'Verification token sent to your registered email!', 'info');
        setTokenReceived(true);
        setResetToken(''); // Must be entered from the registered email inbox
      } else {
        if (!resetToken.trim()) {
          onToast('Please enter the verification token / OTP sent to your registered email', 'error');
          setFormError('Enter the code from your email.');
          return;
        }
        if (newPassword.length < 10) {
          onToast('New password must be at least 10 characters long', 'error');
          setFormError('Your new password needs at least 10 characters.');
          return;
        }
        await request('/auth/reset-password', 'POST', {
          token: resetToken.trim(),
          new_password: newPassword,
        });
        onToast('Password reset successfully! Please sign in with your new password.', 'success');
        setTab('login');
        setTokenReceived(false);
        setResetToken('');
        setNewPassword('');
      }
    } catch (err: any) {
      onToast(err.message, 'error');
      setFormError(err.message || 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // What each refusal from POST /auth/correct-email means, in plain words (see docs/EMAIL-CORRECTION-BACKEND.md)
  const fixEmailError = (err: any): string | null => {
    const code = String(err?.data?.code || '').toUpperCase();
    const status = err?.status;
    if (code === 'PHONE_NOT_FOUND') return null; // shown as its own panel with "Create a new account"
    if (code === 'WRONG_PASSWORD' || status === 401)
      return "That phone number and password don't match. Use the password you chose when you signed up.";
    if (code === 'ALREADY_ACTIVE')
      return 'This account is already confirmed, so its email cannot be changed here. Sign in, or reset your password.';
    if (code === 'EMAIL_TAKEN' || status === 409)
      return 'That email already belongs to another account. Sign in with it, or use a different email.';
    if (code === 'TOO_MANY_ATTEMPTS' || status === 429) return 'Too many tries. Please wait an hour, then try again.';
    if (status === 404 || status === 405 || status === 501)
      return "Fixing your email here isn't available yet. Email support@eclatconnect.com with your phone number and the correct email, and we'll fix it for you.";
    return err?.message || 'Something went wrong. Please try again.';
  };

  const handleFixEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setFixNotFound(false);
    const newEmail = fixEmail.trim();
    if (!phoneOk(fixPhone)) {
      setFormError('Type the phone number you used when you signed up, e.g. 0801 234 5678.');
      document.getElementById('fl-fix-phone')?.focus();
      return;
    }
    if (!fixPassword) {
      setFormError('Type the password you chose when you signed up.');
      document.getElementById('fl-fix-password')?.focus();
      return;
    }
    if (emailBlocks(newEmail, 'fl-fix-email', 'fix', true)) return;
    setLoading(true);
    try {
      const res = await request<{ message?: string; email?: string; role?: string }>('/auth/correct-email', 'POST', {
        phone: fixPhone.replace(/\D/g, ''),
        password: fixPassword,
        new_email: newEmail,
      });
      const sentTo = res?.email || newEmail;
      setRegisteredVendorInfo({ email: sentTo, roleName: res?.role || registeredVendorInfo?.roleName });
      setEmail(sentTo);
      setFixPassword('');
      setFixEmail('');
      setTab('login');
      setCheckEmail(true);
      onToast(`Email corrected. We sent a new confirmation link to ${sentTo}.`, 'success');
    } catch (err: any) {
      const msg = fixEmailError(err);
      if (msg === null) setFixNotFound(true);
      else setFormError(msg);
    } finally {
      setLoading(false);
    }
  };

  const openFixEmail = () => {
    if (!fixPhone && phone) setFixPhone(phone);
    setFixNotFound(false);
    setTab('fixemail');
  };

  const isProviderRole = role === 'VENDOR' || role === 'ARTISAN';
  const roleLabel = (r?: string) => (r === 'ARTISAN' ? 'Artisan' : 'Vendor');

  // From a sign-up link (/join, /sign-up or one with a referral code): open the sign-up form
  useEffect(() => {
    if (/^\/(join|sign-?up)\/?$/.test(window.location.pathname) || readReferral()) setTab('register');
  }, []);

  // Coming from "Become a provider": open the sign-up form for that role straight away
  useEffect(() => {
    try {
      const picked = sessionStorage.getItem(SIGNUP_ROLE_KEY);
      if (picked === 'VENDOR' || picked === 'ARTISAN') {
        sessionStorage.removeItem(SIGNUP_ROLE_KEY);
        setRole(picked);
        setRegisterStep('details');
        setTab('register');
      }
    } catch {
      // private browsing: the form opens on Sign in as usual
    }
  }, []);

  // A confirmation link that failed: open "Activate with a code". Runs after the effects
  // above so it wins over a stored referral or sign-up role.
  const fromFailedLink = useRef(tab === 'activate');
  useEffect(() => {
    if (!fromFailedLink.current) return;
    setTab('activate');
    try {
      sessionStorage.removeItem(AUTH_TAB_KEY);
    } catch {
      // private browsing
    }
  }, []);

  // Categories for the shop or skill chips, loaded once a provider role is picked
  useEffect(() => {
    if (!isProviderRole || categories.length) return;
    request<Category[]>('/public/categories')
      .then(d => setCategories(Array.isArray(d) ? d : []))
      .catch(() => {});
  }, [isProviderRole, categories.length]);
  // A category picked for one role does not carry over to the other
  useEffect(() => {
    setCategoryId('');
    setCustomCategory('');
  }, [role]);
  const roleCats = isProviderRole ? getCategoriesForType(categories, role === 'VENDOR' ? 'BUSINESS' : 'ARTISAN') : [];
  const isOthersCategory = (categories.find(c => c.id === categoryId)?.name || '').trim().toLowerCase() === 'others';
  const chosen = CHOICES.find(c => c.id === role) || CHOICES[0];

  const goRecover = () => {
    if (!recoverEmail && email) setRecoverEmail(email.trim());
    setTab('recover');
  };

  const openRegister = () => {
    setRegisterStep('role');
    setTab('register');
  };

  const pickRole = (r: RoleName) => {
    setRole(r);
    setRegisterStep('details');
  };

  const sceneRole = welcomeUser?.role || (tab === 'register' && registerStep === 'details' ? role : 'CUSTOMER');

  const scene =
    sceneRole === 'VENDOR' && (tab === 'register' || welcomeUser)
      ? {
          kicker: 'For shops',
          head: (
            <>
              Your shop,
              <br />
              <span className="fl-script">online.</span>
            </>
          ),
          lede: 'Reach students and residents around LAUTECH and Ogbomoso who are looking for exactly what you sell.',
        }
      : sceneRole === 'ARTISAN' && (tab === 'register' || welcomeUser)
      ? {
          kicker: 'For artisans',
          head: (
            <>
              Your skills,
              <br />
              <span className="fl-script">booked.</span>
            </>
          ),
          lede: 'People around LAUTECH and Ogbomoso post the jobs they need done. Reply with your price and get hired.',
        }
      : tab === 'register'
      ? {
          kicker: 'Join free',
          head: (
            <>
              Your campus,
              <br />
              <span className="fl-script">connected.</span>
            </>
          ),
          lede: 'Find trusted shops and artisans around LAUTECH and Ogbomoso, or bring your own business online.',
        }
      : tab === 'login'
      ? {
          kicker: 'Welcome back',
          head: (
            <>
              Good to see
              <br />
              you <span className="fl-script">again!</span>
            </>
          ),
          lede: 'Pick up where you left off: your requests, saved listings and replies from providers.',
        }
      : {
          kicker: 'Account help',
          head: (
            <>
              We've got
              <br />
              <span className="fl-script">you.</span>
            </>
          ),
          lede:
            tab === 'fixemail'
              ? 'Typed your email wrong? Your phone number and password prove the account is yours.'
              : 'Only someone with access to your email inbox can make changes to your account.',
        };

  const floats =
    sceneRole === 'VENDOR'
      ? [
          { icon: <MessageSquareQuote size={16} />, title: 'New request near you', text: 'Phone charger · Adenike' },
          { icon: <BadgeCheck size={16} />, title: 'Shop approved', text: 'Gadget Corner · Under G' },
          { icon: <Store size={16} />, title: '12 people viewed your shop', text: 'This week' },
        ]
      : sceneRole === 'ARTISAN'
      ? [
          { icon: <ClipboardList size={16} />, title: 'New job request', text: 'Generator repair · Under G' },
          { icon: <BadgeCheck size={16} />, title: 'Verified artisan', text: 'Electrician · 4.8 rating' },
          { icon: <Hammer size={16} />, title: 'Booked for Saturday', text: 'Wiring · Takie' },
        ]
      : [
          { icon: <MessageSquareQuote size={16} />, title: '3 quotes received', text: 'Laundry pickup · Under G' },
          { icon: <BadgeCheck size={16} />, title: 'Verified artisan', text: 'Electrician · 4.8 rating' },
          { icon: <Store size={16} />, title: 'New shop nearby', text: 'Gadgets · Adenike' },
        ];

  return (
    <section className="fl au" aria-label="Your account">
      <div className="au-stage">
        {/* The background: the student, the brand circles and live marketplace moments */}
        <div className="au-scene">
          <span className="au-rings" aria-hidden="true" />
          <picture className="au-photo" aria-hidden="true">
            <source media="(max-width: 900px)" type="image/webp" srcSet="/hero-student-360.webp" />
            <source type="image/webp" srcSet="/hero-student-560.webp" />
            <img src="/hero-student.png?v=20261123b" alt="" width={635} height={682} decoding="async" />
          </picture>

          <div className="au-copy">
            <EclatLogo light size={36} />
            <span className="fl-brand-kicker">{scene.kicker}</span>
            <h1 className="au-headline">{scene.head}</h1>
            <p className="au-lede">{scene.lede}</p>
          </div>

          {floats.map((f, i) => (
            <div key={f.title} className={`au-float au-float-${i + 1}${i === 0 ? ' is-lime' : ''}`} aria-hidden="true">
              <span className="au-float-icon">{f.icon}</span>
              <div>
                <strong>{f.title}</strong>
                <span>{f.text}</span>
              </div>
            </div>
          ))}

          <p className="au-trust">
            <ShieldCheck size={15} aria-hidden="true" /> Made for LAUTECH and Ogbomoso
          </p>
        </div>

        {/* The form */}
        <div className="au-card">
          <div className="au-card-inner" ref={formRef}>
            {welcomeUser && <WelcomeFlow user={welcomeUser} onDone={target => onSuccess(welcomeUser, target)} />}

            {!welcomeUser && (tab === 'login' || tab === 'register') && (
              <div className="fl-tabs" role="tablist" aria-label="Sign in or create an account">
                <span className={`fl-tabs-pill${tab === 'register' ? ' is-right' : ''}`} aria-hidden="true" />
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === 'login'}
                  className={`fl-tab${tab === 'login' ? ' is-on' : ''}`}
                  onClick={() => setTab('login')}
                >
                  Sign in
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === 'register'}
                  className={`fl-tab${tab === 'register' ? ' is-on' : ''}`}
                  onClick={openRegister}
                >
                  Create account
                </button>
              </div>
            )}

            {!welcomeUser && (tab === 'recover' || tab === 'activate' || tab === 'fixemail') && (
              <button type="button" className="fl-back" style={{ color: 'var(--brand-royal)' }} onClick={() => setTab('login')}>
                <ArrowLeft size={16} /> Back to sign in
              </button>
            )}

            {/* After registering as a vendor or artisan */}
            {!welcomeUser && tab === 'login' && checkEmail && registeredVendorInfo && (() => {
              const inbox = inboxFor(registeredVendorInfo.email);
              return (
                <div className="fl-anim au-check" key="check-email" role="status">
                  <span className="au-check-icon" aria-hidden="true">
                    <MailOpen size={34} />
                  </span>
                  <h2 className="fl-title">Check your email</h2>
                  <p className="fl-sub">
                    We sent a confirmation link to <b>{registeredVendorInfo.email}</b>. Your{' '}
                    {roleLabel(registeredVendorInfo.roleName).toLowerCase()} account is ready once you open it.
                  </p>
                  {suggestEmail(registeredVendorInfo.email) && (
                    <div className="fl-notice is-amber" role="alert">
                      <AlertTriangle size={20} />
                      <div className="fl-notice-body">
                        <strong>Is that email right?</strong>
                        Did you mean <b>{suggestEmail(registeredVendorInfo.email)}</b>? If so, fix it now, or the email will not reach you.
                      </div>
                    </div>
                  )}
                  <p className="au-wrong-email">
                    Typed the wrong email?{' '}
                    <button type="button" className="fl-link" onClick={openFixEmail}>
                      Fix your email
                    </button>
                  </p>
                  <ol className="au-check-steps">
                    <li><b>1</b> Open the email from ECLAT CONNECT</li>
                    <li><b>2</b> <span>Tap the button in the email to <strong>confirm it</strong></span></li>
                    <li><b>3</b> Come back here and sign in</li>
                  </ol>
                  {inbox && (
                    <a className="fl-btn fl-btn-lime fl-btn-block au-check-inbox" href={inbox.href} target="_blank" rel="noopener noreferrer">
                      {inbox.label} <ArrowRight size={18} />
                    </a>
                  )}
                  <button type="button" className={`fl-btn ${inbox ? 'fl-btn-outline' : 'fl-btn-lime'} fl-btn-block`} onClick={() => setCheckEmail(false)}>
                    I've confirmed it, sign in
                  </button>
                  <p className="fl-legal">
                    Can't find it? Check your spam folder, or{' '}
                    <button type="button" className="fl-link" onClick={() => setTab('activate')}>
                      enter your activation code
                    </button>
                  </p>
                </div>
              );
            })()}

            {/* 1. Sign in */}
            {!welcomeUser && tab === 'login' && !(checkEmail && registeredVendorInfo) && (
              <form onSubmit={handleLogin} className="fl-anim" key="login">
                <h2 className="fl-title">Sign in</h2>
                <p className="fl-sub">Use the email and password for your ECLAT CONNECT account.</p>

                {registeredVendorInfo && (
                  <div className="fl-notice is-good" role="status">
                    <MailCheck size={20} />
                    <div className="fl-notice-body">
                      <strong>Check your email to confirm it</strong>
                      We sent a link to <b>{registeredVendorInfo.email}</b>. Open it, tap the button to confirm, then sign in
                      here as a {roleLabel(registeredVendorInfo.roleName).toLowerCase()}.{' '}
                      <button type="button" className="fl-link" onClick={() => setTab('activate')}>
                        I have an activation code
                      </button>
                      {' · '}
                      <button type="button" className="fl-link" onClick={openFixEmail}>
                        Wrong email? Fix it
                      </button>
                    </div>
                  </div>
                )}

                <div className="fl-field">
                  <label className="fl-label" htmlFor="fl-login-email">Email address</label>
                  <div className={`fl-input${emailLooksBad(email, !!touched.login, true) ? ' is-bad' : ''}`}>
                    <Mail size={18} aria-hidden="true" />
                    <input
                      id="fl-login-email"
                      type="email"
                      required
                      autoComplete="email"
                      inputMode="email"
                      placeholder="yourname@gmail.com"
                      value={email}
                      onChange={e => setEmail(e.target.value)}
                      onBlur={() => setTouched(t => ({ ...t, login: true }))}
                    />
                  </div>
                  <EmailHint id="fl-login-email-hint" value={email} show={!!touched.login} onUse={setEmail} />
                </div>

                <div className="fl-field">
                  <label className="fl-label" htmlFor="fl-login-password">
                    Password
                    <button type="button" className="fl-link" onClick={goRecover}>
                      Forgot password?
                    </button>
                  </label>
                  <PasswordInput
                    id="fl-login-password"
                    value={password}
                    onChange={setPassword}
                    placeholder="Your password"
                    autoComplete="current-password"
                  />
                </div>

                {formError && (
                  <p className="au-error" role="alert">
                    <AlertCircle size={16} aria-hidden="true" /> {formError}
                  </p>
                )}
                {formError && NOT_CONFIRMED_RE.test(formError) && (
                  <div className="fl-notice is-amber">
                    <MailCheck size={20} />
                    <div className="fl-notice-body">
                      <strong>Never got the confirmation email?</strong>
                      Check your spam folder. If you typed your email wrong when signing up, you can fix it with your phone number.{' '}
                      <button type="button" className="fl-link" onClick={openFixEmail}>
                        Fix your email
                      </button>
                    </div>
                  </div>
                )}

                <button type="submit" className="fl-btn fl-btn-lime fl-btn-block" style={{ marginTop: 6 }} disabled={loading}>
                  {loading ? (
                    <>
                      <span className="fl-spinner" aria-hidden="true" /> Signing you in…
                    </>
                  ) : (
                    <>
                      Sign in <ArrowRight size={18} />
                    </>
                  )}
                </button>

                <div className="au-or">New to ECLAT CONNECT?</div>
                <button type="button" className="fl-btn fl-btn-outline fl-btn-block" onClick={openRegister}>
                  Create a free account
                </button>

                <p className="au-wrong-email">
                  Signed up but never got the confirmation email?{' '}
                  <button type="button" className="fl-link" onClick={openFixEmail}>
                    Fix your email
                  </button>
                </p>

                <p className="au-secure">
                  <Lock size={13} aria-hidden="true" /> Your details are private and never shown publicly.
                </p>
              </form>
            )}

            {/* 2a. Create account: what brings you here */}
            {!welcomeUser && tab === 'register' && registerStep === 'role' && (
              <div className="fl-anim" key="register-role">
                <div className="au-steps" aria-label="Step 1 of 2">
                  <span className="is-on" /><span />
                  <em>Step 1 of 2</em>
                </div>
                <h2 className="fl-title">What brings you here?</h2>
                <p className="fl-sub">Pick one to get started. It only takes a minute.</p>
                <div className="au-choices" role="list">
                  {CHOICES.map((c, i) => (
                    <button
                      key={c.id}
                      type="button"
                      role="listitem"
                      className="au-choice"
                      style={{ '--fl-i': i } as React.CSSProperties}
                      onClick={() => pickRole(c.id)}
                    >
                      <span className="au-choice-icon" aria-hidden="true">{c.icon}</span>
                      <span>
                        <span className="au-choice-title">
                          {c.title}
                          {c.tag && <span className="au-choice-tag">{c.tag}</span>}
                        </span>
                        <span className="au-choice-desc">{c.desc}</span>
                      </span>
                      <span className="au-choice-arrow" aria-hidden="true">
                        <ArrowRight size={16} />
                      </span>
                    </button>
                  ))}
                </div>
                <p className="fl-legal">
                  Already have an account?{' '}
                  <button type="button" className="fl-link" onClick={() => setTab('login')}>
                    Sign in
                  </button>
                </p>
              </div>
            )}

            {/* 2b. Create account: your details */}
            {!welcomeUser && tab === 'register' && registerStep === 'details' && (
              <form onSubmit={handleRegister} className="fl-anim" key="register-details">
                <div className="au-steps" aria-label="Step 2 of 2">
                  <span className="is-done" /><span className="is-on" />
                  <em>Step 2 of 2</em>
                </div>
                <div className="au-joining">
                  <span className="au-joining-icon" aria-hidden="true">{chosen.icon}</span>
                  <span className="au-joining-text">
                    Joining as
                    <strong>{chosen.badge}</strong>
                  </span>
                  <button type="button" className="au-change" onClick={() => setRegisterStep('role')}>
                    Change
                  </button>
                </div>

                <h2 className="fl-title">Create your account</h2>
                <p className="fl-sub">{chosen.promise}</p>

                <div className="au-row-2">
                  <div className="fl-field">
                    <label className="fl-label" htmlFor="fl-reg-name">Full name</label>
                    <div className="fl-input">
                      <UserIcon size={18} aria-hidden="true" />
                      <input
                        id="fl-reg-name"
                        required
                        autoComplete="name"
                        placeholder="Olamiji Gabriel"
                        value={name}
                        onChange={e => setName(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="fl-field">
                    <label className="fl-label" htmlFor="fl-reg-phone">
                      Phone <span className="fl-label-note">{isProviderRole ? 'Required' : 'Optional'}</span>
                    </label>
                    <div className={`fl-input${touched.phone && phone && !phoneOk(phone) ? ' is-bad' : ''}`}>
                      <Phone size={18} aria-hidden="true" />
                      <input
                        id="fl-reg-phone"
                        type="tel"
                        required={isProviderRole}
                        autoComplete="tel"
                        inputMode="tel"
                        placeholder="0801 234 5678"
                        value={formatPhone(phone)}
                        onChange={e => setPhone(e.target.value.replace(/\s/g, ''))}
                        onBlur={() => setTouched(t => ({ ...t, phone: true }))}
                        aria-describedby="fl-reg-phone-hint"
                      />
                    </div>
                    {touched.phone && phone && !phoneOk(phone) ? (
                      <p className="fl-hint is-bad" id="fl-reg-phone-hint">Use a Nigerian number, e.g. 0801 234 5678</p>
                    ) : touched.phone && phone ? (
                      <p className="fl-hint is-good" id="fl-reg-phone-hint"><Check size={14} aria-hidden="true" /> Looks good</p>
                    ) : isProviderRole ? (
                      <p className="fl-hint" id="fl-reg-phone-hint">If you ever mistype your email, this gets your account back.</p>
                    ) : null}
                  </div>
                </div>

                {isProviderRole && (
                  <>
                    <div className="fl-field">
                      <label className="fl-label" htmlFor="fl-reg-business">
                        {role === 'ARTISAN' ? 'Your name or work name' : 'Shop name'}
                      </label>
                      <div className="fl-input">
                        {role === 'ARTISAN' ? <Wrench size={18} aria-hidden="true" /> : <Store size={18} aria-hidden="true" />}
                        <input
                          id="fl-reg-business"
                          maxLength={80}
                          autoComplete="organization"
                          placeholder={role === 'ARTISAN' ? 'e.g. Tunde Electricals' : 'e.g. Gadget Corner'}
                          value={businessName}
                          onChange={e => setBusinessName(e.target.value)}
                        />
                      </div>
                    </div>

                    <div className="fl-field" id="fl-reg-category">
                      <span className="fl-label">
                        {role === 'ARTISAN' ? 'Your main skill' : 'What do you mainly sell?'} <span className="fl-label-note">Optional</span>
                      </span>
                      {roleCats.length ? (
                        <div className="po-chips" role="radiogroup" aria-label={role === 'ARTISAN' ? 'Your main skill' : 'What you mainly sell'}>
                          {roleCats.map(cat => (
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
                      {isOthersCategory && (
                        <div className="fl-input" style={{ marginTop: 10 }}>
                          <Tag size={18} aria-hidden="true" />
                          <input
                            placeholder={role === 'ARTISAN' ? 'What is your skill?' : 'What do you sell?'}
                            aria-label={role === 'ARTISAN' ? 'Your skill' : 'What you sell'}
                            value={customCategory}
                            onChange={e => setCustomCategory(e.target.value)}
                          />
                        </div>
                      )}
                    </div>
                  </>
                )}

                <div className="fl-field">
                  <label className="fl-label" htmlFor="fl-reg-email">Email address</label>
                  <div className={`fl-input${emailLooksBad(email, !!touched.email, isKept(email)) ? ' is-bad' : ''}`}>
                    <Mail size={18} aria-hidden="true" />
                    <input
                      id="fl-reg-email"
                      type="email"
                      required
                      autoComplete="email"
                      inputMode="email"
                      placeholder="yourname@gmail.com"
                      value={email}
                      onChange={e => setEmail(e.target.value)}
                      onBlur={() => setTouched(t => ({ ...t, email: true }))}
                    />
                  </div>
                  <EmailHint
                    id="fl-reg-email-hint"
                    value={email}
                    show={!!touched.email}
                    onUse={setEmail}
                    kept={isKept(email)}
                    onKeep={() => setKeptEmail(email.trim().toLowerCase())}
                  />
                </div>

                <div className="fl-field">
                  <label className="fl-label" htmlFor="fl-reg-password">Password</label>
                  <PasswordInput
                    id="fl-reg-password"
                    value={password}
                    onChange={setPassword}
                    placeholder="Create a password"
                    autoComplete="new-password"
                    minLength={MIN_PASSWORD}
                  />
                  <Strength value={password} />
                </div>

                <div className="fl-field">
                  <label className="fl-label" htmlFor="fl-reg-ref">
                    Referral code <span className="fl-label-note">Optional</span>
                  </label>
                  <div className={`fl-input${emailLooksBad(recoverEmail, !!touched.recover, true) ? ' is-bad' : ''}`}>
                    <Gift size={18} aria-hidden="true" />
                    <input
                      id="fl-reg-ref"
                      maxLength={16}
                      autoComplete="off"
                      autoCapitalize="characters"
                      placeholder="e.g. TOLU24"
                      value={referralCode}
                      onChange={e => setReferralCode(cleanCode(e.target.value))}
                    />
                  </div>
                  {referralCode && <p className="fl-hint">Invited by an ECLAT CONNECT ambassador. This cannot be changed later.</p>}
                </div>

                {formError && (
                  <p className="au-error" role="alert">
                    <AlertCircle size={16} aria-hidden="true" /> {formError}
                  </p>
                )}

                <button type="submit" className="fl-btn fl-btn-lime fl-btn-block" style={{ marginTop: 4 }} disabled={loading}>
                  {loading ? (
                    <>
                      <span className="fl-spinner" aria-hidden="true" /> Creating your account…
                    </>
                  ) : (
                    <>
                      {chosen.cta} <ArrowRight size={18} />
                    </>
                  )}
                </button>

                {isProviderRole && (
                  <p className="au-deadline-note">
                    <AlertCircle size={15} aria-hidden="true" />
                    <span>
                      You go straight to your {role === 'ARTISAN' ? 'artisan' : 'vendor'} dashboard. Finish your profile within{' '}
                      {PROFILE_DEADLINE_DAYS} days so our team can review it. Accounts still incomplete after {PROFILE_DEADLINE_DAYS} days
                      are suspended until you contact support to reactivate them.
                    </span>
                  </p>
                )}

                <p className="fl-legal">
                  {isProviderRole && <>We'll email you a link to confirm your email. </>}
                  By continuing you agree to our{' '}
                  <a href="/terms-of-service" target="_blank" rel="noopener">Terms</a> and{' '}
                  <a href="/privacy-policy" target="_blank" rel="noopener">Privacy Policy</a>.
                </p>
              </form>
            )}

            {/* 3. Reset password */}
            {!welcomeUser && tab === 'recover' && (
              <form onSubmit={handleRecover} className="fl-anim" key="recover">
                <h2 className="fl-title">Reset your password</h2>
                <p className="fl-sub">
                  {tokenReceived
                    ? 'Enter the code from your email and choose a new password.'
                    : "Enter the email on your account and we'll send you a code."}
                </p>

                <div className="fl-steps-mini" aria-hidden="true">
                  <span className="is-on">
                    <b>{tokenReceived ? <Check size={14} strokeWidth={3} /> : '1'}</b> Get a code
                  </span>
                  <i />
                  <span className={tokenReceived ? 'is-on' : ''}>
                    <b>2</b> New password
                  </span>
                </div>

                {tokenReceived && (
                  <div className="fl-notice is-good" role="status">
                    <MailCheck size={20} />
                    <div className="fl-notice-body">
                      <strong>Code sent</strong>
                      We sent a reset code to <b>{recoverEmail}</b>. Check your inbox and spam folder.
                    </div>
                  </div>
                )}

                <div className="fl-field">
                  <label className="fl-label" htmlFor="fl-rec-email">Email on your account</label>
                  <div className={`fl-input${tokenReceived ? ' is-disabled' : ''}`}>
                    <Mail size={18} aria-hidden="true" />
                    <input
                      id="fl-rec-email"
                      type="email"
                      required
                      disabled={tokenReceived}
                      autoComplete="email"
                      inputMode="email"
                      placeholder="yourname@gmail.com"
                      value={recoverEmail}
                      onChange={e => setRecoverEmail(e.target.value)}
                      onBlur={() => setTouched(t => ({ ...t, recover: true }))}
                    />
                  </div>
                  {!tokenReceived && <EmailHint id="fl-rec-email-hint" value={recoverEmail} show={!!touched.recover} onUse={setRecoverEmail} />}
                </div>

                {tokenReceived && (
                  <>
                    <div className="fl-field">
                      <label className="fl-label" htmlFor="fl-rec-code">Reset code</label>
                      <div className="fl-input fl-code">
                        <KeyRound size={18} aria-hidden="true" />
                        <input
                          id="fl-rec-code"
                          required
                          autoComplete="one-time-code"
                          inputMode="numeric"
                          placeholder="••••••"
                          value={resetToken}
                          onChange={e => setResetToken(e.target.value.trim())}
                        />
                      </div>
                    </div>

                    <div className="fl-field">
                      <label className="fl-label" htmlFor="fl-rec-password">New password</label>
                      <PasswordInput
                        id="fl-rec-password"
                        value={newPassword}
                        onChange={setNewPassword}
                        placeholder={`At least ${MIN_PASSWORD} characters`}
                        autoComplete="new-password"
                        minLength={MIN_PASSWORD}
                      />
                      <Strength value={newPassword} />
                    </div>

                    <div className="fl-row" style={{ marginTop: -4 }}>
                      <button
                        type="button"
                        className="fl-link"
                        onClick={() => {
                          setTokenReceived(false);
                          setResetToken('');
                        }}
                      >
                        Change email or send a new code
                      </button>
                    </div>
                  </>
                )}

                {formError && (
                  <p className="au-error" role="alert">
                    <AlertCircle size={16} aria-hidden="true" /> {formError}
                  </p>
                )}

                <button type="submit" className="fl-btn fl-btn-lime fl-btn-block" disabled={loading}>
                  {loading ? (
                    <>
                      <span className="fl-spinner" aria-hidden="true" /> Please wait…
                    </>
                  ) : tokenReceived ? (
                    <>
                      Save new password <ArrowRight size={18} />
                    </>
                  ) : (
                    <>
                      Send me a code <ArrowRight size={18} />
                    </>
                  )}
                </button>
              </form>
            )}

            {/* 5. Fix a mistyped email: only for accounts that were never confirmed */}
            {!welcomeUser && tab === 'fixemail' && (
              <form onSubmit={handleFixEmail} className="fl-anim" key="fixemail" noValidate>
                <h2 className="fl-title">Fix your email</h2>
                <p className="fl-sub">
                  Typed your email wrong when you signed up? Confirm it's you with the phone number and password you used,
                  then enter the right email. We'll send a new confirmation link there.
                </p>

                {fixNotFound && (
                  <div className="fl-notice is-amber" role="alert">
                    <AlertTriangle size={20} />
                    <div className="fl-notice-body">
                      <strong>No account with that phone number</strong>
                      Check the number you typed. If you never finished signing up, create a new account.
                      <div className="fl-notice-action">
                        <button type="button" className="fl-btn fl-btn-outline" onClick={openRegister}>
                          Create a new account
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                <div className="fl-field">
                  <label className="fl-label" htmlFor="fl-fix-phone">Phone number you signed up with</label>
                  <div className="fl-input">
                    <Phone size={18} aria-hidden="true" />
                    <input
                      id="fl-fix-phone"
                      type="tel"
                      required
                      autoComplete="tel"
                      inputMode="tel"
                      placeholder="0801 234 5678"
                      value={formatPhone(fixPhone)}
                      onChange={e => setFixPhone(e.target.value.replace(/\s/g, ''))}
                    />
                  </div>
                </div>

                <div className="fl-field">
                  <label className="fl-label" htmlFor="fl-fix-password">Password you chose at sign-up</label>
                  <PasswordInput
                    id="fl-fix-password"
                    value={fixPassword}
                    onChange={setFixPassword}
                    placeholder="Your password"
                    autoComplete="current-password"
                  />
                </div>

                <div className="fl-field">
                  <label className="fl-label" htmlFor="fl-fix-email">Correct email address</label>
                  <div className={`fl-input${emailLooksBad(fixEmail, !!touched.fix, isKept(fixEmail)) ? ' is-bad' : ''}`}>
                    <Mail size={18} aria-hidden="true" />
                    <input
                      id="fl-fix-email"
                      type="email"
                      required
                      autoComplete="email"
                      inputMode="email"
                      placeholder="yourname@gmail.com"
                      value={fixEmail}
                      onChange={e => setFixEmail(e.target.value)}
                      onBlur={() => setTouched(t => ({ ...t, fix: true }))}
                    />
                  </div>
                  <EmailHint
                    id="fl-fix-email-hint"
                    value={fixEmail}
                    show={!!touched.fix}
                    onUse={setFixEmail}
                    kept={isKept(fixEmail)}
                    onKeep={() => setKeptEmail(fixEmail.trim().toLowerCase())}
                  />
                </div>

                {formError && (
                  <p className="au-error" role="alert">
                    <AlertCircle size={16} aria-hidden="true" /> {formError}
                  </p>
                )}

                <button type="submit" className="fl-btn fl-btn-lime fl-btn-block" disabled={loading}>
                  {loading ? (
                    <>
                      <span className="fl-spinner" aria-hidden="true" /> Checking…
                    </>
                  ) : (
                    <>
                      Fix email and resend link <ArrowRight size={18} />
                    </>
                  )}
                </button>

                <p className="au-secure">
                  <ShieldCheck size={13} aria-hidden="true" /> This only works for accounts that were never confirmed. A
                  confirmed account's email can't be changed here.
                </p>
              </form>
            )}

            {/* 4. Activate with a code */}
            {!welcomeUser && tab === 'activate' && (
              <form onSubmit={e => handleActivateToken(e)} className="fl-anim" key="activate">
                <h2 className="fl-title">Activate your account</h2>
                <p className="fl-sub">In the email from ECLAT CONNECT, copy the activation code under the <b>Confirm my email</b> button and paste it here. Pasting the whole link works too.</p>

                <div className="fl-field">
                  <label className="fl-label" htmlFor="fl-act-code">Activation code</label>
                  <div className="fl-input">
                    <KeyRound size={18} aria-hidden="true" />
                    <input
                      id="fl-act-code"
                      required
                      autoComplete="one-time-code"
                      placeholder="Your activation code"
                      value={activationTokenInput}
                      onChange={e => setActivationTokenInput(e.target.value)}
                    />
                  </div>
                </div>

                {formError && (
                  <p className="au-error" role="alert">
                    <AlertCircle size={16} aria-hidden="true" /> {formError}
                  </p>
                )}

                <button type="submit" className="fl-btn fl-btn-lime fl-btn-block" disabled={loading}>
                  {loading ? (
                    <>
                      <span className="fl-spinner" aria-hidden="true" /> Activating…
                    </>
                  ) : (
                    <>
                      Activate account <ArrowRight size={18} />
                    </>
                  )}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
