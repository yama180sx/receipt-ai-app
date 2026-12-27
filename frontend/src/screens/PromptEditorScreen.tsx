import React, { useEffect } from 'react';
import { View, Text, ScrollView, ActivityIndicator } from 'react-native';

import { AppBackButton, AppButton } from '../components/ui';
import { useThemeColors } from '../hooks/useThemeColors';
import { screenLayout } from '../theme/screenLayout';
import {
  usePromptEditor,
  PromptEditorForm,
  PromptEditorList,
} from '../features/admin';
import { usePromptEditorStyles } from '../features/admin/styles/promptEditorStyles';
import { useThemedLayout } from '../hooks/useThemedLayout';
import { useUnsavedChangesGuard } from '../hooks/useUnsavedChangesGuard';

interface PromptEditorScreenProps {
  onBack: () => void;
}

export const PromptEditorScreen: React.FC<PromptEditorScreenProps> = ({ onBack }) => {
  const editor = usePromptEditor();
  const styles = usePromptEditorStyles();
  const { screen } = useThemedLayout();
  const colors = useThemeColors();
  const { guard, guardNavigation, onEditStateChange } = useUnsavedChangesGuard('プロンプト管理');
  useEffect(() => onEditStateChange(editor.isDirty, editor.isSaving), [editor.isDirty, editor.isSaving, onEditStateChange]);

  if (editor.isLoading && editor.templates.length === 0) {
    return (
      <View style={[screen.container, styles.center]}>
        <ActivityIndicator size="large" color={colors.link} />
        <Text style={styles.loadingText}>プロンプトを読み込み中...</Text>
      </View>
    );
  }

  return (
    <View style={[screen.container, styles.containerAdmin]}>
      <View style={[screen.header, styles.headerAdmin]}>
        <AppBackButton onPress={() => guardNavigation(onBack)} />
        <Text style={screen.headerTitle}>プロンプト管理</Text>
        <View style={{ width: 60 }} />
      </View>

      <ScrollView contentContainerStyle={[screenLayout.scrollContent, styles.contentContainer]}>
        {!editor.isFormVisible ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <AppButton title="初回解析" onPress={() => editor.setSelectedKey('RECEIPT_ANALYSIS')} variant={editor.selectedKey === 'RECEIPT_ANALYSIS' ? 'primary' : 'outline'} />
          <AppButton title="再解析" onPress={() => editor.setSelectedKey('RECEIPT_ANALYSIS_REPAIR')} variant={editor.selectedKey === 'RECEIPT_ANALYSIS_REPAIR' ? 'primary' : 'outline'} />
        </View> : null}
        {editor.loadError ? (
          <View style={styles.errorContainer}>
            <Text style={styles.errorText}>{editor.loadError}</Text>
            <AppButton title="再読み込み" variant="outline" onPress={() => void editor.fetchPrompts()} />
          </View>
        ) : null}
        {editor.error ? (
          <View style={styles.errorContainer}>
            <Text style={styles.errorText}>{editor.error}</Text>
          </View>
        ) : null}

        {editor.isFormVisible ? (
          <PromptEditorForm
            isCreatingNew={editor.isCreatingNew}
            form={editor.form}
            isSaving={editor.isSaving}
            onFieldChange={editor.updateFormField}
            onCancel={() => guard(editor.cancelForm)}
            onSave={(mode) => void editor.handleSave(mode)}
          />
        ) : !editor.loadError ? (
          <PromptEditorList
            templates={editor.templates}
            disabled={editor.isMutating}
            onCreate={editor.openCreateForm}
            onEdit={editor.openEditForm}
            onActivate={(id) => void editor.handleActivate(id)}
            onDelete={editor.handleDelete}
          />
        ) : null}
      </ScrollView>
    </View>
  );
};
