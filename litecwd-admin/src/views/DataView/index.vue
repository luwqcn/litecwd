<template>
  <div class="page">
    <h2 class="page-title">{{ t('data.title') }}</h2>
    <div
      v-if="toastVisible"
      class="toast"
      :class="toastType === 'error' ? 'toast-error' : 'toast-success'"
    >
      {{ toastMessage }}
    </div>

    <!-- 1. 评论数据 -->
    <div class="card">
      <h3 class="card-title">{{ t('data.sections.comments.title') }}</h3>
      <p class="card-desc">{{ t('data.sections.comments.desc') }}</p>

      <div class="action-row">
        <span class="action-label">{{ t('data.sections.comments.exportLabel') }}</span>
        <button class="card-button secondary" :disabled="exporting" @click="handleExportComments">
          <span v-if="exporting">{{ t('data.sections.comments.exporting') }}</span>
          <span v-else>{{ t('data.sections.comments.exportJson') }}</span>
        </button>
      </div>

      <div class="action-row">
        <span class="action-label">{{ t('data.sections.comments.importLabel') }}</span>
        <select v-model="importSource" class="form-select form-select-auto">
          <option value="litecwd">{{ t('data.sections.comments.source.litecwd') }}</option>
          <option value="twikoo">{{ t('data.sections.comments.source.twikoo') }}</option>
          <option value="artalk">{{ t('data.sections.comments.source.artalk') }}</option>
          <option value="valine">{{ t('data.sections.comments.source.valine') }}</option>
        </select>
        <button
          class="card-button secondary"
          :disabled="importing"
          @click="triggerFileInput('comments')"
        >
          {{ t('data.sections.comments.importButton') }}
        </button>
      </div>
    </div>

    <!-- 导入日志 -->
    <div v-if="importLogs.length > 0" class="log-container">
      <div class="log-title">{{ t('data.logs.title') }}</div>
      <div class="log-list">
        <div v-for="(log, index) in importLogs" :key="index" class="log-item">
          {{ log }}
        </div>
      </div>
    </div>

    <!-- 2. 系统配置 -->
    <div class="card">
      <h3 class="card-title">{{ t('data.sections.config.title') }}</h3>
      <p class="card-desc">{{ t('data.sections.config.desc') }}</p>
      <div class="action-row">
        <button class="card-button secondary" :disabled="exporting" @click="handleExportConfig">
          {{ t('data.sections.config.export') }}
        </button>
        <button
          class="card-button secondary"
          :disabled="importing"
          @click="triggerFileInput('config')"
        >
          {{ t('data.sections.config.import') }}
        </button>
      </div>
    </div>

    <!-- 3. 访问统计 -->
    <div class="card">
      <h3 class="card-title">{{ t('data.sections.stats.title') }}</h3>
      <p class="card-desc">{{ t('data.sections.stats.desc') }}</p>
      <div class="action-row">
        <button class="card-button secondary" :disabled="exporting" @click="handleExportStats">
          {{ t('data.sections.stats.export') }}
        </button>
        <button
          class="card-button secondary"
          :disabled="importing"
          @click="triggerFileInput('stats')"
        >
          {{ t('data.sections.stats.import') }}
        </button>
      </div>
    </div>

    <!-- 4. 全量备份 -->
    <div class="card">
      <h3 class="card-title">{{ t('data.sections.backup.title') }}</h3>
      <p class="card-desc">{{ t('data.sections.backup.desc') }}</p>
      <div class="action-row">
        <button class="card-button secondary" :disabled="exporting" @click="handleExportBackup">
          {{ t('data.sections.backup.export') }}
        </button>
        <button
          class="card-button secondary"
          :disabled="importing"
          @click="triggerFileInput('backup')"
        >
          {{ t('data.sections.backup.import') }}
        </button>
      </div>
    </div>

    <!-- 5. S3 备份 -->
    <div class="card">
      <h3 class="card-title">{{ t('data.sections.s3.title') }}</h3>
      <p class="card-desc">{{ t('data.sections.s3.desc') }}</p>

      <div class="form-group">
        <label class="form-label">{{ t('data.sections.s3.endpoint') }}</label>
        <input
          v-model="s3Config.endpoint"
          class="form-input"
          :placeholder="t('data.sections.s3.endpointHint')"
        />
      </div>

      <div class="form-row">
        <div class="form-group half">
          <label class="form-label">{{ t('data.sections.s3.bucket') }}</label>
          <input v-model="s3Config.bucket" class="form-input" />
        </div>
        <div class="form-group half">
          <label class="form-label">{{ t('data.sections.s3.region') }}</label>
          <input
            v-model="s3Config.region"
            class="form-input"
            :placeholder="t('data.sections.s3.regionHint')"
          />
        </div>
      </div>

      <div class="form-row">
        <div class="form-group half">
          <label class="form-label">{{ t('data.sections.s3.accessKey') }}</label>
          <input v-model="s3Config.accessKeyId" class="form-input" />
        </div>
        <div class="form-group half">
          <label class="form-label">{{ t('data.sections.s3.secretKey') }}</label>
          <input
            v-model="s3Config.secretAccessKey"
            class="form-input"
            type="password"
            autocomplete="new-password"
          />
        </div>
      </div>

      <div class="form-row">
        <div class="form-group half">
          <label class="form-label">{{ t('data.sections.s3.autoBackup') }}</label>
          <label class="s3-toggle">
            <input type="checkbox" v-model="s3Config.autoBackupEnabled" />
            <span>{{ t('data.sections.s3.autoBackupHint') }}</span>
          </label>
        </div>
        <div class="form-group half">
          <label class="form-label">{{ t('data.sections.s3.backupFrequency') }}</label>
          <select v-model="s3Config.backupFrequency" class="form-input">
            <option
              v-for="option in backupFrequencyOptions"
              :key="option.value"
              :value="option.value"
            >
              {{ t(option.labelKey) }}
            </option>
          </select>
        </div>
      </div>

      <div class="form-row" v-if="showBackupTime">
        <div class="form-group half" v-if="s3Config.backupFrequency === 'week'">
          <label class="form-label">{{ t('data.sections.s3.backupWeekday') }}</label>
          <select v-model.number="s3Config.backupWeekday" class="form-input">
            <option v-for="option in weekdayOptions" :key="option" :value="option">
              {{ weekdayLabel(option) }}
            </option>
          </select>
        </div>
        <div class="form-group half" v-if="s3Config.backupFrequency === 'month'">
          <label class="form-label">{{ t('data.sections.s3.backupMonthDay') }}</label>
          <select v-model.number="s3Config.backupMonthDay" class="form-input">
            <option v-for="day in monthDayOptions" :key="day.value" :value="day.value">
              {{ day.label }}
            </option>
          </select>
        </div>
        <div class="form-group half">
          <label class="form-label">{{ t('data.sections.s3.backupTime') }}</label>
          <select v-model.number="s3Config.backupHour" class="form-input">
            <option v-for="hour in backupHourOptions" :key="hour" :value="hour">
              {{ padHour(hour) }}:00
            </option>
          </select>
        </div>
      </div>

      <div class="form-row">
        <div class="form-group half">
          <label class="form-label">{{ t('data.sections.s3.backupRetention') }}</label>
          <input
            v-model.number="s3Config.backupRetention"
            type="number"
            min="0"
            max="100"
            class="form-input"
          />
          <div class="form-hint">{{ t('data.sections.s3.backupRetentionHint') }}</div>
        </div>
        <div class="form-group half">
          <label class="form-label">{{ t('data.sections.s3.backupStatus') }}</label>
          <div class="form-static">
            <div>
              {{ t('data.sections.s3.lastBackup') }}: {{ formatBackupTime(s3Config.lastBackupAt) }}
            </div>
            <div>
              {{ t('data.sections.s3.nextBackup') }}: {{ formatBackupTime(s3Config.nextBackupAt) }}
            </div>
          </div>
        </div>
      </div>

      <div class="action-row action-row-submit">
        <button class="card-button primary" :disabled="s3Saving" @click="handleSaveS3">
          {{ s3Saving ? t('data.sections.s3.saving') : t('data.sections.s3.save') }}
        </button>
        <button class="card-button secondary" :disabled="s3BackingUp" @click="handleS3Backup">
          {{ s3BackingUp ? t('data.sections.s3.backingUp') : t('data.sections.s3.backup') }}
        </button>
        <button class="card-button secondary" :disabled="false" @click="handleViewS3Backups">
          {{ t('data.sections.s3.viewBackups') }}
        </button>
      </div>
    </div>

    <!-- 隐藏的文件输入框 -->
    <input
      type="file"
      ref="fileInput"
      accept=".json,.jsonl"
      class="hidden-file-input"
      @change="handleFileChange"
    />

    <!-- site_id 选择弹窗 -->
    <div v-if="showSiteIdModal" class="modal-overlay">
      <div class="modal">
        <h3 class="modal-title">{{ t('data.siteIdModal.title') }}</h3>
        <p class="modal-desc">
          {{ t('data.siteIdModal.desc') }}
        </p>
        <div class="form-group">
          <label class="form-label">{{ t('data.siteIdModal.selectLabel') }}</label>
          <select v-model="selectedSiteId" class="form-select form-select-full">
            <option value="default">{{ t('layout.defaultSite') }}</option>
            <option v-for="item in siteOptions" :key="item.value" :value="item.value">
              {{ item.label }}
            </option>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">{{ t('data.siteIdModal.customLabel') }}</label>
          <input
            v-model="customSiteId"
            class="form-input"
            :placeholder="t('data.siteIdModal.customPlaceholder')"
          />
        </div>
        <div class="modal-actions">
          <button class="modal-btn secondary" @click="cancelSiteId">
            {{ t('data.siteIdModal.cancel') }}
          </button>
          <button class="modal-btn primary" @click="confirmSiteId">
            {{ t('data.siteIdModal.confirm') }}
          </button>
        </div>
      </div>
    </div>

    <!-- S3 备份列表弹窗 -->
    <S3BackupModal
      :visible="showS3BackupModal"
      @close="handleS3BackupModalClose"
      @toast="(msg, type) => showToast(msg, type)"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useI18n } from 'vue-i18n';
import {
  exportComments,
  importComments,
  exportConfig,
  importConfig,
  exportStats,
  importStats,
  exportBackup,
  importBackup,
  fetchS3Settings,
  saveS3Settings,
  triggerS3Backup,
  S3SettingsResponse,
  BackupFrequency,
  fetchSiteList,
} from '../../api/admin';
import S3BackupModal from './components/S3BackupModal.vue';
import { useSite } from '../../composables/useSite';
import { useToast } from '../../composables/useToast';
import { getErrorMessage } from '../../utils/errorMessage';

const { t, locale } = useI18n();

const exporting = ref(false);
const importing = ref(false);
const importSource = ref('litecwd');
const fileInput = ref<HTMLInputElement | null>(null);
const { toastMessage, toastType, toastVisible, showToast } = useToast();
const importLogs = ref<string[]>([]);
const { currentSiteId } = useSite();

// 当前导入模式: comments | config | stats | backup
const currentImportMode = ref<string>('comments');

// site_id 选择相关状态
const showSiteIdModal = ref(false);
const siteOptions = ref<{ label: string; value: string }[]>([]);
const selectedSiteId = ref('');
const customSiteId = ref('');
const pendingJson = ref<any[]>([]);
const backupFrequencyOptions: { value: BackupFrequency; labelKey: string }[] = [
  { value: 'hour', labelKey: 'data.sections.s3.freqHour' },
  { value: 'halfDay', labelKey: 'data.sections.s3.freqHalfDay' },
  { value: 'day', labelKey: 'data.sections.s3.freqDay' },
  { value: 'week', labelKey: 'data.sections.s3.freqWeek' },
  { value: 'month', labelKey: 'data.sections.s3.freqMonth' },
];
const weekdayOptions = [1, 2, 3, 4, 5, 6, 7];
const monthDayOptions = computed(() =>
  Array.from({ length: 31 }, (_, index) => index + 1).map((value) => ({
    value,
    label: value === 31 ? t('data.sections.s3.monthEnd') : String(value),
  })),
);
const backupHourOptions = Array.from({ length: 24 }, (_, index) => index);

const showBackupTime = computed(
  () => s3Config.value.backupFrequency !== 'hour' && s3Config.value.backupFrequency !== 'halfDay',
);

function padHour(hour: number): string {
  return String(hour).padStart(2, '0');
}

function weekdayLabel(value: number): string {
  const date = new Date(Date.UTC(2024, 0, value === 7 ? 7 : value));
  return new Intl.DateTimeFormat(locale.value, { weekday: 'short', timeZone: 'UTC' }).format(date);
}

function formatBackupTime(timestamp: number | null): string {
  if (!timestamp) return t('data.sections.s3.never');
  // 配置与调度都按北京时间，展示也固定 Asia/Shanghai，避免浏览器时区造成日期错位
  return new Date(timestamp).toLocaleString(locale.value, {
    timeZone: 'Asia/Shanghai',
    hour12: false,
  });
}

const s3Config = ref<S3SettingsResponse>({
  endpoint: '',
  accessKeyId: '',
  secretAccessKey: '',
  bucket: '',
  region: 'auto',
  autoBackupEnabled: false,
  backupFrequency: 'day',
  backupHour: 2,
  backupWeekday: 1,
  backupMonthDay: 1,
  backupRetention: 7,
  lastBackupAt: null,
  nextBackupAt: null,
});
const s3Saving = ref(false);
const s3BackingUp = ref(false);
const showS3BackupModal = ref(false);

const s3Loaded = ref(false);

async function loadS3Config() {
  try {
    const res = await fetchS3Settings();
    s3Config.value = { ...s3Config.value, ...res };
    s3Loaded.value = true;
  } catch (e) {
    s3Loaded.value = false;
    showToast(getErrorMessage(e) || t('data.messages.loadFailed'), 'error');
  }
}

async function handleSaveS3() {
  if (!s3Loaded.value) {
    showToast(t('data.messages.loadFailed'), 'error');
    return;
  }
  s3Saving.value = true;
  try {
    await saveS3Settings(s3Config.value);
    await loadS3Config();
    showToast(t('common.saveSuccess'));
  } catch (e) {
    showToast(getErrorMessage(e) || t('common.saveFailed'), 'error');
  } finally {
    s3Saving.value = false;
  }
}

async function handleS3Backup() {
  s3BackingUp.value = true;
  try {
    const res = await triggerS3Backup();
    showToast(t('data.sections.s3.success', { file: res.file }));
  } catch (e) {
    showToast(getErrorMessage(e) || t('data.messages.exportFailed'), 'error');
  } finally {
    s3BackingUp.value = false;
  }
}

function handleViewS3Backups() {
  showS3BackupModal.value = true;
}

function handleS3BackupModalClose() {
  showS3BackupModal.value = false;
}

onMounted(() => {
  loadS3Config();
  loadSiteOptions();
});

async function loadSiteOptions() {
  try {
    const res = await fetchSiteList();
    const sites = Array.isArray(res.sites) ? res.sites : [];
    const unique = Array.from(new Set(sites));
    siteOptions.value = unique
      .filter((s) => s && s !== 'default')
      .map((s) => ({
        label: s,
        value: s,
      }));
    // 默认选择当前站点
    selectedSiteId.value = currentSiteId.value || 'default';
  } catch {
    siteOptions.value = [];
  }
}

function addLog(msg: string) {
  const now = new Date();
  const timeStr = now.toLocaleTimeString();
  importLogs.value.push(`[${timeStr}] ${msg}`);
}

// 通用导出函数
async function executeExport(apiFunc: () => Promise<any>, fileNamePrefix: string) {
  exporting.value = true;
  try {
    const data = await apiFunc();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${fileNamePrefix}-${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    document.body.removeChild(a);
    showToast(t('data.messages.exportSuccess'), 'success');
  } catch (e) {
    showToast(getErrorMessage(e) || t('data.messages.exportFailed'), 'error');
  } finally {
    exporting.value = false;
  }
}

// 导出处理
const handleExportComments = () => executeExport(exportComments, 'comments-export');
const handleExportConfig = () => executeExport(exportConfig, 'litecwd-config');
const handleExportStats = () =>
  executeExport(() => exportStats(currentSiteId.value), 'litecwd-stats');
const handleExportBackup = () => executeExport(exportBackup, 'litecwd-full-backup');

// 触发文件选择
function triggerFileInput(mode: string) {
  currentImportMode.value = mode;
  importLogs.value = [];
  if (fileInput.value) {
    fileInput.value.value = ''; // 重置 input
    fileInput.value.click();
  }
}

// 文件选择回调
async function handleFileChange(event: Event) {
  const target = event.target as HTMLInputElement;
  const file = target.files?.[0];
  if (!file) return;

  importing.value = true;
  addLog(t('data.messages.importStart', { name: file.name, mode: currentImportMode.value }));

  const reader = new FileReader();
  reader.onload = async (e) => {
    try {
      const content = e.target?.result as string;
      let json;

      // Valine 使用 NDJSON 格式，需要特殊处理
      if (currentImportMode.value === 'comments' && importSource.value === 'valine') {
        json = parseNDJSON(content);
        addLog(t('data.messages.fileParseSuccess'));
      } else {
        try {
          json = JSON.parse(content);
        } catch (parseError) {
          throw new Error(t('data.messages.jsonParseFailed'));
        }
        addLog(t('data.messages.fileParseSuccess'));
      }

      switch (currentImportMode.value) {
        case 'comments':
          await processImportComments(json);
          break;
        case 'config':
          await processImportConfig(json);
          break;
        case 'stats':
          await processImportStats(json);
          break;
        case 'backup':
          await processImportBackup(json);
          break;
      }
    } catch (err) {
      console.error(err);
      addLog(t('data.messages.errorWithMessage', { msg: getErrorMessage(err) }));
      showToast(getErrorMessage(err), 'error');
      importing.value = false;
    }
  };

  reader.onerror = () => {
    addLog(t('data.messages.readFileFailedLog'));
    showToast(t('data.messages.fileReadFailed'), 'error');
    importing.value = false;
  };

  reader.readAsText(file);
}

// 解析 NDJSON (JSON-streaming) 格式，用于 Valine/LeanCloud 导出数据
function parseNDJSON(content: string): any[] {
  const lines = content.split('\n');
  const results: any[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    // 跳过空行和文件类型声明行
    if (!line || line.startsWith('#filetype:')) {
      continue;
    }
    try {
      const obj = JSON.parse(line);
      results.push(obj);
    } catch (e) {
      // 忽略解析失败的行，继续处理下一行
      console.warn(`Failed to parse line ${i + 1}: ${line.substring(0, 50)}...`);
    }
  }

  return results;
}

// 导入处理逻辑
async function processImportConfig(data: any) {
  const res = await importConfig(data);
  addLog(res.message);
  showToast(t('data.messages.importConfigSuccess'));
  importing.value = false;
}

async function processImportStats(data: any) {
  const res = await importStats(data);
  addLog(res.message);
  showToast(t('data.messages.importStatsSuccess'));
  importing.value = false;
}

async function processImportBackup(data: any) {
  const res = await importBackup(data);
  addLog(res.message);
  showToast(t('data.messages.importBackupSuccess'));
  importing.value = false;
}

async function processImportComments(json: any) {
  const comments = Array.isArray(json) ? json : [json];
  addLog(t('data.messages.parsedCommentsCount', { count: comments.length }));

  // 弹出 site_id 选择弹窗
  pendingJson.value = comments;
  selectedSiteId.value = currentSiteId.value || 'default';
  customSiteId.value = '';
  showSiteIdModal.value = true;
}

async function executeImportComments(comments: any[], siteId?: string) {
  try {
    // 为所有评论设置 site_id
    const commentsWithSiteId = comments.map((item) => ({
      ...item,
      site_id: siteId || currentSiteId.value || 'default',
    }));
    const res = await importComments(commentsWithSiteId);
    addLog(t('data.messages.importCommentsDone', { message: res.message }));
    showToast(t('data.messages.importCommentsSuccess'));
  } catch (err) {
    const msg = getErrorMessage(err, t('data.messages.exportFailed'));
    addLog(t('data.messages.errorWithMessage', { msg }));
    showToast(msg, 'error');
  } finally {
    importing.value = false;
    pendingJson.value = [];
  }
}

// site_id 确认逻辑
async function confirmSiteId() {
  const siteId = customSiteId.value.trim() || selectedSiteId.value || 'default';
  addLog(t('data.messages.siteIdSelected', { siteId }));
  showSiteIdModal.value = false;
  await executeImportComments(pendingJson.value, siteId);
}

function cancelSiteId() {
  showSiteIdModal.value = false;
  addLog(t('data.messages.importCancelled'));
  importing.value = false;
  pendingJson.value = [];
}
</script>

<style scoped lang="less">
@import '../../styles/components/data.less';
</style>
