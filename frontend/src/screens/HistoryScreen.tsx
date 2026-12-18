import React from 'react';
import { Text, View } from 'react-native';
import { AppBackButton, AppButton, AppModal } from '../components/ui';
import { useThemeColors } from '../hooks/useThemeColors';
import { ReceiptDetailComponent } from '../components/ReceiptDetailComponent';
import { ReceiptHistoryFilters, ReceiptHistoryList, useReceiptHistory } from '../features/history';
import { useReceiptHistoryStyles } from '../features/history/styles/receiptHistoryStyles';
import type { ReceiptForSplitEditor } from '../types/settlement';
import { useUnsavedChangesGuard } from '../hooks/useUnsavedChangesGuard';
import { useThemedLayout } from '../hooks/useThemedLayout';

interface HistoryScreenProps {
  onBack: () => void;
  currentMemberId: number;
  initialReceiptId?: number;
  initialMonth?: string;
  onCapture?: () => void;
  onGoToSplitEditor?: (receipt: ReceiptForSplitEditor) => void;
}

/**
 * [Issue #67 / #64 / #100-14] 履歴一覧画面 — Hook + UI の薄型 Screen
 */
export default function HistoryScreen({ onBack, currentMemberId, initialReceiptId, initialMonth, onCapture, onGoToSplitEditor }: HistoryScreenProps) {
  const history = useReceiptHistory({ currentMemberId, initialReceiptId, initialMonth });
  const styles = useReceiptHistoryStyles();
  const { guard, guardNavigation, onEditStateChange } = useUnsavedChangesGuard();
  const { screen } = useThemedLayout();
  const colors = useThemeColors();

  return (
    <View style={screen.container}>
      <View style={styles.mainWrapper}>
        <View style={screen.header}>
          <AppBackButton onPress={() => guardNavigation(onBack)} />
          <Text style={screen.headerTitle}>買い物履歴</Text>
          <View style={{ width: 40 }} />
        </View>

        <ReceiptHistoryFilters
          isWide={history.isWide}
          searchQuery={history.searchQuery}
          selectedMonth={history.selectedMonth}
          selectedMember={history.selectedMember}
          monthSelectOptions={history.monthSelectOptions}
          memberSelectOptions={history.memberSelectOptions}
          onSearchQueryChange={(value) => guard(() => { history.clearTargetError(); history.setSelectedReceipt(null); history.setSearchQuery(value); })}
          onMonthChange={(value) => { if (value !== history.selectedMonth) guard(() => { history.clearTargetError(); history.setSelectedReceipt(null); history.setSelectedMonth(value); }); }}
          onMemberChange={(value) => { if (value !== history.selectedMember) guard(() => { history.clearTargetError(); history.setSelectedReceipt(null); history.setSelectedMember(value); }); }}
        />
        {history.targetError ? <View><Text style={{ color: colors.text.main }}>指定したレシートを取得できませんでした。一覧から別のレシートを選ぶこともできます。</Text><AppButton title="レシートを再読み込み" onPress={() => void history.fetchReceipts()} variant="outline" size="sm" /></View> : null}
        {history.categoryError ? <View><Text style={{ color: colors.text.main }}>カテゴリを取得できませんでした。</Text><AppButton title="カテゴリを再読み込み" onPress={() => void history.fetchCategories()} variant="outline" size="sm" /></View> : null}
        {history.memberError ? <View><Text style={{ color: colors.text.main }}>メンバーを取得できませんでした。</Text><AppButton title="メンバーを再読み込み" onPress={() => void history.fetchMembers()} variant="outline" size="sm" /></View> : null}

        <View style={history.isWide ? styles.mainContentWide : styles.mainContentMobile}>
          <View style={history.isWide ? styles.masterPane : styles.fullPane}>
            <ReceiptHistoryList
              receipts={history.receipts}
              members={history.members}
              summary={history.summary}
              selectedReceiptId={history.selectedReceipt?.id}
              isWide={history.isWide}
              loading={history.loading}
              loadingMore={history.loadingMore}
              hasNext={history.hasNext}
              listError={history.listError}
              loadMoreError={history.loadMoreError}
              onSelectReceipt={(receipt) => {
                if (receipt.id !== history.selectedReceipt?.id) guard(() => { history.clearTargetError(); history.setSelectedReceipt(receipt); });
              }}
              onLoadMore={() => void history.loadMore()}
              onRetry={() => void history.fetchReceipts()}
              onCapture={onCapture ? () => guardNavigation(onCapture) : undefined}
            />
          </View>

          {history.isWide && (
            <View style={styles.detailPane}>
              {history.selectedReceipt ? (
                <ReceiptDetailComponent
                  receipt={history.selectedReceipt}
                  categories={history.categories}
                  familyMembers={history.members}
                  onCategoryChange={history.handleCategoryChange}
                  baseUrl={history.baseUrl}
                  fullWidth={false}
                  onSaveSuccess={history.fetchReceipts}
                  onGoToSplitEditor={onGoToSplitEditor}
                  onEditStateChange={onEditStateChange}
                />
              ) : (
                <View style={styles.emptyDetailWrapper}>
                  <Text style={styles.empty}>レシートを選択してください</Text>
                </View>
              )}
            </View>
          )}
        </View>
      </View>

      {!history.isWide && (
        <AppModal
          visible={!!history.selectedReceipt}
          onRequestClose={() => guard(() => history.setSelectedReceipt(null))}
          variant="sheet"
          title={history.selectedReceipt?.storeName || '店名不明'}
        >
          {history.selectedReceipt ? (
            <ReceiptDetailComponent
              receipt={history.selectedReceipt}
              categories={history.categories}
              familyMembers={history.members}
              onCategoryChange={history.handleCategoryChange}
              baseUrl={history.baseUrl}
              fullWidth={true}
              onSaveSuccess={history.fetchReceipts}
              onGoToSplitEditor={onGoToSplitEditor ? (receipt) => {
                history.setSelectedReceipt(null);
                onGoToSplitEditor(receipt);
              } : undefined}
              onEditStateChange={onEditStateChange}
            />
          ) : null}
        </AppModal>
      )}
    </View>
  );
}
