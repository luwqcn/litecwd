import { ref } from 'vue';

export type Theme = 'light' | 'dark' | 'system';

const STORAGE_KEY = 'litecwd_admin_theme';
const theme = ref<Theme>('system');

function applyTheme() {
  if (typeof window === 'undefined') return;
  const root = document.documentElement;
  const isDark =
    theme.value === 'dark' ||
    (theme.value === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  root.classList.toggle('dark', isDark);
}

/** 模块级初始化，供 main.ts 在挂载前同步调用 */
export function initTheme() {
  if (typeof window === 'undefined') return;
  const stored = localStorage.getItem(STORAGE_KEY) as Theme | null;
  theme.value = stored && ['light', 'dark', 'system'].includes(stored) ? stored : 'system';
  applyTheme();

  const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
  mediaQuery.onchange = () => {
    if (theme.value === 'system') {
      applyTheme();
    }
  };
}

export function useTheme() {
  function setTheme(newTheme: Theme) {
    theme.value = newTheme;
    localStorage.setItem(STORAGE_KEY, newTheme);
    applyTheme();
  }

  return {
    theme,
    setTheme,
  };
}
