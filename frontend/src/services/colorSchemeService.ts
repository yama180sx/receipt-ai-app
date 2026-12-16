import AsyncStorage from '@react-native-async-storage/async-storage';

export type ColorSchemePreference = 'system' | 'light' | 'dark';
export type ResolvedColorScheme = 'light' | 'dark';
const STORAGE_KEY = '@recaipt_color_scheme_preference';

export function resolveColorSchemePreference(preference: ColorSchemePreference, systemScheme: 'light' | 'dark' | null | undefined): ResolvedColorScheme {
  return preference === 'system' ? (systemScheme === 'dark' ? 'dark' : 'light') : preference;
}

export async function loadColorSchemePreference(): Promise<ColorSchemePreference> {
  const value = await AsyncStorage.getItem(STORAGE_KEY);
  return value === 'light' || value === 'dark' || value === 'system' ? value : 'system';
}

export async function saveColorSchemePreference(value: ColorSchemePreference): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEY, value);
}

/** 同時に変更が要求されても、保存順と選択順を一致させる。 */
export function createOrderedColorSchemeSaver(
  save: (value: ColorSchemePreference) => Promise<void>,
  onSaved: (value: ColorSchemePreference) => void,
) {
  let pending: Promise<void> = Promise.resolve();
  return (value: ColorSchemePreference): Promise<void> => {
    const write = pending.catch(() => {}).then(async () => {
      await save(value);
      onSaved(value);
    });
    pending = write;
    return write;
  };
}
