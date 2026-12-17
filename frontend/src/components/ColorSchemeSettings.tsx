import React, { useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { AppButton } from './ui';
import { useColorSchemePreference } from '../contexts/ColorSchemeContext';
import type { ColorSchemePreference } from '../services/colorSchemeService';
import { showAlert } from '../utils/alertMessage';
import { useThemeColors } from '../hooks/useThemeColors';

const options: { value: ColorSchemePreference; label: string }[] = [
  { value: 'system', label: '端末に合わせる' },
  { value: 'light', label: '明るい' },
  { value: 'dark', label: '暗い' },
];

/** 端末ごとの表示色を選択する。 */
export function ColorSchemeSettings() {
  const { preference, ready, loadFailed, retryLoad, setPreference } = useColorSchemePreference();
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const c = useThemeColors();
  const hasLoadedPreference = ready && !loadFailed;
  const choose = async (next: ColorSchemePreference) => {
    if (savingRef.current || next === preference) return;
    savingRef.current = true;
    setSaving(true);
    try { await setPreference(next); }
    catch { showAlert('設定を保存できませんでした', 'もう一度お試しください。'); }
    finally { savingRef.current = false; setSaving(false); }
  };
  return <View style={{ gap: 8 }}>
    <Text style={{ color: c.text.main, fontWeight: '600' }}>画面の色</Text>
    <Text style={{ color: c.text.muted }}>この端末に保存します。初期設定は端末に合わせます。</Text>
    {loadFailed ? <><Text style={{ color: c.semantic.deficit.text }}>保存済みの設定を読み込めませんでした。</Text><AppButton title="再読み込み" variant="outline" onPress={retryLoad} /></> : null}
    {options.map((option) => <AppButton key={option.value} title={`${hasLoadedPreference && preference === option.value ? '✓ ' : ''}${option.label}`} selected={hasLoadedPreference && preference === option.value} variant={hasLoadedPreference && preference === option.value ? 'primary' : 'outline'} disabled={!hasLoadedPreference || saving} onPress={() => void choose(option.value)} />)}
  </View>;
}
