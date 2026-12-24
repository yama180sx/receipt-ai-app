import React, { useRef, useState } from 'react';
import { useDisplayMode } from '../contexts/DisplayModeContext';
import type { DisplayLayoutMode } from '../services/displayModeService';
import { showAlert } from '../utils/alertMessage';
import { DisplaySettingOptions } from './DisplaySettingOptions';

const options: { value: DisplayLayoutMode; label: string }[] = [
  { value: 'auto', label: '自動' },
  { value: 'mobile', label: 'スマホ' },
  { value: 'web', label: 'Web' },
];

export function DisplayModeSettings() {
  const { mode, setMode, isReady } = useDisplayMode();
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  const choose = async (next: DisplayLayoutMode) => {
    if (savingRef.current || next === mode) return;
    savingRef.current = true;
    setSaving(true);
    try {
      await setMode(next);
    } catch {
      showAlert('設定を保存できませんでした', 'もう一度お試しください。');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <DisplaySettingOptions
      title="表示幅"
      description="この端末に保存します。「スマホ」では1列で表示します。2列に必要な幅がない場合も1列で表示します。"
      options={options}
      selectedValue={isReady ? mode : null}
      disabled={!isReady || saving}
      onSelect={(next) => void choose(next)}
    />
  );
}
