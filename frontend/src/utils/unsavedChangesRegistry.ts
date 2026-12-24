import { showConfirmDialog } from './confirmDialog';

type Entry = { dirty: boolean; saving: boolean; focused: boolean; releaseNavigation?: () => void };
const entries = new Map<string, Entry>();

export function updateUnsavedChanges(id: string, entry: Entry) {
  entries.set(id, entry);
  return () => { entries.delete(id); };
}

export function setUnsavedChangesFocused(id: string, focused: boolean) {
  const entry = entries.get(id);
  if (entry) entries.set(id, { ...entry, focused });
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
  if (!current.some((entry) => entry.dirty)) { action(); return; }
  showConfirmDialog('変更を破棄しますか？', '保存していない変更が失われます。', [
    { text: '編集を続ける', style: 'cancel' },
    { text: '破棄する', style: 'destructive', onPress: action },
  ]);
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
