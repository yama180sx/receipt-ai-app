import { ResponsiveColumns } from '../components/ResponsiveColumns';
import { useThemeColors } from '../hooks/useThemeColors';
import { useThemedStyles } from '../hooks/useThemedStyles';
import { useThemedLayout } from '../hooks/useThemedLayout';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { adminApi, type AiBudgetNotificationDelivery, type GlobalAiBudgetManager, type GlobalAiBudgetManagerCandidate, type UpdateGlobalAiBudgetInput } from '../api/adminApi';
import { AppBackButton, AppButton, AppFormField, AppSelect, AppTextInput } from '../components/ui';
import { showApiErrorAlert } from '../utils/apiError';
import { showAlert } from '../utils/alertMessage';
import { cardStyles } from '../theme/cardStyles';
import { screenLayout } from '../theme/screenLayout';
import { spacing } from '../theme/spacing';
import { showConfirmDialog } from '../utils/confirmDialog';
import { useUnsavedChangesGuard } from '../hooks/useUnsavedChangesGuard';
import { summarizeBudgetUsage } from '../features/admin';

const defaultForm: UpdateGlobalAiBudgetInput = { isEnabled: false, monthlyBudgetJpy: 1000, warningPercent: 50, criticalPercent: 80, stopPercent: 100, notifyDiscord: true, notificationEmails: [], reason: '' };

export function GlobalAiBudgetScreen({ onBack }: { onBack: () => void }) {
  const { colors, styles } = useThemedStyles(createStyles);
  const { screen } = useThemedLayout();
  const [form, setForm] = useState(defaultForm);
  const [emails, setEmails] = useState('');
  const [deliveries, setDeliveries] = useState<AiBudgetNotificationDelivery[]>([]);
  const [managers, setManagers] = useState<GlobalAiBudgetManager[]>([]);
  const [candidates, setCandidates] = useState<GlobalAiBudgetManagerCandidate[]>([]);
  const [selectedCandidateId, setSelectedCandidateId] = useState<number | null>(null);
  const [managerReason, setManagerReason] = useState('');
  const [loading, setLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isMutating, setIsMutating] = useState(false);
  const mutationRef = useRef(false);
  const savingRef = useRef(false);
  const [loadError, setLoadError] = useState(false);
  const [savedSnapshot, setSavedSnapshot] = useState('');
  const [usageSummary, setUsageSummary] = useState<{ month: string; amount: number; budget: number | null; isEnabled: boolean; isStopped: boolean } | null>(null);
  const { guardNavigation, onEditStateChange } = useUnsavedChangesGuard('全体AI予算・通知管理');
  const currentSnapshot = useMemo(() => JSON.stringify({ form, emails }), [emails, form]);
  const isDirty = savedSnapshot !== '' && (currentSnapshot !== savedSnapshot || selectedCandidateId !== null || managerReason !== '');
  useEffect(() => onEditStateChange(isDirty, isSaving || isMutating), [isDirty, isSaving, isMutating, onEditStateChange]);
  const load = useCallback(async (updateForm = false) => {
    try {
      const [budget, history, managerList, candidateList] = await Promise.all([adminApi.getGlobalAiBudget(), adminApi.listGlobalAiBudgetNotificationDeliveries(), adminApi.listGlobalAiBudgetManagers(), adminApi.listGlobalAiBudgetManagerCandidates()]);
      const setting = budget.data.setting;
      const month = budget.data.currentMonth;
      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new Error('Invalid AI budget month');
      const amount = summarizeBudgetUsage(budget.data.usage, month);
      const monthlyBudget = setting?.monthlyBudgetJpy == null ? null : Number(setting.monthlyBudgetJpy);
      if (monthlyBudget !== null && !Number.isFinite(monthlyBudget)) throw new Error('Invalid AI budget');
      setUsageSummary({ month, amount, budget: monthlyBudget, isEnabled: setting?.isEnabled ?? false, isStopped: setting?.isStopped ?? false });
      if (updateForm) {
        const nextForm = setting ? { ...defaultForm, ...setting, monthlyBudgetJpy: Number(setting.monthlyBudgetJpy ?? 1000), reason: '' } : defaultForm;
        const nextEmails = setting?.notificationEmails.join('\n') ?? '';
        setForm(nextForm); setEmails(nextEmails);
        setSavedSnapshot(JSON.stringify({ form: nextForm, emails: nextEmails }));
      }
      setDeliveries(history.data ?? []);
      setManagers(managerList.data ?? []);
      setCandidates(candidateList.data ?? []);
      setLoadError(false);
    } catch (error) { setLoadError(true); showApiErrorAlert('AI予算設定の取得に失敗しました', error); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(true); }, [load]);
  const number = (key: 'monthlyBudgetJpy' | 'warningPercent' | 'criticalPercent' | 'stopPercent', value: string) => setForm({ ...form, [key]: Number(value) });
  const save = async () => {
    if (savingRef.current || mutationRef.current) return;
    const input = { ...form, notificationEmails: emails.split(/[,\n]/).map((value) => value.trim()).filter(Boolean) };
    savingRef.current = true; setIsSaving(true);
    try { await adminApi.updateGlobalAiBudget(input); setSavedSnapshot(JSON.stringify({ form, emails })); showAlert('保存しました', 'AI予算と通知設定を更新しました。'); await load(); } catch (error) { showApiErrorAlert('保存に失敗しました', error); }
    finally { savingRef.current = false; setIsSaving(false); }
  };
  const runMutation = async (action: () => Promise<void>) => {
    if (mutationRef.current || savingRef.current) return;
    mutationRef.current = true; setIsMutating(true);
    try { await action(); } finally { mutationRef.current = false; setIsMutating(false); }
  };
  const test = async (channels: Array<'DISCORD' | 'EMAIL'>) => runMutation(async () => { try { await adminApi.testGlobalAiBudgetNotification(channels); showAlert('受付済み', '試験通知を受け付けました。'); await load(); } catch (error) { showApiErrorAlert('試験通知に失敗しました', error); } });
  const addManager = async () => {
    if (selectedCandidateId === null) { showAlert('追加する利用者を選択してください'); return; }
    const memberId = selectedCandidateId;
    await runMutation(async () => {
    try {
      await adminApi.addGlobalAiBudgetManager(memberId, managerReason);
      showAlert('追加しました', '全体AI予算管理者を追加しました。');
      setSelectedCandidateId(null); setManagerReason(''); await load();
    } catch (error) { showApiErrorAlert('管理者の追加に失敗しました', error); }
    });
  };
  const confirmRemoveManager = (manager: GlobalAiBudgetManager) => {
    if (!managerReason.trim()) { showAlert('変更理由を入力してください'); return; }
    showConfirmDialog(
      '全体AI予算管理者を削除',
      `${manager.member.name}さんを全体AI予算管理者から削除します。最後の有効な管理者は削除できません。`,
      [
        { text: 'キャンセル', style: 'cancel' },
        { text: '削除', style: 'destructive', onPress: () => void runMutation(async () => {
          try { await adminApi.removeGlobalAiBudgetManager(manager.memberId, managerReason); showAlert('削除しました', '全体AI予算管理者を削除しました。'); setManagerReason(''); await load(); }
          catch (error) { showApiErrorAlert('管理者の削除に失敗しました', error); }
        }) },
      ],
    );
  };
  return <View style={screen.container}>
    <View style={screen.header}>
      <AppBackButton onPress={() => guardNavigation(onBack)} />
      <Text style={[screen.headerTitle, styles.headerTitle]}>全体AI予算・通知管理</Text>
      <View style={styles.headerSpacer} />
    </View>
    <ScrollView contentContainerStyle={screenLayout.scrollContent}>
    {loading ? <Text style={{ color: colors.text.main }}>読み込み中...</Text> : loadError && !savedSnapshot ? (
      <View style={cardStyles.section}><Text style={{ color: colors.text.main }}>設定を取得できませんでした。</Text><AppButton title="再読み込み" variant="outline" onPress={() => void load(true)} /></View>
    ) : <>
    {loadError ? <View style={cardStyles.section}><Text style={{ color: colors.text.main }}>最新の情報を取得できませんでした。入力内容は保持されています。</Text><AppButton title="再読み込み" variant="outline" onPress={() => void load()} /></View> : null}
    <ResponsiveColumns left={<View style={styles.form}>
    {usageSummary ? <View style={cardStyles.section}>
      <Text style={styles.sectionTitle}>今月のAI利用額（概算）</Text>
      <Text style={styles.usageAmount}>¥{usageSummary.amount.toFixed(2)}</Text>
      <Text style={styles.description}>{usageSummary.month}（米国太平洋時間）{usageSummary.budget !== null ? ` ／ 月額予算 ¥${usageSummary.budget.toLocaleString()}` : ' ／ 予算未設定'}</Text>
      {usageSummary.budget !== null && usageSummary.budget > 0 ? <>
        <Text style={styles.description}>予算の {((usageSummary.amount / usageSummary.budget) * 100).toFixed(1)}%</Text>
        <View style={styles.progressTrack} accessibilityRole="progressbar" accessibilityLabel="予算に対する利用額" accessibilityValue={{ min: 0, max: 100, now: Math.max(0, Math.min(100, (usageSummary.amount / usageSummary.budget) * 100)) }}>
          <View style={[styles.progressFill, { width: `${Math.max(0, Math.min(100, (usageSummary.amount / usageSummary.budget) * 100))}%` }]} />
        </View>
      </> : null}
      <Text style={styles.description}>{usageSummary.isStopped ? '予算停止中' : usageSummary.isEnabled ? '予算停止機能：有効' : '予算停止機能：無効'}</Text>
      <Text style={styles.description}>記録済み利用分の概算です。処理中の予約額は含みません。</Text>
    </View> : null}
    <AppFormField label="月額予算（円）"><AppTextInput value={String(form.monthlyBudgetJpy)} keyboardType="numeric" onChangeText={(value) => number('monthlyBudgetJpy', value)} /></AppFormField>
    <AppFormField label="警告しきい値（%）"><AppTextInput value={String(form.warningPercent)} keyboardType="numeric" onChangeText={(value) => number('warningPercent', value)} /></AppFormField>
    <AppFormField label="重要しきい値（%）"><AppTextInput value={String(form.criticalPercent)} keyboardType="numeric" onChangeText={(value) => number('criticalPercent', value)} /></AppFormField>
    <AppFormField label="停止しきい値（%）"><AppTextInput value={String(form.stopPercent)} keyboardType="numeric" onChangeText={(value) => number('stopPercent', value)} /></AppFormField>
    <AppFormField label="メール通知先（1行またはカンマ区切り）"><AppTextInput variant="textarea" value={emails} onChangeText={setEmails} autoCapitalize="none" /></AppFormField>
    <AppFormField label="変更理由"><AppTextInput value={form.reason} onChangeText={(reason) => setForm({ ...form, reason })} /></AppFormField>
    <AppButton title={form.isEnabled ? '予算停止機能を無効にする' : '予算停止機能を有効にする'} onPress={() => setForm({ ...form, isEnabled: !form.isEnabled })} variant="secondary" fullWidth />
    <AppButton title={form.notifyDiscord ? 'Discord通知を無効にする' : 'Discord通知を有効にする'} onPress={() => setForm({ ...form, notifyDiscord: !form.notifyDiscord })} variant="secondary" fullWidth />
    <AppButton title="設定を保存" onPress={save} disabled={isSaving || isMutating} fullWidth />
    <AppButton title="Discordへ試験通知" onPress={() => void test(['DISCORD'])} disabled={isSaving || isMutating} variant="outline" fullWidth />
    <AppButton title="メールへ試験通知" onPress={() => void test(['EMAIL'])} disabled={isSaving || isMutating} variant="outline" fullWidth />
    </View>} right={<>
    <View style={cardStyles.section}>
      <Text style={styles.sectionTitle}>全体AI予算管理者</Text>
      <Text style={styles.description}>ADMIN権限と二要素認証を有効にしている利用者だけを追加できます。変更理由は監査記録に保存されます。</Text>
      {managers.map((manager) => <View key={manager.id} style={styles.managerRow}>
        <View><Text style={styles.managerName}>{manager.member.name}</Text><Text style={styles.managerDetail}>世帯ID: {manager.member.familyGroupId} ／ TOTP有効</Text></View>
        <AppButton title="削除" variant="danger" disabled={isSaving || isMutating} onPress={() => confirmRemoveManager(manager)} />
      </View>)}
      <AppFormField label="追加する利用者">
        <AppSelect<number | null> selectedValue={selectedCandidateId} onValueChange={setSelectedCandidateId} options={candidates.map((candidate) => ({ value: candidate.id, label: `${candidate.name}（${candidate.familyGroup.name}）` }))} placeholder="利用者を選択してください" />
      </AppFormField>
      <AppFormField label="管理者変更理由"><AppTextInput value={managerReason} onChangeText={setManagerReason} /></AppFormField>
      <AppButton title="全体AI予算管理者を追加" variant="outline" onPress={() => void addManager()} disabled={isSaving || isMutating || selectedCandidateId === null || !managerReason.trim()} fullWidth />
    </View>
    <Text style={styles.sectionTitle}>通知配送履歴</Text>
    {deliveries.length === 0 ? <Text style={{ color: colors.text.main }}>配送履歴はありません。</Text> : deliveries.map((delivery) => <View key={delivery.id} style={[cardStyles.listCard, { backgroundColor: colors.surface, borderColor: colors.border }]}><Text style={{ color: colors.text.main }}>{delivery.kind === 'TEST' ? '試験通知' : `${delivery.month} ${delivery.thresholdPercent}%`}</Text><Text style={{ color: colors.text.main }}>{delivery.channel === 'DISCORD' ? 'Discord' : delivery.recipient} ／ {delivery.status} ／ {delivery.attempts}回</Text>{delivery.lastError ? <Text style={{ color: colors.text.main }}>最終エラー: {delivery.lastError}</Text> : null}</View>)}
    </>} />
    </>}
    </ScrollView>
  </View>;
}

const createStyles = (colors: ReturnType<typeof useThemeColors>) => {
  return StyleSheet.create({
  headerSpacer: { width: 40 },
  headerTitle: { flexShrink: 1, textAlign: 'center' },
  form: { gap: spacing.sm, marginBottom: spacing.md },
  sectionTitle: { color: colors.text.main, fontSize: 18, fontWeight: 'bold', marginBottom: spacing.xs },
  usageAmount: { color: colors.text.main, fontSize: 28, fontWeight: 'bold', marginBottom: spacing.xs },
  progressTrack: { height: 8, borderRadius: 4, backgroundColor: colors.border, overflow: 'hidden', marginBottom: spacing.sm },
  progressFill: { height: '100%', backgroundColor: colors.primary, borderRadius: 4 },
  description: { color: colors.text.muted, lineHeight: 20, marginBottom: spacing.md },
  managerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.border, paddingVertical: spacing.sm },
  managerName: { color: colors.text.main, fontWeight: 'bold' },
  managerDetail: { color: colors.text.muted, marginTop: spacing.xs },
});
};
