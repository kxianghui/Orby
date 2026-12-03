// content.js — 内容脚本编排：自匹配当前 URL、注入/更新悬浮球、SPA 与实时更新
(function (root) {
  'use strict';

  if (root.__orbyContentLoaded) return;
  root.__orbyContentLoaded = true;

  var configApi = root.Orby && root.Orby.config;
  var matcherApi = root.Orby && root.Orby.matcher;
  var ballApi = root.Orby && root.Orby.ball;
  if (!configApi || !matcherApi || !ballApi) return;

  var win = root;
  var currentConfig = null;
  var controller = null;
  var lastUrl = win.location.href;
  var pollTimer = null;

  // 计算当前页面应展示的模板分组（按规则顺序、去重、分组）。
  function computeGroups() {
    var rules = currentConfig && Array.isArray(currentConfig.rules) ? currentConfig.rules : [];
    return matcherApi.resolveTemplates(win.location.href, rules);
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
      rule.templates.push({
        id: configApi.genId(),
        name: template && typeof template.name === 'string' ? template.name : '',
        content: template && typeof template.content === 'string' ? template.content : ''
      });
      return configApi.saveConfig(cfg).then(function () {
        return true;
      });
    });
  }

  // 根据当前配置与 URL 决定注入 / 更新 / 移除悬浮球。
  function apply() {
    var groups = computeGroups();
    if (!groups || groups.length === 0) {
      if (controller) {
        controller.destroy();
        controller = null;
      }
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
        console.error('[Orby] 创建悬浮球失败', e);
        return;
      }
    }
    controller.update(groups);
  }

  function loadAndApply() {
    return configApi.loadConfig().then(
      function (cfg) {
        currentConfig = cfg;
        apply();
      },
      function (e) {
        // 读取失败时不做任何注入，保持页面原样
        console.error('[Orby] 读取配置失败', e);
      }
    );
  }

  // 配置变更时实时刷新（仅关注 config 键，忽略自身写入的 ballPosition）。
  function onStorageChanged(changes, area) {
    if (area && area !== 'local') return;
    if (!changes || !changes[configApi.CONFIG_KEY]) return;
    var next = changes[configApi.CONFIG_KEY].newValue;
    currentConfig = configApi.normalizeConfig(next || configApi.defaultConfig());
    apply();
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

  loadAndApply().then(startUrlWatcher);
})(typeof globalThis !== 'undefined' ? globalThis : this);
