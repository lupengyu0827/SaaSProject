import { onShow } from '@dcloudio/uni-app';
import { ref, type Ref } from 'vue';

export const themes = {
  light: {
    '--theme-background': '#FFFFFF',
    '--theme-surface': '#FFFFFF',
    '--theme-text': '#1A1614',
    '--theme-primary': '#B8935E',
    '--muted': '#8B7E74',
    '--line': 'rgba(44,36,32,0.1)',
  },
  dark: {
    '--theme-background': '#1A1614',
    '--theme-surface': '#2C2420',
    '--theme-text': '#F5F0E8',
    '--theme-primary': '#B8935E',
    '--muted': '#B8935E',
    '--line': 'rgba(245,240,232,0.15)',
  },
} as const;
export function applyShopTheme(config: {
  primaryColor?: string;
  themeMode?: 'light' | 'dark' | 'system';
}): Record<string, string> {
  const mode = config.themeMode === 'dark' ? 'dark' : 'light';
  return {
    ...themes[mode],
    '--theme-primary': config.primaryColor || themes[mode]['--theme-primary'],
  };
}

export function savedTheme(): Record<string, string> {
  return applyShopTheme({ themeMode: uni.getStorageSync('theme') === 'dark' ? 'dark' : 'light' });
}

export function usePalette(): Ref<Record<string, string>> {
  const palette = ref(savedTheme());
  onShow(() => {
    palette.value = savedTheme();
  });
  return palette;
}
