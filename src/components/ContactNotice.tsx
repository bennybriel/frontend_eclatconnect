import React from 'react';
import { MessageCircle } from 'lucide-react';
import { describeContacts, findContacts } from '../chat/offPlatform';

/* Shown under a listing, shop or request form while it holds a phone number, WhatsApp, social
   media, a link or an email. Never a block: those details are simply shown on the public page as
   "use Chat on ECLAT CONNECT", because every deal happens in the app's chat (11 December). */
export const ContactNotice: React.FC<{ text: string; who?: 'shop' | 'customer' }> = ({ text, who = 'shop' }) => {
  const kinds = findContacts(text);
  if (!kinds.length) return null;
  return (
    <p role="note" style={{ display: 'flex', gap: 8, alignItems: 'flex-start', margin: '8px 0 0', padding: '10px 12px', borderRadius: 12, background: '#F3FED6', color: '#2f4a00', fontSize: 13, lineHeight: 1.45 }}>
      <MessageCircle size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2, color: '#4C016A' }} />
      <span>
        You added {describeContacts(kinds)}. On ECLAT CONNECT, {who === 'shop' ? 'customers reach you' : 'shops and artisans reach you'} through
        the chat, so these are hidden on the public page. Chats earn you Connect Points and reviews, and every deal stays protected.
      </span>
    </p>
  );
};

export default ContactNotice;
