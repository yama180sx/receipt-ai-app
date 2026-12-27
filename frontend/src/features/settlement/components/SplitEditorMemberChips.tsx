import { useThemeColors } from '../../../hooks/useThemeColors';
import { useThemedStyles } from '../../../hooks/useThemedStyles';
import React from 'react';
import { Platform, StyleSheet, Text, View, TouchableOpacity } from 'react-native';
import { Picker } from '@react-native-picker/picker';
import { theme } from '../../../theme';
import { webPickerOutlineReset } from '../../../utils/webPlatformStyles';
import type { FamilyMemberSummary } from '../../../types/settlement';

interface SplitEditorMemberChipsProps {
  activeMembers: FamilyMemberSummary[];
  inactiveMembers: FamilyMemberSummary[];
  onRemoveMember: (memberId: number) => void;
  onAddMember: (memberId: number) => void;
}

export const SplitEditorMemberChips: React.FC<SplitEditorMemberChipsProps> = ({
  activeMembers,
  inactiveMembers,
  onRemoveMember,
  onAddMember,
}) => {
  const { colors, styles } = useThemedStyles(createStyles);
  return (
  <View style={styles.targetSection}>
    <View style={styles.targetHeader}>
      <Text style={styles.targetTitle}>👤 割り勘の対象者</Text>
    </View>

    <View style={styles.memberChips}>
      {activeMembers.map((m, idx) => (
        <View key={m.id} style={[styles.chip, idx === 0 && styles.firstChip]}>
          <Text style={[styles.chipText, idx === 0 && styles.firstChipText]}>
            {m.name} {idx === 0 && '(端数負担)'}
          </Text>
          {activeMembers.length > 1 && idx !== 0 && (
            <TouchableOpacity
              onPress={() => onRemoveMember(m.id)}
              style={styles.chipClose}
              accessibilityRole="button"
              accessibilityLabel={`${m.name}を割り勘の対象から外す`}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            >
              <Text style={styles.chipCloseText}>✕</Text>
            </TouchableOpacity>
          )}
        </View>
      ))}

      {inactiveMembers.length > 0 && (
        <View style={styles.addMemberWrapper}>
          <Picker
            selectedValue=""
            accessibilityLabel="割り勘の対象者を追加"
            onValueChange={(val) => {
              if (val) onAddMember(Number(val));
            }}
            style={styles.addPicker}
          >
            <Picker.Item label="+ 人を追加" value="" color={colors.link} />
            {inactiveMembers.map((am) => (
              <Picker.Item key={am.id} label={am.name} value={am.id} />
            ))}
          </Picker>
        </View>
      )}
    </View>
  </View>
  );
};

const createStyles = (colors: ReturnType<typeof useThemeColors>) => {
  const sem = colors.semantic;
  return StyleSheet.create({
  targetSection: {
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    padding: 15,
    paddingHorizontal: 20,
  },
  targetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  targetTitle: { fontSize: 15, fontWeight: 'bold', color: colors.text.main },
  memberChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, alignItems: 'center' },
  chip: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: sem.info.bg,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: sem.info.border,
  },
  firstChip: { backgroundColor: sem.neutral.bg, borderColor: sem.neutral.border },
  chipText: { color: sem.info.text, fontWeight: 'bold', fontSize: 14 },
  firstChipText: { color: colors.text.muted },
  chipClose: {
    marginLeft: 8,
    backgroundColor: 'rgba(3,105,161,0.1)',
    borderRadius: 10,
    width: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipCloseText: { color: sem.info.text, fontSize: 10, fontWeight: 'bold' },
  addMemberWrapper: {
    height: 46,
    justifyContent: 'center',
    backgroundColor: colors.background,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: Platform.OS === 'web' ? 'visible' : 'hidden',
  },
  addPicker: {
    height: 44,
    width: 120,
    color: colors.link,
    fontSize: 14,
    fontWeight: 'bold',
    ...webPickerOutlineReset,
  },
});
};
