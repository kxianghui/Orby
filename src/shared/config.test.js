// config.test.js — U2 配置模型纯逻辑测试（node --test 运行）
'use strict';

const test = require('node:test');
const assert = require('node:assert');
const config = require('./config.js');

test('空输入规范化为默认配置', () => {
  const c = config.normalizeConfig(undefined);
  assert.deepStrictEqual(c.rules, []);
  assert.strictEqual(c.version, config.CONFIG_VERSION);
  assert.deepStrictEqual(config.defaultConfig(), { version: config.CONFIG_VERSION, rules: [] });
});

test('导入导出往返保持一致', () => {
  const original = {
    version: 1,
    rules: [
      { urlPattern: 'https://a.com/*', templates: [{ name: 'T1', content: 'hello' }] }
    ]
  };
  const json = config.exportJSON(original);
  const back = config.importJSON(json);
  assert.strictEqual(back.rules.length, 1);
  assert.strictEqual(back.rules[0].urlPattern, 'https://a.com/*');
  assert.strictEqual(back.rules[0].templates[0].content, 'hello');
  assert.strictEqual(back.rules[0].templates[0].name, 'T1');
});

test('缺失的 id 会被自动补齐', () => {
  const c = config.normalizeConfig({
    rules: [{ urlPattern: 'x', templates: [{ content: 'c' }] }]
  });
  assert.ok(c.rules[0].id);
  assert.ok(c.rules[0].templates[0].id);
});

test('已存在的 id 会保留，不会重新生成', () => {
  const c = config.normalizeConfig({
    rules: [{ id: 'rule-1', urlPattern: 'x', templates: [{ id: 't-1', content: 'c' }] }]
  });
  assert.strictEqual(c.rules[0].id, 'rule-1');
  assert.strictEqual(c.rules[0].templates[0].id, 't-1');
});

test('模板名可以为空，但内容为空会校验失败', () => {
  const c = config.normalizeConfig({
    rules: [{ urlPattern: 'x', templates: [{ name: '', content: '' }] }]
  });
  assert.throws(() => config.validateConfig(c), /内容不能为空/);
});

test('urlPattern 为空的规则校验失败', () => {
  const c = config.normalizeConfig({
    rules: [{ urlPattern: '   ', templates: [{ content: 'c' }] }]
  });
  assert.throws(() => config.validateConfig(c), /URL 匹配模式不能为空/);
});

test('合法配置通过校验', () => {
  const c = config.normalizeConfig({
    rules: [{ urlPattern: 'https://a.com/*', templates: [{ name: 'n', content: 'c' }] }]
  });
  assert.doesNotThrow(() => config.validateConfig(c));
});

test('无效 JSON 导入抛出解析错误', () => {
  assert.throws(() => config.importJSON('{not json'), /JSON 解析失败/);
});

test('rules 不是数组时校验失败', () => {
  assert.throws(() => config.validateConfig({ rules: 'oops' }), /rules 必须是数组/);
});

test('http 页面下 randomUUID 不可用时 genId 仍可用', () => {
  // 模拟只有 getRandomValues 的 crypto（无 randomUUID）
  const fakeCrypto = {
    getRandomValues(bytes) {
      for (let i = 0; i < bytes.length; i++) bytes[i] = i + 1;
      return bytes;
    }
  };
  const id = config.genId(fakeCrypto);
  assert.strictEqual(typeof id, 'string');
  assert.strictEqual(id.length, 32); // 16 字节 → 32 位十六进制
  assert.match(id, /^[0-9a-f]{32}$/);
});

test('完全没有 crypto 时 genId 兜底仍返回字符串', () => {
  const id = config.genId({});
  assert.strictEqual(typeof id, 'string');
  assert.ok(id.length > 0);
});

test('规则别名缺失时默认为空串，存在时去除首尾空白', () => {
  const c = config.normalizeConfig({
    rules: [
      { urlPattern: 'a', templates: [{ content: 'x' }] },
      { alias: '  我的规则  ', urlPattern: 'b', templates: [{ content: 'y' }] }
    ]
  });
  assert.strictEqual(c.rules[0].alias, '');
  assert.strictEqual(c.rules[1].alias, '我的规则');
});

test('导入导出保留别名', () => {
  const back = config.importJSON(
    config.exportJSON({
      rules: [{ alias: '文档站', urlPattern: 'https://a.com/*', templates: [{ content: 'c' }] }]
    })
  );
  assert.strictEqual(back.rules[0].alias, '文档站');
});
