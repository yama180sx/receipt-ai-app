import { afterEach, describe, expect, it, vi } from 'vitest';

const dialogs = vi.hoisted(() => ({ show: vi.fn() }));
vi.mock('./confirmDialog', () => ({ showConfirmDialog: dialogs.show }));
import { guardRouteNavigation, guardUnsavedNavigation, updateUnsavedChanges } from './unsavedChangesRegistry';

describe('unsaved navigation', () => {
  const cleanup: Array<() => void> = [];
  afterEach(() => { cleanup.splice(0).forEach((remove) => remove()); dialogs.show.mockReset(); });

  it('releases route prevention only after confirming discard', () => {
    const release = vi.fn();
    const action = vi.fn();
    cleanup.push(updateUnsavedChanges('one', { dirty: true, saving: false, focused: true, releaseNavigation: release }));
    guardRouteNavigation(action);
    expect(action).not.toHaveBeenCalled();
    expect(release).not.toHaveBeenCalled();
    const buttons = dialogs.show.mock.calls[0][2];
    buttons.find((button: { style?: string }) => button.style === 'destructive').onPress();
    expect(release).toHaveBeenCalledOnce();
    expect(action).toHaveBeenCalledOnce();
    expect(release.mock.invocationCallOrder[0]).toBeLessThan(action.mock.invocationCallOrder[0]);
  });

  it('does not release route prevention for an in-screen change or during save', () => {
    const release = vi.fn();
    const action = vi.fn();
    cleanup.push(updateUnsavedChanges('one', { dirty: true, saving: false, focused: true, releaseNavigation: release }));
    guardUnsavedNavigation(action);
    dialogs.show.mock.calls[0][2].find((button: { style?: string }) => button.style === 'destructive').onPress();
    expect(action).toHaveBeenCalledOnce();
    expect(release).not.toHaveBeenCalled();
    cleanup.push(updateUnsavedChanges('saving', { dirty: true, saving: true, focused: true, releaseNavigation: release }));
    guardRouteNavigation(action);
    expect(action).toHaveBeenCalledOnce();
    expect(release).not.toHaveBeenCalled();
  });
});
