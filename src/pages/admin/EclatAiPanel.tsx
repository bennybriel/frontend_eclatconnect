import React, { useRef, useState } from 'react';
import { BrainCircuit, CheckCircle2, Download, Eye, GraduationCap, Upload, Wrench } from 'lucide-react';
import { Provider } from '../../types';
import { AiResult, FEATURE_LABEL, MIN_EXAMPLES, assess, examples, exportExamples, importExamples, learnFromPast, model, topLessons, train } from '../../ai/eclatAi';
import { ConfirmDialog } from './adminShared';
import { checkPhoto, photoResult, usePhotoChecks } from '../../ai/photoCheck';
import '../../styles/eclatAi.css';

const VERDICT: Record<AiResult['verdict'], { label: string; icon: React.ElementType; cls: string }> = {
  ready: { label: 'Ready to approve', icon: CheckCircle2, cls: 'is-ready' },
  fix: { label: 'Needs fixing', icon: Wrench, cls: 'is-fix' },
  look: { label: 'For you to look at', icon: Eye, cls: 'is-look' },
};

/** One line on each waiting application: ECLAT AI's verdict, score and reasons */
export const EclatAiLine: React.FC<{ provider: Provider }> = ({ provider }) => {
  usePhotoChecks([provider.image_url]);
  const r = assess(provider as any);
  const v = VERDICT[r.verdict];
  return (
    <div className={`eai-line ${v.cls}`}>
      <span className="eai-chip">
        <v.icon size={14} aria-hidden="true" /> ECLAT AI: {v.label}
      </span>
      <span className="eai-score">{r.score}/100</span>
      {provider.image_url && (
        <span className={`eai-photo${r.selfie ? ' is-selfie' : ''}`}>
          {r.selfie === null ? 'Checking picture…' : r.selfie ? 'Picture: personal photo' : 'Picture: logo or work photo'}
        </span>
      )}
      {r.learned !== null && <span className="eai-learned">Learned guess: {Math.round(r.learned * 100)}% approve</span>}
      <span className="eai-reasons">{r.reasons.slice(0, 3).join(' · ')}</span>
    </div>
  );
};

interface Props {
  waiting: Provider[];
  all: Provider[];
  onApproveMany: (list: Provider[]) => Promise<void>;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

/** The ECLAT AI panel above the waiting list: counts, one-tap approval of the ready ones, learning */
export const EclatAiPanel: React.FC<Props> = ({ waiting, all, onApproveMany, onToast }) => {
  const [, setTick] = useState(0);
  const refresh = () => setTick(t => t + 1);
  const [confirm, setConfirm] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const pending = waiting.filter(p => p.status === 'PENDING');
  // Pictures are checked in the background; the counts update as each one finishes
  usePhotoChecks(pending.map(p => p.image_url));
  const results = pending.map(p => ({ p, r: assess(p as any) }));
  const ready = results.filter(x => x.r.verdict === 'ready').map(x => x.p);
  const fix = results.filter(x => x.r.verdict === 'fix').length;
  const look = results.filter(x => x.r.verdict === 'look').length;
  const selfies = results.filter(x => x.r.selfie).length;
  const checking = results.filter(x => x.p.image_url && x.r.selfie === null).length;
  const lessons = examples();
  const fromAdmins = lessons.filter(e => e.source === 'admin').length;
  const m = model();
  const top = topLessons(3);

  const download = () => {
    const blob = new Blob([exportExamples()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `eclat-ai-lessons-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <section className="vd-card eai-panel" aria-labelledby="eai-title">
      <div className="eai-head">
        <BrainCircuit size={22} aria-hidden="true" />
        <div>
          <h2 id="eai-title">ECLAT AI</h2>
          <p>Our own model checks every new application. You only need to look at the ones it is not sure about.</p>
        </div>
      </div>

      <div className="eai-counts">
        <span className="is-ready"><b>{ready.length}</b> ready to approve</span>
        <span className="is-fix"><b>{fix}</b> need fixing</span>
        <span className="is-look"><b>{look}</b> for you to look at</span>
      </div>
      {(selfies > 0 || checking > 0) && (
        <p className="eai-photos">
          {selfies > 0 && `${selfies} use${selfies === 1 ? 's' : ''} a personal photo instead of a logo: use Ask for a brand logo on ${selfies === 1 ? 'it' : 'them'}. `}
          {checking > 0 && `Checking ${checking} picture${checking === 1 ? '' : 's'} on this device…`}
        </p>
      )}

      {ready.length > 0 && (
        <button type="button" className="vd-btn vd-btn-royal" onClick={() => setConfirm(true)}>
          <CheckCircle2 size={16} aria-hidden="true" /> Approve the {ready.length === 1 ? '1 ready shop' : `${ready.length} ready shops`}
        </button>
      )}

      <div className="eai-learn">
        <p>
          <GraduationCap size={16} aria-hidden="true" />{' '}
          {m
            ? `Learned from ${m.trainedOn} decisions (${fromAdmins} made here). It agrees with ${Math.round(m.accuracy * 100)}% of them.`
            : `Still learning: ${lessons.length} of ${MIN_EXAMPLES} decisions needed before it gives its own guess.`}
        </p>
        {top.length > 0 && (
          <p className="eai-top">
            What matters most to this team so far:{' '}
            {top.map(t => `${t.weight > 0 ? '+' : '−'} ${FEATURE_LABEL[t.feature]}`).join(', ')}
          </p>
        )}
        <p className="eai-note">Every approve, reject and ask-for-more you make here teaches it. Lessons are kept on this device: download them to keep a copy or share with another admin.</p>
        <div className="eai-actions">
          <button
            type="button"
            className="vd-btn vd-btn-outline"
            onClick={() => {
              const n = learnFromPast(all as any);
              refresh();
              onToast(n ? `ECLAT AI learned from ${n} shops decided before. Checking their pictures to learn from those too…` : 'No past decisions to learn from yet.', 'success');
              // The pictures of decided shops teach it how this team treats personal photos
              const pics = (all as any[]).filter(p => (p.status === 'APPROVED' || p.status === 'REJECTED') && p.image_url && !photoResult(p.image_url));
              if (pics.length)
                Promise.all(pics.map(p => checkPhoto(p.image_url))).then(() => {
                  train();
                  refresh();
                  onToast(`ECLAT AI checked ${pics.length} more picture${pics.length === 1 ? '' : 's'} and learned from them.`, 'success');
                });
            }}
          >
            <GraduationCap size={16} aria-hidden="true" /> Learn from past decisions
          </button>
          <button type="button" className="vd-btn vd-btn-outline" onClick={download} disabled={lessons.length === 0}>
            <Download size={16} aria-hidden="true" /> Download lessons
          </button>
          <button type="button" className="vd-btn vd-btn-outline" onClick={() => fileRef.current?.click()}>
            <Upload size={16} aria-hidden="true" /> Add lessons from a file
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            hidden
            onChange={async e => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (!f) return;
              try {
                const n = importExamples(await f.text());
                refresh();
                onToast(`Added ${n} lesson${n === 1 ? '' : 's'}.`, 'success');
              } catch (err: any) {
                onToast(err?.message || 'Could not read that file.', 'error');
              }
            }}
          />
        </div>
      </div>

      {confirm && (
        <ConfirmDialog
          title={`Approve ${ready.length} shop${ready.length === 1 ? '' : 's'}?`}
          text={`ECLAT AI found nothing missing on: ${ready
            .slice(0, 6)
            .map(p => p.name)
            .join(', ')}${ready.length > 6 ? ` and ${ready.length - 6} more` : ''}. Each goes live and gets the approval email.`}
          confirmLabel="Approve them"
          onConfirm={async () => {
            await onApproveMany(ready);
            setConfirm(false);
            refresh();
          }}
          onCancel={() => setConfirm(false)}
        />
      )}
    </section>
  );
};
