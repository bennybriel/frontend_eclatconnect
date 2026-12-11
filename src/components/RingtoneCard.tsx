import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Loader2, Music2, Play, Square } from 'lucide-react';
import { Ringer } from '../call/ringer';
import { RINGTONES, chooseRingtone, chosenRingtone, type Ringtone, type RingtoneId } from '../call/ringtones';
import './ringtoneCard.css';

/* "Ringtone": choose the song that plays when someone calls you on ECLAT CONNECT.
   Saved on this device. Closed, it is one row showing the current ringtone; tapping it opens
   the list. Play lets people hear a ringtone first; a song downloads only when it is played
   or chosen. */

export const RingtoneCard: React.FC<{ onToast?: (msg: string, type?: 'info' | 'success' | 'error') => void }> = ({ onToast }) => {
  const [chosen, setChosen] = useState<RingtoneId>(() => chosenRingtone().id);
  const [playing, setPlaying] = useState<RingtoneId | null>(null);
  const [loading, setLoading] = useState<RingtoneId | null>(null);
  const [open, setOpen] = useState(false);
  const player = useRef<Ringer | null>(null);

  const stop = () => {
    player.current?.stop();
    setPlaying(null);
    setLoading(null);
  };

  // Stop the preview when leaving the page
  useEffect(() => () => player.current?.stop(), []);

  const play = async (r: Ringtone) => {
    if (playing === r.id || loading === r.id) return stop();
    player.current = player.current || new Ringer();
    stop();
    setLoading(r.id);
    const ok = await player.current.preview(r, () => setPlaying(p => (p === r.id ? null : p)));
    setLoading(l => (l === r.id ? null : l));
    if (ok) setPlaying(r.id);
    else onToast?.('This ringtone could not play. Check your connection and try again.', 'error');
  };

  const choose = (r: Ringtone) => {
    chooseRingtone(r.id);
    setChosen(r.id);
    onToast?.(`${r.name} is your ringtone on this device.`, 'success');
  };

  return (
    <section className={`rt-card${open ? ' is-open' : ''}`}>
      <button
        type="button"
        className="rt-head"
        aria-expanded={open}
        aria-controls="rt-list"
        onClick={() => {
          if (open) stop();
          setOpen(o => !o);
        }}
      >
        <span className="rt-icon" aria-hidden="true">
          <Music2 size={20} />
        </span>
        <span className="rt-head-text">
          <strong>Ringtone</strong>
          <span>{RINGTONES.find(r => r.id === chosen)?.name}</span>
        </span>
        <ChevronDown size={20} className="rt-chev" aria-hidden="true" />
      </button>
      {open && (
        <>
          <p className="rt-note">Plays when someone calls you on ECLAT CONNECT with the app open. Saved on this device.</p>
      <ul className="rt-list" id="rt-list" role="radiogroup" aria-label="Ringtone">
        {RINGTONES.map(r => {
          const isChosen = chosen === r.id;
          const isPlaying = playing === r.id;
          const isLoading = loading === r.id;
          return (
            <li key={r.id} className={`rt-row${isChosen ? ' is-chosen' : ''}`}>
              <button
                type="button"
                className="rt-play"
                onClick={() => play(r)}
                aria-label={isPlaying || isLoading ? `Stop ${r.name}` : `Play ${r.name}`}
              >
                {isLoading ? <Loader2 size={18} className="rt-spin" aria-hidden="true" /> : isPlaying ? <Square size={16} aria-hidden="true" /> : <Play size={18} aria-hidden="true" />}
              </button>
              <button type="button" role="radio" aria-checked={isChosen} className="rt-pick" onClick={() => choose(r)}>
                <span className="rt-text">
                  <strong>{r.name}</strong>
                  <span>
                    {r.about}
                    {r.kb ? ` ${r.kb} KB.` : ''}
                  </span>
                </span>
                <span className="rt-tick" aria-hidden="true">
                  {isChosen && <Check size={16} />}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
        </>
      )}
    </section>
  );
};
