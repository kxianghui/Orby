// i18n.test.js — 双语字典与语言工具测试（node --test 运行）
'use strict';

const test = require('node:test');
const assert = require('node:assert');
const i18n = require('./i18n.js');

test('zh 与 en 字典键集合完全一致', () => {
  const zhKeys = Object.keys(i18n.dict.zh).sort();
  const enKeys = Object.keys(i18n.dict.en).sort();
  assert.deepStrictEqual(enKeys, zhKeys);
  assert.ok(zhKeys.length > 0);
});

test('normalizeLang 仅接受 zh/en，其余返回 null', () => {
  assert.strictEqual(i18n.normalizeLang('zh'), 'zh');
  assert.strictEqual(i18n.normalizeLang('en'), 'en');
  assert.strictEqual(i18n.normalizeLang('fr'), null);
  assert.strictEqual(i18n.normalizeLang(''), null);
  assert.strictEqual(i18n.normalizeLang(undefined), null);
  assert.strictEqual(i18n.normalizeLang(null), null);
});

test('t 支持 {param} 插值并按当前语言取词', () => {
  i18n.setCurrentLang('zh');
  assert.strictEqual(i18n.t('ruleN', { n: 3 }), '规则 3');

  i18n.setCurrentLang('en');
  assert.strictEqual(i18n.t('ruleN', { n: 3 }), 'Rule 3');
  assert.strictEqual(i18n.t('testSummary', { groups: 1, total: 2 }), 'Matched 1 group(s) of rules, 2 templates in total:');
});

test('未知键回退为键名，缺失参数保留占位符', () => {
  i18n.setCurrentLang('en');
  assert.strictEqual(i18n.t('__missing_key__'), '__missing_key__');
  // 未提供 n 时保留 {n}
  assert.strictEqual(i18n.t('ruleN'), 'Rule {n}');
});

test('Node 环境下 detectLang 不抛错且返回受支持语言', () => {
  let lang;
  assert.doesNotThrow(() => {
    lang = i18n.detectLang();
  });
  assert.ok(lang === 'zh' || lang === 'en');
});
