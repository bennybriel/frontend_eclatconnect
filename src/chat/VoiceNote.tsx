import React, { useEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { clock } from './useVoiceRecorder';

/* A voice note in a chat bubble: play/pause, a progress bar you can tap to jump, and the time */

export const VoiceNote: React.FC<{ url: string; seconds?: number; mine?: boolean }> = ({ url, seconds, mine }) => {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [pos, setPos] = useState(0);
  const [len, setLen] = useState(seconds || 0);

  useEffect(() => {
    const a = audio.current;
    if (!a) return;
    const onTime = () => setPos(a.currentTime);
    const onMeta = () => Number.isFinite(a.duration) && a.duration > 0 && setLen(a.duration);
    const onEnd = () => {
      setPlaying(false);
      setPos(0);
    };
    a.addEventListener('timeupdate', onTime);
    a.addEventListener('loadedmetadata', onMeta);
    a.addEventListener('ended', onEnd);
    a.addEventListener('pause', () => setPlaying(false));
    a.addEventListener('play', () => setPlaying(true));
    return () => {
      a.removeEventListener('timeupdate', onTime);
      a.removeEventListener('loadedmetadata', onMeta);
      a.removeEventListener('ended', onEnd);
    };
  }, []);

  const toggle = () => {
    const a = audio.current;
    if (!a) return;
    // Only one voice note plays at a time
    document.querySelectorAll('audio').forEach(other => other !== a && other.pause());
    if (a.paused) a.play().catch(() => {});
    else a.pause();
  };

  const seek = (e: React.MouseEvent<HTMLDivElement>) => {
    const a = audio.current;
    if (!a || !len) return;
    const r = e.currentTarget.getBoundingClientRect();
    a.currentTime = Math.max(0, Math.min(len, ((e.clientX - r.left) / r.width) * len));
  };

  const pct = len ? Math.min(100, (pos / len) * 100) : 0;

  return (
    <div className={`ch-voice${mine ? ' is-mine' : ''}`}>
      <button type="button" className="ch-voice-play" onClick={toggle} aria-label={playing ? 'Pause voice note' : 'Play voice note'}>
        {playing ? <Pause size={18} /> : <Play size={18} />}
      </button>
      <div className="ch-voice-bar" onClick={seek} role="presentation">
        <span style={{ width: `${pct}%` }} />
      </div>
      <span className="ch-voice-time">{clock(playing || pos ? pos : len)}</span>
      <audio ref={audio} src={url} preload="metadata" />
    </div>
  );
};
