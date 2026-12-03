/* LiteCWD 文档站前端：主题、侧栏、搜索、代码块 */
(function () {
  'use strict';

  var THEME_KEY = 'litecwd-docs-theme';

  /* ------------------------------------------------------------ 主题 */

  var THEMES = ['auto', 'light', 'dark'];
  var ICONS = { auto: '◐', light: '○', dark: '●' };

  function resolved(theme) {
    if (theme === 'auto') {
      return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
        ? 'dark'
        : 'light';
    }
    return theme;
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', resolved(theme));
    var btn = document.getElementById('theme-toggle');
    if (btn) {
      btn.textContent = ICONS[theme] || ICONS.auto;
      btn.title =
        theme === 'auto' ? '跟随系统' : theme === 'light' ? '浅色' : '深色';
    }
  }

  function initTheme() {
    var theme = 'auto';
    try {
      theme = localStorage.getItem(THEME_KEY) || 'auto';
    } catch (e) {}
    if (THEMES.indexOf(theme) < 0) theme = 'auto';
    applyTheme(theme);

    var btn = document.getElementById('theme-toggle');
    if (btn) {
      btn.addEventListener('click', function () {
        var cur = 'auto';
        try {
          cur = localStorage.getItem(THEME_KEY) || 'auto';
        } catch (e) {}
        var next = THEMES[(THEMES.indexOf(cur) + 1) % THEMES.length];
        try {
          localStorage.setItem(THEME_KEY, next);
        } catch (e) {}
        applyTheme(next);
      });
    }

    if (window.matchMedia) {
      window
        .matchMedia('(prefers-color-scheme: dark)')
        .addEventListener('change', function () {
          var cur = 'auto';
          try {
            cur = localStorage.getItem(THEME_KEY) || 'auto';
          } catch (e) {}
          if (cur === 'auto') applyTheme('auto');
        });
    }
  }

  /* ------------------------------------------------------------ 侧栏 */

  function initSidebar() {
    var toggle = document.getElementById('menu-toggle');
    var sidebar = document.getElementById('sidebar');
    if (!toggle || !sidebar) return;
    toggle.addEventListener('click', function (e) {
      e.stopPropagation();
      sidebar.classList.toggle('open');
    });
    document.addEventListener('click', function (e) {
      if (!sidebar.classList.contains('open')) return;
      if (sidebar.contains(e.target)) return;
      sidebar.classList.remove('open');
    });
    sidebar.addEventListener('click', function (e) {
      if (e.target.tagName === 'A') sidebar.classList.remove('open');
    });
  }

  /* ------------------------------------------------------------ 代码块 */

  function initCode() {
    var blocks = document.querySelectorAll('pre.src, pre.example');
    Array.prototype.forEach.call(blocks, function (pre) {
      var cls = pre.className || '';
      var m = cls.match(/src-([a-zA-Z0-9_+-]+)/);
      var lang = m ? m[1].toLowerCase() : '';
      var alias = {
        js: 'javascript',
        jsx: 'javascript',
        ts: 'typescript',
        sh: 'bash',
        shell: 'bash',
        jsonc: 'javascript',
        astro: 'html',
        text: 'plaintext',
        http: 'http'
      };
      lang = alias[lang] || lang;
      if (lang) pre.setAttribute('data-lang', lang);

      var wrapper = pre.parentNode;
      if (!wrapper || !wrapper.classList || !wrapper.classList.contains('org-src-container')) {
        wrapper = document.createElement('div');
        wrapper.className = 'org-src-container';
        pre.parentNode.insertBefore(wrapper, pre);
        wrapper.appendChild(pre);
      }

      if (lang && lang !== 'plaintext' && window.hljs) {
        var raw = pre.textContent;
        var code = document.createElement('code');
        code.className = 'language-' + lang;
        code.textContent = raw;
        pre.textContent = '';
        pre.appendChild(code);
        try {
          window.hljs.highlightElement(code);
        } catch (e) {
          code.textContent = raw;
        }
      }

      var btn = document.createElement('button');
      btn.className = 'copy-btn';
      btn.type = 'button';
      btn.textContent = '复制';
      btn.addEventListener('click', function () {
        var text = pre.innerText;
        var done = function () {
          btn.textContent = '已复制';
          btn.classList.add('done');
          setTimeout(function () {
            btn.textContent = '复制';
            btn.classList.remove('done');
          }, 1600);
        };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(done, function () {});
        } else {
          var ta = document.createElement('textarea');
          ta.value = text;
          document.body.appendChild(ta);
          ta.select();
          try {
            document.execCommand('copy');
            done();
          } catch (e) {}
          document.body.removeChild(ta);
        }
      });
      wrapper.appendChild(btn);
    });
  }

  /* ------------------------------------------------------------ 目录高亮 */

  function initToc() {
    var links = document.querySelectorAll('.page-toc a[href^="#"]');
    if (!links.length) return;
    var map = {};
    var targets = [];
    Array.prototype.forEach.call(links, function (a) {
      var id = decodeURIComponent(a.getAttribute('href').slice(1));
      var el = document.getElementById(id);
      if (el) {
        map[id] = a;
        targets.push(el);
      }
    });
    if (!targets.length) return;

    var current = null;
    function onScroll() {
      var y = window.scrollY + 110;
      var found = null;
      for (var i = 0; i < targets.length; i++) {
        if (targets[i].offsetTop <= y) found = targets[i];
        else break;
      }
      if (found === current) return;
      if (current && map[current.id]) map[current.id].classList.remove('active');
      current = found;
      if (current && map[current.id]) map[current.id].classList.add('active');
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  /* ------------------------------------------------------------ 搜索 */

  var searchData = null;
  var searchLoading = false;
  var selIndex = -1;

  function loadSearch(cb) {
    if (searchData) return cb(searchData);
    if (searchLoading) return;
    searchLoading = true;
    fetch('/search.json')
      .then(function (r) {
        return r.json();
      })
      .then(function (data) {
        searchData = data || [];
        searchLoading = false;
        cb(searchData);
      })
      .catch(function () {
        searchData = [];
        searchLoading = false;
        cb([]);
      });
  }

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  function score(item, q) {
    var t = (item.t || '').toLowerCase();
    var d = (item.d || '').toLowerCase();
    var c = (item.c || '').toLowerCase();
    var s = 0;
    if (t.indexOf(q) >= 0) s += 100 - Math.min(t.indexOf(q), 40);
    if (d.indexOf(q) >= 0) s += 45;
    var pos = c.indexOf(q);
    if (pos >= 0) {
      s += 18;
      var n = 1;
      var i = pos;
      while ((i = c.indexOf(q, i + q.length)) >= 0 && n < 6) {
        s += 2;
        n++;
      }
    }
    return s;
  }

  function snippet(text, q) {
    var lower = text.toLowerCase();
    var pos = lower.indexOf(q);
    if (pos < 0) return esc(text.slice(0, 80));
    var start = Math.max(0, pos - 32);
    var seg = text.slice(start, pos + q.length + 60);
    var before = esc(text.slice(start, pos));
    var hit = esc(text.slice(pos, pos + q.length));
    var after = esc(text.slice(pos + q.length, pos + q.length + 60));
    return (start > 0 ? '…' : '') + before + '<mark>' + hit + '</mark>' + after + '…';
  }

  function markTitle(text, q) {
    var lower = text.toLowerCase();
    var pos = lower.indexOf(q);
    if (pos < 0) return esc(text);
    return (
      esc(text.slice(0, pos)) +
      '<mark>' +
      esc(text.slice(pos, pos + q.length)) +
      '</mark>' +
      esc(text.slice(pos + q.length))
    );
  }

  function render(list, q) {
    var box = document.getElementById('search-results');
    if (!box) return;
    selIndex = -1;
    if (!list.length) {
      box.innerHTML = '<div class="s-empty">没有找到「' + esc(q) + '」</div>';
      return;
    }
    box.innerHTML = list
      .slice(0, 20)
      .map(function (item, i) {
        return (
          '<a class="s-hit" data-i="' +
          i +
          '" href="' +
          item.u +
          '"><div class="s-title">' +
          markTitle(item.t || '', q) +
          '</div><div class="s-desc">' +
          snippet(item.d || item.c || '', q) +
          '</div></a>'
        );
      })
      .join('');
    Array.prototype.forEach.call(box.querySelectorAll('.s-hit'), function (a) {
      a.addEventListener('mouseenter', function () {
        highlight(parseInt(a.getAttribute('data-i'), 10));
      });
    });
  }

  function highlight(i) {
    var box = document.getElementById('search-results');
    if (!box) return;
    var hits = box.querySelectorAll('.s-hit');
    Array.prototype.forEach.call(hits, function (h) {
      h.classList.remove('sel');
    });
    if (i >= 0 && hits[i]) {
      hits[i].classList.add('sel');
      selIndex = i;
      if (hits[i].scrollIntoView) hits[i].scrollIntoView({ block: 'nearest' });
    } else {
      selIndex = -1;
    }
  }

  function openSearch() {
    var box = document.getElementById('search-box');
    var mask = document.getElementById('search-mask');
    var input = document.getElementById('search-input');
    if (!box || !mask || !input) return;
    box.hidden = false;
    mask.hidden = false;
    input.value = '';
    document.getElementById('search-results').innerHTML =
      '<div class="s-empty">输入关键词开始搜索</div>';
    input.focus();
    loadSearch(function () {});
  }

  function closeSearch() {
    var box = document.getElementById('search-box');
    var mask = document.getElementById('search-mask');
    if (box) box.hidden = true;
    if (mask) mask.hidden = true;
  }

  function initSearch() {
    var openBtn = document.getElementById('search-open');
    var mask = document.getElementById('search-mask');
    var input = document.getElementById('search-input');
    var box = document.getElementById('search-box');
    if (!openBtn || !mask || !input) return;

    openBtn.addEventListener('click', openSearch);
    mask.addEventListener('click', closeSearch);

    input.addEventListener('input', function () {
      var q = input.value.trim().toLowerCase();
      if (!q) {
        document.getElementById('search-results').innerHTML =
          '<div class="s-empty">输入关键词开始搜索</div>';
        return;
      }
      loadSearch(function (data) {
        var hits = [];
        for (var i = 0; i < data.length; i++) {
          var s = score(data[i], q);
          if (s > 0) hits.push({ item: data[i], s: s });
        }
        hits.sort(function (a, b) {
          return b.s - a.s;
        });
        render(
          hits.map(function (h) {
            return h.item;
          }),
          q
        );
      });
    });

    input.addEventListener('keydown', function (e) {
      var hits = document.querySelectorAll('.s-hit');
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        highlight(Math.min(hits.length - 1, selIndex + 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        highlight(Math.max(0, selIndex - 1));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        var target = selIndex >= 0 ? hits[selIndex] : hits[0];
        if (target) window.location.href = target.getAttribute('href');
      } else if (e.key === 'Escape') {
        closeSearch();
      }
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && box && !box.hidden) {
        closeSearch();
        return;
      }
      /* 输入框里打斜杠是正常输入，别抢成搜索。评论区在 Shadow DOM 里，
         e.target 会被重定向到宿主元素，得看 composedPath。 */
      var path = typeof e.composedPath === 'function' ? e.composedPath() : [e.target];
      for (var i = 0; i < path.length; i++) {
        var node = path[i];
        if (!node || node.nodeType !== 1) continue;
        var tag = (node.tagName || '').toLowerCase();
        if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
        if (node.isContentEditable) return;
      }
      if (e.key === '/' || ((e.metaKey || e.ctrlKey) && e.key === 'k')) {
        e.preventDefault();
        openSearch();
      }
    });
  }

  /* ------------------------------------------------------------ 启动 */

  function boot() {
    initTheme();
    initSidebar();
    initCode();
    initToc();
    initSearch();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
