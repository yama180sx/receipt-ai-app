export type AppEnv = 'dev' | 'production' | 'stable';

export function getAppEnv(): AppEnv {
  const appEnv = process.env.EXPO_PUBLIC_APP_ENV;
  if (appEnv === 'dev') return 'dev';
  // `kagoya` remains a compatibility value for already-deployed bundles/build profiles.
  if (appEnv === 'production' || appEnv === 'kagoya') return 'production';
  return 'stable';
}

export function isDevAppEnv(): boolean {
  return getAppEnv() === 'dev';
}

export function getAppDisplayName(): string {
  if (isDevAppEnv()) return 'RecAIpt (dev)';
  return getAppEnv() === 'production' ? 'RecAIpt (production)' : 'RecAIpt';
}

/** ホーム見出し: 「{名前}のメニュー」 */
export function getMemberMenuTitle(memberName: string | null | undefined): string {
  const trimmed = memberName?.trim();
  if (!trimmed) return 'RecAIpt メニュー';
  return `${trimmed}のメニュー`;
}

/** dev 環境のみ UI に使うアクセント（stable は theme.colors をそのまま利用） */
export const devUiColors = {
  bannerBg: '#b45309',
  bannerText: '#ffffff',
  toolbarBg: '#fffbeb',
  toolbarBorder: '#fcd34d',
  loginPrimary: '#b45309',
} as const;
