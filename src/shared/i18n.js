// i18n.js — 轻量双语（中/英）字典与语言偏好
// chrome.i18n 基于浏览器 UI 语言且不支持运行时切换，故自建「字典 + storage.local 存储语言偏好」。
// 语言偏好键为 storage.local 的 `lang`（'zh' | 'en'）；currentLang 惰性初始化，保证 Node 测试可 require。
(function (root) {
  'use strict';

  var LANG_KEY = 'lang';
  var SUPPORTED = ['zh', 'en'];

  var dict = {
    zh: {
      // 配置页静态
      docTitle: 'Orby 配置',
      subtitle: '悬浮复制球 · 配置',
      addRule: '+ 新增规则',
      export: '导出',
      import: '导入',
      testerTitle: '匹配测试',
      testerHint: '输入一个 URL，查看会命中哪些规则、展示哪些模板（会按当前配置实时计算）。',
      testPlaceholder: '例如 https://example.com/docs/start',
      testBtn: '测试',
      emptyHint: '还没有规则，点击右上角「新增规则」开始。',
      // 配置页动态
      saveFailed: '保存失败，请重试',
      ruleN: '规则 {n}',
      aliasPlaceholder: '别名（可选，非空时显示在悬浮球面板标题，最多 {max} 字）',
      patternPlaceholder: 'URL 匹配模式，多个用 | 分隔，如 https://a.com/*|https://b.com/*（最多 {max} 字）',
      deleteRule: '删除规则',
      confirmDeleteRule: '确定删除「规则 {n}」及其下的所有模板吗？',
      noTemplates: '该规则下暂无模板，点击下方「添加模板」。',
      addTemplate: '+ 添加模板',
      templateNamePlaceholder: '模板名称（可选，最多 {max} 字）',
      previewEmpty: '（点击填写模板内容）',
      previewDupTitle: '该内容与其他模板重复，命中同一页面时只保留第一条（点击查看/编辑）',
      previewEditTitle: '点击查看/编辑完整内容',
      dragTitle: '拖拽调整顺序',
      delete: '删除',
      modalTitle: '模板内容',
      close: '关闭',
      modalPlaceholder: '模板内容，点击悬浮球中的条目即可复制',
      testNeedUrl: '请先输入一个 URL。',
      testNoContent: '命中了规则，但模板内容为空或全部重复。',
      testNoMatch: '没有命中任何规则，该页面不会注入悬浮球。',
      testSummary: '命中 {groups} 组规则，共 {total} 个模板：',
      testUrlPlaceholder: '例如 https://example.com/docs/start（最多 {max} 字）',
      exportFailed: '导出失败：{msg}',
      importSuccess: '导入成功',
      importFailed: '导入失败：{msg}',
      fileReadFailed: '文件读取失败',
      dupHint: '检测到 {groups} 组重复的模板内容（共 {total} 个模板）：{parts}。内容相同的模板在命中同一页面时会自动去重、只保留第一条。',
      dupPart: '「{text}」×{count}',
      dupJoin: '；',
      nameSep: '：',
      // 悬浮球面板
      ballAria: 'Orby 复制球',
      panelAria: 'Orby 文本模板',
      searchTitle: '按模板名搜索',
      searchPlaceholder: '按模板名搜索',
      closeSearch: '关闭搜索',
      openOptions: '打开配置',
      unnamed: '未命名',
      copyTitle: '复制',
      addTemplateTitle: '增加模板',
      emptySearch: '没有名称匹配「{q}」的模板',
      emptyNoMatch: '当前页面没有匹配的模板',
      addNamePlaceholder: '模板名（可选）',
      addContentPlaceholder: '模板内容',
      cancel: '取消',
      save: '保存',
      needContent: '请填写模板内容',
      addFailed: '添加失败',
      added: '已添加',
      copyFailed: '复制失败，请重试',
      copied: '已复制',
      // 后台标题
      titleDisabled: 'Orby：已临时关闭（点击开启）',
      titleMatched: 'Orby：已匹配规则（点击关闭）',
      titleUnmatched: 'Orby：当前页面未匹配规则'
    },
    en: {
      // Settings page (static)
      docTitle: 'Orby Settings',
      subtitle: 'Floating copy ball · Settings',
      addRule: '+ Add rule',
      export: 'Export',
      import: 'Import',
      testerTitle: 'Match test',
      testerHint: 'Enter a URL to see which rules match and which templates are shown (computed live against the current config).',
      testPlaceholder: 'e.g. https://example.com/docs/start',
      testBtn: 'Test',
      emptyHint: 'No rules yet. Click "Add rule" at the top right to start.',
      // Settings page (dynamic)
      saveFailed: 'Save failed, please try again',
      ruleN: 'Rule {n}',
      aliasPlaceholder: 'Alias (optional; when set, shown as the floating panel title, max {max} chars)',
      patternPlaceholder: 'URL match pattern; separate multiple with |, e.g. https://a.com/*|https://b.com/* (max {max} chars)',
      deleteRule: 'Delete rule',
      confirmDeleteRule: 'Delete "Rule {n}" and all its templates?',
      noTemplates: 'No templates yet under this rule. Click "Add template" below.',
      addTemplate: '+ Add template',
      templateNamePlaceholder: 'Template name (optional, max {max} chars)',
      previewEmpty: '(click to fill in template content)',
      previewDupTitle: 'This content duplicates another template; only the first is kept on the same page (click to view/edit)',
      previewEditTitle: 'Click to view/edit full content',
      dragTitle: 'Drag to reorder',
      delete: 'Delete',
      modalTitle: 'Template content',
      close: 'Close',
      modalPlaceholder: 'Template content; click an item in the floating ball to copy',
      testNeedUrl: 'Please enter a URL first.',
      testNoContent: 'Rules matched, but templates are empty or all duplicated.',
      testNoMatch: 'No rules matched; the floating ball will not be injected on this page.',
      testSummary: 'Matched {groups} group(s) of rules, {total} templates in total:',
      testUrlPlaceholder: 'e.g. https://example.com/docs/start (max {max} chars)',
      exportFailed: 'Export failed: {msg}',
      importSuccess: 'Imported successfully',
      importFailed: 'Import failed: {msg}',
      fileReadFailed: 'Failed to read file',
      dupHint: 'Detected {groups} group(s) of duplicate template content ({total} templates in total): {parts}. Templates with identical content are de-duplicated on the same page, keeping only the first.',
      dupPart: '"{text}" × {count}',
      dupJoin: '; ',
      nameSep: ': ',
      // Floating ball panel
      ballAria: 'Orby copy ball',
      panelAria: 'Orby text templates',
      searchTitle: 'Search by template name',
      searchPlaceholder: 'Search by template name',
      closeSearch: 'Close search',
      openOptions: 'Open settings',
      unnamed: 'Unnamed',
      copyTitle: 'Copy',
      addTemplateTitle: 'Add template',
      emptySearch: 'No template names match "{q}"',
      emptyNoMatch: 'No matching templates on this page',
      addNamePlaceholder: 'Template name (optional)',
      addContentPlaceholder: 'Template content',
      cancel: 'Cancel',
      save: 'Save',
      needContent: 'Please fill in template content',
      addFailed: 'Failed to add',
      added: 'Added',
      copyFailed: 'Copy failed, please try again',
      copied: 'Copied',
      // Background titles
      titleDisabled: 'Orby: Temporarily off (click to enable)',
      titleMatched: 'Orby: Rule matched (click to disable)',
      titleUnmatched: 'Orby: No rule matched on this page'
    }
  };

  // 语言检测：navigator.language（兜底 chrome.i18n.getUILanguage()），/^zh/i → zh，其余 → en。
  function detectLang() {
    var lang = '';
    try {
      if (root && root.navigator && typeof root.navigator.language === 'string') {
        lang = root.navigator.language;
      }
    } catch (e) {
      // 忽略
    }
    if (!lang) {
      try {
        if (
          typeof chrome !== 'undefined' &&
          chrome.i18n &&
          typeof chrome.i18n.getUILanguage === 'function'
        ) {
          lang = chrome.i18n.getUILanguage();
        }
      } catch (e) {
        // 忽略
      }
    }
    return /^zh/i.test(lang || '') ? 'zh' : 'en';
  }

  // 仅接受 zh/en，其余返回 null。
  function normalizeLang(v) {
    return v === 'zh' || v === 'en' ? v : null;
  }

  // currentLang 惰性初始化：模块加载时不接触 chrome，保证 Node 可 require。
  var currentLang = null;

  function hasStorage() {
    return typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local;
  }

  function getCurrentLang() {
    if (!currentLang) currentLang = detectLang();
    return currentLang;
  }

  // 仅更新内存（storage.onChanged 回调里用，避免回写）。
  function setCurrentLang(lang) {
    var n = normalizeLang(lang);
    if (n) currentLang = n;
  }

  // 读取语言偏好；无存储则用检测值（不写盘）。
  function loadLang() {
    if (!hasStorage()) {
      getCurrentLang();
      return Promise.resolve(currentLang);
    }
    return chrome.storage.local.get(LANG_KEY).then(
      function (res) {
        var stored = normalizeLang(res && res[LANG_KEY]);
        currentLang = stored || detectLang();
        return currentLang;
      },
      function () {
        getCurrentLang();
        return currentLang;
      }
    );
  }

  // 读取语言偏好；缺失时写入检测值（后台首次启动统一落盘，保证各上下文一致）。
  function ensureLang() {
    if (!hasStorage()) {
      return Promise.resolve(getCurrentLang());
    }
    return chrome.storage.local.get(LANG_KEY).then(
      function (res) {
        var stored = normalizeLang(res && res[LANG_KEY]);
        if (stored) {
          currentLang = stored;
          return currentLang;
        }
        currentLang = detectLang();
        var payload = {};
        payload[LANG_KEY] = currentLang;
        return chrome.storage.local.set(payload).then(
          function () {
            return currentLang;
          },
          function () {
            return currentLang;
          }
        );
      },
      function () {
        return getCurrentLang();
      }
    );
  }

  // 写入语言偏好（切换按钮调用）。
  function setLang(lang) {
    var n = normalizeLang(lang);
    if (!n) return Promise.resolve(getCurrentLang());
    currentLang = n;
    if (!hasStorage()) return Promise.resolve(n);
    var payload = {};
    payload[LANG_KEY] = n;
    return chrome.storage.local.set(payload).then(function () {
      return n;
    });
  }

  // 取词：查当前语言字典，缺失回退 zh，再做 {name} 插值。
  function t(key, params) {
    var table = dict[getCurrentLang()] || dict.zh;
    var str = table[key];
    if (str === undefined) str = dict.zh[key];
    if (str === undefined) return key;
    if (params && typeof params === 'object') {
      str = str.replace(/\{(\w+)\}/g, function (m, name) {
        return params[name] !== undefined ? String(params[name]) : m;
      });
    }
    return str;
  }

  // 处理 [data-i18n] / [data-i18n-placeholder] / [data-i18n-title] / [data-i18n-aria]，
  // 并设置 documentElement.lang。
  function applyStatic(doc) {
    doc = doc || (root && root.document);
    if (!doc) return;
    var rootEl = doc.documentElement;
    if (rootEl) rootEl.lang = getCurrentLang() === 'zh' ? 'zh-CN' : 'en';

    var nodes = doc.querySelectorAll('[data-i18n]');
    for (var i = 0; i < nodes.length; i++) {
      nodes[i].textContent = t(nodes[i].getAttribute('data-i18n'));
    }
    var placeholders = doc.querySelectorAll('[data-i18n-placeholder]');
    for (var j = 0; j < placeholders.length; j++) {
      placeholders[j].setAttribute('placeholder', t(placeholders[j].getAttribute('data-i18n-placeholder')));
    }
    var titles = doc.querySelectorAll('[data-i18n-title]');
    for (var k = 0; k < titles.length; k++) {
      titles[k].setAttribute('title', t(titles[k].getAttribute('data-i18n-title')));
    }
    var arias = doc.querySelectorAll('[data-i18n-aria]');
    for (var l = 0; l < arias.length; l++) {
      arias[l].setAttribute('aria-label', t(arias[l].getAttribute('data-i18n-aria')));
    }
  }

  var api = {
    LANG_KEY: LANG_KEY,
    SUPPORTED: SUPPORTED,
    dict: dict,
    detectLang: detectLang,
    normalizeLang: normalizeLang,
    getCurrentLang: getCurrentLang,
    setCurrentLang: setCurrentLang,
    loadLang: loadLang,
    ensureLang: ensureLang,
    setLang: setLang,
    t: t,
    applyStatic: applyStatic
  };

  if (root) {
    root.Orby = root.Orby || {};
    root.Orby.i18n = api;
  }

  // 便于 Node 下用 node:test 直接 require 测试
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
