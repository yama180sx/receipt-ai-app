import React from 'react';
import { Image, Text, TouchableOpacity, View } from 'react-native';
import type { ReceiptDetail } from '../../../api/generated';
import type { ReceiptImageSource } from '../../../utils/receiptImageSource';
import { useStatsScreenStyles } from '../styles/statsScreenStyles';

type Props = {
  receipt: ReceiptDetail | null | undefined;
  imageSource: ReceiptImageSource | null | undefined;
  onPress: () => void;
};

export const StatsLatestReceiptPreview: React.FC<Props> = ({ receipt, imageSource, onPress }) => {
  const statsScreenStyles = useStatsScreenStyles();
  if (!receipt) {
    return (
      <View style={statsScreenStyles.noImageBox}>
        <Text style={statsScreenStyles.noDataText}>この月の買い物はありません</Text>
      </View>
    );
  }

  return (
    <TouchableOpacity style={statsScreenStyles.receiptPreviewCard} onPress={onPress} accessibilityRole="button">
      {imageSource ? <Image source={imageSource} style={statsScreenStyles.receiptImage} resizeMode="cover" /> : null}
      <View style={statsScreenStyles.receiptInfoOverlay}>
        <View style={statsScreenStyles.receiptInfoMain}>
          <Text style={statsScreenStyles.receiptStoreName} numberOfLines={1}>
            {receipt.storeName || '店名不明'}
          </Text>
          {!imageSource ? <Text style={statsScreenStyles.taxSubText}>画像なし</Text> : null}
          {receipt.taxAmount ? (
            <Text style={statsScreenStyles.taxSubText}>
              外税 ¥{receipt.taxAmount.toLocaleString()}
            </Text>
          ) : null}
        </View>
        <Text style={statsScreenStyles.receiptAmount}>
          ¥{Math.round(Number(receipt.totalAmount) || 0).toLocaleString()}
        </Text>
      </View>
    </TouchableOpacity>
  );
};
