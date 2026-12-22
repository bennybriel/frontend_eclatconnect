import { beforeEach, describe, expect, it } from 'vitest';
import { acceptedSummary, blockingIssues, checkProfile, setAccepted } from '../utils/profileQuality';

const shop = (over: Record<string, unknown> = {}) =>
  ({
    id: 'shop-1',
    type: 'BUSINESS',
    name: 'Grace Kitchen',
    description: 'Rice and stew.',
    image_url: '/api/public/media/x',
    category_id: 'c1',
    location_id: 'l1',
    landmark: '',
    phone: '08031112233',
    whatsapp: '08031112233',
    ...over,
  }) as any;

describe('Good enough checks', () => {
  beforeEach(() => localStorage.clear());

  it('a short description blocks approval until an admin accepts it', () => {
    expect(blockingIssues(checkProfile(shop())).map(i => i.key)).toContain('description_short');
    setAccepted('shop-1', 'description_short', true);
    const issues = checkProfile(shop());
    expect(blockingIssues(issues).map(i => i.key)).not.toContain('description_short');
    expect(issues.find(i => i.key === 'description_short')?.accepted).toBe(true);
    expect(acceptedSummary('shop-1')).toBe('description');
  });

  it('only applies to the shop it was accepted for', () => {
    setAccepted('shop-1', 'description_short', true);
    expect(blockingIssues(checkProfile(shop({ id: 'shop-2' }))).map(i => i.key)).toContain('description_short');
  });

  it('can never overlook facts the server needs', () => {
    setAccepted('shop-1', 'whatsapp', true);
    expect(blockingIssues(checkProfile(shop({ whatsapp: '' }))).map(i => i.key)).toContain('whatsapp');
  });

  it('Undo makes it block again', () => {
    setAccepted('shop-1', 'landmark', true);
    setAccepted('shop-1', 'landmark', false);
    expect(blockingIssues(checkProfile(shop())).map(i => i.key)).toContain('landmark');
    expect(acceptedSummary('shop-1')).toBe('');
  });
});
