import React, { useEffect, useState } from 'react';
import { Image, Text, TouchableOpacity, View } from 'react-native';
import type { ReceiptDetail } from '../../../api/generated';
import type { ReceiptImageSource } from '../../../utils/receiptImageSource';
import { useStatsScreenStyles } from '../styles/statsScreenStyles';
import { AppButton } from '../../../components/ui';
import { formatReceiptDateDisplay } from '../../receipt/utils/receiptDateInput';

type Props = {
  receipt: ReceiptDetail | null | undefined;
  imageSource: ReceiptImageSource | null | undefined;
  imageLoading: boolean;
  onRetryImage: () => void;
  onPress: () => void;
};

export const StatsLatestReceiptPreview: React.FC<Props> = ({ receipt, imageSource, imageLoading, onRetryImage, onPress }) => {
  const statsScreenStyles = useStatsScreenStyles();
  const [imageFailed, setImageFailed] = useState(false);
  useEffect(() => { setImageFailed(false); }, [receipt?.id, imageSource]);
  const failed = Boolean(receipt?.imagePath) && !imageLoading && (!imageSource || imageFailed);
  if (!receipt) {
    return (
      <View style={statsScreenStyles.noImageBox}>
        <Text style={statsScreenStyles.noDataText}>この月の買い物はありません</Text>
      </View>
    );
  }

  return (
    <View>
    <TouchableOpacity style={statsScreenStyles.receiptPreviewCard} onPress={onPress} accessibilityRole="button">
      {imageSource && !imageFailed ? <Image source={imageSource} style={statsScreenStyles.receiptImage} resizeMode="cover" onError={() => setImageFailed(true)} /> : null}
      <View style={statsScreenStyles.receiptInfoOverlay}>
        <View style={statsScreenStyles.receiptInfoMain}>
          <Text style={statsScreenStyles.receiptStoreName} numberOfLines={1}>
            {receipt.storeName || '店名不明'}
          </Text>
          <Text style={statsScreenStyles.taxSubText}>{receipt.date ? formatReceiptDateDisplay(receipt.date) : '日付不明'} · {receipt.items.length}点</Text>
          {!imageSource || imageFailed ? <Text style={statsScreenStyles.taxSubText}>{imageLoading ? '画像を読み込み中…' : receipt.imagePath ? '画像を取得できませんでした' : '画像なし'}</Text> : null}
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
    {failed ? <AppButton title="画像を再読み込み" variant="outline" size="sm" onPress={() => { setImageFailed(false); onRetryImage(); }} /> : null}
    </View>
  );
};
