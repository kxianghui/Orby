// matcher.js — URL 匹配与模板合并去重
// 匹配支持两种写法：
//   1) 通配符（默认）：`*` 匹配任意字符（含 `/`），其余字符按字面量处理。
//      例：`https://example.com/docs/*`
//   2) 正则：以 `/` 开头并以 `/` 结尾（可带 flags），例如 `/^https:\/\/a\.com\/.*/i`
// 合并：按规则配置顺序收集模板，按内容去重（保留首次出现），并按规则分组。
(function (root) {
  'use strict';

  function escapeRegExp(str) {
    return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  // 判断是否是 `/pattern/flags` 形式的正则写法。
  function isRegexPattern(pattern) {
    if (typeof pattern !== 'string' || pattern.length < 2) return false;
    if (pattern.charAt(0) !== '/') return false;
    return pattern.lastIndexOf('/') > 0;
  }

  // 通配符 → 正则：`*` → `.*`，其余字符转义，整体锚定。
  function globToRegExp(glob) {
    var re = '';
    for (var i = 0; i < glob.length; i++) {
      var ch = glob.charAt(i);
      re += ch === '*' ? '.*' : escapeRegExp(ch);
    }
    return new RegExp('^' + re + '$');
  }

  // 单个 URL 是否命中某个匹配模式。
  function matchesUrl(url, pattern) {
    if (typeof url !== 'string' || typeof pattern !== 'string') return false;
    var trimmed = pattern.trim();
    if (!trimmed) return false;
    try {
      if (isRegexPattern(trimmed)) {
        var lastSlash = trimmed.lastIndexOf('/');
        var body = trimmed.slice(1, lastSlash);
        var flags = trimmed.slice(lastSlash + 1);
        return new RegExp(body, flags).test(url);
      }
      return globToRegExp(trimmed).test(url);
    } catch (e) {
      // 非法正则：视为不匹配，避免抛错打断注入流程
      return false;
    }
  }

  // 匹配一条规则的模式串：支持用 `|` 分隔多个 URL，任一命中即可。
  // 若整串是单个正则（/.../flags），则整体按正则处理，避免把正则里的 | 拆开。
  function matchesUrlPattern(url, patternString) {
    if (typeof patternString !== 'string') return false;
    var whole = patternString.trim();
    if (!whole) return false;
    if (isRegexPattern(whole)) {
      return matchesUrl(url, whole);
    }
    var parts = whole.split('|');
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i].trim();
      if (p && matchesUrl(url, p)) return true;
    }
    return false;
  }

  // 返回所有命中的规则（保持配置顺序）。
  function matchRules(url, rules) {
    var list = Array.isArray(rules) ? rules : [];
    return list.filter(function (rule) {
      return (
        rule &&
        typeof rule.urlPattern === 'string' &&
        matchesUrlPattern(url, rule.urlPattern)
      );
    });
  }

  // 合并规则下的模板：按规则顺序、按内容去重、按规则分组。
  // keepEmpty=true 时保留「未配置模板」的命中规则分组（templates 为空数组），
  // 供悬浮球使用：规则命中即注入，便于就地新增模板。
  function buildGroups(matchedRules, keepEmpty) {
    var seen = {};
    var groups = [];
    (Array.isArray(matchedRules) ? matchedRules : []).forEach(function (rule) {
      var templates = Array.isArray(rule && rule.templates) ? rule.templates : [];
      var kept = [];
      templates.forEach(function (t) {
        var key = t && typeof t.content === 'string' ? t.content.trim() : '';
        if (!key || seen[key]) return;
        seen[key] = true;
        kept.push(t);
      });
      if (kept.length || keepEmpty) {
        groups.push({
          ruleId: rule.id,
          alias: rule.alias || '',
          urlPattern: rule.urlPattern,
          templates: kept
        });
      }
    });
    return groups;
  }

  // 合并命中规则下的模板：返回 [{ ruleId, alias, urlPattern, templates: [...] }]，空组会被丢弃。
  function collectTemplates(matchedRules) {
    return buildGroups(matchedRules, false);
  }

  // 便捷入口：给定 URL 与规则列表，直接返回分组后的模板集合（丢弃空组）。
  function resolveTemplates(url, rules) {
    return collectTemplates(matchRules(url, rules));
  }

  // 便捷入口：返回所有命中规则的分组，保留未配置模板的规则（templates 为空数组）。
  // 悬浮球据此决定是否注入，并渲染可新增模板的空分组。
  function resolveGroups(url, rules) {
    return buildGroups(matchRules(url, rules), true);
  }

  var api = {
    escapeRegExp: escapeRegExp,
    isRegexPattern: isRegexPattern,
    globToRegExp: globToRegExp,
    matchesUrl: matchesUrl,
    matchesUrlPattern: matchesUrlPattern,
    matchRules: matchRules,
    collectTemplates: collectTemplates,
    resolveTemplates: resolveTemplates,
    resolveGroups: resolveGroups
  };

  if (root) {
    root.Orby = root.Orby || {};
    root.Orby.matcher = api;
  }

  // 便于 Node 下用 node:test 直接 require 测试
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
