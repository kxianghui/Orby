// ball.js — 悬浮球 UI 控制器（Shadow DOM 隔离，支持拖拽/记忆位置）
(function (root) {
  'use strict';

  var HOST_TAG = 'orby-host';
  var POS_KEY = 'ballPosition';
  var BALL_SIZE = 47;
  var MARGIN = 24;
  var DRAG_THRESHOLD = 4;
  var i18nApi = root.Orby && root.Orby.i18n;

  // 取词（i18n 未就绪时回退为键名，避免界面崩溃）。
  function t(key, params) {
    if (i18nApi && typeof i18nApi.t === 'function') return i18nApi.t(key, params);
    return key;
  }

  // 用 DOM API 构建图标，避免 innerHTML（兼容启用 Trusted Types 的页面）。
  function makeCopyIcon(doc) {
    var NS = 'http://www.w3.org/2000/svg';
    var svg = doc.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('aria-hidden', 'true');

    var rect = doc.createElementNS(NS, 'rect');
    rect.setAttribute('x', '8.5');
    rect.setAttribute('y', '8.5');
    rect.setAttribute('width', '12');
    rect.setAttribute('height', '12');
    rect.setAttribute('rx', '2.5');
    rect.setAttribute('stroke', 'currentColor');
    rect.setAttribute('stroke-width', '1.8');

    var path = doc.createElementNS(NS, 'path');
    path.setAttribute('d', 'M15.5 5.5V5A1.5 1.5 0 0 0 14 3.5H5A1.5 1.5 0 0 0 3.5 5v9A1.5 1.5 0 0 0 5 15.5h.5');
    path.setAttribute('stroke', 'currentColor');
    path.setAttribute('stroke-width', '1.8');
    path.setAttribute('stroke-linecap', 'round');

    svg.appendChild(rect);
    svg.appendChild(path);
    return svg;
  }

  // 齿轮（设置）图标。
  function makeGearIcon(doc) {
    var NS = 'http://www.w3.org/2000/svg';
    var svg = doc.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('aria-hidden', 'true');

    var circle = doc.createElementNS(NS, 'circle');
    circle.setAttribute('cx', '12');
    circle.setAttribute('cy', '12');
    circle.setAttribute('r', '3');
    circle.setAttribute('stroke', 'currentColor');
    circle.setAttribute('stroke-width', '1.8');

    var path = doc.createElementNS(NS, 'path');
    path.setAttribute(
      'd',
      'M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z'
    );
    path.setAttribute('stroke', 'currentColor');
    path.setAttribute('stroke-width', '1.8');
    path.setAttribute('stroke-linecap', 'round');
    path.setAttribute('stroke-linejoin', 'round');

    svg.appendChild(circle);
    svg.appendChild(path);
    return svg;
  }

  // 加号（增加模板）图标。
  function makePlusIcon(doc) {
    var NS = 'http://www.w3.org/2000/svg';
    var svg = doc.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('aria-hidden', 'true');

    var path = doc.createElementNS(NS, 'path');
    path.setAttribute('d', 'M12 5v14M5 12h14');
    path.setAttribute('stroke', 'currentColor');
    path.setAttribute('stroke-width', '2');
    path.setAttribute('stroke-linecap', 'round');

    svg.appendChild(path);
    return svg;
  }

  // 放大镜（搜索）图标。
  function makeSearchIcon(doc) {
    var NS = 'http://www.w3.org/2000/svg';
    var svg = doc.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('aria-hidden', 'true');

    var circle = doc.createElementNS(NS, 'circle');
    circle.setAttribute('cx', '11');
    circle.setAttribute('cy', '11');
    circle.setAttribute('r', '7');
    circle.setAttribute('stroke', 'currentColor');
    circle.setAttribute('stroke-width', '2');

    var line = doc.createElementNS(NS, 'line');
    line.setAttribute('x1', '16.5');
    line.setAttribute('y1', '16.5');
    line.setAttribute('x2', '21');
    line.setAttribute('y2', '21');
    line.setAttribute('stroke', 'currentColor');
    line.setAttribute('stroke-width', '2');
    line.setAttribute('stroke-linecap', 'round');

    svg.appendChild(circle);
    svg.appendChild(line);
    return svg;
  }

  function ensureDefined() {
    // 注意：某些内容脚本环境里 customElements 可能是 null，
    // typeof null === 'object'，必须显式判断 null。
    if (typeof customElements === 'undefined' || customElements === null) return;
    if (typeof customElements.get !== 'function' || typeof customElements.define !== 'function') {
      return;
    }
    try {
      if (customElements.get(HOST_TAG)) return;
      customElements.define(HOST_TAG, class OrbyHost extends HTMLElement {});
    } catch (e) {
      // 已定义或环境不支持，忽略；createElement 仍会按未知元素处理，可正常挂载 Shadow DOM
    }
  }

  function hasStorage() {
    return typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local;
  }

  function create(options) {
    options = options || {};
    var doc = options.document || document;
    var win = options.window || window;

    ensureDefined();

    // 宿主元素：优先使用自定义元素名（避免被页面 div 选择器命中），
    // 自定义元素不可用时退回同名未知元素 / 普通 div，二者均可挂载 Shadow DOM。
    var host = null;
    try {
      host = doc.createElement(HOST_TAG);
    } catch (e) {
      host = null;
    }
    if (!host) host = doc.createElement('div');
    host.setAttribute('data-orby-host', '');

    var shadow;
    try {
      shadow = host.attachShadow({ mode: 'open' });
    } catch (e) {
      // 极端环境：退化为普通 div 宿主
      host = doc.createElement('div');
      host.setAttribute('data-orby-host', '');
      shadow = host.attachShadow({ mode: 'open' });
    }
    if (root.Orby && root.Orby.styles) {
      root.Orby.styles.applyTo(shadow, doc);
    }

    var ball = doc.createElement('button');
    ball.type = 'button';
    ball.className = 'orby-ball';
    ball.setAttribute('aria-label', t('ballAria'));
    ball.title = 'Orby';
    ball.appendChild(makeCopyIcon(doc));

    var panel = doc.createElement('div');
    panel.className = 'orby-panel';
    panel.hidden = true;
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', t('panelAria'));

    var header = doc.createElement('div');
    header.className = 'orby-panel-header';

    var headLeft = doc.createElement('div');
    headLeft.className = 'orby-panel-headleft';

    var title = doc.createElement('span');
    title.className = 'orby-panel-title';
    title.textContent = 'Orby';

    var searchBtn = doc.createElement('button');
    searchBtn.type = 'button';
    searchBtn.className = 'orby-search-toggle';
    searchBtn.title = t('searchTitle');
    searchBtn.setAttribute('aria-label', t('searchTitle'));
    searchBtn.appendChild(makeSearchIcon(doc));
    searchBtn.addEventListener('click', openSearch);

    // 搜索输入框内联在标题行：点击放大镜后就地替换，不另起一行、不挤下内容。
    var searchInput = doc.createElement('input');
    searchInput.type = 'text';
    searchInput.className = 'orby-search-input';
    searchInput.placeholder = t('searchPlaceholder');
    searchInput.hidden = true;
    searchInput.addEventListener('input', function () {
      query = searchInput.value;
      render();
    });
    searchInput.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') resetSearch();
    });

    var searchClear = doc.createElement('button');
    searchClear.type = 'button';
    searchClear.className = 'orby-search-clear';
    searchClear.title = t('closeSearch');
    searchClear.textContent = '×';
    searchClear.hidden = true;
    searchClear.addEventListener('click', resetSearch);

    headLeft.appendChild(title);
    headLeft.appendChild(searchBtn);
    headLeft.appendChild(searchInput);
    headLeft.appendChild(searchClear);

    var gear = doc.createElement('button');
    gear.type = 'button';
    gear.className = 'orby-gear';
    gear.title = t('openOptions');
    gear.setAttribute('aria-label', t('openOptions'));
    gear.appendChild(makeGearIcon(doc));
    gear.addEventListener('click', function () {
      closePanel();
      openOptions();
    });

    header.appendChild(headLeft);
    header.appendChild(gear);

    var body = doc.createElement('div');
    body.className = 'orby-panel-body';
    panel.appendChild(header);
    panel.appendChild(body);

    var toast = doc.createElement('div');
    toast.className = 'orby-toast';
    toast.hidden = true;

    shadow.appendChild(ball);
    shadow.appendChild(panel);
    shadow.appendChild(toast);

    (doc.documentElement || doc.body).appendChild(host);

    var groups = [];
    var dragging = false;
    var moved = false;
    var suppressClick = false;
    var pointerId = null;
    var startX = 0;
    var startY = 0;
    var origLeft = 0;
    var origTop = 0;
    var closeTimer = null;
    var toastTimer = null;
    var suppressTimer = null;
    var destroyed = false;
    var formOpen = false;
    var query = '';

    // ---- 位置 ----
    function ballSize() {
      return ball.offsetWidth || BALL_SIZE;
    }
    function clampLeft(x) {
      var max = (win.innerWidth || 0) - ballSize() - 8;
      return Math.max(8, Math.min(max, x));
    }
    function clampTop(y) {
      var max = (win.innerHeight || 0) - ballSize() - 8;
      return Math.max(8, Math.min(max, y));
    }
    function setPosition(left, top) {
      ball.style.left = Math.round(left) + 'px';
      ball.style.top = Math.round(top) + 'px';
    }
    function applyDefaultPosition() {
      var s = ballSize();
      setPosition(
        clampLeft((win.innerWidth || 0) - s - MARGIN),
        clampTop((win.innerHeight || 0) - s - MARGIN)
      );
    }
    function applySavedPosition(saved) {
      if (saved && typeof saved.left === 'number' && typeof saved.top === 'number') {
        setPosition(clampLeft(saved.left), clampTop(saved.top));
      }
    }
    function loadSavedPosition() {
      applyDefaultPosition();
      if (!hasStorage()) return;
      try {
        chrome.storage.local.get(POS_KEY).then(
          function (res) {
            if (!destroyed) applySavedPosition(res && res[POS_KEY]);
          },
          function () {}
        );
      } catch (e) {
        // 忽略
      }
    }
    function savePosition() {
      if (!hasStorage()) return;
      var rect = ball.getBoundingClientRect();
      var payload = {};
      payload[POS_KEY] = { left: Math.round(rect.left), top: Math.round(rect.top) };
      try {
        chrome.storage.local.set(payload);
      } catch (e) {
        // 忽略
      }
    }

    // ---- 面板 ----
    function positionPanel() {
      var r = ball.getBoundingClientRect();
      var pw = panel.offsetWidth || 300;
      var ph = panel.offsetHeight || 0;
      var gap = 10;
      var left = r.left + r.width / 2 - pw / 2;
      left = Math.max(8, Math.min((win.innerWidth || 0) - pw - 8, left));
      var top;
      if (r.top - gap - ph >= 8) {
        top = r.top - gap - ph;
      } else {
        top = r.bottom + gap;
      }
      if (top + ph > (win.innerHeight || 0) - 8) {
        top = Math.max(8, (win.innerHeight || 0) - ph - 8);
      }
      panel.style.left = Math.round(left) + 'px';
      panel.style.top = Math.round(top) + 'px';
    }
    function openPanel() {
      cancelClose();
      if (!panel.hidden) {
        positionPanel();
        return;
      }
      panel.hidden = false;
      positionPanel();
      if (typeof win.requestAnimationFrame === 'function') {
        win.requestAnimationFrame(positionPanel);
      }
    }
    function closePanel() {
      cancelClose();
      if (panel.hidden) return;
      panel.hidden = true;
      clearForms();
      resetSearch();
    }
    function cancelClose() {
      if (closeTimer) {
        clearTimeout(closeTimer);
        closeTimer = null;
      }
    }
    function scheduleClose() {
      cancelClose();
      if (formOpen) return;
      closeTimer = setTimeout(closePanel, 220);
    }

    // 点击放大镜：隐藏放大镜，就地显示输入框并聚焦。
    function openSearch() {
      searchBtn.hidden = true;
      searchInput.hidden = false;
      searchClear.hidden = false;
      searchInput.focus();
    }
    // 点击 ×（或按 Esc）：清空并关闭搜索，恢复放大镜。
    function resetSearch() {
      searchInput.hidden = true;
      searchClear.hidden = true;
      searchBtn.hidden = false;
      searchInput.value = '';
      if (query) {
        query = '';
        render();
      }
    }

    // 打开扩展配置页。内容脚本无法直接调用 openOptionsPage，
    // 通过 background 消息在扩展上下文代为打开（直接打开扩展 URL 会被浏览器屏蔽）。
    function openOptions() {
      try {
        if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
          chrome.runtime.sendMessage({ type: 'orby:openOptions' });
        }
      } catch (e) {
        // 忽略
      }
    }

    // ---- 渲染 ----
    function renderItem(tpl) {
      var item = doc.createElement('button');
      item.type = 'button';
      item.className = 'orby-item';
      var main = doc.createElement('div');
      main.className = 'orby-item-main';
      var name = doc.createElement('div');
      name.className = 'orby-item-name';
      name.textContent = tpl && tpl.name ? tpl.name : t('unnamed');
      var preview = doc.createElement('div');
      preview.className = 'orby-item-preview';
      preview.textContent = tpl && tpl.content ? tpl.content : '';
      main.appendChild(name);
      main.appendChild(preview);
      var copyHint = doc.createElement('span');
      copyHint.className = 'orby-item-copy';
      copyHint.title = t('copyTitle');
      copyHint.setAttribute('aria-hidden', 'true');
      copyHint.appendChild(makeCopyIcon(doc));
      item.appendChild(main);
      item.appendChild(copyHint);
      item.addEventListener('click', function () {
        copyContent(tpl && tpl.content);
      });
      return item;
    }
    // 语言切换后刷新静态文案（aria/title/placeholder），并重渲染列表。
    function refreshLang() {
      ball.setAttribute('aria-label', t('ballAria'));
      panel.setAttribute('aria-label', t('panelAria'));
      searchBtn.title = t('searchTitle');
      searchBtn.setAttribute('aria-label', t('searchTitle'));
      searchInput.placeholder = t('searchPlaceholder');
      searchClear.title = t('closeSearch');
      gear.title = t('openOptions');
      gear.setAttribute('aria-label', t('openOptions'));
      render();
    }

    function render() {
      body.textContent = '';
      formOpen = false;
      var q = query.trim().toLowerCase();
      var any = false;

      (groups || []).forEach(function (group, idx) {
        var all = (group && group.templates) || [];
        var visible = q
          ? all.filter(function (t) {
              return t && typeof t.name === 'string' && t.name.toLowerCase().indexOf(q) >= 0;
            })
          : all;
        if (q && visible.length === 0) return;
        any = true;

        var section = doc.createElement('div');
        section.className = 'orby-group';

        var head = doc.createElement('div');
        head.className = 'orby-group-head';
        var title = doc.createElement('div');
        title.className = 'orby-group-title';
        var label =
          group && group.alias && group.alias.trim()
            ? group.alias
            : (group && group.urlPattern) || t('ruleN', { n: idx + 1 });
        title.textContent = label;
        title.title = (group && group.urlPattern) || '';
        head.appendChild(title);

        if (group && group.ruleId) {
          var addBtn = doc.createElement('button');
          addBtn.type = 'button';
          addBtn.className = 'orby-group-add';
          addBtn.title = t('addTemplateTitle');
          addBtn.setAttribute('aria-label', t('addTemplateTitle'));
          addBtn.appendChild(makePlusIcon(doc));
          addBtn.addEventListener('click', function () {
            showAddForm(section, head, group);
          });
          head.appendChild(addBtn);
        }
        section.appendChild(head);

        visible.forEach(function (t) {
          section.appendChild(renderItem(t));
        });
        body.appendChild(section);
      });

      if (!any) {
        var empty = doc.createElement('div');
        empty.className = 'orby-empty';
        empty.textContent = q
          ? t('emptySearch', { q: query.trim() })
          : t('emptyNoMatch');
        body.appendChild(empty);
      }
    }

    // 在指定规则分组下展开「增加模板」表单，保存后交给 onAddTemplate 持久化。
    function showAddForm(section, head, group) {
      if (section.querySelector('.orby-add-form')) return;
      formOpen = true;

      var form = doc.createElement('div');
      form.className = 'orby-add-form';

      var nameInput = doc.createElement('input');
      nameInput.type = 'text';
      nameInput.className = 'orby-add-name';
      nameInput.placeholder = t('addNamePlaceholder');

      var contentArea = doc.createElement('textarea');
      contentArea.className = 'orby-add-content';
      contentArea.placeholder = t('addContentPlaceholder');
      contentArea.rows = 3;

      var actions = doc.createElement('div');
      actions.className = 'orby-add-actions';
      var cancelBtn = doc.createElement('button');
      cancelBtn.type = 'button';
      cancelBtn.className = 'orby-add-cancel';
      cancelBtn.textContent = t('cancel');
      var saveBtn = doc.createElement('button');
      saveBtn.type = 'button';
      saveBtn.className = 'orby-add-save';
      saveBtn.textContent = t('save');
      actions.appendChild(cancelBtn);
      actions.appendChild(saveBtn);

      form.appendChild(nameInput);
      form.appendChild(contentArea);
      form.appendChild(actions);

      function teardown() {
        if (form.parentNode) form.parentNode.removeChild(form);
        formOpen = !!body.querySelector('.orby-add-form');
      }

      cancelBtn.addEventListener('click', teardown);
      saveBtn.addEventListener('click', function () {
        var content = contentArea.value.trim();
        if (!content) {
          showToast(t('needContent'));
          contentArea.focus();
          return;
        }
        var cb = options.onAddTemplate;
        var result =
          typeof cb === 'function'
            ? cb(group.ruleId, { name: nameInput.value.trim(), content: content })
            : null;
        teardown();
        if (result && typeof result.then === 'function') {
          result.then(
            function (ok) {
              showToast(ok === false ? t('addFailed') : t('added'));
            },
            function () {
              showToast(t('addFailed'));
            }
          );
        } else {
          showToast(t('added'));
        }
      });

      contentArea.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') teardown();
      });

      // 插到规则名下方、模板项顶部。
      section.insertBefore(form, head.nextSibling);
      contentArea.focus();
    }

    // 关闭面板时清理残留的表单。
    function clearForms() {
      var forms = body.querySelectorAll('.orby-add-form');
      for (var i = 0; i < forms.length; i++) {
        if (forms[i].parentNode) forms[i].parentNode.removeChild(forms[i]);
      }
      formOpen = false;
    }

    // ---- 复制 / 提示 ----
    function showToast(msg) {
      toast.textContent = msg;
      toast.hidden = false;
      if (toastTimer) clearTimeout(toastTimer);
      toastTimer = setTimeout(function () {
        toast.hidden = true;
        toastTimer = null;
      }, 1500);
    }
    function copyContent(content) {
      var cb = root.Orby && root.Orby.clipboard;
      if (!cb || typeof cb.copyText !== 'function') {
        showToast(t('copyFailed'));
        return;
      }
      cb.copyText(content).then(
        function (res) {
          if (res && res.ok) {
            showToast(t('copied'));
            closePanel();
          } else {
            showToast(t('copyFailed'));
          }
        },
        function () {
          showToast(t('copyFailed'));
        }
      );
    }

    // ---- 拖拽 / 点击 ----
    function onPointerDown(e) {
      if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
      pointerId = e.pointerId;
      dragging = true;
      moved = false;
      startX = e.clientX;
      startY = e.clientY;
      var r = ball.getBoundingClientRect();
      origLeft = r.left;
      origTop = r.top;
      try {
        ball.setPointerCapture(pointerId);
      } catch (err) {
        // 忽略
      }
      win.addEventListener('pointermove', onPointerMove, true);
      win.addEventListener('pointerup', onPointerUp, true);
    }
    function onPointerMove(e) {
      if (!dragging) return;
      var dx = e.clientX - startX;
      var dy = e.clientY - startY;
      if (!moved && Math.abs(dx) + Math.abs(dy) > DRAG_THRESHOLD) {
        moved = true;
        ball.classList.add('orby-dragging');
        closePanel();
      }
      if (moved) {
        setPosition(clampLeft(origLeft + dx), clampTop(origTop + dy));
        if (e.cancelable) e.preventDefault();
      }
    }
    function onPointerUp() {
      if (!dragging) return;
      dragging = false;
      win.removeEventListener('pointermove', onPointerMove, true);
      win.removeEventListener('pointerup', onPointerUp, true);
      try {
        if (ball.hasPointerCapture && ball.hasPointerCapture(pointerId)) {
          ball.releasePointerCapture(pointerId);
        }
      } catch (err) {
        // 忽略
      }
      ball.classList.remove('orby-dragging');
      pointerId = null;
      if (moved) {
        savePosition();
        // 拖拽结束会触发一次 click，需抑制；在 onClick 中消费，另设兜底超时复位。
        suppressClick = true;
        if (suppressTimer) clearTimeout(suppressTimer);
        suppressTimer = setTimeout(function () {
          suppressClick = false;
          suppressTimer = null;
        }, 500);
      }
    }
    function onClick() {
      if (suppressClick) {
        suppressClick = false;
        if (suppressTimer) {
          clearTimeout(suppressTimer);
          suppressTimer = null;
        }
        return;
      }
      if (!panel.hidden) closePanel();
      else openPanel();
    }
    function onResize() {
      var r = ball.getBoundingClientRect();
      setPosition(clampLeft(r.left), clampTop(r.top));
      if (!panel.hidden) positionPanel();
    }

    ball.addEventListener('pointerdown', onPointerDown);
    ball.addEventListener('click', onClick);
    ball.addEventListener('mouseenter', function () {
      if (!dragging) openPanel();
    });
    ball.addEventListener('mouseleave', scheduleClose);
    panel.addEventListener('mouseenter', cancelClose);
    panel.addEventListener('mouseleave', scheduleClose);
    win.addEventListener('resize', onResize);

    loadSavedPosition();
    render();

    return {
      update: function (nextGroups) {
        groups = Array.isArray(nextGroups) ? nextGroups : [];
        render();
        if (!panel.hidden) positionPanel();
      },
      refreshLang: refreshLang,
      show: openPanel,
      hide: closePanel,
      isOpen: function () {
        return !panel.hidden;
      },
      getHost: function () {
        return host;
      },
      destroy: function () {
        destroyed = true;
        win.removeEventListener('resize', onResize);
        win.removeEventListener('pointermove', onPointerMove, true);
        win.removeEventListener('pointerup', onPointerUp, true);
        if (closeTimer) clearTimeout(closeTimer);
        if (toastTimer) clearTimeout(toastTimer);
        if (suppressTimer) clearTimeout(suppressTimer);
        if (host.parentNode) host.parentNode.removeChild(host);
      }
    };
  }

  var api = { create: create };

  if (root) {
    root.Orby = root.Orby || {};
    root.Orby.ball = api;
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
