import React from 'react';
import { ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { AppButton } from '../../../components/ui';
import { calcItemTotal } from '../../../domain/settlement';
import type { SplitEditorItemTableProps } from './SplitEditorItemTable';
import { SplitEditorMemberSplitInputs } from './SplitEditorMemberSplitInputs';
import { useSplitEditorItemTableStyles } from '../styles/splitEditorItemTableStyles';

/** 小さい画面では明細と参加者を縦に並べ、横スクロールなしで編集する。 */
export function SplitEditorMobileList(props: SplitEditorItemTableProps) {
  const styles = useSplitEditorItemTableStyles();
  const { width, fontScale } = useWindowDimensions();
  const twoColumns = width >= 400 && fontScale <= 1.2 && props.activeMembers.length >= 3;
  const { receipt, activeMembers, editSplits, receiptTotalAmount, hasNegativeItems } = props;
  return <ScrollView style={styles.tableScroll} contentContainerStyle={styles.mobileContent} keyboardShouldPersistTaps="handled">
    {receipt.items.map((item) => {
      const total = calcItemTotal(item);
      const itemName = item.name || '名称不明';
      return <View key={item.id} style={styles.mobileCard}>
        <Text style={styles.mobileHeading}>{itemName}　¥{total.toLocaleString()}</Text>
        <Text style={styles.mobileDescription}>{total < 0 ? 'この明細の負担は維持します。' : '金額または割合を調整できます。'}</Text>
        <View style={twoColumns ? styles.mobileGrid : undefined}>{activeMembers.map((member, index) => {
          const amount = editSplits[item.id]?.[member.id] ?? 0;
          const percent = total > 0 ? Math.round((amount / total) * 100) : 0;
          return <View key={member.id} style={twoColumns ? styles.mobileGridCell : styles.mobileRow}>
            <Text style={styles.mobileName}>{member.name}{index === 0 ? '（端数負担）' : ''}</Text>
            {total < 0 ? <Text style={styles.mobileValue}>¥{amount.toLocaleString()}</Text> : <View style={styles.mobileInput}>
              <SplitEditorMemberSplitInputs label={`${itemName}、${member.name}`} percentValue={percent} amountValue={amount} isFirst={index === 0} onPercentChange={(value) => props.onPercentChange(item.id, member.id, value, total)} onAmountChange={(value) => props.onAmountChange(item.id, member.id, value, total)} />
            </View>}
          </View>;
        })}</View>
        {total >= 0 ? <AppButton title="この品目を均等に分ける" variant="outline" size="sm" onPress={() => props.onSplitItemEqually(item.id, total)} /> : null}
      </View>;
    })}
    <View style={[styles.mobileCard, styles.mobileSummary]}>
      <Text style={styles.mobileHeading}>買い物の負担額（全品合計）</Text>
      <Text style={styles.mobileDescription}>負担合計 ¥{receiptTotalAmount.toLocaleString()}。先頭のメンバーに端数を割り当てます。</Text>
      <View style={twoColumns ? styles.mobileGrid : undefined}>{activeMembers.map((member, index) => {
        const amount = props.getMemberTotalAmount(member.id);
        const percent = receiptTotalAmount > 0 ? Math.round((amount / receiptTotalAmount) * 100) : 0;
        return <View key={member.id} style={twoColumns ? styles.mobileGridCell : styles.mobileRow}>
          <Text style={styles.mobileName}>{member.name}{index === 0 ? '（端数負担）' : ''}</Text>
          <View style={styles.mobileInput}>
            <SplitEditorMemberSplitInputs label={`全体合計、${member.name}`} percentValue={percent} amountValue={amount} isFirst={index === 0} disabled={hasNegativeItems} variant="total" onPercentChange={(value) => props.onTotalPercentChange(member.id, value)} onAmountChange={(value) => props.onTotalAmountChange(member.id, value)} />
          </View>
        </View>;
      })}</View>
      <AppButton title="全品を均等に分ける" variant="outline" size="sm" onPress={props.onSplitWholeReceiptEqually} />
    </View>
  </ScrollView>;
}
