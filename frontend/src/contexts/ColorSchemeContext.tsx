import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useColorScheme } from 'react-native';
import { createOrderedColorSchemeSaver, loadColorSchemePreference, resolveColorSchemePreference, saveColorSchemePreference, type ColorSchemePreference } from '../services/colorSchemeService';

type ColorSchemeContextValue = {
  preference: ColorSchemePreference;
  scheme: 'light' | 'dark';
  ready: boolean;
  loadFailed: boolean;
  retryLoad: () => void;
  setPreference: (value: ColorSchemePreference) => Promise<void>;
};

const ColorSchemeContext = createContext<ColorSchemeContextValue | null>(null);

export function ColorSchemeProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const [preference, setPreferenceState] = useState<ColorSchemePreference>('system');
  const [ready, setReady] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const changed = useRef(false);
  const writeQueue = useRef<ReturnType<typeof createOrderedColorSchemeSaver> | null>(null);
  if (!writeQueue.current) writeQueue.current = createOrderedColorSchemeSaver(saveColorSchemePreference, (value) => {
    changed.current = true;
    setPreferenceState(value);
  });

  useEffect(() => {
    let active = true;
    setReady(false);
    setLoadFailed(false);
    void loadColorSchemePreference().then((value) => {
      if (active && !changed.current) setPreferenceState(value);
    }).catch(() => { if (active) setLoadFailed(true); }).finally(() => { if (active) setReady(true); });
    return () => { active = false; };
  }, [loadAttempt]);

  const retryLoad = useCallback(() => setLoadAttempt((value) => value + 1), []);

  const setPreference = useCallback(async (value: ColorSchemePreference) => {
    await writeQueue.current!(value);
  }, []);
  const scheme = resolveColorSchemePreference(preference, systemScheme);
  const value = useMemo(() => ({ preference, scheme, ready, loadFailed, retryLoad, setPreference }), [preference, scheme, ready, loadFailed, retryLoad, setPreference]);
  return <ColorSchemeContext.Provider value={value}>{children}</ColorSchemeContext.Provider>;
}

export function useColorSchemePreference() {
  const value = useContext(ColorSchemeContext);
  if (!value) throw new Error('ColorSchemeProvider is missing');
  return value;
}
