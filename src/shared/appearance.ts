export const THEMES = ['system', 'light', 'dark'] as const;
export type Appearance = {
  theme: (typeof THEMES)[number];
  opacity: number;
  responseFontSize: number;
};

export const DEFAULT_APPEARANCE: Appearance = { theme: 'system', opacity: 100, responseFontSize: 14 };
export const MIN_OPACITY = 25;
export const MAX_OPACITY = 100;

export function isAppearance(value: unknown): value is Appearance {
  if (!value || typeof value !== 'object') return false;
  const { theme, opacity, responseFontSize } = value as Partial<Appearance>;
  return theme !== undefined && THEMES.includes(theme)
    && typeof opacity === 'number' && Number.isInteger(opacity) && opacity >= MIN_OPACITY && opacity <= MAX_OPACITY
    && typeof responseFontSize === 'number' && Number.isInteger(responseFontSize)
    && responseFontSize >= 12 && responseFontSize <= 28;
}
