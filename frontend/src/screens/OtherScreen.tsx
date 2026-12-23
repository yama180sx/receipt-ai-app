import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { AppBackButton, AppListItem } from '../components/ui';
import { useThemeColors } from '../hooks/useThemeColors';
import { useThemedLayout } from '../hooks/useThemedLayout';
import { spacing } from '../theme/spacing';

type Props = {
  memberName: string | null; isAdmin: boolean;
  onBack: () => void; onTray: () => void; onReview: () => void; onLearning: () => void;
  onSecurity: () => void; onDisplay: () => void; onAdmin: () => void;
  onDisableBiometric?: () => void;
};

export function OtherScreen({ memberName, isAdmin, onBack, onTray, onReview, onLearning, onSecurity, onDisplay, onAdmin, onDisableBiometric }: Props) {
  const { screen } = useThemedLayout();
  const colors = useThemeColors();
  return <View style={screen.container}>
    <View style={screen.header}><AppBackButton onPress={onBack} /><Text style={screen.headerTitle}>その他</Text><View style={styles.spacer} /></View>
    <ScrollView contentContainerStyle={screen.scrollContent}>
      <Text style={[styles.description, { color: colors.text.muted }]}>買い物や家計の設定をまとめています</Text>
      {memberName ? <Text style={[styles.member, { color: colors.text.main }]}>{memberName}</Text> : null}
      <Text style={[styles.heading, { color: colors.text.main }]}>買い物を整える</Text>
      <AppListItem variant="nav" title="確認トレイ" subtitle="解析中・確認待ちのレシートを確認" onPress={onTray} />
      <AppListItem variant="nav" title="商品分類を確認" subtitle="未分類や要確認の品目を見直す" onPress={onReview} />
      <AppListItem variant="nav" title="分類学習データ" subtitle="商品名と分類の記録を確認する" onPress={onLearning} />
      <Text style={[styles.heading, { color: colors.text.main }]}>アカウント</Text>
      <AppListItem variant="nav" title="セキュリティ設定" subtitle="二要素認証を確認する" onPress={onSecurity} />
      {isAdmin ? <><Text style={[styles.heading, { color: colors.text.main }]}>管理者向け</Text>
        <AppListItem variant="nav" title="管理者メニュー" subtitle="マスタ管理・AI設定・手動登録" onPress={onAdmin} />
      </> : null}
      <Text style={[styles.heading, { color: colors.text.main }]}>設定</Text>
      <AppListItem variant="nav" title="表示設定" subtitle="画面の色・表示幅" onPress={onDisplay} />
      {onDisableBiometric ? (
        <AppListItem variant="nav" title="生体認証オフ" subtitle="この端末の生体認証によるロック解除を無効にする" onPress={onDisableBiometric} />
      ) : null}
    </ScrollView>
  </View>;
}

const styles = StyleSheet.create({
  spacer: { width: 40 },
  description: { lineHeight: 20, marginBottom: spacing.sm },
  member: { fontWeight: '600', marginBottom: spacing.md },
  heading: { fontSize: 16, fontWeight: '700', marginTop: spacing.lg, marginBottom: spacing.sm },
});
