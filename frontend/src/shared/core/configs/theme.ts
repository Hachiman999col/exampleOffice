export const THEMES = [
  'tokyo-night',
  'catppuccin',
  'vantablack',
  'white',
  'solitude',
  'retro-82',
  'hackerman',
  'lumon',
  'ethereal',
] as const;

export type ThemeName = (typeof THEMES)[number];

export const DEFAULT_THEME: ThemeName = 'tokyo-night';
export const LIGHT_THEME: ThemeName = 'white';

const THEME_KEY = 'theme';
const DARK_KEY = 'theme-dark';

function readTheme(key: string): ThemeName | null {
  try {
    const value = window.localStorage.getItem(key);
    return (THEMES as readonly string[]).includes(value ?? '') ? (value as ThemeName) : null;
  } catch {
    return null;
  }
}

function writeTheme(key: string, theme: ThemeName): void {
  try {
    window.localStorage.setItem(key, theme);
  } catch {
    // Storage not available: the theme still applies for this session.
  }
}

export function applyTheme(theme: ThemeName, root: HTMLElement = document.documentElement): void {
  root.dataset.theme = theme;
}

export function getTheme(root: HTMLElement = document.documentElement): ThemeName {
  const current = root.dataset.theme;
  return (THEMES as readonly string[]).includes(current ?? '')
    ? (current as ThemeName)
    : DEFAULT_THEME;
}

export function isLightTheme(theme: ThemeName): boolean {
  return theme === LIGHT_THEME;
}

export function setTheme(theme: ThemeName, root: HTMLElement = document.documentElement): void {
  applyTheme(theme, root);
  writeTheme(THEME_KEY, theme);
}

/** Apply the saved theme (or the default) on startup. */
export function initTheme(root: HTMLElement = document.documentElement): ThemeName {
  const theme = readTheme(THEME_KEY) ?? DEFAULT_THEME;
  applyTheme(theme, root);
  return theme;
}

/** Switch between the light theme and the last dark theme. Returns the new theme. */
export function toggleLightMode(root: HTMLElement = document.documentElement): ThemeName {
  const current = getTheme(root);
  const next = isLightTheme(current)
    ? (readTheme(DARK_KEY) ?? DEFAULT_THEME)
    : LIGHT_THEME;

  if (!isLightTheme(current)) writeTheme(DARK_KEY, current);
  setTheme(next, root);
  return next;
}
