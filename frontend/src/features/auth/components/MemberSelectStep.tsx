import React from 'react';
import { ScrollView, Text, TouchableOpacity } from 'react-native';
import type { AuthFamilyMember } from '../../../types/auth';
import { useAuthScreenStyles } from '../styles/authScreenStyles';

type Props = {
  familyName?: string;
  members: AuthFamilyMember[];
  loading: boolean;
  accentColor: string;
  onSelectMember: (member: AuthFamilyMember) => void;
  onResetToInvite: () => void;
};

export const MemberSelectStep: React.FC<Props> = ({
  familyName,
  members,
  loading,
  onSelectMember,
  onResetToInvite,
}) => {
  const authScreenStyles = useAuthScreenStyles();
  return (
  <>
    <Text style={authScreenStyles.familyLabel}>{familyName}</Text>
    <Text style={authScreenStyles.subtitle}>誰としてログインしますか？ 自分の名前を選んでください。</Text>
    {members.length === 0 ? <Text style={authScreenStyles.helper}>メンバーが見つかりません。世帯の管理者に確認してください。</Text> : null}
    <ScrollView style={authScreenStyles.memberList} contentContainerStyle={authScreenStyles.memberListContent}>
      {members.map((member) => (
        <TouchableOpacity
          key={member.id}
          style={authScreenStyles.memberButton}
          onPress={() => onSelectMember(member)}
          disabled={loading}
          accessibilityRole="button"
          accessibilityLabel={`${member.name}を選択`}
        >
          <Text style={authScreenStyles.memberButtonText}>{member.name}</Text>
        </TouchableOpacity>
      ))}
    </ScrollView>
    <TouchableOpacity style={authScreenStyles.linkButton} onPress={onResetToInvite} disabled={loading} accessibilityRole="button">
      <Text style={authScreenStyles.linkButtonText}>別の世帯でログイン</Text>
    </TouchableOpacity>
  </>
  );
};
