// clipboard.test.js — U4 复制降级逻辑测试（node --test 运行）
'use strict';

const test = require('node:test');
const assert = require('node:assert');
const clipboard = require('./clipboard.js');

function makeDoc(execResult) {
  const calls = [];
  const body = {
    appendChild(el) {
      el.parentNode = body;
    },
    removeChild(el) {
      el.parentNode = null;
    }
  };
  return {
    calls,
    createElement() {
      return {
        value: '',
        style: {},
        parentNode: null,
        setAttribute() {},
        focus() {},
        select() {
          calls.push('select');
        },
        setSelectionRange() {}
      };
    },
    body,
    documentElement: {},
    execCommand(cmd) {
      calls.push(cmd);
      return execResult;
    }
  };
}

test('安全上下文下使用异步剪贴板接口', async () => {
  const written = [];
  const nav = {
    clipboard: {
      writeText(t) {
        written.push(t);
        return Promise.resolve();
      }
    }
  };
  const res = await clipboard.copyText('hello', {
    navigator: nav,
    document: makeDoc(true),
    isSecureContext: true
  });
  assert.deepStrictEqual(res, { ok: true, method: 'clipboard' });
  assert.deepStrictEqual(written, ['hello']);
});

test('异步接口失败时降级到 execCommand', async () => {
  const nav = {
    clipboard: {
      writeText() {
        return Promise.reject(new Error('denied'));
      }
    }
  };
  const doc = makeDoc(true);
  const res = await clipboard.copyText('x', {
    navigator: nav,
    document: doc,
    isSecureContext: true
  });
  assert.deepStrictEqual(res, { ok: true, method: 'execCommand' });
  assert.ok(doc.calls.includes('copy'));
});

test('非安全上下文跳过异步接口，直接 execCommand', async () => {
  const nav = {
    clipboard: {
      writeText() {
        throw new Error('不应被调用');
      }
    }
  };
  const res = await clipboard.copyText('x', {
    navigator: nav,
    document: makeDoc(true),
    isSecureContext: false
  });
  assert.deepStrictEqual(res, { ok: true, method: 'execCommand' });
});

test('execCommand 返回 false 时标记失败', async () => {
  const res = await clipboard.copyText('x', {
    navigator: null,
    document: makeDoc(false),
    isSecureContext: false
  });
  assert.deepStrictEqual(res, { ok: false, method: 'failed' });
});

test('没有 document 时直接失败', async () => {
  const res = await clipboard.copyText('x', {
    navigator: null,
    document: null,
    isSecureContext: false
  });
  assert.deepStrictEqual(res, { ok: false, method: 'failed' });
});

test('非字符串输入被安全转换为字符串', async () => {
  const written = [];
  const nav = { clipboard: { writeText(t) { written.push(t); return Promise.resolve(); } } };
  await clipboard.copyText(123, { navigator: nav, document: makeDoc(true), isSecureContext: true });
  assert.deepStrictEqual(written, ['123']);
});
