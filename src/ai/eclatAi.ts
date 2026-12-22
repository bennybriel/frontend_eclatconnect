// ECLAT AI: ECLAT CONNECT's own model for checking shop applications.
//
// No outside AI company and no key: everything runs in the admin's browser.
//  1. Features: each application is turned into numbers (has a logo? how many real words? …)
//  2. Rules:    what our team already knows makes a good shop gives a score and plain reasons
//  3. Learning: every approve / reject / ask-for-more an admin makes is saved as an example, and a
//     small model (logistic regression, written here from scratch) learns from those examples
//     which shops this team approves. The more decisions, the better its guess.
// The examples can be downloaded, so they can later move to the server and train bigger models.

import { Provider } from '../types';
import { blockingIssues, checkProfile, descriptionWords, isFillerDescription } from '../utils/profileQuality';
import { findContacts } from '../chat/offPlatform';
import { savedRegistrationProblem } from '../utils/registration';
import { photoResult } from './photoCheck';

export const MODEL_VERSION = 1;

/** The numbers the model sees. Keep the order: saved examples and learned weights depend on it. */
export const FEATURES = [
  'has_photo',
  'desc_words',
  'desc_filler',
  'desc_contact',
  'desc_price',
  'desc_hours',
  'name_ok',
  'category_set',
  'category_others',
  'area_set',
  'landmark_set',
  'phone_ok',
  'whatsapp_ok',
  'reg_given',
  'reg_ok',
  'reg_photo',
  'blocking',
  'is_artisan',
  // Added with the picture check: filled from photoCheck.ts results, also for older lessons
  'photo_selfie',
] as const;
const SELFIE_AT = FEATURES.indexOf('photo_selfie');
export type FeatureName = (typeof FEATURES)[number];

const has = (v: unknown) => Boolean(String(v ?? '').trim());

/** Turns an application into the model's numbers, each between 0 and 1 */
export function featuresOf(p: Provider & Record<string, any>): number[] {
  const desc = String(p.description || '');
  const issues = checkProfile(p);
  const keys = new Set(issues.map(i => i.key));
  const catName = String(p.category_name || p.category || '').toLowerCase();
  const f: Record<FeatureName, number> = {
    has_photo: has(p.image_url) ? 1 : 0,
    desc_words: Math.min(descriptionWords(desc), 40) / 40,
    desc_filler: isFillerDescription(desc) ? 1 : 0,
    desc_contact: findContacts(desc).length > 0 || keys.has('description_contacts') ? 1 : 0,
    desc_price: keys.has('description_price') ? 0 : 1,
    desc_hours: keys.has('description_hours') ? 0 : 1,
    name_ok: keys.has('name') || keys.has('name_is_person') || keys.has('name_short') ? 0 : 1,
    category_set: has(p.category_id) || has(catName) ? 1 : 0,
    category_others: catName === 'others' || (!has(p.category_id) && has(p.custom_category)) ? 1 : 0,
    area_set: keys.has('location') ? 0 : 1,
    landmark_set: keys.has('landmark') ? 0 : 1,
    phone_ok: keys.has('phone') ? 0 : 1,
    whatsapp_ok: keys.has('whatsapp') ? 0 : 1,
    reg_given: has(p.cac_number) ? 1 : 0,
    reg_ok: has(p.cac_number) && !savedRegistrationProblem(p.cac_number) ? 1 : 0,
    reg_photo: has(p.cac_document_url) ? 1 : 0,
    blocking: Math.min(blockingIssues(issues).length, 5) / 5,
    is_artisan: p.type === 'PROFESSIONAL' ? 1 : 0,
    photo_selfie: photoResult(p.image_url)?.selfie ? 1 : 0,
  };
  return FEATURES.map(k => f[k]);
}

// ---------------------------------------------------------------- 2. Rules

export type Verdict = 'ready' | 'fix' | 'look';

export interface AiResult {
  verdict: Verdict;
  /** 0 to 100: how complete and trustworthy the application looks */
  score: number;
  /** Plain reasons, most important first */
  reasons: string[];
  /** The picture check: true selfie, false logo or work photo, null not checked (yet) */
  selfie: boolean | null;
  /** What the learned model thinks: the chance this team approves it (null until it has learned) */
  learned: number | null;
}

/** The checks our team already uses, as a score and reasons */
function ruleCheck(p: Provider & Record<string, any>): { score: number; reasons: string[]; verdict: Verdict } {
  const issues = checkProfile(p);
  const blocking = blockingIssues(issues);
  const reasons: string[] = [];
  let score = 100;
  let worry = false;

  for (const i of blocking) {
    reasons.push(i.title);
    score -= i.key === 'photo' || i.key === 'description' ? 20 : 12;
  }
  const desc = String(p.description || '');
  if (findContacts(desc).length > 0 && !blocking.some(i => i.key === 'description_contacts')) {
    reasons.push('Description has contact details in it');
    score -= 15;
  }
  // Signs worth a person's eye, even when nothing is missing
  const words = descriptionWords(desc);
  if (/(loan|forex|crypto|bitcoin|investment|double your|giveaway|betting)/i.test(`${p.name} ${desc}`)) {
    reasons.push('Mentions money schemes (loans, crypto, betting): check it is a real business');
    worry = true;
  }
  if (has(p.cac_number) && savedRegistrationProblem(p.cac_number)) {
    reasons.push('Registration number looks wrong');
    score -= 5;
  }
  if (words > 0 && words < 6 && blocking.length === 0) {
    reasons.push('Very short description');
    score -= 10;
  }
  if (has(p.custom_category) && !has(p.category_id)) reasons.push(`Typed their own category: "${p.custom_category}"`);

  // Picture check (photoCheck.ts): a face filling the picture is a personal photo, not a brand logo
  const photo = photoResult(p.image_url);
  if (photo?.selfie) {
    reasons.unshift('Picture looks like a personal photo of someone, not a logo or photo of their work');
    score -= 15;
    worry = true;
  }

  for (const i of issues.filter(x => x.level === 'tip').slice(0, 2)) reasons.push(i.title);
  if (!reasons.length) reasons.push('Everything we check is in place');

  score = Math.max(0, Math.min(100, score));
  const verdict: Verdict = worry ? 'look' : blocking.length > 0 ? 'fix' : score >= 80 ? 'ready' : 'look';
  return { score, reasons, verdict };
}

// ---------------------------------------------------------------- 3. Learning

export type Decision = 'APPROVED' | 'REJECTED' | 'MORE_INFO';

export interface Example {
  id: string;
  name: string;
  x: number[];
  /** The shop picture, so its check result can be added when it finishes (after the decision) */
  img?: string;
  decision: Decision;
  /** 'admin': decided in this page; 'past': taken from shops decided before ECLAT AI */
  source: 'admin' | 'past';
  at: string;
  v: number;
}

interface Model {
  w: number[];
  b: number;
  trainedOn: number;
  accuracy: number;
  at: string;
  v: number;
}

const EX_KEY = 'ec_ai_examples';
const MODEL_KEY = 'ec_ai_model';
/** The model only gives its guess once it has seen enough of both kinds of decision */
export const MIN_EXAMPLES = 20;

const read = <T,>(k: string, d: T): T => {
  try {
    const v = JSON.parse(localStorage.getItem(k) || 'null');
    return v ?? d;
  } catch {
    return d;
  }
};

/** Saved lessons, brought up to the current features: lessons saved before the picture check get
    its result added from the device's picture checks (0 while unknown) */
export const examples = (): Example[] =>
  read<Example[]>(EX_KEY, [])
    .filter(e => e.v === MODEL_VERSION && Array.isArray(e.x) && e.x.length >= SELFIE_AT && e.x.length <= FEATURES.length)
    .map(e => {
      const x = [...e.x];
      while (x.length < FEATURES.length) x.push(0);
      const photo = photoResult(e.img);
      if (photo) x[SELFIE_AT] = photo.selfie ? 1 : 0;
      return { ...e, x };
    });
const saveExamples = (list: Example[]) => localStorage.setItem(EX_KEY, JSON.stringify(list.slice(-5000)));
export const model = (): Model | null => {
  const m = read<Model | null>(MODEL_KEY, null);
  if (m && m.v === MODEL_VERSION && m.w?.length === FEATURES.length) return m;
  // Learned before a feature was added: learn again from the same lessons
  return m ? train() : null;
};

/** Saves an admin decision as a lesson. The latest decision on a shop replaces older ones. */
export function recordDecision(p: Provider & Record<string, any>, decision: Decision, source: Example['source'] = 'admin') {
  const list = examples().filter(e => !(e.id === String(p.id) && (source === 'admin' || e.source === 'past')));
  list.push({ id: String(p.id), name: String(p.name || ''), x: featuresOf(p), img: p.image_url || undefined, decision, source, at: new Date().toISOString(), v: MODEL_VERSION });
  saveExamples(list);
  train();
}

/** Learns from shops decided before ECLAT AI existed (approved and rejected ones) */
export function learnFromPast(providers: (Provider & Record<string, any>)[]): number {
  const known = new Set(examples().filter(e => e.source === 'admin').map(e => e.id));
  const past = providers.filter(p => !known.has(String(p.id)) && (p.status === 'APPROVED' || p.status === 'REJECTED'));
  const list = examples().filter(e => e.source === 'admin');
  for (const p of past)
    list.push({ id: String(p.id), name: String(p.name || ''), x: featuresOf(p), img: p.image_url || undefined, decision: p.status as Decision, source: 'past', at: new Date().toISOString(), v: MODEL_VERSION });
  saveExamples(list);
  train();
  return past.length;
}

const sigmoid = (z: number) => 1 / (1 + Math.exp(-z));
const dot = (w: number[], x: number[]) => w.reduce((s, wi, i) => s + wi * x[i], 0);

/** Trains the model on every saved example: logistic regression by gradient descent */
export function train(): Model | null {
  const data = examples();
  const yes = data.filter(e => e.decision === 'APPROVED').length;
  if (data.length < MIN_EXAMPLES || yes === 0 || yes === data.length) {
    localStorage.removeItem(MODEL_KEY);
    return null;
  }
  // Balance the two kinds, so a team that approves most shops does not teach "approve everything"
  const weightOf = (e: Example) => (e.decision === 'APPROVED' ? data.length / (2 * yes) : data.length / (2 * (data.length - yes)));
  // Decisions made in this page teach more than old, already-changed profiles
  const trust = (e: Example) => (e.source === 'admin' ? 2 : 1);
  let w = new Array(FEATURES.length).fill(0);
  let b = 0;
  const rate = 0.5;
  const l2 = 0.01;
  for (let epoch = 0; epoch < 400; epoch++) {
    const gw = new Array(FEATURES.length).fill(0);
    let gb = 0;
    let total = 0;
    for (const e of data) {
      const y = e.decision === 'APPROVED' ? 1 : 0;
      const k = weightOf(e) * trust(e);
      const err = (sigmoid(dot(w, e.x) + b) - y) * k;
      for (let i = 0; i < w.length; i++) gw[i] += err * e.x[i];
      gb += err;
      total += k;
    }
    w = w.map((wi, i) => wi - rate * (gw[i] / total + l2 * wi));
    b -= rate * (gb / total);
  }
  const right = data.filter(e => (sigmoid(dot(w, e.x) + b) >= 0.5) === (e.decision === 'APPROVED')).length;
  const m: Model = { w, b, trainedOn: data.length, accuracy: right / data.length, at: new Date().toISOString(), v: MODEL_VERSION };
  localStorage.setItem(MODEL_KEY, JSON.stringify(m));
  return m;
}

/** The learned chance (0 to 1) that this team approves the application, or null before learning */
export function learnedChance(p: Provider & Record<string, any>): number | null {
  const m = model();
  return m ? sigmoid(dot(m.w, featuresOf(p)) + m.b) : null;
}

/** What the model has learned matters most, in plain words (for the admin panel) */
export function topLessons(n = 4): { feature: FeatureName; weight: number }[] {
  const m = model();
  if (!m) return [];
  return FEATURES.map((feature, i) => ({ feature, weight: m.w[i] }))
    .sort((a, b) => Math.abs(b.weight) - Math.abs(a.weight))
    .slice(0, n);
}

export const FEATURE_LABEL: Record<FeatureName, string> = {
  has_photo: 'a logo or photo',
  desc_words: 'a longer description',
  desc_filler: 'an empty or filler description',
  desc_contact: 'contact details in the description',
  desc_price: 'prices in the description',
  desc_hours: 'opening hours in the description',
  name_ok: 'a proper shop name',
  category_set: 'a category picked',
  category_others: 'the Others category',
  area_set: 'an area picked',
  landmark_set: 'a landmark',
  phone_ok: 'a correct phone number',
  whatsapp_ok: 'a correct WhatsApp number',
  reg_given: 'a CAC or SMEDAN number',
  reg_ok: 'a well-formed registration number',
  reg_photo: 'a certificate photo',
  blocking: 'missing required details',
  is_artisan: 'being an artisan',
  photo_selfie: 'a personal photo instead of a logo',
};

// ---------------------------------------------------------------- Together

/** ECLAT AI's view of one application: the rules decide, the learned model adds its guess and
    can only make the verdict more careful (never approve what the rules would not) */
export function assess(p: Provider & Record<string, any>): AiResult {
  const r = ruleCheck(p);
  const learned = learnedChance(p);
  let verdict = r.verdict;
  const reasons = [...r.reasons];
  if (learned !== null && verdict === 'ready' && learned < 0.5) {
    verdict = 'look';
    reasons.unshift(`Shops like this were often not approved before (${Math.round(learned * 100)}% chance)`);
  }
  const photo = photoResult(p.image_url);
  return { verdict, score: r.score, reasons, learned, selfie: photo ? photo.selfie : null };
}

/** All saved lessons as a file, for keeping or moving to the server later */
export function exportExamples(): string {
  return JSON.stringify({ model: 'ECLAT AI', version: MODEL_VERSION, features: FEATURES, examples: examples(), learned: model() }, null, 2);
}

/** Adds lessons from a file another admin downloaded */
export function importExamples(text: string): number {
  const data = JSON.parse(text);
  if (data?.version !== MODEL_VERSION || !Array.isArray(data.examples)) throw new Error('This is not an ECLAT AI lessons file for this version.');
  const mine = examples();
  const seen = new Set(mine.map(e => `${e.id}|${e.decision}|${e.at}`));
  const add = (data.examples as Example[]).filter(e => Array.isArray(e.x) && e.x.length >= SELFIE_AT && e.x.length <= FEATURES.length && !seen.has(`${e.id}|${e.decision}|${e.at}`));
  saveExamples([...mine, ...add]);
  train();
  return add.length;
}
