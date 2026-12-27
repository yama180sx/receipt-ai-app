import { useCallback, useEffect, useId, useState } from 'react';
import { Platform } from 'react-native';
import { useFocusEffect, usePreventRemove } from 'expo-router';
import { guardRouteNavigation, guardUnsavedNavigation, setUnsavedChangesFocused, setUnsavedChangesNavigationRelease, setUnsavedChangesState, updateUnsavedChanges } from '../utils/unsavedChangesRegistry';

/** 編集内容の破棄とWebでの離脱を確認する。 */
export function useUnsavedChangesGuard(screenName: string) {
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const id = useId();
  const onEditStateChange = useCallback((hasChanges: boolean, isSaving: boolean) => {
    setDirty(hasChanges);
    setSaving(isSaving);
  }, []);

  useEffect(() => updateUnsavedChanges(id, { screenName, dirty, saving, focused: false }), [id, screenName]);
  useEffect(() => setUnsavedChangesState(id, { dirty, saving }), [id, dirty, saving]);

  useFocusEffect(useCallback(() => {
    setUnsavedChangesFocused(id, true);
    return () => setUnsavedChangesFocused(id, false);
  }, [id]));

  const guard = useCallback((action: () => void) => {
    guardUnsavedNavigation(action);
  }, []);

  const disablePrevention = usePreventRemove(Platform.OS === 'web' && (dirty || saving), ({ repeat }) => {
    guardUnsavedNavigation(() => {
      setDirty(false);
      repeat();
    });
  });
  useEffect(() => {
    setUnsavedChangesNavigationRelease(id, () => {
      if (Platform.OS === 'web') {
        setDirty(false);
        disablePrevention();
      }
    });
  }, [id, disablePrevention]);

  const guardNavigation = useCallback((action: () => void) => guardRouteNavigation(action), []);
  const allowNavigationAfterSave = useCallback((action: () => void) => {
    if (Platform.OS === 'web') {
      setDirty(false);
      setSaving(false);
      disablePrevention();
    }
    action();
  }, [disablePrevention]);

  useEffect(() => {
    if (Platform.OS !== 'web' || (!dirty && !saving)) return;
    const beforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', beforeUnload);
    return () => window.removeEventListener('beforeunload', beforeUnload);
  }, [dirty, saving]);

  return { guard, guardNavigation, allowNavigationAfterSave, onEditStateChange };
}
