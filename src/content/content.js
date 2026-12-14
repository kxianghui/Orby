// content.js — 内容脚本编排：自匹配当前 URL、注入/更新悬浮球、SPA 与实时更新
(function (root) {
  'use strict';

  if (root.__orbyContentLoaded) return;
  root.__orbyContentLoaded = true;

  var configApi = root.Orby && root.Orby.config;
  var matcherApi = root.Orby && root.Orby.matcher;
  var ballApi = root.Orby && root.Orby.ball;
  var i18nApi = root.Orby && root.Orby.i18n;
  if (!configApi || !matcherApi || !ballApi || !i18nApi) return;

  var win = root;
  var currentConfig = null;
  var controller = null;
  var lastUrl = win.location.href;
  var pollTimer = null;
  var disabled = false; // 当前标签页是否被「临时关闭」
  var lastReportedUrl = null;

  // 计算当前页面命中的规则分组（按规则顺序、去重、分组）。
  // 保留「未配置模板」的命中规则：规则命中即注入悬浮球，便于就地新增模板。
  function computeGroups() {
    var rules = currentConfig && Array.isArray(currentConfig.rules) ? currentConfig.rules : [];
    return matcherApi.resolveGroups(win.location.href, rules);
  }

  // 把面板里新增的模板写回对应规则（写后 storage 变更会自动刷新面板）。
  function addTemplate(ruleId, template) {
    return configApi.loadConfig().then(function (cfg) {
      var rules = cfg && Array.isArray(cfg.rules) ? cfg.rules : [];
      var rule = null;
      for (var i = 0; i < rules.length; i++) {
        if (rules[i].id === ruleId) {
          rule = rules[i];
          break;
        }
      }
      if (!rule) return false;
      if (!Array.isArray(rule.templates)) rule.templates = [];
      // 新增的模板插入到规则最前面（不要放末尾）。
      rule.templates.unshift({
        id: configApi.genId(),
        name: template && typeof template.name === 'string' ? template.name : '',
        content: template && typeof template.content === 'string' ? template.content : ''
      });
      return configApi.saveConfig(cfg).then(function () {
        return true;
      });
    });
  }

  // 通知后台重算工具栏图标（主要用于 SPA 改 URL，后台感知不到 pushState），按 URL 去重。
  function reportState() {
    if (win.location.href === lastReportedUrl) return;
    lastReportedUrl = win.location.href;
    if (typeof chrome === 'undefined' || !chrome.runtime || !chrome.runtime.sendMessage) return;
    try {
      chrome.runtime.sendMessage({ type: 'orby:recompute', url: win.location.href }, function () {
        void chrome.runtime.lastError; // 后台未就绪时忽略
      });
    } catch (e) {
      // 扩展上下文失效等场景忽略
    }
  }

  // 根据当前配置、URL 与是否被临时关闭，决定注入 / 更新 / 移除悬浮球。
  function apply() {
    var groups = computeGroups();
    if (disabled || !groups || groups.length === 0) {
      if (controller) {
        controller.destroy();
        controller = null;
      }
      reportState();
      return;
    }
    if (!controller) {
      try {
        controller = ballApi.create({
          document: win.document,
          window: win,
          onAddTemplate: addTemplate
        });
      } catch (e) {
        return;
      }
    }
    controller.update(groups);
    reportState();
  }

  // 向后台询问本标签页是否已被临时关闭（内容脚本读不到 storage.session，需经后台）。
  function getInitialDisabled() {
    return new Promise(function (resolve) {
      if (typeof chrome === 'undefined' || !chrome.runtime || !chrome.runtime.sendMessage) {
        resolve(false);
        return;
      }
      try {
        chrome.runtime.sendMessage({ type: 'orby:init' }, function (res) {
          void chrome.runtime.lastError;
          resolve(!!(res && res.disabled));
        });
      } catch (e) {
        resolve(false);
      }
    });
  }

  function loadAndApply() {
    return Promise.all([configApi.loadConfig(), getInitialDisabled(), i18nApi.loadLang()]).then(
      function (results) {
        currentConfig = results[0];
        disabled = results[1];
        apply();
      },
      function (e) {
        // 读取失败时不做任何注入，保持页面原样
      }
    );
  }

  // 配置或语言变更时实时刷新（忽略自身写入的 ballPosition）。
  function onStorageChanged(changes, area) {
    if (area && area !== 'local') return;
    if (!changes) return;
    if (changes[i18nApi.LANG_KEY]) {
      i18nApi.setCurrentLang(changes[i18nApi.LANG_KEY].newValue);
      if (controller && typeof controller.refreshLang === 'function') controller.refreshLang();
    }
    if (changes[configApi.CONFIG_KEY]) {
      var next = changes[configApi.CONFIG_KEY].newValue;
      currentConfig = configApi.normalizeConfig(next || configApi.defaultConfig());
      apply();
    }
  }

  // SPA 路由变化检测：pushState 无事件，用轮询兜底；popstate/hashchange 即时响应。
  function checkUrl() {
    if (win.location.href === lastUrl) return;
    lastUrl = win.location.href;
    apply();
  }
  function startUrlWatcher() {
    if (pollTimer === null) {
      pollTimer = win.setInterval(checkUrl, 400);
    }
    win.addEventListener('popstate', checkUrl);
    win.addEventListener('hashchange', checkUrl);
  }

  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.onChanged) {
    chrome.storage.onChanged.addListener(onStorageChanged);
  }

  // 后台点击图标切换「临时关闭」后通知内容脚本销毁 / 恢复悬浮球。
  if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.onMessage) {
    chrome.runtime.onMessage.addListener(function (msg) {
      if (msg && msg.type === 'orby:setDisabled') {
        disabled = !!msg.disabled;
        apply();
      }
    });
  }

  loadAndApply().then(startUrlWatcher);
})(typeof globalThis !== 'undefined' ? globalThis : this);
