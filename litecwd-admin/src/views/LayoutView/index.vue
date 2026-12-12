<template>
  <div class="layout">
    <header class="layout-header">
      <button
        class="layout-menu-toggle"
        @click="toggleSider"
        :aria-label="t('layout.toggleMenu')"
        type="button"
      >
        <PhTextIndent :size="20" />
      </button>
      <div class="layout-title">{{ layoutTitle }}</div>
      <div class="layout-actions-wrapper">
        <div class="layout-domain-filter layout-domain-filter-header">
          <select v-model="currentSiteId" class="layout-domain-select">
            <option :value="defaultSiteId">{{ getSiteLabel(defaultSiteId) }}</option>
            <option v-for="item in siteOptions" :key="item.value" :value="item.value">
              {{ getSiteLabel(item.value) }}
            </option>
          </select>
        </div>
        <div class="layout-actions">
          <a class="layout-button" :href="DOCS_URL" target="_blank">
            {{ t('layout.docs') }}
          </a>
          <a class="layout-button" href="https://github.com/luwqcn/litecwd" target="_blank">
            Github
          </a>
          <button class="layout-button" @click="cycleTheme" :title="themeTitle" type="button">
            <PhSun v-if="theme === 'light'" :size="16" />
            <PhMoon v-else-if="theme === 'dark'" :size="16" />
            <PhAirplay v-else :size="16" />
          </button>
          <button class="layout-button" @click="handleLogout">
            {{ t('layout.logout') }}
          </button>
        </div>

        <button
          class="layout-actions-toggle"
          @click="toggleActions"
          :aria-label="t('layout.moreActions')"
          type="button"
        >
          <PhDotsThreeVertical :size="20" bold />
        </button>
        <div v-if="isActionsOpen" class="layout-actions-dropdown">
          <button class="layout-actions-item" type="button" @click="openDocs">
            {{ t('layout.docs') }}
          </button>
          <button class="layout-actions-item" type="button" @click="openGithub">Github</button>
          <button
            class="layout-actions-item layout-actions-item-danger"
            type="button"
            @click="handleLogoutFromActions"
          >
            {{ t('layout.logout') }}
          </button>
        </div>
      </div>
    </header>
    <div class="layout-body">
      <nav class="layout-sider" :class="{ 'layout-sider-mobile-open': isMobileSiderOpen }">
        <div class="layout-sider-domain-filter">
          <select v-model="currentSiteId" class="layout-domain-select">
            <option :value="defaultSiteId">{{ getSiteLabel(defaultSiteId) }}</option>
            <option v-for="item in siteOptions" :key="item.value" :value="item.value">
              {{ getSiteLabel(item.value) }}
            </option>
          </select>
        </div>
        <ul class="menu">
          <li>
            <button
              class="menu-item"
              :class="{ active: isRouteActive('comments') }"
              type="button"
              @click="goComments"
            >
              <PhChatCircleDots class="menu-item-icon" :size="18" />
              <span>{{ t('menu.comments') }}</span>
            </button>
          </li>
          <li>
            <button
              class="menu-item"
              :class="{ active: isRouteActive('sites') }"
              type="button"
              @click="goSites"
            >
              <PhGlobeSimple class="menu-item-icon" :size="18" />
              <span>{{ t('menu.sites') }}</span>
            </button>
          </li>
          <li>
            <button
              class="menu-item"
              :class="{ active: isRouteActive('stats') }"
              type="button"
              @click="goStats"
            >
              <PhSquaresFour class="menu-item-icon" :size="18" />
              <span>{{ t('menu.stats') }}</span>
            </button>
          </li>
          <li>
            <button
              class="menu-item"
              :class="{ active: isRouteActive('analytics') }"
              type="button"
              @click="goAnalytics"
            >
              <PhChartBar class="menu-item-icon" :size="18" />
              <span>{{ t('menu.analytics') }}</span>
            </button>
          </li>
          <li>
            <button
              class="menu-item"
              :class="{ active: isRouteActive('settings') }"
              type="button"
              @click="goSettings"
            >
              <PhGear class="menu-item-icon" :size="18" />
              <span>{{ t('menu.settings') }}</span>
            </button>
          </li>
          <li>
            <button
              class="menu-item"
              :class="{ active: isRouteActive('data') }"
              type="button"
              @click="goData"
            >
              <PhDatabase class="menu-item-icon" :size="18" />
              <span>{{ t('menu.data') }}</span>
            </button>
          </li>
        </ul>
        <div class="layout-sider-footer" @click="openVersionModal">
          <div class="layout-sider-footer-line">
            <span>API {{ apiVersion }}</span>
          </div>
          <div class="layout-sider-footer-line">Admin {{ adminVersion }}</div>
        </div>
      </nav>
      <div v-if="isMobileSiderOpen" class="layout-sider-mask" @click="closeSider" />
      <main class="layout-content">
        <router-view />
      </main>
    </div>
    <div v-if="versionModalVisible" class="version-modal-overlay" @click.self="closeVersionModal">
      <div
        class="version-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="version-modal-title"
      >
        <h3 id="version-modal-title" class="version-modal-title">
          {{ t('layout.version.title') }}
        </h3>
        <div class="version-modal-body">
          <p class="version-modal-row">
            <span class="version-modal-label">{{ t('layout.version.apiAddress') }}</span>
            <span class="version-modal-value">{{
              checkedApiBaseUrl || t('layout.version.notConfigured')
            }}</span>
          </p>
          <p class="version-modal-row">
            <span class="version-modal-label">{{ t('layout.version.apiVersion') }}</span>
            <span class="version-modal-value">
              {{
                apiVersion ||
                (apiVersionError ? t('layout.version.notFetched') : t('layout.version.loading'))
              }}
            </span>
          </p>
          <p class="version-modal-row">
            <span class="version-modal-label">{{ t('layout.version.adminVersion') }}</span>
            <span class="version-modal-value">{{ adminVersion }}</span>
          </p>
          <p v-if="versionStatusText" class="version-modal-status" :class="versionStatusClass">
            {{ versionStatusText }}
          </p>
        </div>
        <div class="version-modal-actions">
          <button class="version-modal-btn" type="button" @click="closeVersionModal">
            {{ t('layout.version.ok') }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, provide, computed } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { logoutAdmin, fetchAdminDisplaySettings, fetchSiteList } from '../../api/admin';
import { useTheme } from '../../composables/useTheme';
import { useSite } from '../../composables/useSite';
import packageJson from '../../../package.json';

const API_BASE_URL_KEY = 'litecwd_admin_api_base_url';
const SITE_TITLE_KEY = 'litecwd_admin_site_title';
// 后台「使用文档」指向 LiteCWD 自己的文档站，不再跳回上游 CWD
const DOCS_URL = 'https://docs.litecwd.luwq.cn';

const router = useRouter();
const route = useRoute();
const { t } = useI18n();
const { theme, setTheme } = useTheme();
const { currentSiteId } = useSite();

const isMobileSiderOpen = ref(false);
const isActionsOpen = ref(false);
const adminVersion = ref(packageJson.version || '0.0.0');
const apiVersion = ref('');
const checkedApiBaseUrl = ref('');
const apiVersionError = ref('');
const versionModalVisible = ref(false);
const layoutTitle = ref(localStorage.getItem(SITE_TITLE_KEY) || 'LiteCWD 留言系统');

const themeTitle = computed(() => {
  if (theme.value === 'light') return t('layout.theme.light');
  if (theme.value === 'dark') return t('layout.theme.dark');
  return t('layout.theme.system');
});

const versionStatusClass = computed(() => {
  if (!apiVersion.value) return apiVersionError.value ? 'is-error' : '';
  return apiVersion.value === adminVersion.value ? 'is-match' : 'is-mismatch';
});

const versionStatusText = computed(() => {
  if (apiVersion.value) {
    return apiVersion.value === adminVersion.value
      ? t('layout.version.match')
      : t('layout.version.mismatch');
  }
  if (apiVersionError.value) {
    return `${t('layout.version.fetchError')} ${apiVersionError.value}`;
  }
  return '';
});

function cycleTheme() {
  if (theme.value === 'system') setTheme('light');
  else if (theme.value === 'light') setTheme('dark');
  else setTheme('system');
}

type SiteOption = { label: string; value: string };
const siteOptions = ref<SiteOption[]>([]);
const defaultSiteId = 'default';

function getSiteLabel(value: string) {
  if (!value || value === 'default') {
    return t('layout.defaultSite');
  }
  return value;
}

async function loadSites() {
  try {
    const res = await fetchSiteList();
    const sites = Array.isArray(res.sites) ? res.sites : [];
    const unique = Array.from(new Set(sites));
    siteOptions.value = unique
      .filter((s) => s !== '')
      .map((s) => ({
        label: s,
        value: s,
      }));
  } catch {
    siteOptions.value = [];
  }
}

async function loadVersion() {
  const baseUrl = (localStorage.getItem(API_BASE_URL_KEY) || '').trim();
  if (!baseUrl) {
    checkedApiBaseUrl.value = '';
    apiVersionError.value = '';
    return;
  }
  checkedApiBaseUrl.value = baseUrl;
  apiVersionError.value = '';
  apiVersion.value = ''; // 重新检测时先清掉旧值，失败后不会显示过期版本
  try {
    const res = await fetch(baseUrl);
    const contentType = res.headers.get('content-type') || '';
    if (!res.ok || !contentType.includes('application/json')) {
      apiVersionError.value =
        '当前 API 版本较旧，未提供版本信息接口。推荐后续升级到最新版本以获得完整的版本检测能力（不影响当前使用）。';
      return;
    }
    const data = await res.json().catch(() => null);
    if (data && typeof data.version === 'string') {
      apiVersion.value = data.version;
    } else {
      apiVersionError.value =
        '当前 API 版本较旧，未提供版本信息接口。推荐后续升级到最新版本以获得完整的版本检测能力（不影响当前使用）。';
    }
  } catch (e) {
    apiVersionError.value = (e as Error).message || '获取接口版本失败';
  }
}

function updateTitle(newTitle: string) {
  layoutTitle.value = newTitle;
  localStorage.setItem(SITE_TITLE_KEY, newTitle);
  const pageTitle = route.meta.title;
  if (pageTitle) {
    document.title = `${pageTitle} - ${newTitle}`;
  } else {
    document.title = newTitle;
  }
}

async function loadDisplaySettings() {
  try {
    const res = await fetchAdminDisplaySettings();
    const title = res.layoutTitle || 'LiteCWD 留言系统';
    updateTitle(title);
  } catch {
    // 忽略错误，保持当前值或默认值
  }
}

provide('updateSiteTitle', updateTitle);

onMounted(() => {
  loadSites();
  loadVersion();
  loadDisplaySettings();
});

function isRouteActive(name: string) {
  return route.name === name;
}

function closeSider() {
  isMobileSiderOpen.value = false;
}

function toggleSider() {
  isMobileSiderOpen.value = !isMobileSiderOpen.value;
}

function toggleActions() {
  isActionsOpen.value = !isActionsOpen.value;
}

function closeActions() {
  isActionsOpen.value = false;
}

function goComments() {
  router.push({ name: 'comments' });
  closeSider();
}

function goSites() {
  router.push({ name: 'sites' });
  closeSider();
}

function goStats() {
  router.push({ name: 'stats' });
  closeSider();
}

function goAnalytics() {
  router.push({ name: 'analytics' });
  closeSider();
}

function goData() {
  router.push({ name: 'data' });
  closeSider();
}

function goSettings() {
  router.push({ name: 'settings' });
  closeSider();
}

function openDocs() {
  window.open(DOCS_URL, '_blank');
  closeActions();
}

function openGithub() {
  window.open('https://github.com/luwqcn/litecwd', '_blank');
  closeActions();
}

async function handleLogout() {
  await logoutAdmin();
  router.push({ name: 'login' });
  closeSider();
}

function handleLogoutFromActions() {
  closeActions();
  handleLogout();
}

function openVersionModal() {
  loadVersion();
  versionModalVisible.value = true;
}

function closeVersionModal() {
  versionModalVisible.value = false;
}
</script>

<style lang="less">
@import '../../styles/layout.less';

.version-modal-overlay {
  position: fixed;
  inset: 0;
  z-index: 2000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: var(--admin-space-4);
  background-color: var(--admin-overlay);
}

.version-modal {
  display: flex;
  width: min(100%, 440px);
  max-height: calc(100dvh - 32px);
  flex-direction: column;
  gap: var(--admin-space-4);
  padding: var(--admin-space-5);
  overflow-y: auto;
  color: var(--text-primary);
  background-color: var(--bg-card);
  border: 1px solid var(--border-color);
  border-radius: var(--admin-radius-md);
  box-shadow: var(--admin-shadow-md);
  animation: version-modal-in 180ms ease-out;
}

.version-modal-title {
  margin: 0;
  font-size: 16px;
  line-height: 1.4;
  font-weight: 600;
  color: var(--text-primary);
}

.version-modal-body {
  display: flex;
  flex-direction: column;
  gap: var(--admin-space-3);
  font-size: 13px;
  color: var(--text-secondary);
}

.version-modal-row {
  margin: 0;
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: start;
  gap: var(--admin-space-4);
  line-height: 1.5;
}

.version-modal-label {
  color: var(--text-secondary);
  white-space: nowrap;
}

.version-modal-value {
  min-width: 0;
  color: var(--text-primary);
  text-align: right;
  word-break: break-all;
}

.version-modal-status {
  margin: var(--admin-space-1) 0 0;
  padding: var(--admin-space-2) 10px;
  border: 1px solid var(--border-color);
  border-radius: var(--admin-radius-sm);
  font-size: 13px;
  line-height: 1.5;
  background-color: var(--bg-hover);
}

.version-modal-status.is-match {
  color: var(--color-success);
  background-color: var(--admin-success-soft);
  border-color: color-mix(in srgb, var(--color-success) 30%, transparent);
}

.version-modal-status.is-mismatch {
  color: var(--color-warning);
  background-color: var(--admin-warning-soft);
  border-color: color-mix(in srgb, var(--color-warning) 30%, transparent);
}

.version-modal-status.is-error {
  color: var(--color-danger);
  background-color: var(--admin-danger-soft);
  border-color: color-mix(in srgb, var(--color-danger) 30%, transparent);
}

.version-modal-actions {
  display: flex;
  justify-content: flex-end;
}

.version-modal-btn {
  display: inline-flex;
  min-height: var(--admin-control-height);
  align-items: center;
  justify-content: center;
  padding: 0 14px;
  color: var(--text-inverse);
  background-color: var(--primary-color);
  border: 1px solid var(--primary-color);
  border-radius: var(--admin-radius-sm);
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition:
    background-color var(--admin-transition),
    border-color var(--admin-transition),
    box-shadow var(--admin-transition);
}

.version-modal-btn:hover {
  background-color: var(--admin-primary-hover);
  border-color: var(--admin-primary-hover);
}

.version-modal-btn:active {
  background-color: var(--admin-primary-active);
  border-color: var(--admin-primary-active);
}

.version-modal-btn:focus-visible {
  box-shadow: var(--admin-focus-ring);
}

@media (max-width: 640px) {
  .version-modal-overlay {
    align-items: flex-end;
    padding: 0;
  }

  .version-modal {
    width: 100%;
    max-height: 88dvh;
    padding: 20px 16px 24px;
    border-right: none;
    border-bottom: none;
    border-left: none;
    border-radius: var(--admin-radius-md) var(--admin-radius-md) 0 0;
  }

  .version-modal-actions .version-modal-btn {
    min-height: var(--admin-control-height-lg);
    flex: 1;
  }

  .version-modal-actions {
    position: sticky;
    bottom: 0;
    padding-top: var(--admin-space-3);
    background-color: var(--bg-card);
  }
}

@keyframes version-modal-in {
  from {
    opacity: 0;
    transform: translateY(8px) scale(0.98);
  }

  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}
</style>
