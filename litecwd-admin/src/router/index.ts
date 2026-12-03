import { createRouter, createWebHistory, RouteRecordRaw } from 'vue-router';
import LoginView from '../views/LoginView/index.vue';
import LayoutView from '../views/LayoutView/index.vue';
import { getAdminToken } from '../utils/token';

const CommentsView = () => import('../views/CommentsView/index.vue');
const SitesView = () => import('../views/SitesView/index.vue');
const SettingsView = () => import('../views/SettingsView/index.vue');
const DataView = () => import('../views/DataView/index.vue');
const StatsView = () => import('../views/StatsView/index.vue');
const AnalyticsVisitView = () => import('../views/AnalyticsVisitView/index.vue');

const routes: RouteRecordRaw[] = [
  {
    path: '/login',
    name: 'login',
    component: LoginView,
  },
  {
    path: '/',
    component: LayoutView,
    children: [
      {
        path: '',
        redirect: '/comments',
      },
      {
        path: 'comments',
        name: 'comments',
        component: CommentsView,
        meta: {
          title: '留言管理',
        },
      },
      {
        path: 'sites',
        name: 'sites',
        component: SitesView,
        meta: {
          title: '站点管理',
        },
      },
      {
        path: 'stats',
        name: 'stats',
        component: StatsView,
        meta: {
          title: '数据看板',
        },
      },
      {
        path: 'analytics',
        name: 'analytics',
        component: AnalyticsVisitView,
        meta: {
          title: '访问统计',
        },
      },
      {
        path: 'settings',
        name: 'settings',
        component: SettingsView,
        meta: {
          title: '网站设置',
        },
      },
      {
        path: 'data',
        name: 'data',
        component: DataView,
        meta: {
          title: '数据管理',
        },
      },
      {
        path: ':pathMatch(.*)*',
        redirect: '/comments',
      },
    ],
  },
];

export const router = createRouter({
  history: createWebHistory(),
  routes,
});

router.beforeEach((to, from, next) => {
  const storedTitle = localStorage.getItem('litecwd_admin_site_title');
  const defaultTitle = storedTitle || 'LiteCWD 留言系统';
  if (to.meta && to.meta.title) {
    document.title = (to.meta.title + ' - ' + defaultTitle) as string;
  } else {
    document.title = defaultTitle as string;
  }
  if (to.name === 'login') {
    next();
    return;
  }
  const token = getAdminToken();
  if (!token) {
    next({ name: 'login' });
    return;
  }
  next();
});

router.afterEach((to, from) => {
  if (to.name !== from.name) {
    const layoutContent = document.querySelector('.layout-content');
    if (layoutContent instanceof HTMLElement) {
      layoutContent.scrollTop = 0;
    }
    window.scrollTo(0, 0);
  }
});
