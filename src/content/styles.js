// styles.js — 悬浮球与面板样式（注入到 Shadow DOM，避免污染页面）
(function (root) {
  'use strict';

  var FONT =
    '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif';

  var CSS_TEXT = [
    ':host {',
    '  all: initial;',
    '  position: fixed;',
    '  top: 0;',
    '  left: 0;',
    '  width: 0;',
    '  height: 0;',
    '  z-index: 2147483647;',
    '}',
    '.orby-ball {',
    '  position: fixed;',
    '  box-sizing: border-box;',
    '  width: 52px;',
    '  height: 52px;',
    '  margin: 0;',
    '  padding: 0;',
    '  border: 0;',
    '  border-radius: 50%;',
    '  background: linear-gradient(135deg, #6C5CE7, #8f7bff);',
    '  color: #fff;',
    '  display: flex;',
    '  align-items: center;',
    '  justify-content: center;',
    '  cursor: grab;',
    '  box-shadow: 0 6px 18px rgba(76, 63, 170, .35), 0 1px 3px rgba(0, 0, 0, .2);',
    '  transition: transform .15s ease, box-shadow .15s ease;',
    '  touch-action: none;',
    '  -webkit-user-select: none;',
    '  user-select: none;',
    '  font-family: ' + FONT + ';',
    '}',
    '.orby-ball:hover {',
    '  transform: scale(1.06);',
    '  box-shadow: 0 8px 22px rgba(76, 63, 170, .45);',
    '}',
    '.orby-ball.orby-dragging {',
    '  cursor: grabbing;',
    '  transform: scale(1.04);',
    '  transition: none;',
    '}',
    '.orby-ball svg {',
    '  width: 24px;',
    '  height: 24px;',
    '  pointer-events: none;',
    '  display: block;',
    '}',
    '.orby-panel {',
    '  position: fixed;',
    '  box-sizing: border-box;',
    '  width: 300px;',
    '  max-width: calc(100vw - 16px);',
    '  max-height: 60vh;',
    '  display: flex;',
    '  flex-direction: column;',
    '  background: #ffffff;',
    '  color: #1f2330;',
    '  border: 1px solid rgba(0, 0, 0, .08);',
    '  border-radius: 14px;',
    '  box-shadow: 0 12px 36px rgba(20, 20, 50, .22), 0 2px 8px rgba(0, 0, 0, .08);',
    '  overflow: hidden;',
    '  font-family: ' + FONT + ';',
    '  font-size: 13px;',
    '}',
    '.orby-panel[hidden] {',
    '  display: none !important;',
    '}',
    '.orby-panel:not([hidden]) {',
    '  animation: orby-pop .14s ease-out;',
    '}',
    '@keyframes orby-pop {',
    '  from { opacity: 0; transform: translateY(6px) scale(.98); }',
    '  to { opacity: 1; transform: none; }',
    '}',
    '.orby-panel-header {',
    '  flex: 0 0 auto;',
    '  padding: 10px 14px;',
    '  font-weight: 600;',
    '  font-size: 12px;',
    '  letter-spacing: .04em;',
    '  text-transform: uppercase;',
    '  color: #6b7280;',
    '  border-bottom: 1px solid rgba(0, 0, 0, .06);',
    '}',
    '.orby-panel-body {',
    '  overflow-y: auto;',
    '  padding: 6px;',
    '}',
    '.orby-group + .orby-group {',
    '  margin-top: 6px;',
    '  padding-top: 6px;',
    '  border-top: 1px dashed rgba(0, 0, 0, .08);',
    '}',
    '.orby-group-title {',
    '  padding: 4px 8px;',
    '  font-size: 11px;',
    '  color: #8b93a7;',
    '  white-space: nowrap;',
    '  overflow: hidden;',
    '  text-overflow: ellipsis;',
    '}',
    '.orby-item {',
    '  display: block;',
    '  width: 100%;',
    '  margin: 0;',
    '  padding: 8px 10px;',
    '  border: 0;',
    '  border-radius: 8px;',
    '  background: transparent;',
    '  color: inherit;',
    '  font: inherit;',
    '  text-align: left;',
    '  cursor: pointer;',
    '}',
    '.orby-item:hover {',
    '  background: rgba(108, 92, 231, .1);',
    '}',
    '.orby-item:active {',
    '  background: rgba(108, 92, 231, .18);',
    '}',
    '.orby-item-name {',
    '  margin-bottom: 2px;',
    '  font-weight: 600;',
    '  font-size: 13px;',
    '  color: #1f2330;',
    '}',
    '.orby-item-preview {',
    '  font-size: 12px;',
    '  color: #6b7280;',
    '  white-space: nowrap;',
    '  overflow: hidden;',
    '  text-overflow: ellipsis;',
    '}',
    '.orby-empty {',
    '  padding: 16px;',
    '  text-align: center;',
    '  color: #9aa1b2;',
    '  font-size: 12px;',
    '}',
    '.orby-toast {',
    '  position: fixed;',
    '  left: 50%;',
    '  bottom: 32px;',
    '  transform: translateX(-50%);',
    '  padding: 8px 16px;',
    '  border-radius: 999px;',
    '  background: rgba(31, 35, 48, .94);',
    '  color: #fff;',
    '  font-size: 13px;',
    '  box-shadow: 0 8px 24px rgba(0, 0, 0, .28);',
    '  font-family: ' + FONT + ';',
    '  pointer-events: none;',
    '}',
    '.orby-toast[hidden] {',
    '  display: none !important;',
    '}',
    '.orby-toast:not([hidden]) {',
    '  animation: orby-toast-in .18s ease-out;',
    '}',
    '@keyframes orby-toast-in {',
    '  from { opacity: 0; transform: translate(-50%, 8px); }',
    '  to { opacity: 1; transform: translate(-50%, 0); }',
    '}'
  ].join('\n');

  var sheetCache = null;

  // 构造式样式表优先（不受页面 CSP 限制）；不支持时回退到 <style> 标签。
  function getSheet() {
    if (
      typeof CSSStyleSheet !== 'undefined' &&
      typeof CSSStyleSheet.prototype.replaceSync === 'function'
    ) {
      if (!sheetCache) {
        sheetCache = new CSSStyleSheet();
        sheetCache.replaceSync(CSS_TEXT);
      }
      return sheetCache;
    }
    return null;
  }

  function applyTo(shadowRoot, doc) {
    var sheet = getSheet();
    if (sheet) {
      shadowRoot.adoptedStyleSheets = [sheet];
      return;
    }
    var d = doc || (typeof document !== 'undefined' ? document : null);
    if (!d) return;
    var style = d.createElement('style');
    style.textContent = CSS_TEXT;
    shadowRoot.appendChild(style);
  }

  var api = {
    CSS_TEXT: CSS_TEXT,
    getSheet: getSheet,
    applyTo: applyTo
  };

  if (root) {
    root.Orby = root.Orby || {};
    root.Orby.styles = api;
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
