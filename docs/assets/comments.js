/* 文档页评论区：滚到附近才加载组件，跟随文档站的深浅色切换。
 *
 * 组件是 Shadow DOM 的，站点样式进不去；要让字号跟正文一致，靠
 * /assets/litecwd-comments.css 从 customCssUrl 注入。 */
(function () {
  'use strict';

  var mount = document.getElementById('doc-comments');
  if (!mount) return;

  var slug = mount.getAttribute('data-slug') || location.pathname;
  var api = mount.getAttribute('data-api') || 'https://litecwd.weiqiang.org';
  var site = mount.getAttribute('data-site') || '';
  var src = mount.getAttribute('data-src') || '/assets/litecwd.js';
  var css = mount.getAttribute('data-css') || '';

  var instance = null;
  var loading = false;
  var loaded = false;

  function theme() {
    return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
  }

  function fail(msg) {
    mount.innerHTML =
      '<p style="color:var(--text-3);font-size:0.86rem;margin:0.6rem 0">' + msg + '</p>';
  }

  function boot() {
    if (typeof window.LiteCWDComments !== 'function') {
      loading = false;
      fail('评论组件没加载成功，刷新一下试试。');
      return;
    }
    try {
      instance = new window.LiteCWDComments({
        el: mount,
        apiBaseUrl: api,
        siteId: site,
        postSlug: slug,
        lang: 'zh-CN',
        pageSize: 20,
        theme: theme(),
        customCssUrl: css,
        commentPlaceholder: '对这一节有疑问？写下来。',
      });
      instance.mount();
    } catch (e) {
      fail('评论组件初始化失败：' + (e && e.message ? e.message : e));
    }
  }

  function load() {
    if (loaded || loading) return;
    loading = true;
    var s = document.createElement('script');
    s.src = src;
    s.async = true;
    s.onload = function () {
      loaded = true;
      loading = false;
      boot();
    };
    s.onerror = function () {
      loading = false;
      fail('评论组件没加载成功，刷新一下试试。');
    };
    document.head.appendChild(s);
  }

  /* 评论区在正文末尾，读者不滚到那儿就不必为它付流量 */
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(
      function (entries) {
        for (var i = 0; i < entries.length; i++) {
          if (entries[i].isIntersecting) {
            io.disconnect();
            load();
            return;
          }
        }
      },
      { rootMargin: '600px 0px' }
    );
    io.observe(mount);
  } else {
    load();
  }

  /* 主题切换：组件自己跟随不了站点的 localStorage 设置，得推一把 */
  if ('MutationObserver' in window) {
    new MutationObserver(function () {
      if (instance && typeof instance.updateConfig === 'function') {
        instance.updateConfig({ theme: theme() });
      }
    }).observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    });
  }
})();
