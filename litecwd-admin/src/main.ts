import { createApp } from 'vue';
import App from './App.vue';
import { router } from './router';
import i18n from './i18n';

import { registerIcons } from './plugins/icons';
import { initTheme } from './composables/useTheme';

import './styles/theme.css';
import './styles/common.less';

// 挂载前同步应用主题，避免深色模式首屏闪白
initTheme();

const app = createApp(App);
app.use(router);
app.use(i18n);
registerIcons(app);
app.mount('#app');
