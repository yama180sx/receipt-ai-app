import { colors } from './colors';

/** 暗色画面の意味別カラー。操作ボタンの文字色は明色を維持する。 */
export const darkColors = {
  ...colors,
  background: '#16181b', surface: '#22252a', border: '#495563', link: '#a6c4ff', successButton: '#17694d', failureBadge: '#b91c1c',
  secondary: '#c3ccd7', text: { main: '#f1f4f8', muted: '#c3ccd7', inverse: '#ffffff' },
  semantic: {
    ...colors.semantic,
    info: { bg: '#253d52', border: '#47677f', text: '#b6ddf5' },
    neutral: { bg: '#303844', border: '#526074' },
    surplus: { bg: '#234638', border: '#46765f', text: '#a2ebc9' },
    deficit: { bg: '#4b3037', border: '#87515d', text: '#ffc0c0' },
    warning: { bg: '#473521', border: '#80613c', text: '#ffcf94', inputBg: '#473521' },
    table: { rowBorder: '#495563', headerBg: '#303844' },
    active: { bg: '#2b3d55' },
    settled: { badgeBg: '#526274', border: '#657487', bg: '#303844' },
    admin: { ...colors.semantic.admin, background: '#16181b', surface: '#22252a', border: '#495563', inputBorder: '#657487', textMuted: '#c3ccd7', textDark: '#f1f4f8', textLabel: '#d5dce5', errorBg: '#4b3037', errorBorder: '#87515d', errorText: '#ffc0c0', success: '#a2ebc9', danger: '#ffc0c0', arrow: '#c3ccd7', inputBg: '#303844' },
    scan: { ...colors.semantic.scan, background: '#16181b', borderLight: '#495563', borderInput: '#657487', textTitle: '#f1f4f8', textSecondary: '#c3ccd7', textMuted: '#c3ccd7', textBody: '#f1f4f8', textSub: '#d5dce5', textItem: '#f1f4f8', primaryLight: '#293c5c', pickerBg: '#303844', deleteIcon: '#ffc0c0' },
    icon: { settings: '#303844', product: '#293c5c', prompt: '#3d3654', stats: '#473521', adminCard: '#303844', adminSettings: '#22252a' },
    chart: { barBg: '#303844', barInactive: '#657487' },
    picker: { text: '#f1f4f8', muted: '#c3ccd7' },
    divider: '#495563', disabled: { bg: '#303844' }, placeholder: { badge: '#657487' },
  },
};
