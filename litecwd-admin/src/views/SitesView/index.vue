<template>
  <div class="page">
    <div class="page-header">
      <h2 class="page-title">{{ t('sites.title') }}</h2>
      <div class="toolbar">
        <div class="toolbar-left">
          <span class="site-tip">{{ t('sites.tip') }}</span>
        </div>
        <div class="toolbar-right">
          <button class="toolbar-button" type="button" :disabled="loading" @click="load()">
            {{ t('sites.refresh') }}
          </button>
        </div>
      </div>
    </div>

    <div v-if="loading" class="page-hint">{{ t('common.loading') }}</div>
    <div v-else-if="error" class="page-error">{{ error }}</div>
    <template v-else>
      <div v-if="actionError" class="page-error" @click="actionError = ''">
        {{ actionError }}（{{ t('sites.clickToClose') }}）
      </div>

      <div class="site-table">
        <div class="site-row site-row-head">
          <div class="site-col-name">{{ t('sites.columns.site') }}</div>
          <div class="site-col-num">{{ t('sites.columns.comments') }}</div>
          <div class="site-col-num">{{ t('sites.columns.pages') }}</div>
          <div class="site-col-num">{{ t('sites.columns.likes') }}</div>
          <div class="site-col-active">{{ t('sites.columns.active') }}</div>
          <div class="site-col-actions">{{ t('sites.columns.actions') }}</div>
        </div>

        <div v-for="site in sites" :key="site.id || 'default'" class="site-row">
          <div class="site-col-name">
            <div class="site-name-line">
              <strong class="site-name">{{ displayName(site.id) }}</strong>
              <span v-if="site.id === currentSiteId" class="site-badge">{{ t('sites.current') }}</span>
            </div>
            <code v-if="site.id && site.id !== 'default'" class="site-raw">{{ site.id }}</code>
          </div>
          <div class="site-col-num">
            <span class="site-metric">{{ site.total }}</span>
            <span v-if="site.pending" class="site-pending">
              {{ t('sites.pending', { n: site.pending }) }}
            </span>
          </div>
          <div class="site-col-num">
            <span class="site-metric">{{ site.pages }}</span>
            <span class="site-sub"> / {{ site.pv }} PV</span>
          </div>
          <div class="site-col-num">
            <span class="site-metric">{{ site.likes }}</span>
          </div>
          <div class="site-col-active">{{ formatTime(activeAt(site)) }}</div>
          <div class="site-col-actions">
            <div class="site-actions">
              <button class="site-action" type="button" @click="openRename(site)">
                {{ t('sites.actions.rename') }}
              </button>
              <button
                class="site-action site-action-danger"
                type="button"
                :disabled="!site.id || site.id === 'default'"
                @click="openPurge(site)"
              >
                {{ t('sites.actions.purge') }}
              </button>
            </div>
          </div>
        </div>

        <div v-if="sites.length === 0" class="site-empty">{{ t('sites.empty') }}</div>
      </div>
    </template>

    <!-- 改名 -->
    <div v-if="renameTarget" class="modal-overlay" @click.self="closeRename">
      <div class="modal" role="dialog" aria-modal="true">
        <h3 class="modal-title">{{ t('sites.rename.title') }}</h3>
        <p class="modal-desc">{{ t('sites.rename.desc') }}</p>
        <div class="modal-field">
          <label class="modal-label" for="site-rename-input">
            {{ t('sites.rename.label') }}
          </label>
          <input
            id="site-rename-input"
            v-model="renameValue"
            class="modal-input"
            :placeholder="t('sites.rename.placeholder')"
            maxlength="64"
            @keyup.enter="submitRename"
          />
          <p class="modal-hint">
            {{ t('sites.rename.from', { from: displayName(renameTarget.id) }) }}
          </p>
        </div>
        <div class="modal-actions">
          <button class="modal-btn" type="button" @click="closeRename">
            {{ t('sites.cancel') }}
          </button>
          <button
            class="modal-btn modal-btn-primary"
            type="button"
            :disabled="submitting"
            @click="submitRename"
          >
            {{ t('sites.rename.confirm') }}
          </button>
        </div>
      </div>
    </div>

    <!-- 清空 -->
    <div v-if="purgeTarget" class="modal-overlay" @click.self="closePurge">
      <div class="modal" role="dialog" aria-modal="true">
        <h3 class="modal-title">{{ t('sites.purge.title') }}</h3>
        <p class="modal-desc">{{ t('sites.purge.desc') }}</p>
        <div class="modal-field">
          <label class="modal-label" for="site-purge-input">
            {{ t('sites.purge.label') }}
          </label>
          <input
            id="site-purge-input"
            v-model="purgeValue"
            class="modal-input"
            :placeholder="purgeTarget.id"
            autocomplete="off"
          />
        </div>
        <div class="modal-actions">
          <button class="modal-btn" type="button" @click="closePurge">
            {{ t('sites.cancel') }}
          </button>
          <button
            class="modal-btn modal-btn-danger"
            type="button"
            :disabled="submitting || purgeValue !== purgeTarget.id"
            @click="submitPurge"
          >
            {{ t('sites.purge.confirm') }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import {
  fetchSitesOverview,
  renameSite,
  purgeSite,
  type SiteOverview
} from '../../api/admin';
import { useSite } from '../../composables/useSite';

const { t } = useI18n();
const { currentSiteId } = useSite();

const sites = ref<SiteOverview[]>([]);
const loading = ref(false);
const error = ref('');
const actionError = ref('');
const submitting = ref(false);

const renameTarget = ref<SiteOverview | null>(null);
const renameValue = ref('');
const purgeTarget = ref<SiteOverview | null>(null);
const purgeValue = ref('');

function displayName(id: string) {
  if (!id || id === 'default') return t('sites.defaultName');
  return id;
}

function formatTime(value: number | null) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString();
}

/** 评论与访问哪个更近就用哪个，当成站点的「最近活跃」。 */
function activeAt(site: SiteOverview) {
  const a = site.lastComment || 0;
  const b = site.lastVisit || 0;
  return a || b ? Math.max(a, b) : null;
}

async function load() {
  loading.value = true;
  error.value = '';
  try {
    const res = await fetchSitesOverview();
    sites.value = res.sites || [];
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e);
  } finally {
    loading.value = false;
  }
}

function openRename(site: SiteOverview) {
  actionError.value = '';
  renameTarget.value = site;
  renameValue.value = site.id;
}

function closeRename() {
  renameTarget.value = null;
  renameValue.value = '';
}

async function submitRename() {
  const target = renameTarget.value;
  if (!target || submitting.value) return;
  const next = renameValue.value.trim();
  if (!next) {
    actionError.value = t('sites.rename.empty');
    return;
  }
  if (next === target.id) {
    closeRename();
    return;
  }
  submitting.value = true;
  try {
    await renameSite(target.id, next);
    // 当前选中的正是这个站点时，跟着改掉，否则各页面会查一个已经不存在的 id
    if (currentSiteId.value === (target.id || 'default')) {
      currentSiteId.value = next;
    }
    closeRename();
    await load();
  } catch (e) {
    actionError.value = e instanceof Error ? e.message : String(e);
  } finally {
    submitting.value = false;
  }
}

function openPurge(site: SiteOverview) {
  if (!site.id) return;
  actionError.value = '';
  purgeTarget.value = site;
  purgeValue.value = '';
}

function closePurge() {
  purgeTarget.value = null;
  purgeValue.value = '';
}

async function submitPurge() {
  const target = purgeTarget.value;
  if (!target || submitting.value) return;
  if (purgeValue.value !== target.id) return;
  submitting.value = true;
  try {
    await purgeSite(target.id);
    closePurge();
    await load();
  } catch (e) {
    actionError.value = e instanceof Error ? e.message : String(e);
  } finally {
    submitting.value = false;
  }
}

onMounted(load);
</script>

<style scoped lang="less">
@import '../../styles/components/sites.less';
</style>
