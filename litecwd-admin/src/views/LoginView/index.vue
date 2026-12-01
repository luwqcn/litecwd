<template>
  <div class="login-page">
    <div class="login-container">
      <div class="login-card">
        <div class="login-heading">
          <div class="login-icon" aria-hidden="true"></div>
          <h1 class="login-title">LiteCWD</h1>
          <p class="login-subtitle">{{ t('common.login.subtitle') }}</p>
        </div>
        <form class="login-form" @submit.prevent="handleSubmit">
          <div class="form-item">
            <label class="form-label" for="login-api-url">{{ t('common.login.apiUrl') }}</label>
            <input
              id="login-api-url"
              v-model="apiBaseUrl"
              class="form-input"
              type="url"
              autocomplete="url"
            />
          </div>
          <div class="form-item">
            <label class="form-label" for="login-admin-name">{{
              t('common.login.adminName')
            }}</label>
            <input
              id="login-admin-name"
              v-model="name"
              class="form-input"
              type="text"
              autocomplete="username"
            />
          </div>
          <div class="form-item">
            <label class="form-label" for="login-password">{{ t('common.login.password') }}</label>
            <div class="form-input-wrapper">
              <input
                id="login-password"
                v-model="password"
                class="form-input"
                :type="showPassword ? 'text' : 'password'"
                autocomplete="current-password"
              />
              <button
                type="button"
                class="password-toggle"
                :aria-label="
                  showPassword ? t('common.login.hidePassword') : t('common.login.showPassword')
                "
                @click="showPassword = !showPassword"
              >
                <PhEye v-if="!showPassword" :size="16" />
                <PhEyeSlash v-else :size="16" />
              </button>
            </div>
          </div>
          <div v-if="error" class="form-error">{{ error }}</div>
          <button class="form-button" type="submit" :disabled="submitting">
            <span v-if="submitting">{{ t('common.login.submitting') }}</span>
            <span v-else>{{ t('common.login.submit') }}</span>
          </button>
        </form>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { loginAdmin } from '../../api/admin';
import { getErrorMessage } from '../../utils/errorMessage';

const router = useRouter();
const { t } = useI18n();
// 账号密码不允许走 VITE_* 构建期变量：Vite 会把它内联进前端 JS，等于明文泄露。
const name = ref('');
const password = ref('');
const showPassword = ref(false);
const submitting = ref(false);
const error = ref('');
const apiBaseUrl = ref('');

const rawEnvApiBaseUrl = (import.meta.env.VITE_API_BASE_URL || '').trim();
const defaultApiBaseUrl = rawEnvApiBaseUrl.replace(/\/+$/, '');

onMounted(() => {
  const stored = (localStorage.getItem('litecwd_admin_api_base_url') || '').trim();
  if (stored) {
    apiBaseUrl.value = stored;
    return;
  }
  apiBaseUrl.value = defaultApiBaseUrl;
});

async function handleSubmit() {
  const normalizedApiBaseUrl = apiBaseUrl.value.trim().replace(/\/+$/, '');
  if (!normalizedApiBaseUrl) {
    error.value = t('common.login.errorApiUrl');
    return;
  }
  if (!name.value || !password.value) {
    error.value = t('common.login.errorCredentials');
    return;
  }
  error.value = '';
  submitting.value = true;
  const previousApiBaseUrl = localStorage.getItem('litecwd_admin_api_base_url');
  try {
    // 登录请求本身要用这个地址，先临时写入；失败时回滚，避免填错地址污染后续请求
    localStorage.setItem('litecwd_admin_api_base_url', normalizedApiBaseUrl);
    await loginAdmin(name.value, password.value);
    router.push({ name: 'comments' });
  } catch (e) {
    if (previousApiBaseUrl === null) {
      localStorage.removeItem('litecwd_admin_api_base_url');
    } else {
      localStorage.setItem('litecwd_admin_api_base_url', previousApiBaseUrl);
    }
    error.value = getErrorMessage(e) || t('common.login.errorFailed');
  } finally {
    submitting.value = false;
  }
}
</script>

<style scoped lang="less">
@import '../../styles/components/login.less';
</style>
