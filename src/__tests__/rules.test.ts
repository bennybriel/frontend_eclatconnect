import { describe, expect, it } from 'vitest';
import { isNewSale } from '../routing';
import { rememberCategories, suggestCategory } from '../pages/admin/shopCategory';
import { numberInTextProblem, removeNumbers } from '../chat/offPlatform';
import { isSelfie } from '../ai/photoCheck';

describe('Used items', () => {
  it('brand-new personal sales are shown with Products', () => {
    expect(isNewSale({ request_type: 'PREOWNED_SALE', condition: 'Brand New / Sealed' })).toBe(true);
    expect(isNewSale({ request_type: 'PREOWNED_SALE', condition: 'Used - Good Condition' })).toBe(false);
    expect(isNewSale({ request_type: 'PREOWNED_SALE', condition: 'Fairly Used' })).toBe(false);
    expect(isNewSale({ request_type: 'PRODUCT', condition: 'Brand New / Sealed' })).toBe(false);
  });
});

describe('Category suggestions', () => {
  const perfume = { name: 'SCENTIQUE', description: 'I sell perfumes, body spray and diffusers' } as any;
  it('falls back to a category that exists today', () => {
    rememberCategories(['Fashion & Beauty', 'Food & Groceries', 'Others']);
    expect(suggestCategory(perfume)).toBe('Fashion & Beauty');
  });
  it('uses the sharper category once an admin adds it', () => {
    rememberCategories(['Fashion & Beauty', 'Perfumes & Fragrances', 'Others']);
    expect(suggestCategory(perfume)).toBe('Perfumes & Fragrances');
  });
  it('says nothing when the shop is already in the suggested category', () => {
    rememberCategories(['Fashion & Beauty']);
    expect(suggestCategory({ ...perfume, category_name: 'Fashion & Beauty' })).toBeNull();
  });
});

describe('Numbers in descriptions', () => {
  it('blocks a phone number and leaves ordinary text alone', () => {
    expect(numberInTextProblem('Call 08031112233 to order')).not.toBe('');
    expect(numberInTextProblem('Cakes from N3,500. Open 8am to 9pm.')).toBe('');
  });
  it('removes the number and keeps the rest', () => {
    const r = removeNumbers('We bake cakes. WhatsApp 08031112233 to order.');
    expect(r.changed).toBe(true);
    expect(r.text).not.toMatch(/0803/);
    expect(r.text).toMatch(/We bake cakes/);
    expect(removeNumbers('No number here.').changed).toBe(false);
  });
});

describe('Personal photo check', () => {
  const base = { faceShare: 0, confidence: 0, people: 0, personShare: 0, personConfidence: 0 };
  it('catches a close-up selfie', () => expect(isSelfie({ ...base, faceShare: 0.15, confidence: 0.95 })).toBe(true));
  it('catches a full-body photo of one person', () => expect(isSelfie({ ...base, faceShare: 0.03, confidence: 0.8, people: 1, personShare: 0.4, personConfidence: 0.92 })).toBe(true));
  it('leaves a flyer with several people alone', () => expect(isSelfie({ ...base, faceShare: 0.03, confidence: 0.9, people: 3, personShare: 0.33, personConfidence: 0.8 })).toBe(false));
  it('leaves a hand showing nails alone', () => expect(isSelfie({ ...base, people: 1, personShare: 0.8, personConfidence: 0.7 })).toBe(false));
  it('leaves a logo alone', () => expect(isSelfie(base)).toBe(false));
});

import { safeUrl } from '../utils/safeUrl';
describe('Safe links', () => {
  it('keeps our own paths and web links', () => {
    expect(safeUrl('/api/public/media/abc')).toBe('/api/public/media/abc');
    expect(safeUrl('https://example.com/a.jpg')).toBe('https://example.com/a.jpg');
  });
  it('blocks script and data links', () => {
    expect(safeUrl('javascript:alert(1)')).toBe('#');
    expect(safeUrl(' JavaScript:alert(1)')).toBe('#');
    expect(safeUrl('data:text/html,<script>alert(1)</script>')).toBe('#');
    expect(safeUrl('//evil.example/x')).not.toBe('//evil.example/x');
    expect(safeUrl('')).toBe('#');
  });
});
