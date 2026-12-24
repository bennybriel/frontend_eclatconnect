import { describe, expect, it } from 'vitest';
import { seasonAt, untilNextSwitch } from '../utils/season';

const at = (iso: string) => seasonAt(Date.parse(iso))?.key ?? null;

describe('seasons switch by themselves, on Nigerian time', () => {
  it('shows Christmas for the whole of December', () => {
    expect(at('2026-11-30T23:59:59+01:00')).toBe(null);
    expect(at('2026-12-01T00:00:00+01:00')).toBe('christmas');
    expect(at('2026-12-25T12:00:00+01:00')).toBe('christmas');
    expect(at('2026-12-31T23:59:59+01:00')).toBe('christmas');
  });
  it('changes to New Year at 12 midnight on 1 January', () => {
    expect(at('2027-01-01T00:00:00+01:00')).toBe('new-year');
    // The same moment written as UTC
    expect(at('2026-12-31T23:00:00Z')).toBe('new-year');
    expect(at('2026-12-31T22:59:59Z')).toBe('christmas');
  });
  it('goes back to normal after one week', () => {
    expect(at('2027-01-07T23:59:59+01:00')).toBe('new-year');
    expect(at('2027-01-08T00:00:00+01:00')).toBe(null);
    expect(at('2027-12-25T12:00:00+01:00')).toBe(null);
  });
  it('knows when the next switch is', () => {
    expect(untilNextSwitch(Date.parse('2026-12-31T23:59:00+01:00'))).toBe(60000);
    expect(untilNextSwitch(Date.parse('2027-01-08T00:00:00+01:00'))).toBe(null);
  });
});
