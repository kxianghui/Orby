// clipboard.js — 复制到剪贴板（多级降级）
// 顺序：navigator.clipboard.writeText → document.execCommand('copy') → 失败
// 返回值统一为 Promise<{ ok: boolean, method: string }>：
//   method ∈ 'clipboard' | 'execCommand' | 'failed'
//
// 依赖可注入（env），便于在 Node 下用 node:test 测试降级逻辑。
(function (root) {
  'use strict';

  function resolveEnv(env) {
    env = env || {};
    var nav = env.navigator;
    if (nav === undefined && typeof navigator !== 'undefined') nav = navigator;
    var doc = env.document;
    if (doc === undefined && typeof document !== 'undefined') doc = document;
    var secure;
    if ('isSecureContext' in env) {
      secure = env.isSecureContext;
    } else {
      secure = typeof isSecureContext !== 'undefined' ? isSecureContext : false;
    }
    return { navigator: nav || null, document: doc || null, secure: !!secure };
  }

  // 用 textarea + execCommand 兜底复制。
  function execCommandCopy(text, doc) {
    return Promise.resolve().then(function () {
      if (!doc || typeof doc.createElement !== 'function' || typeof doc.execCommand !== 'function') {
        return { ok: false, method: 'failed' };
      }
      var body = doc.body || doc.documentElement;
      if (!body || typeof body.appendChild !== 'function') {
        return { ok: false, method: 'failed' };
      }
      var ta = doc.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '0';
      ta.style.left = '0';
      ta.style.opacity = '0';
      ta.style.pointerEvents = 'none';
      var ok = false;
      try {
        body.appendChild(ta);
        ta.focus();
        if (typeof ta.select === 'function') ta.select();
        if (typeof ta.setSelectionRange === 'function') ta.setSelectionRange(0, text.length);
        ok = doc.execCommand('copy');
      } catch (e) {
        ok = false;
      } finally {
        if (ta.parentNode) ta.parentNode.removeChild(ta);
      }
      return ok ? { ok: true, method: 'execCommand' } : { ok: false, method: 'failed' };
    });
  }

  function copyText(text, env) {
    var e = resolveEnv(env);
    var str = text == null ? '' : String(text);

    var useAsync =
      e.secure &&
      e.navigator &&
      e.navigator.clipboard &&
      typeof e.navigator.clipboard.writeText === 'function';

    if (useAsync) {
      return e.navigator.clipboard.writeText(str).then(
        function () {
          return { ok: true, method: 'clipboard' };
        },
        function () {
          // 异步接口失败（权限/焦点等），继续降级
          return execCommandCopy(str, e.document);
        }
      );
    }

    return execCommandCopy(str, e.document);
  }

  var api = {
    copyText: copyText,
    execCommandCopy: execCommandCopy
  };

  if (root) {
    root.Orby = root.Orby || {};
    root.Orby.clipboard = api;
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
