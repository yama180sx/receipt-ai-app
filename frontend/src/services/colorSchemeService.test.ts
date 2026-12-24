import { beforeEach, describe, expect, it, vi } from 'vitest';

const storage = vi.hoisted(() => ({ getItem: vi.fn(), setItem: vi.fn() }));
vi.mock('@react-native-async-storage/async-storage', () => ({ default: storage }));

import { createOrderedColorSchemeSaver, loadColorSchemePreference, resolveColorSchemePreference, saveColorSchemePreference } from './colorSchemeService';

describe('color scheme preference', () => {
  beforeEach(() => vi.resetAllMocks());

  it('defaults to system for missing or invalid values', async () => {
    storage.getItem.mockResolvedValueOnce(null).mockResolvedValueOnce('invalid');
    await expect(loadColorSchemePreference()).resolves.toBe('system');
    await expect(loadColorSchemePreference()).resolves.toBe('system');
  });

  it('restores and saves the chosen preference', async () => {
    storage.getItem.mockResolvedValue('dark');
    await expect(loadColorSchemePreference()).resolves.toBe('dark');
    await saveColorSchemePreference('light');
    expect(storage.setItem).toHaveBeenCalledWith('@recaipt_color_scheme_preference', 'light');
  });

  it('reports storage failures to the caller', async () => {
    storage.getItem.mockRejectedValue(new Error('read failed'));
    await expect(loadColorSchemePreference()).rejects.toThrow('read failed');
    storage.setItem.mockRejectedValue(new Error('storage failed'));
    await expect(saveColorSchemePreference('dark')).rejects.toThrow('storage failed');
  });

  it('follows the system only when system is selected', () => {
    expect(resolveColorSchemePreference('system', 'dark')).toBe('dark');
    expect(resolveColorSchemePreference('system', 'light')).toBe('light');
    expect(resolveColorSchemePreference('system', null)).toBe('light');
    expect(resolveColorSchemePreference('light', 'dark')).toBe('light');
    expect(resolveColorSchemePreference('dark', 'light')).toBe('dark');
  });

  it('serializes rapid changes and continues after a failed write', async () => {
    let finishFirst!: () => void;
    const first = new Promise<void>((resolve) => { finishFirst = resolve; });
    const save = vi.fn().mockReturnValueOnce(first).mockRejectedValueOnce(new Error('failed')).mockResolvedValueOnce(undefined);
    const onSaved = vi.fn();
    const write = createOrderedColorSchemeSaver(save, onSaved);
    const firstWrite = write('dark');
    const secondWrite = write('light');
    const thirdWrite = write('system');
    await vi.waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    finishFirst();
    await firstWrite;
    await expect(secondWrite).rejects.toThrow('failed');
    await thirdWrite;
    expect(save.mock.calls.map(([value]) => value)).toEqual(['dark', 'light', 'system']);
    expect(onSaved.mock.calls.map(([value]) => value)).toEqual(['dark', 'system']);
  });
});
