import { showConfirmDialog } from './confirmDialog';

type Entry = { screenName: string; dirty: boolean; saving: boolean; focused: boolean; releaseNavigation?: () => void };
type DiscardRequest = { screenName: string; action: () => void };
const entries = new Map<string, Entry>();
let pending: DiscardRequest | null = null;
const listeners = new Set<() => void>();

export function subscribeToDiscardRequest(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (!listeners.size) pending = null;
  };
}

export function getDiscardRequest() {
  return pending;
}

export function resolveDiscardRequest(discard: boolean) {
  const request = pending;
  if (!request) return;
  pending = null;
  listeners.forEach((listener) => listener());
  if (discard && !hasSavingScreen()) request.action();
}

function hasSavingScreen() {
  return [...entries.values()].some((entry) => entry.focused && entry.saving);
}

export function confirmDiscard(screenName: string, action: () => void) {
  if (pending || hasSavingScreen()) return;
  if (listeners.size) {
    pending = { screenName, action };
    listeners.forEach((listener) => listener());
    return;
  }
  showConfirmDialog(screenName, '変更を破棄しますか？\n保存していない変更が失われます。', [
    { text: '編集を続ける', style: 'cancel' },
    { text: '破棄する', style: 'destructive', onPress: action },
  ]);
}

export function updateUnsavedChanges(id: string, entry: Entry) {
  entries.set(id, entry);
  return () => {
    if (entries.get(id)?.focused) resolveDiscardRequest(false);
    entries.delete(id);
  };
}

export function setUnsavedChangesFocused(id: string, focused: boolean) {
  const entry = entries.get(id);
  if (entry) {
    entries.set(id, { ...entry, focused });
    if (!focused && entry.focused) resolveDiscardRequest(false);
  }
}

export function setUnsavedChangesState(id: string, state: Pick<Entry, 'dirty' | 'saving'>) {
  const entry = entries.get(id);
  if (entry) entries.set(id, { ...entry, ...state });
}

export function setUnsavedChangesNavigationRelease(id: string, releaseNavigation: () => void) {
  const entry = entries.get(id);
  if (entry) entries.set(id, { ...entry, releaseNavigation });
}

export function hasFocusedUnsavedChanges() {
  return [...entries.values()].some((entry) => entry.focused && (entry.dirty || entry.saving));
}

export function guardUnsavedNavigation(action: () => void) {
  const allEntries = [...entries.values()];
  const focusedEntries = allEntries.filter((entry) => entry.focused);
  const current = focusedEntries.length > 0 ? focusedEntries : allEntries;
  if (current.some((entry) => entry.saving)) return;
  if (pending) return;
  const dirtyEntry = current.find((entry) => entry.dirty);
  if (!dirtyEntry) { action(); return; }
  confirmDiscard(dirtyEntry.screenName, action);
}

/** Confirm before route changes and release any router-level removal prevention. */
export function guardRouteNavigation(action: () => void) {
  guardUnsavedNavigation(() => {
    const allEntries = [...entries.values()];
    const focused = allEntries.filter((entry) => entry.focused);
    for (const entry of focused.length ? focused : allEntries) {
      if (entry.dirty) entry.releaseNavigation?.();
    }
    action();
  });
}
