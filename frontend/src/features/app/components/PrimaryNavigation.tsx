import React, { useEffect, useState } from 'react';
import { Keyboard, Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { usePathname, useRouter } from 'expo-router';
import { colors } from '../../../theme/colors';
import { guardRouteNavigation } from '../../../utils/unsavedChangesRegistry';
import { useThemeColors } from '../../../hooks/useThemeColors';

const links = [
  { path: '/', label: 'ホーム', icon: '⌂' },
  { path: '/history', label: '買い物', icon: '▤' },
  { path: '/capture', label: '撮影', icon: '＋', capture: true },
  { path: '/stats', label: '家計', icon: '◉' },
  { path: '/other', label: 'その他', icon: '•••' },
] as const;

/** ログイン後の主要画面へ共通で移動するナビゲーション。 */
export function PrimaryNavigation({ sidebar = false }: { sidebar?: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const c = useThemeColors();
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  useEffect(() => {
    if (Platform.OS === 'web') return;
    setKeyboardVisible(Keyboard.isVisible());
    const show = Keyboard.addListener('keyboardDidShow', () => setKeyboardVisible(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardVisible(false));
    return () => { show.remove(); hide.remove(); };
  }, []);
  const visibleLinks = links;
  if (pathname.startsWith('/scan/') || pathname.includes('/split') || (!sidebar && keyboardVisible)) return null;

  return (
    <SafeAreaView edges={sidebar ? [] : ['bottom']} style={[styles.safe, sidebar && styles.sidebar, { backgroundColor: c.surface, borderColor: c.border }]}>
      <View style={[styles.bar, sidebar && styles.sidebarBar]}>
        {sidebar ? <Text style={[styles.brand, { color: c.text.main }]}>RecAIpt</Text> : null}
        {visibleLinks.map((link) => {
          const active = link.path === '/' ? pathname === '/' : pathname === link.path || pathname.startsWith(`${link.path}/`) || (link.path === '/other' && (pathname.startsWith('/admin') || pathname.startsWith('/settings') || pathname.startsWith('/product-classification')));
          return (
            <TouchableOpacity
              key={link.path}
              style={[styles.item, sidebar && styles.sidebarItem, active && sidebar && styles.sidebarActive, active && sidebar && { backgroundColor: c.semantic.active.bg }, 'capture' in link && !sidebar && styles.captureItem]}
              onPress={() => { if (active && !('capture' in link)) return; guardRouteNavigation(() => router.replace(link.path === '/capture' ? `/?capture=${Date.now()}` : link.path)); }}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              accessibilityLabel={link.label}
            >
              <Text style={[styles.icon, { color: active ? c.link : c.text.muted }, active && styles.active, active && { color: c.link }, 'capture' in link && !sidebar && styles.captureIcon]}>{link.icon}</Text>
              <Text style={[styles.label, sidebar && styles.sidebarLabel, active && styles.active, { color: active ? c.link : c.text.muted }]}>{link.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border },
  bar: { flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center', minHeight: Platform.OS === 'web' ? 60 : 56, paddingHorizontal: 4 },
  item: { minWidth: 48, flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 48, gap: 2 },
  captureItem: { maxWidth: 72 },
  icon: { color: colors.text.muted, fontSize: 20, lineHeight: 24 },
  captureIcon: { backgroundColor: colors.primary, color: colors.text.inverse, width: 34, height: 34, borderRadius: 17, textAlign: 'center', lineHeight: 34, fontSize: 22 },
  label: { color: colors.text.muted, fontSize: 10 },
  active: { color: colors.primary, fontWeight: '700' },
  sidebar: { width: 184, borderTopWidth: 0, borderRightWidth: 1, borderRightColor: colors.border },
  sidebarBar: { flexDirection: 'column', alignItems: 'stretch', justifyContent: 'flex-start', paddingHorizontal: 10, paddingTop: 20, gap: 4 },
  brand: { color: colors.text.main, fontSize: 18, fontWeight: '700', paddingHorizontal: 12, marginBottom: 20 },
  sidebarItem: { flex: 0, flexDirection: 'row', justifyContent: 'flex-start', paddingHorizontal: 12, gap: 12, borderRadius: 10 },
  sidebarActive: { backgroundColor: colors.background },
  sidebarLabel: { fontSize: 14 },
});
