import React, { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { AppButton } from '../../../components/ui';
import { ReceiptImageViewer } from './ReceiptImageViewer';
import type { ReceiptImageSource } from '../../../utils/receiptImageSource';
import type { ReceiptDetail } from '../../../types/receipt';
import { useReceiptDetailStyles } from '../styles/receiptDetailStyles';

type Props = {
  receipt: ReceiptDetail;
  imageSource: ReceiptImageSource | null;
  isWide: boolean;
  loading: boolean;
  onRetry: () => void;
  initiallyVisible?: boolean;
  showToggle?: boolean;
};

export const ReceiptDetailImagePanel: React.FC<Props> = ({ receipt, imageSource, isWide, loading, onRetry, initiallyVisible = false, showToggle = true }) => {
  const styles = useReceiptDetailStyles();
  const [showImage, setShowImage] = useState(initiallyVisible);
  useEffect(() => { setShowImage(initiallyVisible); }, [receipt.id, initiallyVisible]);
  return (
  <View style={isWide ? styles.wideImageColumn : styles.mobileImageArea}>
    {showToggle && !isWide && receipt.imagePath ? <AppButton title={showImage ? 'レシート画像を閉じる' : 'レシート画像を見る'} variant={showImage ? 'secondary' : 'outline'} onPress={() => setShowImage((current) => !current)} /> : null}
    {(isWide || showImage || !showToggle || !receipt.imagePath) ? (
    <View style={[styles.imageWrapper, !isWide && styles.mobileImageWrapper, !receipt.imagePath && styles.noImageWrapper]}>
      {receipt.imagePath && imageSource ? (
        <ReceiptImageViewer source={imageSource} style={styles.receiptImage} />
      ) : (
        <View style={styles.noImagePlaceholder}>
          <Text style={styles.emptyText}>{loading ? '画像を読み込み中…' : receipt.imagePath ? '画像を取得できませんでした' : '画像なし'}</Text>
          {receipt.imagePath && !loading ? <AppButton title="再読み込み" variant="outline" onPress={onRetry} /> : null}
        </View>
      )}
    </View>
    ) : null}
  </View>
  );
};
