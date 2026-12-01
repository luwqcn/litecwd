import { createI18n } from 'vue-i18n';
import zhCN from './locales/zh-CN.json';

export const SUPPORTED_LOCALES = ['zh-CN', 'zh-TW', 'en-US'] as const;

export type SupportedLocale = (typeof SUPPORTED_LOCALES)[number];

// 语言下拉只从这里生成，新增语言时改这一处即可
export const LOCALE_LABELS: Record<SupportedLocale, string> = {
  'zh-CN': '简体中文',
  'zh-TW': '繁體中文',
  'en-US': 'English',
};

export function normalizeLocale(value: string | null | undefined): SupportedLocale {
  return value && SUPPORTED_LOCALES.includes(value as SupportedLocale)
    ? (value as SupportedLocale)
    : 'zh-CN';
}

// 评论组件语言：三种界面语言 + auto，与后端 normalizeWidgetLanguage 对齐
export function normalizeWidgetLocale(value: string | null | undefined): SupportedLocale | 'auto' {
  return value === 'auto' ? 'auto' : normalizeLocale(value);
}

// 默认语言进首屏包，其余语言只在被选中时按需加载
type LocaleModule = { default: Record<string, unknown> };
const loaders: Record<SupportedLocale, () => Promise<LocaleModule>> = {
  'zh-CN': () => Promise.resolve({ default: zhCN as Record<string, unknown> }),
  'zh-TW': () => import('./locales/zh-TW.json'),
  'en-US': () => import('./locales/en-US.json'),
};

const i18n = createI18n({
  legacy: false, // 使用 Composition API
  locale: normalizeLocale(localStorage.getItem('admin_language')), // 默认语言
  fallbackLocale: 'zh-CN',
  messages: { 'zh-CN': zhCN },
});

// vue-i18n 按初始 messages 把 locale 推断成只能是 'zh-CN'，这里显式放宽到运行时支持的语言
const global = i18n.global as unknown as {
  locale: { value: string };
  setLocaleMessage(locale: string, messages: Record<string, unknown>): void;
};

const loaded = new Set<SupportedLocale>(['zh-CN']);
let loadToken = 0;

// 立即切换语言（未加载完时由 fallbackLocale 兜底）；快速连续切换只认最后一次
export async function setLocale(value: string): Promise<void> {
  const locale = normalizeLocale(value);
  const token = ++loadToken;
  global.locale.value = locale;
  if (loaded.has(locale)) {
    return;
  }
  try {
    const module = await loaders[locale]();
    if (token !== loadToken) {
      return;
    }
    global.setLocaleMessage(locale, module.default);
    loaded.add(locale);
  } catch {
    if (token === loadToken) {
      global.locale.value = 'zh-CN';
    }
  }
}

// 首屏语言不是中文时，启动时补加载
void setLocale(global.locale.value);

export default i18n;
