export const COLOR_SCHEMES = ['system', 'light', 'dark'] as const;

export type ColorScheme = (typeof COLOR_SCHEMES)[number];

export const COLOR_SCHEME_STORAGE_KEY = 'studio-cockpit.color-scheme';

const DEFAULT_COLOR_SCHEME: ColorScheme = 'system';

export function isColorScheme(value: unknown): value is ColorScheme {
  return COLOR_SCHEMES.some((scheme) => scheme === value);
}

function readStoredColorScheme(): string | null {
  try {
    return localStorage.getItem(COLOR_SCHEME_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function readColorScheme(): ColorScheme {
  const stored = readStoredColorScheme();
  return isColorScheme(stored) ? stored : DEFAULT_COLOR_SCHEME;
}

export function applyColorScheme(scheme: ColorScheme): void {
  document.documentElement.dataset.colorScheme = scheme;
}

export function storeColorScheme(scheme: ColorScheme): void {
  applyColorScheme(scheme);
  try {
    localStorage.setItem(COLOR_SCHEME_STORAGE_KEY, scheme);
  } catch {
    return;
  }
}
