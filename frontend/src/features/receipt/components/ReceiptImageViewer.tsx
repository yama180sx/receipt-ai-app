import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Modal, Pressable, ScrollView, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useThemeColors } from '../../../hooks/useThemeColors';

type ImageModalProps = {
  visible: boolean;
  source: ImageSourcePropType | null;
  loading?: boolean;
  onClose: () => void;
  onRetry?: () => void;
};

export function ReceiptImageModal({ visible, source, loading = false, onClose, onRetry }: ImageModalProps) {
  const [zoom, setZoom] = useState(1);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => setFailed(false), [source]);
  const close = () => { setZoom(1); onClose(); };
  const retry = () => {
    setAttempt((value) => value + 1);
    setFailed(false);
    onRetry?.();
  };
  const canZoom = Boolean(source) && !failed;

  return (
    <Modal visible={visible} onRequestClose={close} animationType="slide">
      <SafeAreaView style={styles.container}>
        <View style={styles.controls}>
          {canZoom ? (
            <>
              <Pressable onPress={() => setZoom((value) => Math.max(1, value - 0.5))} accessibilityRole="button"><Text style={styles.button}>縮小</Text></Pressable>
              <Pressable onPress={() => setZoom((value) => Math.min(4, value + 0.5))} accessibilityRole="button"><Text style={styles.button}>拡大</Text></Pressable>
            </>
          ) : null}
          <Pressable onPress={close} accessibilityRole="button" accessibilityLabel="レシート画像を閉じる"><Text style={styles.button}>閉じる</Text></Pressable>
        </View>
        {loading ? (
          <ActivityIndicator color="#fff" accessibilityLabel="レシート画像を読み込み中" />
        ) : source && !failed ? (
          <ScrollView horizontal contentContainerStyle={styles.scroll}>
            <ScrollView contentContainerStyle={styles.scroll}>
              <Image
                key={attempt}
                source={source}
                style={{ width: 350 * zoom, height: 900 * zoom }}
                resizeMode="contain"
                accessibilityLabel="レシート画像"
                onError={() => setFailed(true)}
              />
            </ScrollView>
          </ScrollView>
        ) : (
          <View style={styles.message}>
            <Text style={styles.button}>レシート画像を取得できませんでした。</Text>
            <Pressable onPress={retry} accessibilityRole="button"><Text style={styles.button}>再読み込み</Text></Pressable>
          </View>
        )}
      </SafeAreaView>
    </Modal>
  );
}

export function ReceiptImageViewer({ source, style }: { source: ImageSourcePropType; style: object }) {
  const colors = useThemeColors();
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => setFailed(false), [source]);

  if (failed) return <View style={style}><Text style={{ color: colors.text.main }}>画像を表示できません</Text><Pressable accessibilityRole="button" onPress={() => { setAttempt((value) => value + 1); setFailed(false); }}><Text style={{ color: colors.link }}>再読み込み</Text></Pressable></View>;
  return (
    <>
      <Pressable style={style} onPress={() => setOpen(true)} accessibilityRole="button" accessibilityLabel="レシート画像を拡大">
        <Image key={attempt} source={source} style={styles.preview} resizeMode="contain" onError={() => setFailed(true)} />
      </Pressable>
      <ReceiptImageModal source={source} visible={open} onClose={() => setOpen(false)} />
    </>
  );
}

const styles = StyleSheet.create({
  preview: { width: '100%', height: '100%' },
  container: { flex: 1, backgroundColor: '#111' },
  controls: { flexDirection: 'row', justifyContent: 'space-around', padding: 16 },
  button: { color: '#fff', fontSize: 16, padding: 8, minHeight: 44, minWidth: 44, textAlign: 'center' },
  scroll: { flexGrow: 1 },
  message: { padding: 16, alignItems: 'center' },
});
