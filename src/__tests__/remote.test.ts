import { describe, it, expect } from 'vitest';
import { REMOTE_LINE, isRemote, isRemoteArea, setRemoteLine, withoutRemoteLine, hasRemoteLine, canWorkRemotely, noteRemoteField, serverHasRemoteField, remoteArea } from '../utils/remote';

describe('Remote work', () => {
  it('knows online areas', () => {
    expect(isRemoteArea('Online / Remote')).toBe(true);
    expect(isRemoteArea('Remote')).toBe(true);
    expect(isRemoteArea('Under G')).toBe(false);
    expect(remoteArea([{ area: 'Aroje' }, { area: 'Online' }])?.area).toBe('Online');
  });

  it('adds and removes the Works online line without touching the rest', () => {
    const d = 'I build websites for small businesses.';
    const on = setRemoteLine(d, true);
    expect(on).toBe(`${d}\n${REMOTE_LINE}`);
    expect(hasRemoteLine(on)).toBe(true);
    expect(setRemoteLine(on, true)).toBe(on); // never added twice
    expect(setRemoteLine(on, false)).toBe(d);
    expect(withoutRemoteLine(`${d}\n${REMOTE_LINE}\nHome service: I come to you`)).toBe(`${d}\nHome service: I come to you`);
  });

  it('finds freelancers who work online', () => {
    expect(isRemote({ type: 'PROFESSIONAL', description: `Logos.\n${REMOTE_LINE}` })).toBe(true);
    expect(isRemote({ type: 'PROFESSIONAL', works_remotely: true })).toBe(true);
    expect(isRemote({ type: 'PROFESSIONAL', location_area: 'Online / Remote' })).toBe(true);
    expect(isRemote({ type: 'PROFESSIONAL', location_area: 'Under G', description: 'I sew.' })).toBe(false);
    expect(isRemote(null)).toBe(false);
  });

  it('offers it to artisans and service businesses, not product shops', () => {
    expect(canWorkRemotely({ type: 'PROFESSIONAL' })).toBe(true);
    expect(canWorkRemotely({ type: 'BUSINESS', category_name: 'Web & Tech' })).toBe(true);
    expect(canWorkRemotely({ type: 'BUSINESS', category_name: 'Academic Writing' })).toBe(true);
    expect(canWorkRemotely({ type: 'BUSINESS', category_name: 'Graphic Design' })).toBe(true);
    expect(canWorkRemotely({ type: 'BUSINESS', category_name: 'Fashion design' })).toBe(false);
    expect(canWorkRemotely({ type: 'BUSINESS', category_name: 'Apparel' })).toBe(false);
    expect(canWorkRemotely({ type: 'BUSINESS', category_name: 'Food & Drinks' })).toBe(false);
  });

  it('learns when the server sends works_remotely', () => {
    noteRemoteField([{ id: 'a' }]);
    expect(serverHasRemoteField()).toBe(false);
    noteRemoteField([{ id: 'b', works_remotely: false }]);
    expect(serverHasRemoteField()).toBe(true);
  });
});
