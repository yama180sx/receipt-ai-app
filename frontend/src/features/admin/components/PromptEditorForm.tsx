import React from 'react';
import { View, Text } from 'react-native';
import { AppButton, AppFormField, AppTextInput } from '../../../components/ui';
import { BUTTON_LABELS } from '../../../constants/buttonLabels';
import { cardStyles } from '../../../theme/cardStyles';
import type { PromptEditorFormState } from '../hooks/usePromptEditor';
import { usePromptEditorStyles } from '../styles/promptEditorStyles';

type Props = {
  isCreatingNew: boolean;
  form: PromptEditorFormState;
  isSaving: boolean;
  onFieldChange: <K extends keyof PromptEditorFormState>(
    key: K,
    value: PromptEditorFormState[K]
  ) => void;
  onCancel: () => void;
  onSave: (mode: 'activate' | 'draft' | 'overwrite') => void;
};

export const PromptEditorForm: React.FC<Props> = ({
  isCreatingNew,
  form,
  isSaving,
  onFieldChange,
  onCancel,
  onSave,
}) => {
  const styles = usePromptEditorStyles();
  return (
  <View style={[cardStyles.listCard, styles.formContainer]}>
    <View style={styles.formHeader}>
      <Text style={styles.formTitle}>
        {isCreatingNew ? '新規プロンプトの作成' : 'プロンプトの編集'}
      </Text>
      <AppButton title={BUTTON_LABELS.cancel} onPress={onCancel} variant="ghost" size="sm" />
    </View>

    <AppFormField label="識別名 (管理用)">
      <AppTextInput
        value={form.name}
        onChangeText={(value) => onFieldChange('name', value)}
        placeholder="例: テスト用(外税修正版)"
      />
    </AppFormField>

    <AppFormField label="System Prompt">
      <AppTextInput
        variant="textarea"
        style={styles.promptTextArea}
        value={form.systemPrompt}
        onChangeText={(value) => onFieldChange('systemPrompt', value)}
      />
    </AppFormField>

    <AppFormField label="Domain Hints (JSON形式)">
      <AppTextInput
        variant="textarea"
        style={styles.jsonTextArea}
        inputStyle={styles.jsonInputFont}
        value={form.domainHints}
        onChangeText={(value) => onFieldChange('domainHints', value)}
        autoCapitalize="none"
        autoCorrect={false}
        placeholder={`{\n  "gas_station": "ヒント..."\n}`}
      />
    </AppFormField>

    <AppButton
      title="新しい版を保存して使用"
      onPress={() => onSave('activate')}
      loading={isSaving}
      disabled={isSaving}
      fullWidth
      size="lg"
    />
    <AppButton title="下書きとして保存" onPress={() => onSave('draft')} disabled={isSaving} variant="outline" fullWidth />
    {!isCreatingNew ? <AppButton title="この版に上書き" onPress={() => onSave('overwrite')} disabled={isSaving} variant="outline" fullWidth /> : null}
    {!isCreatingNew ? <Text style={styles.cardDesc}>上書きすると、この版の変更前の内容は残りません。使用中の版への上書きはすぐに反映されます。</Text> : null}
  </View>
  );
};
