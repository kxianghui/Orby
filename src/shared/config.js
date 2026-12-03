// config.js — 配置模型与存储
// 配置以「规则」为管理单元：每条规则含 urlPattern + templates 列表。
(function (root) {
  'use strict';

  var CONFIG_KEY = 'config';
  var CONFIG_VERSION = 1;

  // 生成唯一 id。不能直接用 crypto.randomUUID：http 页面下它是 undefined。
  function genId(cryptoApi) {
    var c = cryptoApi || (root && root.crypto);
    if (c && typeof c.randomUUID === 'function') {
      try {
        return c.randomUUID();
      } catch (e) {
        // 某些上下文里 randomUUID 存在却会抛错，回退到下面的方法
      }
    }
    if (c && typeof c.getRandomValues === 'function') {
      var bytes = new Uint8Array(16);
      c.getRandomValues(bytes);
      var hex = '';
      for (var i = 0; i < bytes.length; i++) {
        hex += ('0' + bytes[i].toString(16)).slice(-2);
      }
      return hex;
    }
    // 最后兜底：时间戳 + 随机数
    return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
  }

  function defaultConfig() {
    return { version: CONFIG_VERSION, rules: [] };
  }

  function normalizeTemplate(input, idGen) {
    var t = input && typeof input === 'object' ? input : {};
    return {
      id: typeof t.id === 'string' && t.id ? t.id : idGen(),
      name: typeof t.name === 'string' ? t.name.trim() : '',
      content: typeof t.content === 'string' ? t.content : ''
    };
  }

  function normalizeRule(input, idGen) {
    var r = input && typeof input === 'object' ? input : {};
    var rawTemplates = Array.isArray(r.templates) ? r.templates : [];
    return {
      id: typeof r.id === 'string' && r.id ? r.id : idGen(),
      alias: typeof r.alias === 'string' ? r.alias.trim() : '',
      urlPattern: typeof r.urlPattern === 'string' ? r.urlPattern.trim() : '',
      templates: rawTemplates.map(function (t) {
        return normalizeTemplate(t, idGen);
      })
    };
  }

  // 把任意输入强制成合法的配置结构，补齐 id、修剪首尾空白。
  function normalizeConfig(input, idGen) {
    var gen = idGen || genId;
    var src = input && typeof input === 'object' ? input : {};
    var rawRules = Array.isArray(src.rules) ? src.rules : [];
    return {
      version: CONFIG_VERSION,
      rules: rawRules.map(function (r) {
        return normalizeRule(r, gen);
      })
    };
  }

  // 校验配置，发现结构性错误时抛出中文错误信息。
  function validateConfig(config) {
    if (!config || typeof config !== 'object') {
      throw new Error('配置无效：必须是对象');
    }
    if (!Array.isArray(config.rules)) {
      throw new Error('配置无效：rules 必须是数组');
    }
    config.rules.forEach(function (r, ri) {
      if (!r.urlPattern || !r.urlPattern.trim()) {
        throw new Error('第 ' + (ri + 1) + ' 条规则的 URL 匹配模式不能为空');
      }
      if (!Array.isArray(r.templates)) {
        throw new Error('第 ' + (ri + 1) + ' 条规则的模板列表必须是数组');
      }
      r.templates.forEach(function (t, ti) {
        if (!t.content || !t.content.trim()) {
          throw new Error(
            '第 ' + (ri + 1) + ' 条规则的第 ' + (ti + 1) + ' 个模板内容不能为空'
          );
        }
      });
    });
  }

  // 导出为格式化 JSON 字符串（导入导出功能使用）。
  function exportJSON(config) {
    return JSON.stringify(normalizeConfig(config), null, 2);
  }

  // 从 JSON 字符串导入：解析 → 规范化 → 校验。
  function importJSON(text) {
    var parsed;
    try {
      parsed = JSON.parse(text);
    } catch (e) {
      throw new Error('JSON 解析失败：' + e.message);
    }
    var config = normalizeConfig(parsed);
    validateConfig(config);
    return config;
  }

  function hasChrome() {
    return typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local;
  }

  // 读取配置；为空或不存在时返回默认配置。
  function loadConfig() {
    if (!hasChrome()) {
      return Promise.resolve(defaultConfig());
    }
    return chrome.storage.local.get(CONFIG_KEY).then(function (result) {
      var stored = result && result[CONFIG_KEY];
      return stored ? normalizeConfig(stored) : defaultConfig();
    });
  }

  // 保存配置，规范化后写回 chrome.storage.local。
  function saveConfig(config) {
    var normalized = normalizeConfig(config);
    if (!hasChrome()) {
      return Promise.resolve(normalized);
    }
    var payload = {};
    payload[CONFIG_KEY] = normalized;
    return chrome.storage.local.set(payload).then(function () {
      return normalized;
    });
  }

  var api = {
    CONFIG_KEY: CONFIG_KEY,
    CONFIG_VERSION: CONFIG_VERSION,
    genId: genId,
    defaultConfig: defaultConfig,
    normalizeConfig: normalizeConfig,
    normalizeRule: normalizeRule,
    normalizeTemplate: normalizeTemplate,
    validateConfig: validateConfig,
    exportJSON: exportJSON,
    importJSON: importJSON,
    loadConfig: loadConfig,
    saveConfig: saveConfig
  };

  if (root) {
    root.Orby = root.Orby || {};
    root.Orby.config = api;
  }

  // 便于 Node 下用 node:test 直接 require 测试
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
