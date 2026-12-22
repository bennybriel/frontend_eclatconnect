import React from 'react';
import { Globe } from 'lucide-react';
import './RemoteWorkNote.css';

/** On a freelancer's page: they take jobs online, and how such a job goes safely */
export const RemoteWorkNote: React.FC<{ name?: string }> = ({ name }) => (
  <aside className="rwn" aria-label="Works online">
    <span className="rwn-icon" aria-hidden="true">
      <Globe size={20} />
    </span>
    <div>
      <p className="rwn-title">{name ? `${name} takes jobs online` : 'Takes jobs online'}</p>
      <p className="rwn-text">
        You do not need to meet. Agree the job, price and delivery date in the chat, get the drafts and the finished work in the
        chat, then confirm the deal there. Pay in parts, never everything before you see a draft.
      </p>
    </div>
  </aside>
);
