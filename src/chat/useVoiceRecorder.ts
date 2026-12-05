import { useCallback, useEffect, useRef, useState } from 'react';

/* Records a voice note with the browser's microphone (MediaRecorder).
   Chrome and Android give audio/webm; Safari and iPhone give audio/mp4. */

export const MAX_VOICE_SECONDS = 120;

export interface VoiceClip {
  file: File;
  url: string;
  seconds: number;
}

const pickType = (): string => {
  const MR = (window as any).MediaRecorder;
  if (!MR?.isTypeSupported) return '';
  return ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'].find(t => MR.isTypeSupported(t)) || '';
};

export function useVoiceRecorder(onError: (msg: string) => void) {
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const recRef = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | null>(null);
  const startedAt = useRef(0);
  const resolveRef = useRef<((clip: VoiceClip | null) => void) | null>(null);
  const cancelled = useRef(false);

  const supported = typeof window !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof (window as any).MediaRecorder !== 'undefined';

  const cleanup = () => {
    if (timerRef.current) window.clearInterval(timerRef.current);
    timerRef.current = null;
    streamRef.current?.getTracks().forEach(t => t.stop());
    streamRef.current = null;
    setRecording(false);
  };

  useEffect(() => () => {
    cancelled.current = true;
    try {
      recRef.current?.state === 'recording' && recRef.current.stop();
    } catch {
      // already stopped
    }
    cleanup();
  }, []);

  const start = useCallback(async () => {
    if (!supported) {
      onError('Voice notes need a newer browser. Try Chrome or Safari.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      streamRef.current = stream;
      const type = pickType();
      const rec = new MediaRecorder(stream, type ? { mimeType: type, audioBitsPerSecond: 32000 } : undefined);
      recRef.current = rec;
      chunks.current = [];
      cancelled.current = false;
      rec.ondataavailable = e => e.data.size && chunks.current.push(e.data);
      rec.onstop = () => {
        const secs = Math.max(1, Math.round((Date.now() - startedAt.current) / 1000));
        const mime = rec.mimeType || type || 'audio/webm';
        const blob = new Blob(chunks.current, { type: mime });
        cleanup();
        const done = resolveRef.current;
        resolveRef.current = null;
        if (cancelled.current || blob.size < 800) {
          done?.(null);
          return;
        }
        const ext = mime.includes('mp4') ? 'm4a' : mime.includes('ogg') ? 'ogg' : 'webm';
        const file = new File([blob], `voice-note-${Date.now()}.${ext}`, { type: mime.split(';')[0] });
        done?.({ file, url: URL.createObjectURL(blob), seconds: secs });
      };
      startedAt.current = Date.now();
      setSeconds(0);
      rec.start(250);
      setRecording(true);
      timerRef.current = window.setInterval(() => {
        const s = Math.floor((Date.now() - startedAt.current) / 1000);
        setSeconds(s);
        if (s >= MAX_VOICE_SECONDS && rec.state === 'recording') rec.stop();
      }, 250);
    } catch (err: any) {
      cleanup();
      onError(
        err?.name === 'NotAllowedError'
          ? 'Allow the microphone for ECLAT CONNECT in your browser settings to record a voice note.'
          : 'Could not use the microphone. Check that no other app is using it.'
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [supported]);

  /** Stops and returns the clip (null if it was too short) */
  const stop = useCallback(
    () =>
      new Promise<VoiceClip | null>(resolve => {
        const rec = recRef.current;
        if (!rec || rec.state !== 'recording') {
          resolve(null);
          return;
        }
        resolveRef.current = resolve;
        cancelled.current = false;
        rec.stop();
      }),
    []
  );

  const cancel = useCallback(() => {
    cancelled.current = true;
    const rec = recRef.current;
    if (rec && rec.state === 'recording') rec.stop();
    else cleanup();
  }, []);

  return { supported, recording, seconds, start, stop, cancel };
}

export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
