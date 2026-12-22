// ECLAT AI photo check: is the shop picture a logo or photo of the work, or a selfie?
//
// Uses MediaPipe's free, open-source face and person detectors (Apache 2.0), which runs in the admin's
// browser: the photo is never sent anywhere. Only the detector's program and model files are
// fetched once (pinned versions, below). Results are remembered on this device by picture address.

import { useEffect, useState } from 'react';
// The detector engine ships with our own site (hashed files in the build), so the check does not
// depend on an outside CDN. Only the two small model files still come from Google's model storage.
import wasmLoaderPath from '@mediapipe/tasks-vision/wasm/vision_wasm_internal.js?url';
import wasmBinaryPath from '@mediapipe/tasks-vision/wasm/vision_wasm_internal.wasm?url';

const MODEL = 'https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite';
const CACHE_KEY = 'ec_ai_photo_checks';
const PERSON_MODEL = 'https://storage.googleapis.com/mediapipe-models/object_detector/efficientdet_lite0/float16/1/efficientdet_lite0.tflite';
const CHECK_VERSION = 2;

export interface PhotoResult {
  /** A face takes up a real part of the picture: most likely a personal photo or selfie */
  selfie: boolean;
  faces: number;
  /** Share of the picture covered by the biggest face (0 to 1) */
  faceShare: number;
  confidence: number;
  /** People found, the biggest one's share of the picture (0 to 1) and how sure the detector is */
  people: number;
  personShare: number;
  personConfidence: number;
  v: number;
}

/** When a picture counts as a personal photo. Set from the 132 live shop pictures:
    - close-up selfies: face 12-17% of the picture, confidence 0.87-0.95 (caught)
    - half-body photos: face about 6%, confidence 0.9 (caught by the second bar)
    - flyers with models 2-5%, a banner on a shop front 6% at 0.7, face-like logos at about 0.5 (not caught)
    - full-body photos: face only 3-4%, so a person detector checks them: one person filling 30% or
      more of the picture at 0.85 or surer caught 12 personal photos out of 169 pictures, with one
      perfume flyer caught by mistake. Flyers with several people, hands showing nails or henna, and
      people the detector is unsure of stay below it. */
export const isSelfie = (r: Pick<PhotoResult, 'faceShare' | 'confidence' | 'people' | 'personShare' | 'personConfidence'>) =>
  (r.faceShare >= 0.08 && r.confidence >= 0.7) ||
  (r.faceShare >= 0.05 && r.confidence >= 0.88) ||
  (r.people === 1 && r.personShare >= 0.3 && r.personConfidence >= 0.85);

let cache: Record<string, PhotoResult> | null = null;
const loadCache = () => {
  if (cache) return cache;
  try {
    cache = JSON.parse(localStorage.getItem(CACHE_KEY) || '{}') || {};
  } catch {
    cache = {};
  }
  return cache!;
};
const saveCache = () => {
  const c = loadCache();
  const keys = Object.keys(c);
  // Keep the newest 2,000
  if (keys.length > 2000) for (const k of keys.slice(0, keys.length - 2000)) delete c[k];
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(c));
  } catch {
    /* storage full: results are simply checked again next time */
  }
};

/** The remembered result for a picture, if it was checked before */
export function photoResult(url?: string | null): PhotoResult | null {
  if (!url) return null;
  const r = loadCache()[url];
  // The selfie call is worked out from the measurements each time, so the bar can be tuned
  // without checking every picture again
  return r && r.v === CHECK_VERSION ? { ...r, selfie: isSelfie(r) } : null;
}

// One pair of detectors for the page, made the first time they are needed
let detector: Promise<{ face: any; person: any }> | null = null;
const getDetector = () => {
  if (!detector)
    detector = (async () => {
      const { FaceDetector, ObjectDetector } = await import('@mediapipe/tasks-vision');
      const files = { wasmLoaderPath, wasmBinaryPath };
      const [face, person] = await Promise.all([
        FaceDetector.createFromOptions(files, {
          baseOptions: { modelAssetPath: MODEL },
          runningMode: 'IMAGE',
          minDetectionConfidence: 0.5,
        }),
        ObjectDetector.createFromOptions(files, {
          baseOptions: { modelAssetPath: PERSON_MODEL },
          runningMode: 'IMAGE',
          scoreThreshold: 0.4,
          categoryAllowlist: ['person'],
        }),
      ]);
      return { face, person };
    })().catch(err => {
      detector = null;
      throw err;
    });
  return detector;
};

/** The picture's own bytes, decoded and shrunk to 640px wide (faster, and enough to find a face).
    Reading the bytes avoids the browser's cross-origin picture rules. */
const loadImage = async (url: string): Promise<ImageBitmap> => {
  const res = await fetch(url);
  if (!res.ok) throw new Error('Picture did not load');
  const blob = await res.blob();
  const full = await createImageBitmap(blob);
  if (full.width <= 640) return full;
  full.close();
  return createImageBitmap(blob, { resizeWidth: 640, resizeQuality: 'medium' });
};

// Checks run one at a time, so a long list does not freeze the page
let queue: Promise<unknown> = Promise.resolve();
const listeners = new Set<() => void>();
const notify = () => listeners.forEach(f => f());

/** Checks a picture (or returns the remembered result). Null when it could not be checked. */
export function checkPhoto(url?: string | null): Promise<PhotoResult | null> {
  if (!url) return Promise.resolve(null);
  const known = photoResult(url);
  if (known) return Promise.resolve(known);
  const job = queue.then(async () => {
    const again = photoResult(url);
    if (again) return again;
    try {
      const [d, img] = await Promise.all([getDetector(), loadImage(url)]);
      const found = d.face.detect(img).detections || [];
      const bodies = d.person.detect(img).detections || [];
      const area = img.width * img.height || 1;
      img.close();
      let personShare = 0;
      let personConfidence = 0;
      for (const p of bodies) {
        const b = p.boundingBox;
        const share = b ? (b.width * b.height) / area : 0;
        if (share > personShare) {
          personShare = share;
          personConfidence = p.categories?.[0]?.score ?? 0;
        }
      }
      let faceShare = 0;
      let confidence = 0;
      for (const f of found) {
        const b = f.boundingBox;
        const share = b ? (b.width * b.height) / area : 0;
        if (share > faceShare) {
          faceShare = share;
          confidence = f.categories?.[0]?.score ?? 0;
        }
      }
      const r: PhotoResult = {
        selfie: false,
        faces: found.length,
        faceShare: Math.round(faceShare * 1000) / 1000,
        confidence: Math.round(confidence * 100) / 100,
        people: bodies.length,
        personShare: Math.round(personShare * 100) / 100,
        personConfidence: Math.round(personConfidence * 100) / 100,
        v: CHECK_VERSION,
      };
      r.selfie = isSelfie(r);
      loadCache()[url] = r;
      saveCache();
      notify();
      return r;
    } catch {
      return null;
    }
  });
  queue = job.catch(() => null);
  return job;
}

/** Re-renders when any picture check finishes, and starts checks for the given pictures */
export function usePhotoChecks(urls: (string | null | undefined)[]): void {
  const [, setTick] = useState(0);
  const key = urls.filter(Boolean).join('|');
  useEffect(() => {
    const f = () => setTick(t => t + 1);
    listeners.add(f);
    for (const u of urls) if (u && !photoResult(u)) checkPhoto(u);
    return () => {
      listeners.delete(f);
    };
    // The list of addresses is what matters
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
}
