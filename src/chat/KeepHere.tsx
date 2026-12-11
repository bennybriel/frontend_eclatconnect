import React, { useState } from 'react';
import { Check, Copy, EyeOff, HandCoins, Landmark, ShieldCheck, Sparkles } from 'lucide-react';
import { Pop, PpField } from '../components/PopShell';
import { BANKS, BankDetails, bankMessage, ContactKind, describeContacts, maskContacts, readBankDetails } from './offPlatform';
import './keepHere.css';

/* The chat side of "keep deals on ECLAT CONNECT" (11 December). Nobody is blocked: these only
   make staying the easy, rewarded choice. See chat/offPlatform.ts. */

const SAVED = 'eclat.bank';

function savedBank(): BankDetails | null {
  try {
    return JSON.parse(localStorage.getItem(SAVED) || 'null');
  } catch {
    return null;
  }
}

async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const t = document.createElement('textarea');
    t.value = text;
    t.style.position = 'fixed';
    t.style.opacity = '0';
    document.body.appendChild(t);
    t.select();
    const ok = document.execCommand('copy');
    t.remove();
    return ok;
  }
}

/** The note at the top of every chat, like a messaging app's pinned notice */
export const KeepHereNote: React.FC = () => (
  <p className="kh-note" role="note">
    <Sparkles size={14} aria-hidden="true" />
    <span>
      Keep the deal, the price and the payment talk in this chat. Deals finished here earn you Connect Points, a review and our
      support if anything goes wrong.
    </span>
  </p>
);

/** A message's text: bank details as a card; the other person's contact details hidden until tapped */
export const MessageBody: React.FC<{ body: string; mine: boolean; onToast: (msg: string, type?: 'info' | 'success' | 'error') => void }> = ({
  body,
  mine,
  onToast,
}) => {
  const [shown, setShown] = useState(false);
  const bank = readBankDetails(body);
  if (bank) return <BankCard d={bank} mine={mine} onToast={onToast} />;
  if (mine || shown) return <p className="ch-text">{body}</p>;
  const { parts, whole } = maskContacts(body);
  if (!parts.some(p => p.hidden)) return <p className="ch-text">{body}</p>;
  return (
    <div className="kh-masked">
      <p className="ch-text">
        {whole ? (
          <span className="kh-hidden">
            <EyeOff size={13} aria-hidden="true" /> Message with contact details
          </span>
        ) : (
          parts.map((p, i) =>
            p.hidden ? (
              <span key={i} className="kh-hidden">
                <EyeOff size={13} aria-hidden="true" /> contact hidden
              </span>
            ) : (
              <React.Fragment key={i}>{p.text}</React.Fragment>
            )
          )
        )}
      </p>
      <p className="kh-tip">For your safety, keep the deal here. Deals outside the app get no review and no support.</p>
      <button type="button" className="kh-show" onClick={() => setShown(true)}>
        Show anyway
      </button>
    </div>
  );
};

/** Bank details shared in the chat, with Copy */
const BankCard: React.FC<{ d: BankDetails; mine: boolean; onToast: (msg: string, type?: 'info' | 'success' | 'error') => void }> = ({ d, mine, onToast }) => {
  const [copied, setCopied] = useState(false);
  return (
    <div className="kh-bank">
      <p className="kh-bank-head">
        <Landmark size={16} aria-hidden="true" /> {mine ? 'You shared your bank details' : 'Bank details'}
      </p>
      <dl>
        <dt>Bank</dt>
        <dd>{d.bank}</dd>
        <dt>Account number</dt>
        <dd className="kh-bank-no">{d.number.replace(/(\d{3})(\d{3})(\d{4})/, '$1 $2 $3')}</dd>
        <dt>Account name</dt>
        <dd>{d.name}</dd>
      </dl>
      {!mine && (
        <>
          <button
            type="button"
            className="kh-copy"
            onClick={async () => {
              if (await copy(d.number)) {
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              } else onToast('Could not copy. Hold the number to copy it.', 'error');
            }}
          >
            {copied ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
            {copied ? 'Copied' : 'Copy account number'}
          </button>
          <p className="kh-bank-tip">
            <ShieldCheck size={14} aria-hidden="true" /> Pay only after you see the item or the work. Check that the account name matches
            before you send. Then confirm the deal here to earn your points.
          </p>
        </>
      )}
    </div>
  );
};

/** "Send bank details": a clear card instead of a number typed into the chat */
export const BankDetailsPop: React.FC<{ onClose: () => void; onSend: (text: string) => void }> = ({ onClose, onSend }) => {
  const last = savedBank();
  const [bank, setBank] = useState(last?.bank || '');
  const [number, setNumber] = useState(last?.number || '');
  const [name, setName] = useState(last?.name || '');
  const [remember, setRemember] = useState(true);
  const [tried, setTried] = useState(false);
  const digits = number.replace(/\D/g, '');
  const bad = { bank: !bank.trim(), number: digits.length !== 10, name: name.trim().length < 3 };
  const send = () => {
    setTried(true);
    if (bad.bank || bad.number || bad.name) return;
    const d = { bank: bank.trim(), number: digits, name: name.trim() };
    try {
      if (remember) localStorage.setItem(SAVED, JSON.stringify(d));
      else localStorage.removeItem(SAVED);
    } catch {
      // private mode: nothing saved
    }
    onSend(bankMessage(d));
    onClose();
  };
  return (
    <Pop
      icon={<HandCoins size={22} />}
      title="Send bank details"
      sub="They appear as a clear card the other person can copy. Share them only when you have agreed the deal."
      onClose={onClose}
      width={460}
      footer={
        <>
          <button type="button" className="pp-btn pp-btn-quiet" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="pp-btn pp-btn-main" onClick={send}>
            Send
          </button>
        </>
      }
    >
      <PpField label="Bank" htmlFor="kh-bank" error={tried && bad.bank ? 'Choose or type your bank.' : null}>
        <div className={`pp-input${tried && bad.bank ? ' is-bad' : ''}`}>
          <Landmark size={18} aria-hidden="true" />
          <input id="kh-bank" list="kh-banks" value={bank} onChange={e => setBank(e.target.value)} placeholder="e.g. GTBank, OPay, Moniepoint" maxLength={40} />
          <datalist id="kh-banks">
            {BANKS.map(b => (
              <option key={b} value={b} />
            ))}
          </datalist>
        </div>
      </PpField>
      <PpField label="Account number" htmlFor="kh-no" error={tried && bad.number ? 'An account number has 10 digits.' : null}>
        <div className={`pp-input${tried && bad.number ? ' is-bad' : ''}`}>
          <input id="kh-no" inputMode="numeric" autoComplete="off" value={number} onChange={e => setNumber(e.target.value.replace(/[^\d ]/g, '').slice(0, 13))} placeholder="10 digits" />
        </div>
      </PpField>
      <PpField label="Account name" htmlFor="kh-name" note="As your bank shows it" error={tried && bad.name ? 'Type the name on the account.' : null}>
        <div className={`pp-input${tried && bad.name ? ' is-bad' : ''}`}>
          <input id="kh-name" value={name} onChange={e => setName(e.target.value)} maxLength={60} placeholder="e.g. Tolu Adeyemi" />
        </div>
      </PpField>
      <label className="kh-remember">
        <input type="checkbox" checked={remember} onChange={e => setRemember(e.target.checked)} />
        Remember on this phone for next time
      </label>
    </Pop>
  );
};

/** Asked once before contact details go out: never a block */
export const KeepHerePop: React.FC<{ kinds: ContactKind[]; name: string; onEdit: () => void; onSendAnyway: () => void }> = ({
  kinds,
  name,
  onEdit,
  onSendAnyway,
}) => (
  <Pop
    icon={<ShieldCheck size={22} />}
    title="Keep this deal on ECLAT CONNECT?"
    sub={`Your message has ${describeContacts(kinds)}.`}
    onClose={onEdit}
    width={460}
    footer={
      <>
        <button type="button" className="pp-btn pp-btn-quiet" onClick={onSendAnyway}>
          Send anyway
        </button>
        <button type="button" className="pp-btn pp-btn-main" onClick={onEdit}>
          Edit message
        </button>
      </>
    }
  >
    <ul className="kh-why">
      <li>
        <Sparkles size={16} aria-hidden="true" />
        <span>Deals finished in this chat earn you Connect Points.</span>
      </li>
      <li>
        <ShieldCheck size={16} aria-hidden="true" />
        <span>You get a review, and our support if anything goes wrong. We cannot help with deals made outside.</span>
      </li>
      <li>
        <Landmark size={16} aria-hidden="true" />
        <span>To get paid, use <strong>Send bank details</strong> in this chat.</span>
      </li>
    </ul>
    <p className="kh-why-foot">You can call {name} from this chat too, with the phone button at the top.</p>
  </Pop>
);
