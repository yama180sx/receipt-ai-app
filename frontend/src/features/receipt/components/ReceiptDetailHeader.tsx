import React from 'react';
import { Text, View } from 'react-native';
import { AppTextInput } from '../../../components/ui';
import type { ReceiptDetail } from '../../../types/receipt';
import { useReceiptDetailStyles } from '../styles/receiptDetailStyles';
import { formatReceiptDateInput, formatReceiptDateTimeDisplay } from '../utils/receiptDateInput';

type Props = {
  isEditing: boolean;
  receipt: ReceiptDetail;
  editData: ReceiptDetail;
  displayTotal: number;
  onUpdateField: (key: keyof ReceiptDetail, value: ReceiptDetail[keyof ReceiptDetail] | string) => void;
};

export const ReceiptDetailHeader: React.FC<Props> = ({
  isEditing,
  receipt,
  editData,
  displayTotal,
  onUpdateField,
}) => {
  const styles = useReceiptDetailStyles();
  return (
  <>
    <View style={styles.detailHeaderInner}>
      {isEditing ? (
        <AppTextInput
          style={styles.titleInput}
          inputStyle={styles.titleInputText}
          value={editData.storeName}
          onChangeText={(val) => onUpdateField('storeName', val)}
          placeholder="店舗名"
        />
      ) : (
        <Text style={styles.detailTitle} selectable>
          {receipt.storeName || '店名不明'}
        </Text>
      )}

      {isEditing ? (
        <AppTextInput
          value={editData.storePhoneNumber ?? ''}
          onChangeText={(val) => onUpdateField('storePhoneNumber', val)}
          placeholder="店舗電話番号（任意）"
          keyboardType="phone-pad"
        />
      ) : receipt.storePhoneNumber ? (
        <Text style={styles.detailDate} selectable>
          電話番号: {receipt.storePhoneNumber}
        </Text>
      ) : null}

      {isEditing ? (
        <AppTextInput
          style={styles.dateInput}
          value={formatReceiptDateInput(editData.date)}
          onChangeText={(val) => onUpdateField('date', val)}
          placeholder="YYYY-MM-DD HH:mm"
        />
      ) : (
        <Text style={styles.detailDate}>
          {formatReceiptDateTimeDisplay(receipt.date) || '日付不明'}
        </Text>
      )}
    </View>

    <View style={styles.detailTotalContainer}>
      <Text style={styles.detailTotalLabel}>最終支払額（税込）</Text>
      <Text style={styles.detailTotalValue}>¥{displayTotal.toLocaleString()}</Text>
    </View>
  </>
  );
};
