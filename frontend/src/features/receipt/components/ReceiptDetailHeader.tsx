import React from 'react';
import { Text, View } from 'react-native';
import { AppFormField, AppTextInput } from '../../../components/ui';
import type { ReceiptDetail } from '../../../types/receipt';
import { useReceiptDetailStyles } from '../styles/receiptDetailStyles';
import { formatReceiptDateInput, formatReceiptDateTimeDisplay } from '../utils/receiptDateInput';

type Props = {
  isEditing: boolean;
  receipt: ReceiptDetail;
  editData: ReceiptDetail;
  displayTotal: number;
  payerName?: string;
  onUpdateField: (key: keyof ReceiptDetail, value: ReceiptDetail[keyof ReceiptDetail] | string) => void;
};

export const ReceiptDetailHeader: React.FC<Props> = ({
  isEditing,
  receipt,
  editData,
  displayTotal,
  payerName,
  onUpdateField,
}) => {
  const styles = useReceiptDetailStyles();
  return (
  <>
    <View style={styles.detailHeaderInner}>
      {isEditing ? (
        <AppFormField label="お店"><AppTextInput
          style={styles.titleInput}
          inputStyle={styles.titleInputText}
          value={editData.storeName}
          onChangeText={(val) => onUpdateField('storeName', val)}
          placeholder="店舗名"
          accessibilityLabel="お店"
        /></AppFormField>
      ) : (
        <Text style={styles.detailTitle} selectable>
          {receipt.storeName || '店名不明'}
        </Text>
      )}

      {isEditing ? (
        <AppFormField label="店舗電話番号"><AppTextInput
          value={editData.storePhoneNumber ?? ''}
          onChangeText={(val) => onUpdateField('storePhoneNumber', val)}
          placeholder="店舗電話番号（任意）"
          keyboardType="phone-pad"
          accessibilityLabel="店舗電話番号"
        /></AppFormField>
      ) : receipt.storePhoneNumber ? (
        <Text style={styles.detailDate} selectable>
          電話番号: {receipt.storePhoneNumber}
        </Text>
      ) : null}

      {isEditing ? (
        <AppFormField label="購入日時"><AppTextInput
          style={styles.dateInput}
          value={formatReceiptDateInput(editData.date)}
          onChangeText={(val) => onUpdateField('date', val)}
          placeholder="YYYY-MM-DD HH:mm"
          accessibilityLabel="購入日時"
        /></AppFormField>
      ) : (
        <Text style={styles.detailDate}>
          {formatReceiptDateTimeDisplay(receipt.date) || '日付不明'}
        </Text>
      )}
      {!isEditing ? <Text style={styles.detailDate}>支払った人: {payerName || '不明'}</Text> : null}
    </View>

    <View style={styles.detailTotalContainer}>
      <Text style={styles.detailTotalLabel}>最終支払額（税込）</Text>
      <Text style={styles.detailTotalValue}>¥{displayTotal.toLocaleString()}</Text>
    </View>
  </>
  );
};
