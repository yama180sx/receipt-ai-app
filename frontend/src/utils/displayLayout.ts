import { BREAKPOINTS } from '../theme/breakpoints';
import type { DisplayLayoutMode } from '../services/displayModeService';

/**
 * 表示モードと画面幅からワイドレイアウト（2カラム等）を使うか判定する。
 * スマホ設定では1列を使い、2列表示には端末を問わず必要な幅を確保する。
 */
export function resolveIsWideLayout(
  width: number,
  mode: DisplayLayoutMode,
  breakpoint: number = BREAKPOINTS.TABLET
): boolean {
  return mode !== 'mobile' && width >= breakpoint;
}
