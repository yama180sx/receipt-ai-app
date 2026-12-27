import React from 'react';
import { Text, View } from 'react-native';
import { AppButton, AppFormField, AppTextInput } from '../../../components/ui';
import type { FamilyMemberSummary } from '../../../api/generated';
import type { ReceiptItemDetail } from '../../../types/receipt';
import type { SplitDrafts } from '../utils/receiptEdit';
import { useThemeColors } from '../../../hooks/useThemeColors';

type Props = {
  item: ReceiptItemDetail;
  members: FamilyMemberSummary[];
  drafts: SplitDrafts;
  confirmed: boolean;
  onChange: (itemId: number, memberId: number, value: string) => void;
  onConfirm: (item: ReceiptItemDetail) => void;
};

export function ReceiptSplitReview({ item, members, drafts, confirmed, onChange, onConfirm }: Props) {
  const colors = useThemeColors();
  return <View>
    <Text style={{ color: colors.text.main }}>金額または数量が変わりました。各メンバーの負担額を確認してください。</Text>
    <Text style={{ color: colors.text.main }}>変更後の明細金額：¥{Math.round(Number(item.price) * Number(item.quantity)).toLocaleString()}</Text>
    {(item.splits ?? []).map((split) => <AppFormField key={split.familyMemberId} label={`${members.find((member) => member.id === split.familyMemberId)?.name ?? `メンバー ${split.familyMemberId}`}の負担（円）`}>
      <AppTextInput value={drafts[item.id]?.[split.familyMemberId] ?? ''} keyboardType="number-pad" onChangeText={(value) => onChange(item.id, split.familyMemberId, value)} />
    </AppFormField>)}
    <AppButton title={confirmed ? '負担額を確認済み' : '負担額を確認'} variant={confirmed ? 'secondary' : 'outline'} onPress={() => onConfirm(item)} />
  </View>;
}
