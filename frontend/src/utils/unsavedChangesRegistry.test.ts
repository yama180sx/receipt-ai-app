import { afterEach, describe, expect, it, vi } from 'vitest';

const dialogs = vi.hoisted(() => ({ show: vi.fn() }));
vi.mock('./confirmDialog', () => ({ showConfirmDialog: dialogs.show }));
import {
  getDiscardRequest, guardRouteNavigation, guardUnsavedNavigation, resolveDiscardRequest,
  setUnsavedChangesState, subscribeToDiscardRequest, updateUnsavedChanges,
} from './unsavedChangesRegistry';

describe('unsaved navigation', () => {
  const cleanup: Array<() => void> = [];
  afterEach(() => { cleanup.splice(0).forEach((remove) => remove()); dialogs.show.mockReset(); });

  it('releases route prevention only after confirming discard', () => {
    const release = vi.fn();
    const action = vi.fn();
    cleanup.push(updateUnsavedChanges('one', { screenName: 'レシート編集', dirty: true, saving: false, focused: true, releaseNavigation: release }));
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
    cleanup.push(updateUnsavedChanges('one', { screenName: 'レシート編集', dirty: true, saving: false, focused: true, releaseNavigation: release }));
    guardUnsavedNavigation(action);
    dialogs.show.mock.calls[0][2].find((button: { style?: string }) => button.style === 'destructive').onPress();
    expect(action).toHaveBeenCalledOnce();
    expect(release).not.toHaveBeenCalled();
    cleanup.push(updateUnsavedChanges('saving', { screenName: '負担を分ける', dirty: true, saving: true, focused: true, releaseNavigation: release }));
    guardRouteNavigation(action);
    expect(action).toHaveBeenCalledOnce();
    expect(release).not.toHaveBeenCalled();
  });

  it('keeps the first requested route and discards only once after confirmation', () => {
    const action = vi.fn();
    const other = vi.fn();
    cleanup.push(subscribeToDiscardRequest(vi.fn()));
    cleanup.push(updateUnsavedChanges('scan', { screenName: '解析結果の確認', dirty: true, saving: false, focused: true }));
    guardRouteNavigation(action);
    guardRouteNavigation(other);
    expect(getDiscardRequest()?.screenName).toBe('解析結果の確認');
    resolveDiscardRequest(false);
    expect(action).not.toHaveBeenCalled();
    guardRouteNavigation(action);
    resolveDiscardRequest(true);
    resolveDiscardRequest(true);
    expect(action).toHaveBeenCalledOnce();
    expect(other).not.toHaveBeenCalled();
    expect(dialogs.show).not.toHaveBeenCalled();
  });

  it('blocks a pending route when saving starts', () => {
    const action = vi.fn();
    cleanup.push(subscribeToDiscardRequest(vi.fn()));
    cleanup.push(updateUnsavedChanges('split', { screenName: '負担を分ける', dirty: true, saving: false, focused: true }));
    guardRouteNavigation(action);
    setUnsavedChangesState('split', { dirty: true, saving: true });
    resolveDiscardRequest(true);
    expect(action).not.toHaveBeenCalled();
  });
});
