export const THEMES = ['system', 'light', 'dark'] as const;
export type Appearance = {
  theme: (typeof THEMES)[number];
  opacity: number;
  responseFontSize: number;
  hideFromTaskbar: boolean;
};

export const DEFAULT_APPEARANCE: Appearance = {
  theme: 'system', opacity: 100, responseFontSize: 14, hideFromTaskbar: false,
};
export const MIN_OPACITY = 25;
export const MAX_OPACITY = 100;

export function isAppearance(value: unknown): value is Appearance {
  if (!value || typeof value !== 'object') return false;
  const { theme, opacity, responseFontSize, hideFromTaskbar } = value as Partial<Appearance>;
  return theme !== undefined && THEMES.includes(theme)
    && typeof opacity === 'number' && Number.isInteger(opacity) && opacity >= MIN_OPACITY && opacity <= MAX_OPACITY
    && typeof responseFontSize === 'number' && Number.isInteger(responseFontSize)
    && responseFontSize >= 12 && responseFontSize <= 28
    && typeof hideFromTaskbar === 'boolean';
}
