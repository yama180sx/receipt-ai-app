import React from 'react';
import { Text, View } from 'react-native';
import { AppButton, AppSelect, AppTextInput } from '../../../components/ui';
import type { ReceiptDetail, ReceiptItemDetail } from '../../../types/receipt';
import { useReceiptDetailStyles } from '../styles/receiptDetailStyles';
import { getProductClassificationDisplay } from '../../../utils/productClassificationDisplay';
import type { FamilyMemberSummary } from '../../../api/generated';
import type { SplitDrafts } from '../utils/receiptEdit';
import { ReceiptSplitReview } from './ReceiptSplitReview';
import { calculateReceiptAmounts } from '../utils/receiptAmounts';

type CategoryOption = { label: string; value: number };

type Props = {
  isEditing: boolean;
  receipt: ReceiptDetail;
  editData: ReceiptDetail;
  categorySelectOptions: CategoryOption[];
  productTypeDrafts: Record<number, { label: string }>;
  onUpdateItem: (
    index: number,
    key: keyof ReceiptItemDetail,
    value: ReceiptItemDetail[keyof ReceiptItemDetail] | string
  ) => void;
  onUpdateField: (key: keyof ReceiptDetail, value: ReceiptDetail[keyof ReceiptDetail] | string) => void;
  onEditProductClassification: (item: ReceiptItemDetail) => void;
  onAddItem: () => void;
  onRemoveItem: (item: ReceiptItemDetail) => void;
  needsReview: (item: ReceiptItemDetail) => boolean;
  members: FamilyMemberSummary[];
  splitDrafts: SplitDrafts;
  confirmed: Record<number, boolean>;
  onSplitDraftChange: (itemId: number, memberId: number, value: string) => void;
  onConfirmSplits: (item: ReceiptItemDetail) => void;
};

export const ReceiptDetailItemList: React.FC<Props> = ({
  isEditing,
  receipt,
  editData,
  categorySelectOptions,
  productTypeDrafts,
  onUpdateItem,
  onUpdateField,
  onEditProductClassification,
  onAddItem, onRemoveItem, needsReview, members, splitDrafts, confirmed, onSplitDraftChange, onConfirmSplits,
}) => {
  const styles = useReceiptDetailStyles();
  const amounts = calculateReceiptAmounts((isEditing ? editData : receipt).items, (isEditing ? editData : receipt).taxAmount);
  return (
  <View style={styles.itemsSection}>
    <Text style={styles.itemsSectionTitle}>買ったもの　{(isEditing ? editData.items : receipt.items)?.length ?? 0}点</Text>
    {(isEditing ? editData.items : receipt.items)?.map((item: ReceiptItemDetail, idx: number) => {
      const classification = getProductClassificationDisplay(item);
      const itemAmount = calculateReceiptAmounts([item], 0);
      return (
        <View key={item.id || idx} style={styles.detailItemRow}>
          <View style={styles.detailItemTop}>
            {isEditing ? (
              <View><Text style={styles.editFieldLabel}>商品名</Text><AppTextInput
                accessibilityLabel={`明細${idx + 1}の商品名`}
                style={styles.itemNameInput}
                value={item.name}
                onChangeText={(val) => onUpdateItem(idx, 'name', val)}
              /></View>
            ) : (
              <Text style={styles.detailItemName}>{item.name}</Text>
            )}

            <View style={styles.detailPriceContainer}>
              {isEditing ? (
                <View style={styles.editPriceRow}>
                  <View><Text style={styles.editFieldLabel}>単価</Text><View style={styles.editPriceRow}>
                  <Text style={styles.currencySymbol}>¥</Text>
                  <AppTextInput
                    accessibilityLabel={`明細${idx + 1}の単価`}
                    style={styles.priceInput}
                    value={String(item.price)}
                    keyboardType="decimal-pad"
                    onChangeText={(val) => onUpdateItem(idx, 'price', val)}
                  />
                  </View></View>
                  <View><Text style={styles.editFieldLabel}>数量</Text>
                  <AppTextInput
                    accessibilityLabel={`明細${idx + 1}の数量`}
                    style={styles.quantityInput}
                    value={String(item.quantity)}
                    keyboardType="decimal-pad"
                    onChangeText={(val) => onUpdateItem(idx, 'quantity', val)}
                  />
                  </View>
                </View>
              ) : (
                <>
                  <Text style={styles.detailItemPrice}>
                    ¥
                    {Math.round(
                      (parseFloat(String(item.price)) || 0) *
                        (parseFloat(String(item.quantity)) || 0)
                    ).toLocaleString()}
                  </Text>
                  <Text style={styles.detailItemSub}>
                    （¥{(parseFloat(String(item.price)) || 0).toLocaleString()} ×{' '}
                    {String(parseFloat(String(item.quantity || 0)))}）
                  </Text>
                </>
              )}
            </View>
          </View>

          {isEditing && itemAmount ? <Text style={styles.detailItemSub}>小計 ¥{itemAmount.subtotal.toLocaleString()}</Text> : null}

          <View style={styles.detailItemBottom}>
            <Text style={styles.categoryLabel}>カテゴリ</Text>
            {isEditing ? <AppSelect<number | null>
              accessibilityLabel={`明細${idx + 1}のカテゴリ`}
              selectedValue={item.categoryId ?? null}
              onValueChange={(value) => onUpdateItem(idx, 'categoryId', value)}
              options={categorySelectOptions}
              placeholder="カテゴリを選択"
              style={styles.categorySelect}
            /> : (
              <Text style={styles.productTypeValue}>{item.category?.name ?? categorySelectOptions.find(({ value }) => value === item.categoryId)?.label ?? '未分類'}</Text>
            )}
            <View style={styles.productTypeRow}>
              <Text style={styles.productTypeLabel}>商品種別</Text>
              <Text style={styles.productTypeValue}>{productTypeDrafts[item.id]?.label ?? classification.label}</Text>
              {!productTypeDrafts[item.id] && classification.detail ? (
                <Text style={styles.productTypeDetail}>（{classification.detail}）</Text>
              ) : null}
            </View>
            {isEditing && !(Number(item.price) < 0 && item.productTypeStatus === 'not_applicable') ? (
              <AppButton
                title="商品種別を修正"
                size="sm"
                variant="outline"
                style={styles.productTypeEditButton}
                onPress={() => onEditProductClassification(item)}
              />
            ) : null}
          </View>
          {isEditing && needsReview(item) ? <ReceiptSplitReview item={item} members={members} drafts={splitDrafts} confirmed={!!confirmed[item.id]} onChange={onSplitDraftChange} onConfirm={onConfirmSplits} /> : null}
          {isEditing ? <AppButton title="明細を削除" variant="danger" size="sm" onPress={() => onRemoveItem(item)} /> : null}
        </View>
      );
    })}
    {isEditing ? <AppButton title="明細を追加" variant="outline" size="sm" onPress={onAddItem} /> : null}

    {amounts ? <View style={styles.taxRow}><Text style={styles.taxLabel}>明細の小計</Text><Text style={styles.taxValue}>¥{amounts.subtotal.toLocaleString()}</Text></View> : null}

    <View style={styles.taxSection}>
      <View style={styles.taxRow}>
        <Text style={styles.taxLabel}>消費税 (外税・加算額)</Text>
        {isEditing ? (
          <View style={styles.editTaxRow}>
            <Text style={styles.currencySymbol}>+ ¥</Text>
            <AppTextInput
              accessibilityLabel="消費税（外税・加算額）"
              style={styles.taxInput}
              value={String(editData.taxAmount)}
              keyboardType="decimal-pad"
              onChangeText={(val) => onUpdateField('taxAmount', val)}
            />
          </View>
        ) : (
          <Text style={styles.taxValue}>+ ¥{(receipt.taxAmount || 0).toLocaleString()}</Text>
        )}
      </View>
    </View>
  </View>
  );
};
