import React, { useEffect, useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ActivityIndicator,
} from 'react-native';
import { AppBackButton, AppButton } from '../components/ui';
import { BUTTON_LABELS } from '../constants/buttonLabels';
import { colors } from '../theme/colors';
import { spacing } from '../theme/spacing';
import { useIsWideLayout } from '../hooks/useIsWideLayout';
import {
  useSplitEditor,
  SplitEditorMemberChips,
  SplitEditorItemTable,
} from '../features/settlement';
import type { ReceiptForSplitEditor } from '../types/settlement';
import { useReceiptImageSourceState } from '../utils/receiptImageSource';
import { ReceiptImageViewer } from '../features/receipt';
import { useUnsavedChangesGuard } from '../hooks/useUnsavedChangesGuard';
import { useThemedLayout } from '../hooks/useThemedLayout';
import { useThemeColors } from '../hooks/useThemeColors';

interface SplitEditorScreenProps {
  receipt: ReceiptForSplitEditor;
  onBack: () => void;
}

export const SplitEditorScreen: React.FC<SplitEditorScreenProps> = ({
  receipt,
  onBack,
}) => {
  const [contentWidth, setContentWidth] = useState(0);
  const isWide = useIsWideLayout({ width: contentWidth });
  const { guardNavigation, allowNavigationAfterSave, onEditStateChange } = useUnsavedChangesGuard('負担を分ける');
  const editor = useSplitEditor(receipt, () => allowNavigationAfterSave(onBack));
  const { screen, cards } = useThemedLayout();
  const c = useThemeColors();
  const image = useReceiptImageSourceState(receipt.imagePath);

  useEffect(() => {
    onEditStateChange(editor.hasChanges, editor.saving);
  }, [editor.hasChanges, editor.saving, onEditStateChange]);

  if (editor.loading) {
    return (
      <View style={[screen.container, styles.centerLoading]}>
        <ActivityIndicator size="large" color={c.link} />
      </View>
    );
  }

  if (editor.loadError) {
    return (
      <View style={[screen.container, styles.centerLoading]}>
        <Text style={[styles.loadErrorText, { color: c.text.main }]}>メンバー情報を取得できませんでした。</Text>
        <AppButton title="再読み込み" variant="outline" onPress={() => void editor.retryLoad()} />
        <AppButton title="戻る" variant="ghost" onPress={() => guardNavigation(onBack)} />
      </View>
    );
  }

  return (
    <View style={screen.container} onLayout={({ nativeEvent }) => setContentWidth(nativeEvent.layout.width)}>
      <View style={[screen.header, styles.headerSplit, !isWide && styles.headerMobile]}>
        <AppBackButton onPress={() => guardNavigation(onBack)} />
        <Text style={[screen.headerTitle, styles.headerTitleSplit]}>負担を分ける</Text>
        <View style={styles.headerRight}>
          {isWide ? <AppButton
            title={BUTTON_LABELS.save}
            onPress={() => void editor.handleSave()}
            loading={editor.saving}
            disabled={editor.saving}
            size="sm"
          /> : null}
        </View>
      </View>

      <SplitEditorMemberChips
        activeMembers={editor.activeMembers}
        inactiveMembers={editor.inactiveMembers}
        onRemoveMember={editor.removeMember}
        onAddMember={editor.addMember}
      />

      <View style={[styles.mainLayout, isWide ? styles.rowLayout : styles.colLayout]}>
        <View style={[styles.imagePane, isWide ? styles.imagePaneWide : styles.imagePaneMobile]}>
          <View style={[cards.chartCard, styles.imageBox]}>
            {image.source ? (
              <ReceiptImageViewer source={image.source} style={styles.receiptImage} />
            ) : (
              <View style={styles.imageMessage}>
                <Text style={[styles.noImageText, { color: c.text.muted }]}>
                  {image.loading ? '画像を読み込み中…' : receipt.imagePath ? '画像を取得できませんでした' : '画像がありません'}
                </Text>
                {receipt.imagePath && !image.loading ? <AppButton title="再読み込み" variant="outline" size="sm" onPress={image.retry} /> : null}
              </View>
            )}
          </View>
        </View>

        <View style={[cards.chartCard, styles.editorPane]}>
          <View style={[styles.editorToolbar, { backgroundColor: c.surface, borderColor: c.border }]}>
            <Text style={[styles.storeName, { color: c.text.main }]}>{receipt.storeName || '店名不明'}</Text>
          </View>

          {editor.hasNegativeItems ? (
            <Text style={[styles.adjustmentNotice, { color: c.text.muted }]}>
              値引きなど負額の明細は現在の負担を維持します。按分がない場合は支払者の負担です。均等割りは負額を除き、合計欄の直接入力はできません。
            </Text>
          ) : null}

          <SplitEditorItemTable
            isWide={isWide}
            receipt={receipt}
            activeMembers={editor.activeMembers}
            editSplits={editor.editSplits}
            receiptTotalAmount={editor.receiptTotalAmount}
            hasNegativeItems={editor.hasNegativeItems}
            onAmountChange={editor.handleAmountChange}
            onPercentChange={editor.handlePercentChange}
            onSplitItemEqually={editor.splitItemEqually}
            onTotalAmountChange={editor.handleTotalAmountChange}
            onTotalPercentChange={editor.handleTotalPercentChange}
            onSplitWholeReceiptEqually={editor.splitWholeReceiptEqually}
            getMemberTotalAmount={editor.getMemberTotalAmount}
          />
        </View>
      </View>
      {!isWide ? <View style={{ padding: spacing.sm, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm, backgroundColor: c.surface, borderTopWidth: 1, borderColor: c.border }}>
        <Text style={{ color: c.text.main, flex: 1 }}>負担合計 ¥{editor.activeMembers.reduce((sum, member) => sum + editor.getMemberTotalAmount(member.id), 0).toLocaleString()} / ¥{editor.receiptTotalAmount.toLocaleString()}</Text>
        <AppButton title="負担を保存" onPress={() => void editor.handleSave()} loading={editor.saving} disabled={editor.saving} size="sm" />
      </View> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  centerLoading: { justifyContent: 'center', alignItems: 'center' },
  loadErrorText: { color: colors.text.main, marginBottom: spacing.md },
  headerSplit: { padding: spacing.lg },
  headerMobile: { padding: spacing.sm },
  headerTitleSplit: { fontSize: 20 },
  headerRight: { minWidth: 72, alignItems: 'flex-end' },
  mainLayout: { flex: 1, padding: spacing.lg, gap: spacing.lg },
  rowLayout: { flexDirection: 'row' },
  colLayout: { flexDirection: 'column', padding: spacing.sm, gap: spacing.sm },
  imagePane: {},
  imagePaneWide: { width: 350, height: '100%', minHeight: 300 },
  imagePaneMobile: { height: 120 },
  imageBox: {
    flex: 1,
    minHeight: undefined,
    justifyContent: 'center',
    overflow: 'hidden',
  },
  receiptImage: { width: '100%', height: '100%' },
  imageMessage: { alignItems: 'center', gap: spacing.sm },
  noImageText: { color: colors.text.muted },
  editorPane: {
    flex: 1,
    minHeight: undefined,
    alignItems: 'stretch',
    overflow: 'hidden',
  },
  editorToolbar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.surface,
  },
  storeName: { fontSize: 18, fontWeight: 'bold', color: colors.text.main },
  adjustmentNotice: { color: colors.text.muted, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
});
