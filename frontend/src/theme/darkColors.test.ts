import { describe, expect, it } from 'vitest';
import { darkColors } from './darkColors';
import { colors } from './colors';

function contrast(first: string, second: string): number {
  const luminance = (hex: string) => {
    const channels = [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16) / 255)
      .map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
    return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
  };
  const values = [luminance(first), luminance(second)].sort((a, b) => a - b);
  return (values[1] + 0.05) / (values[0] + 0.05);
}

describe('dark theme text contrast', () => {
  it('keeps body and link text readable on the common backgrounds', () => {
    for (const background of [darkColors.background, darkColors.surface]) {
      expect(contrast(darkColors.text.main, background)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(darkColors.link, background)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('keeps status text and the success button readable', () => {
    for (const status of [darkColors.semantic.surplus, darkColors.semantic.deficit, darkColors.semantic.warning]) {
      expect(contrast(status.text, status.bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(status.text, darkColors.background)).toBeGreaterThanOrEqual(4.5);
    }
    expect(contrast(darkColors.text.inverse, darkColors.successButton)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(darkColors.text.inverse, darkColors.failureBadge)).toBeGreaterThanOrEqual(4.5);
  });

  it('keeps white text readable on status badges and filled buttons in both themes', () => {
    for (const theme of [colors, darkColors]) {
      for (const background of [theme.primary, theme.successButton, theme.failureBadge, theme.queuedBadge, theme.readyBadge, theme.duplicateBadge, theme.semantic.settled.badgeBg]) {
        expect(contrast(theme.text.inverse, background)).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it('keeps status and selected text readable on their backgrounds in both themes', () => {
    for (const theme of [colors, darkColors]) {
      for (const status of [theme.semantic.info, theme.semantic.surplus, theme.semantic.deficit, theme.semantic.warning]) {
        expect(contrast(status.text, status.bg)).toBeGreaterThanOrEqual(4.5);
      }
      expect(contrast(theme.link, theme.semantic.active.bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(theme.link, theme.background)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(theme.link, theme.surface)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(theme.semantic.deficit.text, theme.surface)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(theme.semantic.deficit.text, theme.background)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(theme.semantic.scan.textMuted, theme.surface)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(theme.semantic.scan.textMuted, theme.semantic.scan.background)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(theme.text.inverse, colors.semantic.deficit.text)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(theme.text.main, theme.semantic.warning.bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(theme.text.muted, theme.semantic.warning.bg)).toBeGreaterThanOrEqual(4.5);
    }
  });
});
