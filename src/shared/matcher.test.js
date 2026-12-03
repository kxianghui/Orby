// matcher.test.js — U3 URL 匹配与合并去重测试（node --test 运行）
'use strict';

const test = require('node:test');
const assert = require('node:assert');
const matcher = require('./matcher.js');

test('通配符 * 匹配任意路径（含斜杠）', () => {
  assert.ok(matcher.matchesUrl('https://a.com/docs/x/y', 'https://a.com/docs/*'));
  assert.ok(matcher.matchesUrl('https://a.com/docs/', 'https://a.com/docs/*'));
});

test('通配符不匹配时返回 false', () => {
  assert.strictEqual(matcher.matchesUrl('https://b.com/', 'https://a.com/*'), false);
});

test('? 作为字面量，不当通配符', () => {
  assert.ok(matcher.matchesUrl('https://a.com/?q=hello', 'https://a.com/?q=*'));
  assert.strictEqual(matcher.matchesUrl('https://a.com/Xq=hello', 'https://a.com/?q=*'), false);
});

test('无结尾 * 时需整体精确匹配', () => {
  assert.ok(matcher.matchesUrl('https://a.com', 'https://a.com'));
  assert.strictEqual(matcher.matchesUrl('https://a.com/foo', 'https://a.com'), false);
});

test('正则写法 /.../ 生效（含 i 标志）', () => {
  const pattern = '/^https:\\/\\/a\\.com\\/.*/i';
  assert.ok(matcher.matchesUrl('https://a.com/Path', pattern));
  assert.strictEqual(matcher.matchesUrl('https://b.com/', pattern), false);
});

test('非法正则视为不匹配且不抛错', () => {
  assert.doesNotThrow(() => matcher.matchesUrl('https://a.com', '/([/'));
  assert.strictEqual(matcher.matchesUrl('https://a.com', '/([/'), false);
});

test('空模式不匹配', () => {
  assert.strictEqual(matcher.matchesUrl('https://a.com', '   '), false);
});

test('matchRules 保持配置顺序并过滤未命中规则', () => {
  const rules = [
    { id: 'r1', urlPattern: 'https://a.com/*', templates: [] },
    { id: 'r2', urlPattern: 'https://b.com/*', templates: [] },
    { id: 'r3', urlPattern: 'https://a.com/docs/*', templates: [] }
  ];
  const hit = matcher.matchRules('https://a.com/docs/1', rules);
  assert.deepStrictEqual(hit.map((r) => r.id), ['r1', 'r3']);
});

test('collectTemplates 按规则顺序合并、按内容去重、按规则分组', () => {
  const rules = [
    {
      id: 'r1',
      urlPattern: 'https://a.com/*',
      templates: [
        { id: 't1', name: 'A', content: '相同内容' },
        { id: 't2', name: 'B', content: '独特B' }
      ]
    },
    {
      id: 'r2',
      urlPattern: 'https://a.com/*',
      templates: [
        { id: 't3', name: 'A2', content: '相同内容' }, // 重复，应被去掉
        { id: 't4', name: 'C', content: '独特C' }
      ]
    }
  ];
  const groups = matcher.collectTemplates(rules);
  assert.deepStrictEqual(groups.map((g) => g.ruleId), ['r1', 'r2']);
  assert.deepStrictEqual(groups[0].templates.map((t) => t.content), ['相同内容', '独特B']);
  assert.deepStrictEqual(groups[1].templates.map((t) => t.content), ['独特C']);
});

test('内容去重保留首次出现', () => {
  const groups = matcher.collectTemplates([
    { id: 'r1', urlPattern: 'x', templates: [{ id: 'first', name: 'F', content: 'dup' }] },
    { id: 'r2', urlPattern: 'x', templates: [{ id: 'second', name: 'S', content: 'dup' }] }
  ]);
  assert.strictEqual(groups.length, 1);
  assert.strictEqual(groups[0].templates[0].id, 'first');
});

test('空内容模板被跳过', () => {
  const groups = matcher.collectTemplates([
    { id: 'r1', urlPattern: 'x', templates: [{ id: 't', name: 'n', content: '   ' }] }
  ]);
  assert.deepStrictEqual(groups, []);
});

test('全部模板都被去重后该规则分组被丢弃', () => {
  const groups = matcher.collectTemplates([
    { id: 'r1', urlPattern: 'x', templates: [{ id: 'a', name: 'A', content: 'v' }] },
    { id: 'r2', urlPattern: 'x', templates: [{ id: 'b', name: 'B', content: 'v' }] }
  ]);
  assert.deepStrictEqual(groups.map((g) => g.ruleId), ['r1']);
});

test('resolveTemplates 端到端：命中 + 合并', () => {
  const rules = [
    { id: 'r1', urlPattern: 'https://a.com/*', templates: [{ id: 't1', name: 'N', content: 'C1' }] },
    { id: 'r2', urlPattern: 'https://b.com/*', templates: [{ id: 't2', name: 'N', content: 'C2' }] }
  ];
  const groups = matcher.resolveTemplates('https://a.com/page', rules);
  assert.strictEqual(groups.length, 1);
  assert.strictEqual(groups[0].ruleId, 'r1');
  assert.strictEqual(groups[0].templates[0].content, 'C1');
});

test('未命中任何规则返回空数组', () => {
  assert.deepStrictEqual(
    matcher.resolveTemplates('https://none.com/', [
      { id: 'r1', urlPattern: 'https://a.com/*', templates: [{ content: 'x' }] }
    ]),
    []
  );
});

test('matchesUrlPattern：以 | 分隔的多个 URL，任一命中即可', () => {
  const pat = 'https://a.com/*|https://b.com/docs/*';
  assert.ok(matcher.matchesUrlPattern('https://a.com/x', pat));
  assert.ok(matcher.matchesUrlPattern('https://b.com/docs/y', pat));
  assert.strictEqual(matcher.matchesUrlPattern('https://c.com/x', pat), false);
});

test('matchesUrlPattern：忽略分段两侧空白与空段', () => {
  const pat = '  https://a.com/*  |  | https://b.com/* ';
  assert.ok(matcher.matchesUrlPattern('https://a.com/x', pat));
  assert.ok(matcher.matchesUrlPattern('https://b.com/x', pat));
});

test('matchesUrlPattern：正则内部含 | 不会被拆开', () => {
  const pat = '/^https:\\/\\/(a|b)\\.com\\/.*/';
  assert.ok(matcher.matchesUrlPattern('https://a.com/x', pat));
  assert.ok(matcher.matchesUrlPattern('https://b.com/x', pat));
  assert.strictEqual(matcher.matchesUrlPattern('https://c.com/x', pat), false);
});

test('多 URL 规则经 resolveTemplates 命中并在分组带出别名', () => {
  const groups = matcher.resolveTemplates('https://b.com/x', [
    { id: 'r1', alias: 'AB 站点', urlPattern: 'https://a.com/*|https://b.com/*', templates: [{ content: 'c' }] }
  ]);
  assert.strictEqual(groups.length, 1);
  assert.strictEqual(groups[0].alias, 'AB 站点');
});

test('resolveGroups 命中但无模板的规则保留为空分组', () => {
  const groups = matcher.resolveGroups('https://a.com/page', [
    { id: 'r1', alias: 'A 站', urlPattern: 'https://a.com/*', templates: [] }
  ]);
  assert.strictEqual(groups.length, 1);
  assert.strictEqual(groups[0].ruleId, 'r1');
  assert.strictEqual(groups[0].alias, 'A 站');
  assert.deepStrictEqual(groups[0].templates, []);
});

test('resolveGroups 未命中任何规则返回空数组', () => {
  assert.deepStrictEqual(
    matcher.resolveGroups('https://none.com/', [
      { id: 'r1', urlPattern: 'https://a.com/*', templates: [] }
    ]),
    []
  );
});

test('resolveGroups 混合命中：有模板保留模板，无模板保留空分组且维持顺序', () => {
  const groups = matcher.resolveGroups('https://a.com/x', [
    { id: 'r1', urlPattern: 'https://a.com/*', templates: [{ id: 't1', name: 'N', content: 'C1' }] },
    { id: 'r2', urlPattern: 'https://a.com/*', templates: [] },
    { id: 'r3', urlPattern: 'https://b.com/*', templates: [{ id: 't2', name: 'N', content: 'C2' }] }
  ]);
  assert.deepStrictEqual(groups.map((g) => g.ruleId), ['r1', 'r2']);
  assert.deepStrictEqual(groups[0].templates.map((t) => t.content), ['C1']);
  assert.deepStrictEqual(groups[1].templates, []);
});
