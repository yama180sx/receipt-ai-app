import React from 'react';
import { Platform, Text, View } from 'react-native';
import {
  AppButton,
  AppFormField,
  AppModal,
  AppSelect,
  AppTextInput,
  modalStyles,
} from '../../../components/ui';
import { BUTTON_LABELS } from '../../../constants/buttonLabels';
import type { TransferFormErrors } from '../utils/settlementTransferForm';
import { useThemeColors } from '../../../hooks/useThemeColors';

interface MemberOption {
  label: string;
  value: number;
}

interface SettlementTransferModalProps {
  visible: boolean;
  memberSelectOptions: MemberOption[];
  transferFrom: number | null;
  transferTo: number | null;
  transferAmount: string;
  transferFieldErrors: TransferFormErrors;
  isSubmitting: boolean;
  transferResultUnknown: boolean;
  onClose: () => void;
  onSubmit: () => void;
  onTransferFromChange: (value: number | null) => void;
  onTransferToChange: (value: number | null) => void;
  onTransferAmountChange: (value: string) => void;
  onClearFieldError: (field: keyof TransferFormErrors) => void;
}

export const SettlementTransferModal: React.FC<SettlementTransferModalProps> = ({
  visible,
  memberSelectOptions,
  transferFrom,
  transferTo,
  transferAmount,
  transferFieldErrors,
  isSubmitting,
  transferResultUnknown,
  onClose,
  onSubmit,
  onTransferFromChange,
  onTransferToChange,
  onTransferAmountChange,
  onClearFieldError,
}) => {
  const colors = useThemeColors();
  return (
  <AppModal
    visible={visible}
    onRequestClose={onClose}
    title="精算した送金を記録"
    description="実際に渡した金額を記録します。この操作では送金されません。"
    footer={
      <>
        <AppButton
          title={BUTTON_LABELS.cancel}
          onPress={onClose}
          variant="secondary"
          size="md"
          disabled={isSubmitting}
        />
        <AppButton
          title="この内容を記録"
          onPress={onSubmit}
          loading={isSubmitting}
          disabled={isSubmitting || transferResultUnknown}
          size="md"
          style={modalStyles.footerPrimaryButton}
        />
      </>
    }
  >
    {transferResultUnknown ? <Text style={{ color: colors.text.main }}>登録結果を確認できませんでした。画面を閉じて送金履歴を確認してください。</Text> : null}
    <AppFormField label="送った人" error={transferFieldErrors.from}>
      <AppSelect<number | null>
        accessibilityLabel="送った人"
        selectedValue={transferFrom}
        onValueChange={(v) => {
          onTransferFromChange(v);
          if (transferFieldErrors.from) onClearFieldError('from');
        }}
        options={memberSelectOptions}
        error={Boolean(transferFieldErrors.from)}
        disabled={isSubmitting}
      />
    </AppFormField>

    <AppFormField label="受け取った人" error={transferFieldErrors.to}>
      <AppSelect<number | null>
        accessibilityLabel="受け取った人"
        selectedValue={transferTo}
        onValueChange={(v) => {
          onTransferToChange(v);
          if (transferFieldErrors.to) onClearFieldError('to');
        }}
        options={memberSelectOptions}
        error={Boolean(transferFieldErrors.to)}
        disabled={isSubmitting}
      />
    </AppFormField>

    <AppFormField label="送金額" error={transferFieldErrors.amount}>
      <View
        style={[
          modalStyles.inputWithUnit,
          { backgroundColor: colors.surface, borderColor: colors.border },
          transferFieldErrors.amount && modalStyles.selectWrapperError,
        ]}
      >
        <AppTextInput
          accessibilityLabel="送金額"
          variant="inline"
          value={transferAmount}
          onChangeText={(v) => {
            onTransferAmountChange(v);
            if (transferFieldErrors.amount) onClearFieldError('amount');
          }}
          keyboardType="number-pad"
          editable={!isSubmitting}
          placeholder="例: 5000"
          error={Boolean(transferFieldErrors.amount)}
        />
        <Text style={[modalStyles.unitSuffix, { color: colors.text.muted }]}>円</Text>
      </View>
    </AppFormField>
    {Platform.OS === 'web' ? <View style={{ marginTop: 12, gap: 4 }}>
      <Text style={{ color: colors.text.main, fontWeight: '700' }}>入力内容</Text>
      <Text style={{ color: colors.text.main }}>送った人: {memberSelectOptions.find((member) => member.value === transferFrom)?.label ?? '未選択'}</Text>
      <Text style={{ color: colors.text.main }}>受け取った人: {memberSelectOptions.find((member) => member.value === transferTo)?.label ?? '未選択'}</Text>
      <Text style={{ color: colors.text.main }}>送金額: {transferAmount.trim() ? `${transferAmount}円` : '未入力'}</Text>
    </View> : null}
  </AppModal>
  );
};
