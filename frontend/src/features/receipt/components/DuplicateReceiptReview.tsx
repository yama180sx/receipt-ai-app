import React, { useRef, useState } from 'react';
import { Modal, ScrollView, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import type { DuplicateCandidate } from '../../../api/generated';
import { useReceiptImageSourceState } from '../../../utils/receiptImageSource';
import { useThemeColors } from '../../../hooks/useThemeColors';
import { AppButton } from '../../../components/ui';
import { formatReceiptDateTimeDisplay } from '../utils/receiptDateInput';
import { ReceiptImageViewer } from './ReceiptImageViewer';
import { useIsWideLayout } from '../../../hooks/useIsWideLayout';

type Props = { candidates: DuplicateCandidate[]; currentImage: ImageSourcePropType | null; currentStore: string; currentPhone: string | null; currentDate: string; currentTotal: number; onClose: () => void; onConfirm: () => void };

function CandidateImage({ path }: { path: string | null }) {
  const colors = useThemeColors();
  const styles = createStyles(colors);
  const image = useReceiptImageSourceState(path);
  if (image.source) return <ReceiptImageViewer source={image.source} style={styles.image} />;
  return <View><Text style={styles.bodyText}>{image.loading ? '画像を読み込み中…' : path ? '画像を取得できませんでした' : '画像なし'}</Text>{path && !image.loading ? <AppButton title="再読み込み" size="sm" variant="outline" onPress={image.retry} /> : null}</View>;
}

export function DuplicateReceiptReview({ candidates, currentImage, currentStore, currentPhone, currentDate, currentTotal, onClose, onConfirm }: Props) {
  const colors = useThemeColors();
  const styles = createStyles(colors);
  const isWide = useIsWideLayout();
  const [index, setIndex] = useState(0);
  const [currentY, setCurrentY] = useState(0);
  const [seen, setSeen] = useState<number[]>([]);
  const scroll = useRef<React.ElementRef<typeof ScrollView>>(null);
  const candidate = candidates[index];
  if (!candidate) return null;
  const reviewed = Array.from(new Set([...seen, candidate.id]));
  const reasonLabels = candidate.matchReasons?.map((reason) => reason === 'store_phone_number' ? '電話番号が一致' : '店舗名が一致') ?? [];
  return (
    <Modal visible onRequestClose={onClose} animationType="slide">
      <View style={styles.page}>
        <Text style={styles.title}>登録済みのレシートと比べる</Text>
        <Text style={styles.reason}>候補になった理由: {reasonLabels.join('・') || '照合理由を確認できません'}</Text>
        <Text style={styles.bodyText}>候補 {index + 1} / {candidates.length}　{candidate.storeName}　{candidate.totalAmount}円</Text>
        <Text style={styles.bodyText}>登録済み店舗電話番号: {candidate.storePhoneNumber || '未取得'}</Text>
        <Text style={styles.bodyText}>購入日時: {formatReceiptDateTimeDisplay(candidate.date) || '日付不明'}</Text>
        <Text style={styles.bodyText}>今回: {currentStore}　{currentDate}　{currentTotal}円</Text>
        <Text style={styles.bodyText}>今回の店舗電話番号: {currentPhone || '未取得'}</Text>
        {!isWide ? <View style={styles.row}>
          <AppButton title="前の画像へ" variant="ghost" size="sm" onPress={() => scroll.current?.scrollTo({ y: 0, animated: true })} />
          <AppButton title="今回の画像へ" variant="ghost" size="sm" onPress={() => scroll.current?.scrollTo({ y: currentY, animated: true })} />
        </View> : null}
        <ScrollView ref={scroll}>
          <View style={isWide ? styles.imageRow : undefined}>
          <View style={isWide ? styles.imageColumn : undefined}>
          <Text style={styles.bodyText}>前のレシート（タップで拡大）</Text>
          <CandidateImage key={candidate.id} path={candidate.imagePath} />
          </View>
          <View style={isWide ? styles.imageColumn : undefined} onLayout={(event) => setCurrentY(event.nativeEvent.layout.y)}>
            <Text style={styles.bodyText}>今回のレシート（タップで拡大）</Text>
            {currentImage ? <ReceiptImageViewer source={currentImage} style={styles.image} /> : <Text style={styles.bodyText}>画像を表示できません</Text>}
          </View>
          </View>
        </ScrollView>
        {index === candidates.length - 1 && reviewed.length !== candidates.length ? <Text style={styles.bodyText}>すべての候補を確認してください（確認済み {reviewed.length} / {candidates.length}）。</Text> : null}
        <View style={styles.row}>
          <AppButton title="登録せず戻る" variant="ghost" size="sm" onPress={onClose} />
          {index > 0 ? <AppButton title="前の候補" variant="outline" size="sm" onPress={() => { setSeen(reviewed); setIndex(index - 1); }} /> : null}
          {index < candidates.length - 1 ? <AppButton title="次の候補" variant="outline" size="sm" onPress={() => { setSeen(reviewed); setIndex(index + 1); }} /> : <AppButton title="別のレシートとして登録" size="sm" onPress={onConfirm} disabled={reviewed.length !== candidates.length} />}
        </View>
      </View>
    </Modal>
  );
}

const createStyles = (colors: ReturnType<typeof useThemeColors>) => StyleSheet.create({
  page: { flex: 1, padding: 16, backgroundColor: colors.background },
  title: { fontSize: 18, fontWeight: 'bold', marginBottom: 8, color: colors.text.main },
  bodyText: { color: colors.text.main },
  reason: { fontWeight: '700', color: colors.semantic.info.text, marginBottom: 4 },
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8, paddingVertical: 8 },
  image: { width: '100%', height: 350, backgroundColor: colors.semantic.neutral.bg },
  imageRow: { flexDirection: 'row', gap: 16 },
  imageColumn: { flex: 1, minWidth: 0 },
});
