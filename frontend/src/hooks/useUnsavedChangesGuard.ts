import { useCallback, useEffect, useId, useState } from 'react';
import { Platform } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { guardUnsavedNavigation, setUnsavedChangesFocused, setUnsavedChangesState, updateUnsavedChanges } from '../utils/unsavedChangesRegistry';

/** 編集内容の破棄とWebでの離脱を確認する。 */
export function useUnsavedChangesGuard() {
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const id = useId();
  const onEditStateChange = useCallback((hasChanges: boolean, isSaving: boolean) => {
    setDirty(hasChanges);
    setSaving(isSaving);
  }, []);

  useEffect(() => updateUnsavedChanges(id, { dirty, saving, focused: false }), [id]);
  useEffect(() => setUnsavedChangesState(id, { dirty, saving }), [id, dirty, saving]);

  useFocusEffect(useCallback(() => {
    setUnsavedChangesFocused(id, true);
    return () => setUnsavedChangesFocused(id, false);
  }, [id]));

  const guard = useCallback((action: () => void) => {
    guardUnsavedNavigation(action);
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'web' || (!dirty && !saving)) return;
    const beforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', beforeUnload);
    return () => window.removeEventListener('beforeunload', beforeUnload);
  }, [dirty, saving]);

  return { guard, onEditStateChange };
}
