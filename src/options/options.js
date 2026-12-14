// options.js — 配置页逻辑：规则与模板 CRUD、匹配测试、导入导出
(function () {
  'use strict';

  var cfg = window.Orby && window.Orby.config;
  var matcher = window.Orby && window.Orby.matcher;
  var i18n = window.Orby && window.Orby.i18n;
  if (!cfg || !matcher || !i18n) {
    return;
  }

  // 取词快捷方式。
  function t(k, p) {
    return i18n.t(k, p);
  }

  var state = cfg.defaultConfig();
  var saveTimer = null;

  var rulesEl = document.getElementById('rules');
  var emptyHint = document.getElementById('empty-hint');
  var dupHint = document.getElementById('dup-hint');
  var testUrlInput = document.getElementById('test-url');
  var testResultEl = document.getElementById('test-result');
  var importFile = document.getElementById('import-file');
  var langToggle = document.getElementById('lang-toggle');
  var toastEl = document.getElementById('toast');
  var toastTimer = null;
  var dragState = null; // 当前拖拽中的模板：{ rule, index }
  var dupMap = {}; // 重复的模板内容：content -> 出现次数（仅含有重复的）

  // 各输入框最大长度（模板内容不限制）。
  var LIMITS = {
    testUrl: 1000,
    alias: 30,
    urlPattern: 500,
    templateName: 30
  };

  // ---------- 持久化 ----------
  function scheduleSave() {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      saveTimer = null;
      cfg.saveConfig(state).catch(function () {
        showToast(t('saveFailed'));
      });
    }, 300);
  }

  // ---------- 提示 ----------
  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toastEl.hidden = true;
      toastTimer = null;
    }, 1800);
  }

  // ---------- 渲染 ----------
  // 统计重复的模板内容：去首尾空白后相同即视为重复（与运行时按内容去重的口径一致）。
  function collectDuplicateMap() {
    var counts = {};
    state.rules.forEach(function (rule) {
      (rule.templates || []).forEach(function (t) {
        var key = t && typeof t.content === 'string' ? t.content.trim() : '';
        if (!key) return;
        counts[key] = (counts[key] || 0) + 1;
      });
    });
    var dup = {};
    Object.keys(counts).forEach(function (k) {
      if (counts[k] > 1) dup[k] = counts[k];
    });
    return dup;
  }

  function shortenForHint(s, max) {
    var text = (s || '').replace(/\s+/g, ' ').trim();
    return text.length > max ? text.slice(0, max) + '…' : text;
  }

  // 顶部提示条：有重复内容时列出重复项及出现次数。
  function renderDuplicateHint(map) {
    var keys = Object.keys(map);
    if (keys.length === 0) {
      dupHint.hidden = true;
      dupHint.textContent = '';
      return;
    }
    var total = 0;
    var parts = keys.map(function (k) {
      total += map[k];
      return t('dupPart', { text: shortenForHint(k, 24), count: map[k] });
    });
    dupHint.textContent = t('dupHint', {
      groups: keys.length,
      total: total,
      parts: parts.join(t('dupJoin'))
    });
    dupHint.hidden = false;
  }

  function render() {
    rulesEl.textContent = '';
    dupMap = collectDuplicateMap();
    state.rules.forEach(function (rule, index) {
      rulesEl.appendChild(renderRule(rule, index));
    });
    emptyHint.hidden = state.rules.length > 0;
    renderDuplicateHint(dupMap);
  }

  function renderRule(rule, index) {
    var card = document.createElement('div');
    card.className = 'rule';

    var head = document.createElement('div');
    head.className = 'rule-head';

    var idxBadge = document.createElement('span');
    idxBadge.className = 'rule-index';
    idxBadge.textContent = t('ruleN', { n: index + 1 });

    var fields = document.createElement('div');
    fields.className = 'rule-fields';

    var alias = document.createElement('input');
    alias.type = 'text';
    alias.className = 'rule-alias';
    alias.maxLength = LIMITS.alias;
    alias.placeholder = t('aliasPlaceholder', { max: LIMITS.alias });
    alias.value = rule.alias || '';
    alias.addEventListener('input', function () {
      rule.alias = alias.value;
      scheduleSave();
    });

    var pattern = document.createElement('input');
    pattern.type = 'text';
    pattern.className = 'rule-pattern';
    pattern.maxLength = LIMITS.urlPattern;
    pattern.placeholder = t('patternPlaceholder', { max: LIMITS.urlPattern });
    pattern.value = rule.urlPattern;
    pattern.addEventListener('input', function () {
      rule.urlPattern = pattern.value;
      scheduleSave();
    });

    fields.appendChild(alias);
    fields.appendChild(pattern);

    var delRule = document.createElement('button');
    delRule.type = 'button';
    delRule.className = 'btn danger small';
    delRule.textContent = t('deleteRule');
    delRule.addEventListener('click', function () {
      if (!window.confirm(t('confirmDeleteRule', { n: index + 1 }))) {
        return;
      }
      state.rules.splice(index, 1);
      render();
      scheduleSave();
    });

    head.appendChild(idxBadge);
    head.appendChild(fields);
    head.appendChild(delRule);

    var templates = document.createElement('div');
    templates.className = 'templates';
    if (rule.templates.length === 0) {
      var tip = document.createElement('p');
      tip.className = 'hint';
      tip.textContent = t('noTemplates');
      templates.appendChild(tip);
    }
    rule.templates.forEach(function (template, tIndex) {
      templates.appendChild(renderTemplate(rule, template, tIndex));
    });

    var foot = document.createElement('div');
    foot.className = 'rule-foot';
    var addTemplate = document.createElement('button');
    addTemplate.type = 'button';
    addTemplate.className = 'btn small';
    addTemplate.textContent = t('addTemplate');
    addTemplate.addEventListener('click', function () {
      rule.templates.push({ id: cfg.genId(), name: '', content: '' });
      render();
      scheduleSave();
    });
    foot.appendChild(addTemplate);

    card.appendChild(head);
    card.appendChild(templates);
    card.appendChild(foot);
    return card;
  }

  // 六个圆点组成的拖拽手柄图标。
  function makeGripIcon() {
    var NS = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 10 16');
    svg.setAttribute('width', '10');
    svg.setAttribute('height', '16');
    svg.setAttribute('fill', 'currentColor');
    svg.setAttribute('aria-hidden', 'true');
    var pts = [[2, 3], [8, 3], [2, 8], [8, 8], [2, 13], [8, 13]];
    for (var i = 0; i < pts.length; i++) {
      var c = document.createElementNS(NS, 'circle');
      c.setAttribute('cx', String(pts[i][0]));
      c.setAttribute('cy', String(pts[i][1]));
      c.setAttribute('r', '1.4');
      svg.appendChild(c);
    }
    return svg;
  }

  // 清除所有模板行上的拖放指示线。
  function clearDropMarkers() {
    var marked = document.querySelectorAll('.template-drop-before, .template-drop-after');
    for (var i = 0; i < marked.length; i++) {
      marked[i].classList.remove('template-drop-before', 'template-drop-after');
    }
  }

  // 折叠时只显示内容前若干字符。
  var PREVIEW_MAX = 40;
  function previewText(s) {
    var text = (s || '').replace(/\s+/g, ' ').trim();
    if (!text) return t('previewEmpty');
    return text.length > PREVIEW_MAX ? text.slice(0, PREVIEW_MAX) + '…' : text;
  }

  // 点击预览弹出对话框，显示并可编辑完整内容；内容超出高度时滚动（悬停显示滚动条）。
  function openContentModal(template, preview) {
    var overlay = document.createElement('div');
    overlay.className = 'orby-modal-overlay';

    var dialog = document.createElement('div');
    dialog.className = 'orby-modal';

    var head = document.createElement('div');
    head.className = 'orby-modal-head';
    var title = document.createElement('span');
    title.className = 'orby-modal-title';
    title.textContent = t('modalTitle');
    var closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'orby-modal-close';
    closeBtn.textContent = '×';
    closeBtn.title = t('close');
    head.appendChild(title);
    head.appendChild(closeBtn);

    var ta = document.createElement('textarea');
    ta.className = 'orby-modal-textarea';
    ta.placeholder = t('modalPlaceholder');
    ta.value = template.content;

    dialog.appendChild(head);
    dialog.appendChild(ta);
    overlay.appendChild(dialog);
    document.body.appendChild(overlay);

    function updatePreview() {
      preview.textContent = previewText(template.content);
      preview.classList.toggle('is-empty', !template.content);
    }

    var changed = false;

    ta.addEventListener('input', function () {
      template.content = ta.value;
      changed = true;
      scheduleSave();
      updatePreview();
    });

    function onKey(e) {
      if (e.key === 'Escape') {
        e.preventDefault();
        close();
      }
    }
    function close() {
      document.removeEventListener('keydown', onKey);
      template.content = ta.value;
      updatePreview();
      if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
      // 内容变更后重渲染，刷新重复提示与标记。
      if (changed) render();
    }

    closeBtn.addEventListener('click', close);
    overlay.addEventListener('mousedown', function (e) {
      if (e.target === overlay) close();
    });
    document.addEventListener('keydown', onKey);

    ta.focus();
    var end = ta.value.length;
    ta.setSelectionRange(end, end);
  }

  function renderTemplate(rule, template, tIndex) {
    var row = document.createElement('div');
    row.className = 'template';
    row.draggable = false;

    // 手柄按下时才把整行设为可拖拽，避免影响输入框内的文本选择。
    var handle = document.createElement('span');
    handle.className = 'template-drag';
    handle.title = t('dragTitle');
    handle.setAttribute('aria-hidden', 'true');
    handle.appendChild(makeGripIcon());
    handle.addEventListener('mousedown', function () {
      row.draggable = true;
    });
    handle.addEventListener('mouseup', function () {
      if (!dragState) row.draggable = false;
    });

    var name = document.createElement('input');
    name.type = 'text';
    name.className = 'template-name';
    name.maxLength = LIMITS.templateName;
    name.placeholder = t('templateNamePlaceholder', { max: LIMITS.templateName });
    name.value = template.name;
    name.addEventListener('input', function () {
      template.name = name.value;
      scheduleSave();
    });

    var preview = document.createElement('div');
    preview.className = 'template-preview';
    preview.textContent = previewText(template.content);
    if (!template.content) preview.classList.add('is-empty');
    var dupKey = (template.content || '').trim();
    if (dupKey && dupMap[dupKey] > 1) {
      preview.classList.add('is-duplicate');
      preview.title = t('previewDupTitle');
    } else {
      preview.title = t('previewEditTitle');
    }
    preview.addEventListener('click', function () {
      openContentModal(template, preview);
    });

    var del = document.createElement('button');
    del.type = 'button';
    del.className = 'btn danger small';
    del.textContent = t('delete');
    del.addEventListener('click', function () {
      rule.templates.splice(tIndex, 1);
      render();
      scheduleSave();
    });

    // 仅在所属规则内部的模板之间拖拽排序（规则之间保持自然顺序）。
    row.addEventListener('dragstart', function (e) {
      dragState = { rule: rule, index: tIndex };
      row.classList.add('template-dragging');
      if (e.dataTransfer) {
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', template.id || String(tIndex));
      }
    });
    row.addEventListener('dragend', function () {
      row.draggable = false;
      row.classList.remove('template-dragging');
      dragState = null;
      clearDropMarkers();
    });
    row.addEventListener('dragover', function (e) {
      if (!dragState || dragState.rule !== rule) return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
      clearDropMarkers();
      var rect = row.getBoundingClientRect();
      var after = e.clientY > rect.top + rect.height / 2;
      row.classList.add(after ? 'template-drop-after' : 'template-drop-before');
    });
    row.addEventListener('dragleave', function () {
      row.classList.remove('template-drop-before', 'template-drop-after');
    });
    row.addEventListener('drop', function (e) {
      if (!dragState || dragState.rule !== rule) return;
      e.preventDefault();
      var rect = row.getBoundingClientRect();
      var after = e.clientY > rect.top + rect.height / 2;
      var from = dragState.index;
      var to = tIndex + (after ? 1 : 0);
      if (from < to) to -= 1;
      clearDropMarkers();
      dragState = null;
      if (from !== to) {
        var moved = rule.templates.splice(from, 1)[0];
        rule.templates.splice(to, 0, moved);
        render();
        scheduleSave();
      }
    });

    row.appendChild(handle);
    row.appendChild(name);
    row.appendChild(preview);
    row.appendChild(del);
    return row;
  }

  // ---------- 新增规则 ----------
  function addRule() {
    state.rules.push({
      id: cfg.genId(),
      alias: '',
      urlPattern: '',
      templates: [{ id: cfg.genId(), name: '', content: '' }]
    });
    render();
    scheduleSave();
  }

  // ---------- 匹配测试 ----------
  function runTest() {
    var url = testUrlInput.value.trim();
    testResultEl.textContent = '';
    if (!url) {
      var tip = document.createElement('div');
      tip.className = 'test-empty';
      tip.textContent = t('testNeedUrl');
      testResultEl.appendChild(tip);
      return;
    }

    var normalized = cfg.normalizeConfig(state);
    var matched = matcher.matchRules(url, normalized.rules);
    var groups = matcher.collectTemplates(matched);

    if (groups.length === 0) {
      var none = document.createElement('div');
      none.className = 'test-empty';
      none.textContent = matched.length
        ? t('testNoContent')
        : t('testNoMatch');
      testResultEl.appendChild(none);
      return;
    }

    var summary = document.createElement('div');
    var total = groups.reduce(function (n, g) {
      return n + g.templates.length;
    }, 0);
    summary.textContent = t('testSummary', { groups: groups.length, total: total });
    testResultEl.appendChild(summary);

    groups.forEach(function (group) {
      var box = document.createElement('div');
      box.className = 'test-group';
      var title = document.createElement('div');
      title.className = 'test-group-title';
      title.textContent =
        group.alias && group.alias.trim()
          ? group.alias + ' — ' + group.urlPattern
          : group.urlPattern;
      box.appendChild(title);
      var ul = document.createElement('ul');
      group.templates.forEach(function (tpl) {
        var li = document.createElement('li');
        li.textContent =
          (tpl.name ? tpl.name + t('nameSep') : '') + tpl.content;
        ul.appendChild(li);
      });
      box.appendChild(ul);
      testResultEl.appendChild(box);
    });
  }

  // ---------- 导入 / 导出 ----------
  function exportConfig() {
    try {
      var text = cfg.exportJSON(state);
      var blob = new Blob([text], { type: 'application/json' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = 'orby-config.json';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () {
        URL.revokeObjectURL(url);
      }, 0);
    } catch (e) {
      showToast(t('exportFailed', { msg: e.message }));
    }
  }

  function importConfig(file) {
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var incoming = cfg.importJSON(String(reader.result));
        state = incoming;
        render();
        scheduleSave();
        showToast(t('importSuccess'));
      } catch (e) {
        showToast(t('importFailed', { msg: e.message }));
      }
      importFile.value = '';
    };
    reader.onerror = function () {
      showToast(t('fileReadFailed'));
      importFile.value = '';
    };
    reader.readAsText(file);
  }

  // ---------- 语言 ----------
  // 应用当前语言：静态文案、标题、切换按钮、整页重渲染（含测试结果）。
  function applyLang() {
    document.title = t('docTitle');
    i18n.applyStatic(document);
    langToggle.textContent = i18n.getCurrentLang() === 'zh' ? 'EN' : '中文';
    testUrlInput.maxLength = LIMITS.testUrl;
    testUrlInput.placeholder = t('testUrlPlaceholder', { max: LIMITS.testUrl });
    render();
    if (testUrlInput.value.trim()) {
      runTest();
    } else {
      testResultEl.textContent = '';
    }
  }

  // ---------- 事件绑定 ----------
  document.getElementById('add-rule').addEventListener('click', addRule);
  document.getElementById('test-btn').addEventListener('click', runTest);
  testUrlInput.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') runTest();
  });
  document.getElementById('export').addEventListener('click', exportConfig);
  document.getElementById('import').addEventListener('click', function () {
    importFile.click();
  });
  importFile.addEventListener('change', function () {
    if (importFile.files && importFile.files[0]) {
      importConfig(importFile.files[0]);
    }
  });
  langToggle.addEventListener('click', function () {
    var next = i18n.getCurrentLang() === 'zh' ? 'en' : 'zh';
    i18n.setLang(next);
    applyLang();
  });

  // 其他上下文（如后台落盘、其他标签页）切换语言时同步本页。
  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.onChanged) {
    chrome.storage.onChanged.addListener(function (changes, area) {
      if (area && area !== 'local') return;
      if (!changes || !changes[i18n.LANG_KEY]) return;
      i18n.setCurrentLang(changes[i18n.LANG_KEY].newValue);
      applyLang();
    });
  }

  // ---------- 启动 ----------
  i18n.loadLang().then(function () {
    cfg.loadConfig().then(function (loaded) {
      state = loaded;
      applyLang();
    });
  });
})();
