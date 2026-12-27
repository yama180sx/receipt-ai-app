import { ResponsiveColumns } from '../components/ResponsiveColumns';
import { useThemeColors } from '../hooks/useThemeColors';
import { useThemedStyles } from '../hooks/useThemedStyles';
import { useThemedLayout } from '../hooks/useThemedLayout';
import React, { useEffect } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { AppBackButton, AppButton, AppFormField, AppTextInput } from '../components/ui';
import { useProductClassificationReclassification } from '../features/admin';
import { showConfirmDialog } from '../utils/confirmDialog';
import { cardStyles } from '../theme/cardStyles';
import { screenLayout } from '../theme/screenLayout';
import { spacing } from '../theme/spacing';
import { useUnsavedChangesGuard } from '../hooks/useUnsavedChangesGuard';

type Props = { onBack: () => void };

const statusLabels = {
  unclassified: '未分類',
  needs_review: '要確認',
} as const;

export function ProductClassificationReclassificationScreen({ onBack }: Props) {
  const { colors, styles } = useThemedStyles(createStyles);
  const { screen } = useThemedLayout();
  const reclassification = useProductClassificationReclassification();
  const { guardNavigation, onEditStateChange } = useUnsavedChangesGuard('既存明細の再分類');
  useEffect(() => onEditStateChange(reclassification.isDirty, reclassification.running), [onEditStateChange, reclassification.isDirty, reclassification.running]);

  const confirmRun = () => {
    showConfirmDialog(
      '既存明細を再分類',
      '対象の未分類・要確認明細を現在の辞書で再評価します。手動確定済み明細は変更しません。実行結果は監査ログに保存されます。',
      [
        { text: 'キャンセル', style: 'cancel' },
        { text: '再分類を実行', style: 'destructive', onPress: () => void reclassification.run() },
      ]
    );
  };

  return (
    <View style={[screen.container, styles.container]}>
      <View style={[screen.header, styles.header]}>
        <AppBackButton onPress={() => guardNavigation(onBack)} />
        <Text style={screen.headerTitle}>既存明細の再分類</Text>
        <View style={styles.headerSpacer} />
      </View>
      <ScrollView contentContainerStyle={[screenLayout.scrollContent, styles.content]}>
        <View style={[cardStyles.listCard, styles.notice]}>
          <Text style={styles.noticeTitle}>管理者向け操作</Text>
          <Text style={styles.noticeText}>標準辞書・世帯辞書の最新内容で、未分類または要確認の既存明細を再評価します。手動確定済み明細は対象外です。</Text>
        </View>

        <ResponsiveColumns left={
        <View style={cardStyles.section}>
          <Text style={styles.label}>対象状態</Text>
          <View style={styles.statusButtons}>
            {(Object.keys(statusLabels) as Array<keyof typeof statusLabels>).map((status) => (
              <AppButton
                key={status}
                title={`${reclassification.statuses.includes(status) ? '✓ ' : ''}${statusLabels[status]}`}
                variant={reclassification.statuses.includes(status) ? 'primary' : 'secondary'}
                onPress={() => reclassification.toggleStatus(status)}
                style={styles.statusButton}
              />
            ))}
          </View>
          <AppFormField label="開始日（任意、YYYY-MM-DD）">
            <AppTextInput value={reclassification.startDate} onChangeText={reclassification.setStartDate} placeholder="例: 2026-08-01" autoCapitalize="none" />
          </AppFormField>
          <AppFormField label="終了日（任意、指定日の翌日以降を除外）">
            <AppTextInput value={reclassification.endDate} onChangeText={reclassification.setEndDate} placeholder="例: 2026-09-01" autoCapitalize="none" />
          </AppFormField>
          <AppFormField label="最大件数（1〜500）" error={reclassification.validationError ?? undefined}>
            <AppTextInput value={reclassification.limit} onChangeText={reclassification.setLimit} keyboardType="number-pad" />
          </AppFormField>
          {reclassification.storageError ? <Text style={styles.noticeText}>実行情報を保存できません。アプリを再起動してからお試しください。</Text> : null}
          {reclassification.pending ? <Text style={styles.noticeText}>前回の実行結果を確認中です。再送時は前回の条件を使用し、別の実行を開始しません。</Text> : null}
          <AppButton title={reclassification.pending ? '前回の実行を確認' : '再分類を実行'} variant={reclassification.pending ? 'outline' : 'dangerFilled'} fullWidth loading={reclassification.running} disabled={!reclassification.storageReady || reclassification.storageError} onPress={confirmRun} />
        </View>

        } right={<>
        {reclassification.result ? <ResultView result={reclassification.result} /> : null}
        <View style={cardStyles.section}>
          <Text style={styles.resultTitle}>最近の実行履歴</Text>
          <Text style={styles.noticeText}>結果が不明な場合は、再実行する前に履歴を更新して確認してください。</Text>
          <AppButton title="履歴を更新" variant="outline" loading={reclassification.historyLoading} onPress={() => void reclassification.loadHistory()} />
          {reclassification.historyError ? <Text style={styles.noticeText}>履歴を取得できませんでした。更新して再試行してください。</Text> : null}
          {!reclassification.historyError && !reclassification.historyLoading && reclassification.history.length === 0 ? <Text style={styles.noticeText}>実行履歴はありません。</Text> : null}
          {reclassification.history.map((run) => (
            <View key={run.id}>
              <ResultView result={run} />
              {!run.completedAt && run.recoveryEnabled ? <AppButton title="この実行を再開" variant="outline" loading={reclassification.running} onPress={() => showConfirmDialog('再分類を再開', '保存された対象の残りを処理します。', [
                { text: 'キャンセル', style: 'cancel' },
                { text: '再開', onPress: () => void reclassification.resume(run.id) },
              ])} /> : null}
            </View>
          ))}
        </View>
        </>} />
      </ScrollView>
    </View>
  );
}

function ResultView({ result }: { result: ReturnType<typeof useProductClassificationReclassification>['result'] }) {
  const { colors, styles } = useThemedStyles(createStyles);
  if (!result) return null;
  return (
    <View style={cardStyles.section}>
      <Text style={styles.resultTitle}>実行結果 #{result.id}</Text>
      <Text style={styles.resultStatus}>{!result.completedAt ? '処理中、または途中で中断された可能性があります' : result.status === 'completed' ? '完了' : '一部失敗'}</Text>
      <Text style={styles.count}>開始日時 {new Date(result.createdAt).toLocaleString()}</Text>
      {!result.completedAt ? <Text style={styles.noticeText}>完了前の件数は確定していません。時間をおいて履歴を更新してください。</Text> : null}
      <View style={styles.counts}>
        <Text style={styles.count}>対象 {result.selectedCount}件</Text>
        <Text style={styles.count}>更新 {result.updatedCount}件</Text>
        <Text style={styles.count}>変更なし {result.unchangedCount}件</Text>
        <Text style={styles.count}>失敗 {result.failedCount}件</Text>
      </View>
      {result.itemAudits.length > 0 ? (
        <View style={styles.auditList}>
          <Text style={styles.auditHeading}>更新・失敗の監査記録</Text>
          {result.itemAudits.map((audit) => (
            <Text key={`${audit.itemId}-${audit.createdAt}`} style={styles.auditRow}>
              明細 #{audit.itemId}：{audit.outcome === 'updated' ? '更新' : '失敗'}
              {audit.errorMessage ? `（${audit.errorMessage}）` : ''}
            </Text>
          ))}
        </View>
      ) : result.completedAt ? <Text style={styles.emptyAudit}>更新・失敗はありませんでした。</Text> : null}
    </View>
  );
}

const createStyles = (colors: ReturnType<typeof useThemeColors>) => {
  const adm = colors.semantic.admin;
  return StyleSheet.create({
  container: { backgroundColor: colors.semantic.admin.background },
  header: { backgroundColor: colors.semantic.admin.surface, borderBottomColor: colors.semantic.admin.border },
  headerSpacer: { width: 40 },
  content: { paddingBottom: 40 },
  notice: { backgroundColor: colors.semantic.warning.bg, borderColor: colors.semantic.warning.border, marginBottom: spacing.lg },
  noticeTitle: { color: colors.semantic.warning.text, fontWeight: 'bold', marginBottom: spacing.xs },
  noticeText: { color: colors.text.main, lineHeight: 20 },
  label: { color: colors.text.main, fontSize: 13, fontWeight: '600', marginBottom: spacing.xs },
  statusButtons: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md },
  statusButton: { flex: 1 },
  resultTitle: { color: colors.text.main, fontSize: 17, fontWeight: 'bold' },
  resultStatus: { color: colors.semantic.admin.success, fontWeight: 'bold', marginTop: spacing.xs },
  counts: { marginTop: spacing.sm, gap: spacing.xs },
  count: { color: colors.text.main },
  auditList: { marginTop: spacing.md, gap: spacing.xs },
  auditHeading: { color: colors.text.main, fontWeight: 'bold' },
  auditRow: { color: colors.text.muted },
  emptyAudit: { color: colors.text.muted, marginTop: spacing.md },
});
};
