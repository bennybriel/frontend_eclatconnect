import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Phone, PhoneOff, Volume2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useChat } from '../chat/ChatContext';
import { StartChat } from '../chat/types';
import { isRealtimeConnected, onRealtime, setRealtimeKeepAlive } from '../chat/realtime';
import { Call, CallPerson, callApi, FALLBACK_ICE, safeIceServers } from './api';
import { Ringer } from './ringer';
import { unlockSoundOnFirstTouch, warmRingtone } from './ringtones';
import './call.css';

/* In-app voice calls between the two people in a chat. No phone numbers: the call rings inside
   ECLAT CONNECT. If the other person isn't on the site, the backend records a missed call and
   alerts them (in the app, and on WhatsApp/email) with a link back to the chat.

   How it works:
   - Starting: POST /calls, then this browser makes a WebRTC "offer" and sends it as a signal.
   - The other person's browser sees the ringing call (live event, or polling /calls/active),
     shows the incoming call screen, and on Answer replies with an "answer" signal.
   - Both sides swap network details ("ice" signals); the voice then flows browser to browser,
     through the TURN relay the backend provides when a direct path isn't possible. */

type Phase = 'idle' | 'outgoing' | 'incoming' | 'connecting' | 'live' | 'ended';

interface CallContextValue {
  /** False once the server says calling isn't built yet */
  available: boolean;
  phase: Phase;
  /** Call the other person in this chat */
  startCall: (conversationId: string) => Promise<void>;
  /** Call about a listing or provider: opens (or creates) the chat first, then calls */
  callAbout: (target: StartChat, opts?: { returnTo?: string }) => Promise<void>;
}

const CallContext = createContext<CallContextValue>({
  available: true,
  phase: 'idle',
  startCall: async () => {},
  callAbout: async () => {},
});

const IDLE_POLL_MS = 3000;
const CALL_POLL_MS = 1500;
/* Fewer requests once a call is live (11 December): the server answered "too many requests" when
   several calls ran at once. A live call only needs its status now and then (to notice a hang-up);
   the phones' own connection notices drops at once. */
const LIVE_EVERY_TICKS = 4; // live: status every 6 seconds instead of every 1.5
const RINGING_EVERY_TICKS = 2; // ringing on my phone: is the caller still there, every 3 seconds
/** After the server says "too many requests" (429), wait this long before asking again */
const BACKOFF_MS = 5000;
const isTooMany = (err: any) => err?.status === 429;
/** A call rings for at most 1 minute, then stops by itself on both phones (was 45 seconds) */
const RING_TIMEOUT_MS = 60000;
/* After Answer, the two phones must find a path to each other. If they have not in this time, the
   network is blocking the call (often mobile data without a relay server): say so, do not hang. */
const CONNECT_TIMEOUT_MS = 25000;
/* A live call whose connection dropped (a network blip, Wi-Fi to data) gets this long to come back */
const RECOVER_MS = 12000;

/**
 * Why this browser cannot call, in plain words, or '' when it can. Safari, Firefox, Chrome, Edge
 * and Samsung Internet all can. The usual blockers are the browsers built into Instagram,
 * Facebook or TikTok, which hide the microphone from websites.
 */
export function callBlockedReason(): string {
  const ua = navigator.userAgent || '';
  const inApp = /Instagram|FBAN|FBAV|FB_IAB|TikTok|musical_ly|Snapchat|Twitter|Line\//i.test(ua);
  const ok = typeof window.RTCPeerConnection === 'function' && !!navigator.mediaDevices?.getUserMedia;
  if (ok) return '';
  if (inApp) return 'Calls do not work inside this app\'s built-in browser. Open ECLAT CONNECT in your phone\'s browser (Safari or Chrome) to call.';
  if (!window.isSecureContext) return 'Calls only work on the secure ECLAT CONNECT site (https). Open it from eclatconnect.com.';
  return 'This browser cannot make calls. Update it, or send a voice note instead.';
}

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const initial = (name?: string) => (name || '?').trim().charAt(0).toUpperCase();

export const CallProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const { startChat, requireSignIn } = useChat();
  const [available, setAvailable] = useState(true);
  const [phase, setPhase] = useState<Phase>('idle');
  const [call, setCall] = useState<Call | null>(null);
  const [muted, setMuted] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [endedText, setEndedText] = useState('');
  const [toast, setToast] = useState('');
  /** The browser blocked the other person's voice until a tap */
  const [needTap, setNeedTap] = useState(false);

  const phaseRef = useRef<Phase>('idle');
  const callRef = useRef<Call | null>(null);
  const pc = useRef<RTCPeerConnection | null>(null);
  const local = useRef<MediaStream | null>(null);
  const remoteAudio = useRef<HTMLAudioElement>(null);
  const lastSeq = useRef(0);
  const pendingIce = useRef<RTCIceCandidateInit[]>([]);
  const gotRemote = useRef(false);
  const timers = useRef<number[]>([]);
  const liveSince = useRef(0);
  const ringer = useRef(new Ringer());
  const unavailableUntil = useRef(0);
  const ignored = useRef(new Set<string>());

  const connectingSince = useRef(0);
  /** The server asked us to slow down (429): skip polling until this time */
  const slowUntil = useRef(0);
  const slowDown = (err: any) => {
    if (isTooMany(err)) slowUntil.current = Date.now() + BACKOFF_MS;
  };
  const droppedSince = useRef(0);
  const [weak, setWeak] = useState(false);
  const setP = (p: Phase) => {
    if (p === 'connecting' && phaseRef.current !== 'connecting') connectingSince.current = Date.now();
    phaseRef.current = p;
    setPhase(p);
    // Keep the live connection while ringing or on a call, even with the app in the background
    setRealtimeKeepAlive(p !== 'idle' && p !== 'ended');
  };
  const say = (t: string) => {
    setToast(t);
    window.setTimeout(() => setToast(''), 4000);
  };

  const clearTimers = () => {
    timers.current.forEach(t => window.clearInterval(t));
    timers.current = [];
  };

  const teardown = useCallback(() => {
    clearTimers();
    ringer.current.stop();
    try {
      pc.current?.close();
    } catch {
      // already closed
    }
    pc.current = null;
    local.current?.getTracks().forEach(t => t.stop());
    local.current = null;
    if (remoteAudio.current) remoteAudio.current.srcObject = null;
    pendingIce.current = [];
    gotRemote.current = false;
    lastSeq.current = 0;
    setMuted(false);
    setNeedTap(false);
    droppedSince.current = 0;
    connectingSince.current = 0;
    setWeak(false);
  }, []);

  const finish = useCallback(
    (text: string) => {
      const id = callRef.current?.id;
      if (id) ignored.current.add(id);
      teardown();
      setEndedText(text);
      setP('ended');
      window.setTimeout(() => {
        if (phaseRef.current === 'ended') {
          setP('idle');
          setCall(null);
          callRef.current = null;
        }
      }, 2200);
    },
    [teardown]
  );

  const endedLabel = (c: Call | null, mine: boolean) => {
    switch (c?.status) {
      case 'DECLINED':
        return mine ? 'Call declined' : 'Call ended';
      case 'MISSED':
        return mine ? 'No answer' : 'Missed call';
      case 'CANCELLED':
        return 'Call cancelled';
      case 'FAILED':
        return 'Call could not connect';
      default:
        return liveSince.current ? `Call ended · ${clock((Date.now() - liveSince.current) / 1000)}` : 'Call ended';
    }
  };

  // ---------------------------------------------------------------- WebRTC
  /** The microphone. Some browsers refuse the extra sound settings, so ask again with none. */
  const getMic = async () => {
    try {
      return await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    } catch (err: any) {
      if (err?.name === 'NotAllowedError' || err?.name === 'SecurityError') throw err;
      return navigator.mediaDevices.getUserMedia({ audio: true });
    }
  };

  /** Plays the other person's voice; if the browser blocks it, the screen shows "Tap to hear them" */
  const playRemote = () => {
    const el = remoteAudio.current;
    if (!el || !el.srcObject) return;
    el.play().then(
      () => setNeedTap(false),
      () => setNeedTap(true)
    );
  };

  const makePeer = async (c: Call) => {
    const stream = await getMic();
    local.current = stream;
    let peer: RTCPeerConnection;
    try {
      peer = new RTCPeerConnection({ iceServers: safeIceServers(c.ice_servers) });
    } catch {
      // A server list this browser still refuses: the free public one at least connects on Wi-Fi
      peer = new RTCPeerConnection({ iceServers: FALLBACK_ICE });
    }
    pc.current = peer;
    stream.getTracks().forEach(t => peer.addTrack(t, stream));
    peer.ontrack = e => {
      if (remoteAudio.current) {
        // Safari can send a track with no stream attached
        remoteAudio.current.srcObject = e.streams[0] || new MediaStream([e.track]);
        playRemote();
      }
    };
    peer.onicecandidate = e => {
      if (e.candidate) callApi.signal(c.id, 'ice', e.candidate.toJSON()).catch(() => {});
    };
    const goLive = () => {
      if (phaseRef.current === 'live' || phaseRef.current === 'ended' || phaseRef.current === 'idle') return;
      ringer.current.stop();
      liveSince.current = Date.now();
      setElapsed(0);
      setP('live');
      playRemote();
      timers.current.push(window.setInterval(() => setElapsed(Math.floor((Date.now() - liveSince.current) / 1000)), 1000));
    };
    const fail = () => {
      if (phaseRef.current === 'ended' || phaseRef.current === 'idle') return;
      callApi.end(c.id, 'FAILED').catch(() => {});
      finish('Call could not connect. Check your internet and try again.');
    };
    // connectionState is missing in older Safari and Firefox: the ICE state says the same thing
    const back = () => {
      droppedSince.current = 0;
      setWeak(false);
      goLive();
    };
    const dropped = () => {
      if (phaseRef.current !== 'live' || droppedSince.current) return;
      droppedSince.current = Date.now();
      setWeak(true);
    };
    peer.onconnectionstatechange = () => {
      if (peer.connectionState === 'connected') back();
      if (peer.connectionState === 'disconnected') dropped();
      if (peer.connectionState === 'failed') fail();
    };
    peer.oniceconnectionstatechange = () => {
      const st = peer.iceConnectionState;
      if (st === 'connected' || st === 'completed') back();
      if (st === 'disconnected') dropped();
      if (st === 'failed' && !('connectionState' in peer)) fail();
    };
    return peer;
  };

  const applySignals = async (c: Call) => {
    const peer = pc.current;
    if (!peer) return;
    let list;
    try {
      list = await callApi.signals(c.id, lastSeq.current);
    } catch (err) {
      slowDown(err);
      return;
    }
    for (const s of list) {
      lastSeq.current = Math.max(lastSeq.current, s.seq);
      if (s.from_user_id === user?.id) continue;
      try {
        if (s.type === 'offer' && !gotRemote.current) {
          await peer.setRemoteDescription(s.data);
          gotRemote.current = true;
          const answer = await peer.createAnswer();
          await peer.setLocalDescription(answer);
          await callApi.signal(c.id, 'answer', { type: answer.type, sdp: answer.sdp });
        } else if (s.type === 'answer' && !gotRemote.current) {
          await peer.setRemoteDescription(s.data);
          gotRemote.current = true;
        } else if (s.type === 'ice') {
          if (gotRemote.current) await peer.addIceCandidate(s.data);
          else pendingIce.current.push(s.data);
        }
        if (gotRemote.current && pendingIce.current.length) {
          for (const cand of pendingIce.current.splice(0)) await peer.addIceCandidate(cand).catch(() => {});
        }
      } catch {
        // a bad or late signal: the connection state handler decides if the call failed
      }
    }
  };

  /** While a call is set up or live: follow its status and the other side's signals */
  const follow = (c: Call, mine: boolean) => {
    const started = Date.now();
    let tick = 0;
    timers.current.push(
      window.setInterval(async () => {
        if (!callRef.current || callRef.current.id !== c.id) return;
        tick++;
        // Answered but the phones never found each other, or a live call that did not come back
        if (phaseRef.current === 'connecting' && connectingSince.current && Date.now() - connectingSince.current > CONNECT_TIMEOUT_MS) {
          callApi.end(c.id, 'FAILED').catch(() => {});
          finish('Could not connect. Your network may be blocking calls. Try Wi-Fi, or send a voice note.');
          return;
        }
        if (phaseRef.current === 'live' && droppedSince.current && Date.now() - droppedSince.current > RECOVER_MS) {
          callApi.end(c.id, 'FAILED').catch(() => {});
          finish('Call dropped. Check your connection and call again.');
          return;
        }
        if (Date.now() < slowUntil.current) return;
        if (phaseRef.current === 'live' && tick % LIVE_EVERY_TICKS !== 0) return;
        if (phaseRef.current !== 'live') await applySignals(c);
        let fresh: Call | null = null;
        try {
          fresh = await callApi.get(c.id);
        } catch (err) {
          slowDown(err);
          return;
        }
        if (!fresh) return;
        callRef.current = { ...callRef.current, ...fresh };
        setCall(callRef.current);
        if (fresh.status === 'ACCEPTED' && phaseRef.current === 'outgoing') {
          ringer.current.stop();
          setP('connecting');
        }
        if (['ENDED', 'DECLINED', 'MISSED', 'CANCELLED', 'FAILED'].includes(fresh.status)) {
          finish(endedLabel(fresh, mine));
        }
        // Nobody answered: the caller stops ringing (the backend also marks it MISSED)
        if (mine && phaseRef.current === 'outgoing' && Date.now() - started > RING_TIMEOUT_MS) {
          callApi.end(c.id, 'CANCEL').catch(() => {});
          finish('No answer');
        }
      }, CALL_POLL_MS)
    );
  };

  // ---------------------------------------------------------------- actions
  const startCall = useCallback(
    async (conversationId: string) => {
      if (!requireSignIn({ message: 'Sign in or create a free account to call.' })) return;
      if (phaseRef.current !== 'idle' && phaseRef.current !== 'ended') {
        say('You are already on a call.');
        return;
      }
      const blocked = callBlockedReason();
      if (blocked) {
        say(blocked);
        return;
      }
      // Straight from the tap, before any network wait: Safari and Firefox only allow sound a tap started
      ringer.current.unlock();
      let c: Call;
      try {
        // "Too many requests" is the server being busy, not the person: try again twice, quietly
        for (let attempt = 0; ; attempt++) {
          try {
            c = await callApi.start(conversationId);
            break;
          } catch (err: any) {
            if (!isTooMany(err) || attempt >= 2) throw err;
            if (attempt === 0) say('Calling…');
            await new Promise(r => window.setTimeout(r, 2000 * (attempt + 1)));
          }
        }
      } catch (err: any) {
        const code = String(err?.data?.code || '');
        if (isTooMany(err)) say('Calls are very busy right now. Wait a few seconds and call again.');
        else if (err?.status === 404 || err?.status === 405 || err?.status === 501) {
          setAvailable(false);
          say('Calling is being switched on. For now, send a message or a voice note.');
        } else if (code === 'BUSY' || err?.status === 409) say('They are on another call. Try again in a moment, or send a message.');
        else if (err?.status === 403) say(err?.message || 'You cannot call this person.');
        // A server fault: never show its raw text ("Unexpected server error"); say what to do
        else if (!err?.status || err.status >= 500) say('Calling is not working right now. Send them a message or a voice note instead.');
        else say(err?.message || 'Could not start the call. Please try again.');
        return;
      }
      callRef.current = c;
      setCall(c);
      liveSince.current = 0;
      setP('outgoing');
      ringer.current.ringback();
      try {
        const peer = await makePeer(c);
        // The microphone track already asks for two-way sound; the old offerToReceiveAudio option is not needed
        const offer = await peer.createOffer();
        await peer.setLocalDescription(offer);
        await callApi.signal(c.id, 'offer', { type: offer.type, sdp: offer.sdp });
      } catch (err: any) {
        callApi.end(c.id, 'FAILED').catch(() => {});
        finish(
          err?.name === 'NotAllowedError'
            ? 'Allow the microphone for ECLAT CONNECT to make calls.'
            : 'Could not start the call. Check your microphone and internet.'
        );
        return;
      }
      follow(c, true);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [user?.id]
  );

  const callAbout = useCallback(
    async (target: StartChat, opts: { returnTo?: string } = {}) => {
      if (!requireSignIn({ returnTo: opts.returnTo, message: 'Sign in or create a free account to call.' })) return;
      let id: string;
      try {
        id = await startChat(target);
      } catch (err: any) {
        say(
          !err?.status || err.status >= 500
            ? 'We could not connect you right now. Please try again in a minute.'
            : err?.message || 'Could not reach this seller right now. Please try again.'
        );
        return;
      }
      await startCall(id);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [startCall, user?.id]
  );

  const answer = async () => {
    const c = callRef.current;
    if (!c) return;
    ringer.current.stop();
    const blocked = callBlockedReason();
    if (blocked) {
      callApi.decline(c.id).catch(() => {});
      finish(blocked);
      return;
    }
    ringer.current.unlock();
    setP('connecting');
    try {
      await callApi.answer(c.id);
      await makePeer(c);
      lastSeq.current = 0;
      await applySignals(c);
    } catch (err: any) {
      callApi.end(c.id, 'FAILED').catch(() => {});
      finish(err?.name === 'NotAllowedError' ? 'Allow the microphone for ECLAT CONNECT to answer calls.' : 'Could not answer the call.');
      return;
    }
    follow(c, false);
  };

  const decline = async () => {
    const c = callRef.current;
    if (!c) return;
    callApi.decline(c.id).catch(() => {});
    finish('Call declined');
  };

  const hangUp = async () => {
    const c = callRef.current;
    if (!c) return;
    callApi.end(c.id, phaseRef.current === 'outgoing' ? 'CANCEL' : 'HANGUP').catch(() => {});
    finish(phaseRef.current === 'outgoing' ? 'Call cancelled' : endedLabel({ ...c, status: 'ENDED' }, true));
  };

  const toggleMute = () => {
    const track = local.current?.getAudioTracks()[0];
    if (!track) return;
    track.enabled = !track.enabled;
    setMuted(!track.enabled);
  };

  // ---------------------------------------------------------------- incoming calls
  const checkIncoming = useCallback(async () => {
    if (!user || phaseRef.current !== 'idle' || Date.now() < unavailableUntil.current || Date.now() < slowUntil.current) return;
    let c: Call | null = null;
    try {
      c = await callApi.active();
    } catch (err: any) {
      slowDown(err);
      if (err?.status === 404 || err?.status === 405 || err?.status === 501) {
        setAvailable(false);
        unavailableUntil.current = Date.now() + 5 * 60000;
      } else if (err?.status === 401 || err?.status === 403) {
        // Refused for this account (or calls not set up for it yet): ask again in 5 minutes,
        // not every 3 seconds
        unavailableUntil.current = Date.now() + 5 * 60000;
      }
      return;
    }
    if (!c || ignored.current.has(c.id) || phaseRef.current !== 'idle') return;
    if (c.status === 'RINGING' && c.callee?.user_id === user.id) {
      callRef.current = c;
      setCall(c);
      liveSince.current = 0;
      setP('incoming');
      ringer.current.ring();
      try {
        navigator.vibrate?.([400, 200, 400, 200, 400]);
      } catch {
        // no vibration
      }
      // Stop ringing if the caller gives up
      let tick = 0;
      const ringingSince = Date.now();
      timers.current.push(
        window.setInterval(async () => {
          if (phaseRef.current !== 'incoming') return;
          // The caller's phone stops at 1 minute; this phone also stops on its own shortly after,
          // in case that news does not arrive (weak network)
          if (Date.now() - ringingSince > RING_TIMEOUT_MS + 3000) {
            finish('Missed call');
            return;
          }
          if (++tick % RINGING_EVERY_TICKS !== 0 || Date.now() < slowUntil.current) return;
          try {
            const fresh = await callApi.get(c!.id);
            if (fresh && fresh.status !== 'RINGING') finish(fresh.status === 'ACCEPTED' ? 'Answered on another device' : 'Missed call');
          } catch (err) {
            slowDown(err);
            // keep ringing
          }
        }, CALL_POLL_MS)
      );
    }
  }, [user, finish]);

  useEffect(() => {
    if (!user) return;
    // Ready to ring: wake the sound engine on the first touch, and keep the chosen ringtone on the phone
    unlockSoundOnFirstTouch();
    warmRingtone();
  }, [user]);

  useEffect(() => {
    if (!user) return;
    setAvailable(true);
    unavailableUntil.current = 0;
    checkIncoming();
    // Server load (11 December): this check is most of what an open app sends. It stays every
    // 3 seconds while the person is using the app; after 2 minutes without a touch it runs every
    // 9 seconds (a call rings for 60, so it still rings in time); with the live connection up it
    // is only a safety net, every 30 seconds.
    let lastTouch = Date.now();
    const touched = () => {
      lastTouch = Date.now();
    };
    const events = ['pointerdown', 'keydown', 'scroll', 'touchstart'] as const;
    events.forEach(e => window.addEventListener(e, touched, { passive: true }));
    let tick = 0;
    const t = window.setInterval(() => {
      if (document.visibilityState !== 'visible' || !navigator.onLine) return;
      tick += 1;
      const every = isRealtimeConnected() ? 10 : Date.now() - lastTouch > 120000 ? 3 : 1;
      if (tick % every === 0) checkIncoming();
    }, IDLE_POLL_MS);
    const off = onRealtime(ev => {
      if (ev.type.startsWith('call.')) checkIncoming();
    });
    // Back to the app: check at once
    const onShow = () => document.visibilityState === 'visible' && (touched(), checkIncoming());
    document.addEventListener('visibilitychange', onShow);
    return () => {
      window.clearInterval(t);
      events.forEach(e => window.removeEventListener(e, touched));
      document.removeEventListener('visibilitychange', onShow);
      off();
    };
  }, [user, checkIncoming]);

  // Signed out mid-call: hang up quietly
  useEffect(() => {
    if (!user && callRef.current) {
      callApi.end(callRef.current.id).catch(() => {});
      teardown();
      setP('idle');
      setCall(null);
      callRef.current = null;
    }
  }, [user, teardown]);

  // Closing the tab during a call ends it for the other person too
  useEffect(() => {
    const bye = () => {
      const c = callRef.current;
      if (c && phaseRef.current !== 'idle' && phaseRef.current !== 'ended') {
        const token = localStorage.getItem('token');
        try {
          fetch(`/api/calls/${encodeURIComponent(c.id)}/end`, {
            method: 'POST',
            keepalive: true,
            headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
            body: JSON.stringify({ reason: 'HANGUP' }),
          });
        } catch {
          // best effort
        }
      }
    };
    window.addEventListener('pagehide', bye);
    return () => window.removeEventListener('pagehide', bye);
  }, []);

  // ---------------------------------------------------------------- screen
  const other: CallPerson | undefined = call ? (call.caller?.user_id === user?.id ? call.callee : call.caller) : undefined;
  const statusText =
    phase === 'outgoing'
      ? 'Calling…'
      : phase === 'incoming'
      ? 'Incoming voice call'
      : phase === 'connecting'
      ? 'Connecting…'
      : phase === 'live'
      ? weak
        ? 'Reconnecting…'
        : clock(elapsed)
      : endedText;

  return (
    <CallContext.Provider value={{ available, phase, startCall, callAbout }}>
      {children}
      <audio ref={remoteAudio} autoPlay playsInline hidden />
      {toast && (
        <div className="cl-toast" role="status">
          {toast}
        </div>
      )}
      {phase !== 'idle' && call && (
        <div className={`cl-screen is-${phase}`} role="dialog" aria-modal="true" aria-label={`Voice call with ${other?.name || 'member'}`}>
          <div className="cl-top">
            <span className="cl-brand">ECLAT CONNECT voice call</span>
          </div>
          <div className="cl-person">
            <span className={`cl-avatar${phase === 'outgoing' || phase === 'incoming' ? ' is-ringing' : ''}`}>
              {other?.image_url ? <img src={other.image_url} alt="" /> : <span>{initial(other?.name)}</span>}
            </span>
            <h2>{other?.name || 'Member'}</h2>
            {call.about_title && <p className="cl-about">About {call.about_title}</p>}
            <p className="cl-status" aria-live="polite">
              {statusText}
            </p>
            {needTap && (phase === 'live' || phase === 'connecting') && (
              <button type="button" className="cl-hear" onClick={playRemote}>
                <Volume2 size={18} />
                Tap to hear them
              </button>
            )}
          </div>

          {phase === 'incoming' ? (
            <div className="cl-actions">
              <button type="button" className="cl-btn is-decline" onClick={decline}>
                <PhoneOff size={26} />
                <span>Decline</span>
              </button>
              <button type="button" className="cl-btn is-answer" onClick={answer}>
                <Phone size={26} />
                <span>Answer</span>
              </button>
            </div>
          ) : phase === 'ended' ? (
            <div className="cl-actions" />
          ) : (
            <div className="cl-actions">
              <button
                type="button"
                className={`cl-btn is-tool${muted ? ' is-on' : ''}`}
                onClick={toggleMute}
                disabled={phase === 'outgoing'}
                aria-pressed={muted}
              >
                {muted ? <MicOff size={24} /> : <Mic size={24} />}
                <span>{muted ? 'Unmute' : 'Mute'}</span>
              </button>
              <button type="button" className="cl-btn is-decline" onClick={hangUp}>
                <PhoneOff size={26} />
                <span>{phase === 'outgoing' ? 'Cancel' : 'End'}</span>
              </button>
            </div>
          )}
          <p className="cl-safe">Keep the deal in your ECLAT CONNECT chat. Never pay before you see the item or the work.</p>
        </div>
      )}
    </CallContext.Provider>
  );
};

export const useCall = () => useContext(CallContext);
