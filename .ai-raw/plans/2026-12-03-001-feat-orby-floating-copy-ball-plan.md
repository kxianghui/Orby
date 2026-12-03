---
title: "feat: Orby 通用悬浮复制球 Chrome 扩展"
type: feat
status: active
date: 2026-12-03
origin: .ai-raw/brainstorms/2026-12-03-orby-floating-copy-ball-requirements.md
deepened: 2026-12-03
---

# Orby 通用悬浮复制球 Chrome 扩展 — 实现计划

## Summary

本计划实现一个 Manifest V3、原生 JS/CSS、无构建步骤的通用 Chrome 扩展：以「规则」（URL 通配符 + 模板列表）驱动，在命中页面注入一个可拖拽、记忆位置、按规则分组展示模板的悬浮球，点击即复制并给轻量反馈；配置页支持规则/模板增删改与 JSON 导入导出。技术路线选择"单个全站内容脚本、运行时自匹配、命中才建 DOM"，并用轻量页内轮询处理 SPA 路由变化，从而避免后台 Service Worker 与 `scripting`/`webNavigation` 权限。

---

## Problem Frame

用户在各类网站反复复制相同或相似的文本时，只能手动选中复制，费时且易错；现有剪贴板工具多为全局一套、无法按站点区分，而为每个站点单独写脚本又要重复搭建。需要一个通用、可配置、按页面提供不同文案并一键复制的轻量工具。完整动机与产品范围见需求文档（`.ai-raw/brainstorms/2026-12-03-orby-floating-copy-ball-requirements.md`）。

---

## Requirements

- R1. 配置以「规则」为管理单元；每条规则含 urlPattern（通配符 Glob）与 templates 列表，每条模板含 name + content（可选规则 name 用于分组标题）。
- R2. 配置页（options）支持规则新增/编辑/删除，及规则内模板增删改。
- R3. 配置持久化到 chrome.storage（本地）。
- R4. 提供配置的 JSON 导入/导出。
- R5. 页面加载时用当前 URL 与所有规则匹配；命中则注入悬浮球，未命中不注入任何 DOM。
- R6. urlPattern 仅支持通配符 Glob（不支持正则）。
- R7. 单页应用内 URL 变化时重新评估匹配，悬浮球按需出现/消失，无需整页刷新。
- R8. 同一页面只注入一个悬浮球；多规则命中时合并展示，不重复注入。
- R9. 悬浮球 position: fixed、z-index 足够高，不改原页面布局、不拦截页面交互。
- R10. 悬浮球可拖拽，位置存入 storage 并在刷新后保持。
- R11. 鼠标移入悬浮球展开面板，展示命中规则下的模板，按规则分组。
- R12. 多规则命中同一页面时，按规则配置顺序合并模板，按 content 去重，重复项保留首次出现（名称取首个命中）。
- R13. 面板 UI 与宿主页面样式相互隔离。
- R14. 点击某条模板，调用剪贴板复制其 content。
- R15. 复制成功给出轻量反馈（toast「已复制」）。
- R16. 使用 Manifest V3。
- R17. 申请权限：storage、clipboardWrite，以及注入所需的全站 host 权限（不申请 scripting/webNavigation/tabs）。
- R18. 悬浮球与面板用原生 JS/CSS 实现，不引入重型框架；代码结构清晰便于扩展。

**Origin actors:** A1（终端用户：维护规则与模板；通过悬浮球选择并复制文案）
**Origin flows:** F1（配置规则）、F2（在目标页面使用悬浮球复制）、F3（配置迁移）
**Origin acceptance examples:** AE1（covers R5,R8,R12）、AE2（covers R5）、AE3（covers R12）、AE4（covers R7）、AE5（covers R10）、AE6（covers R9）、AE7（covers R14,R15）

---

## Scope Boundaries

- 不做正则匹配，仅支持通配符 Glob。
- 不做全局模板功能（含不保留误导性的空占位开关）。
- 不做快捷键复制。
- 不做规则内自定义分组，也不做规则拖拽排序（规则按创建顺序排列）。
- 不做按站点可选授权，统一使用全站 host 权限。
- 不做云同步 / 多设备同步。
- 首版界面文案为中文，不做多语言 / 国际化。
- 不引入后台 Service Worker、打包器或前端框架（保持纯文件、直接加载即用）。

---

## Context & Research

### Relevant Code and Patterns

- 全新（greenfield）仓库，无既有代码或可复用模式；需从零建立目录与约定。

### Institutional Learnings

- 无 `.ai-wiki/` 学习条目可参考。

### External References

- Chrome 内容脚本与隔离世界：https://developer.chrome.com/docs/extensions/develop/concepts/content-scripts
- Chrome 存储与 `onChanged`：https://developer.chrome.com/docs/extensions/reference/api/storage
- Chrome 宿主权限与安装提示：https://developer.chrome.com/docs/extensions/develop/concepts/host-permissions
- MDN 剪贴板写入与 `execCommand` 兜底：https://developer.mozilla.org/en-US/docs/Web/API/Clipboard/writeText 、https://developer.mozilla.org/en-US/docs/Web/API/Document/execCommand
- Shadow DOM 与可构造样式表（adoptedStyleSheets）：https://developer.mozilla.org/en-US/docs/Web/API/ShadowRoot/adoptedStyleSheets
- `RegExp.escape()`（Baseline 2025）：https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/RegExp/escape

---

## Key Technical Decisions

- **注入方式采用"单全站内容脚本 + 运行时自匹配"**：manifest 以 `matches: ["<all_urls>"]` 声明一个内容脚本，脚本先读配置、把当前 URL 与规则匹配；命中才在 `document.documentElement` 上建 Shadow DOM 悬浮球，未命中立即返回、不碰 DOM。相比"后台 SW + `chrome.scripting` 按需注入"，此方案不需要 Service Worker，也不需要 `scripting`/`webNavigation`/`tabs` 权限，实现更简单、权限更少；代价是非匹配页仍会执行一小段仅做判断的代码（但不产生任何 DOM 改动）。（见 origin 中用户已确认的取舍）
- **匹配目标为规范化后的完整 URL（含 query、hash）**：用 `new URL(href).href` 规范化（小写化 host 等），再对完整串做 Glob 匹配。
- **Glob 转正则**：按 `*` 切分，字面量段用**本地 `escapeRegExp` 辅助函数**转义（不依赖原生 `RegExp.escape`，因 Node 22 与 Chrome <136 尚无此方法），`*` 还原为 `.*`，整体加 `^…$` 锚定。`*` 表示"任意字符（含 `/`）"，与用户直觉一致。
- **id 生成需上下文安全**：`crypto.randomUUID` 仅在安全上下文可用，而内容脚本在 http 页也会运行；故 id 生成封装为 `crypto.randomUUID?.() ?? 回退生成`（回退用 `crypto.getRandomValues` 或时间戳+随机），且规则/模板 id 优先在配置页（安全上下文）里生成。
- **样式隔离用 Shadow DOM(open) + 可构造样式表**：用低冲突自定义标签（如 `<orby-host>`）作为宿主的 shadow host 挂到 `document.documentElement`，`attachShadow({mode:'open'})`；CSS 通过 `new CSSStyleSheet().replaceSync()` 塞入 `adoptedStyleSheets`（经 CSSOM 注入，不受页面 `style-src` CSP 限制）；shadow 样式含 `:host{ all: initial; }` 并**显式设置 `display`**（`all: initial` 会把 display 重置为 `inline`），同时对宿主元素显式设定关键样式并 `pointer-events: none`、在悬浮球/面板上恢复 `pointer-events: auto`，以保证页面交互不受影响（R9/AE6）。注意：宿主元素仍在页面 light DOM 中，页面若有针对该标签/`*` 的强样式仍可能影响外壳，属残余风险。
- **剪贴板分级降级**：`window.isSecureContext` 且有 `navigator.clipboard` → 在点击处理器内 `writeText`；否则回退为临时 `<textarea>` + `execCommand('copy')`；两者都失败再显示可选中文本提示手动复制。
- **存储用 `chrome.storage.local`**（非 `sync`）：避免单项/总量配额与写入限速。配置存于固定键 `config`；`chrome.storage.onChanged` 监听时**只对 `config` 键变化**做出反应，忽略拖拽位置键 `ballPosition`，避免拖拽写入触发自身重载/重挂载形成循环。
- **悬浮球位置作用域为全局**（单一键 `ballPosition`）：在一处拖动后所有站点共用该位置；文档中说明此行为（如后续需要按站点记忆可扩展为 `ballPosition:<host>`）。
- **SPA 重新评估用"页内轻量轮询 + 事件监听"**：`setInterval` 比较 `location.href`（约 300–500ms）+ `popstate`/`hashchange` 监听，变化后重新匹配；不依赖 `webNavigation`。**明确预期**：隔离世界无法拦截页面的 `history.pushState/replaceState`，且这两者不触发 `popstate`，因此 **pushState 类路由变化只能由轮询捕获（≤ 约 500ms 延迟，极快连续跳转可能被短暂漏检）**；`popstate`/`hashchange` 只覆盖后退前进与 hash 变化。这满足 R7（无需整页刷新），但需在文档中写明延时特性，避免被误判为缺陷。
- **无构建步骤、单一命名空间共享**：`shared/` 逻辑写成经典脚本，挂到全局命名空间（如 `globalThis.Orby`），同时被内容脚本与配置页按序 `<script>` 引入；纯逻辑文件可通过 Node 内置 `node:test` 直接 `require` 执行并测试。
- **规则新增可选 `name` 字段**：作为分组标题显示，缺省时回退为 `urlPattern`，提升"按规则分组"的可读性。
- **仅注入顶层框架**：`all_frames: false`，并在脚本入口加 `window.top !== window.self` 守卫。

---

## Open Questions

### Resolved During Planning

- 动态注入机制：采用"全站内容脚本自匹配 + 页内 SPA 轮询"，省去 Service Worker 与 `scripting`/`webNavigation`。
- http 非安全上下文剪贴板：`execCommand` textarea 兜底 + 手动复制提示。
- SPA 监听方式：`location.href` 轮询 + `popstate`/`hashchange`。
- 面板样式隔离：Shadow DOM + adoptedStyleSheets。
- 默认位置/拖拽边界：右下角起始，视口内钳制，无吸附，位置持久化到 storage（全局单一键 `ballPosition`）。
- Glob 转义的实现：统一使用本地 `escapeRegExp` 辅助函数，不依赖原生 `RegExp.escape`（兼容 Node 22 / 旧版 Chrome）。
- 配置页入口：因不设背景 worker，**不加工具栏 action/popup**；配置页经 `chrome://extensions → 详细信息 → 扩展选项` 进入（README 说明）。

### Deferred to Implementation

- 轮询间隔与去抖的具体数值：实现时按手感在 300–500ms 区间调定。
- toast 的视觉样式、出现时长与位置。
- 图标的具体美术：先用占位图，后续替换。
- （后续可选）工具栏 action + 轻量 popup 以更快打开配置页。
- （后续可选）悬浮球位置改为按站点记忆（`ballPosition:<host>`）。

---

## Output Structure

```
orby/
├─ manifest.json
├─ icons/
│  ├─ icon16.png
│  ├─ icon48.png
│  └─ icon128.png
├─ src/
│  ├─ shared/
│  │  ├─ config.js          # schema/默认值/校验/导入导出序列化/存储读写
│  │  ├─ config.test.js
│  │  ├─ matcher.js         # Glob→正则、匹配、合并去重
│  │  └─ matcher.test.js
│  ├─ content/
│  │  ├─ content.js         # 内容脚本编排（自匹配、SPA、实时更新）
│  │  ├─ ball.js            # Shadow DOM 悬浮球 + 面板 + 拖拽
│  │  ├─ clipboard.js       # 复制与降级
│  │  ├─ clipboard.test.js
│  │  └─ styles.js          # 注入 CSS 字符串
│  └─ options/
│     ├─ options.html
│     ├─ options.js
│     └─ options.css
└─ README.md
```

`content_scripts.js` 载入顺序：`src/shared/config.js` → `src/shared/matcher.js` → `src/content/styles.js` → `src/content/clipboard.js` → `src/content/ball.js` → `src/content/content.js`。`options.html` 按序引入 `config.js`、`matcher.js` 后接 `options.js`。

---

## High-Level Technical Design

> *This illustrates the intended approach and is directional guidance for review, not implementation specification. The implementing agent should treat it as context, not code to reproduce.*

```mermaid
flowchart TD
  A[内容脚本加载（仅顶层框架）] --> B[读取 chrome.storage 配置]
  B --> C{规范化当前URL → 匹配全部规则}
  C -->|无命中或全空模板| D[确保无悬浮球、不改动页面 DOM]
  C -->|有命中| E[按规则顺序合并 + 按 content 去重]
  E --> F[挂载/更新 Shadow DOM 悬浮球（分组展示）]
  D --> G[监听 SPA URL 变化 & 配置变更]
  F --> G
  G --> C
  F --> H[点击模板 → 剪贴板分级复制 → toast]
```

数据模型（方向性）：

```
Config = { version, rules: Rule[] }
Rule   = { id, name?, urlPattern, templates: Template[] }
Template = { id, name, content }
```

---

## Implementation Units

### U1. 项目脚手架与 Manifest（MV3）

**Goal:** 建立 MV3 扩展骨架：目录结构、manifest、权限、内容脚本与配置页的注册，以及可占位的图标，使扩展可作为未打包扩展载入。

**Requirements:** R16, R17, R18

**Dependencies:** 无

**Files:**
- Create: `manifest.json`
- Create: `icons/icon16.png`, `icons/icon48.png`, `icons/icon128.png`（占位）
- Create: `src/content/content.js`（最小 stub，可空实现）
- Create: `src/options/options.html`、`src/options/options.js`、`src/options/options.css`（最小 stub）

**Approach:**
- `manifest_version: 3`；`permissions: ["storage","clipboardWrite"]`；`host_permissions: ["<all_urls>"]`；**不申请** `scripting`/`webNavigation`/`tabs`。
- `content_scripts`: `matches: ["<all_urls>"]`、`run_at: "document_idle"`、`all_frames: false`、`js` 数组按 Output Structure 的顺序排列。
- `options_ui`：指向 `src/options/options.html`，`open_in_tab: true`。
- 图标用占位 PNG（透明或简单形状），后续可替换。
- **不设 `action`/工具栏按钮，也不设后台 worker**（有意为之）；因此配置页只能经 `chrome://extensions` 进入。

**Execution note:** 无——此为纯配置/脚手架单元。

**Test scenarios:**
- Test expectation: none -- 无行为逻辑，仅装配 manifest 与 stub；通过"作为未打包扩展载入 Chrome 无错误"来验证。

**Verification:**
- `chrome://extensions` 开发者模式下"加载已解压的扩展程序"成功，无报错。
- 内容脚本 stub 在普通页面可被触发（如临时打印日志）。
- 配置页可经 `chrome://extensions → 详细信息 → 扩展选项` 打开（无工具栏图标，符合设计）。

---

### U2. 共享配置模型与存储

**Goal:** 定义配置 schema、默认值、校验与规范化、JSON 导入导出序列化，以及基于 `chrome.storage.local` 的读取/保存。纯逻辑与浏览器 API 解耦以便单测。

**Requirements:** R1, R3, R4

**Dependencies:** U1

**Files:**
- Create: `src/shared/config.js`
- Test: `src/shared/config.test.js`

**Approach:**
- schema：`{ version: 1, rules: [{ id, name?, urlPattern, templates: [{ id, name, content }] }] }`；id 生成封装为上下文安全函数 `genId()`：`crypto.randomUUID?.() ?? 回退`（回退用 `crypto.getRandomValues` 或时间戳+随机），避免 http 页无 `randomUUID` 时报错；配置整存于 `chrome.storage.local` 的键 `config`。
- 纯函数（可在 Node 测试，不触碰 `chrome`）：`normalizeConfig(obj)`（补默认值/补 id/裁剪空白）、`validateConfig(obj)`（校验结构：rules 为数组、urlPattern 为非空字符串、templates 为数组、模板 content 为非空字符串；不合法抛出带可读信息的错误）、`exportJSON(config)`、`importJSON(text)`（解析 + 校验）。
- **可测试性约束**：文件不要在顶层引用 `window`/`document`/`chrome`（`chrome.*` 只在 `loadConfig`/`saveConfig` 函数体内、并做 `typeof chrome !== 'undefined'` 守卫）；文件尾加 UMD 式导出（`if (typeof module !== 'undefined') module.exports = …`），使 Node `require` 后可直接测试，同时仍能在浏览器作为经典脚本挂到 `globalThis.Orby`。
- 薄 I/O 封装：`loadConfig()` / `saveConfig(config)` 使用键 `config` 调用 `chrome.storage.local`，内部复用上述纯函数；不做单测，手动验证。

**Test scenarios:**
- Happy path: `normalizeConfig` 对空对象返回默认 `{version:1, rules:[]}`。
- Happy path: `importJSON`/`exportJSON` 往返后规则与模板字段一致。
- Edge case: 缺失 `id` 的规则/模板在 `normalizeConfig` 后获得 id。
- Edge case: 模板 `name` 为空允许，`content` 为空则校验失败。
- Error path: `importJSON` 传入非法 JSON 抛出可读错误。
- Error path: `validateConfig` 对 `rules` 非数组、`urlPattern` 缺失、模板缺 `content` 抛出错误。
- Edge case: 临时删除 `globalThis.crypto.randomUUID` 后 `normalizeConfig` 仍能为规则/模板生成 id（覆盖 http 页无 `randomUUID` 的真实场景）。

**Verification:**
- `node --test src/shared/config.test.js` 全绿。
- 配置页与内容脚本能通过 `loadConfig`/`saveConfig` 正确读写。

---

### U3. URL 匹配与模板合并去重（纯逻辑）

**Goal:** 把用户 Glob 规则转成匹配器，对给定 URL 找出全部命中规则，按规则顺序合并模板、按 `content` 去重（保留首次名称），产出按规则分组的展示模型。

**Requirements:** R5, R6, R8, R12

**Dependencies:** U2

**Files:**
- Create: `src/shared/matcher.js`
- Test: `src/shared/matcher.test.js`

**Approach:**
- `escapeRegExp(s)`：本地实现，转义正则元字符（不依赖原生 `RegExp.escape`）。
- `globToRegExp(pattern)`：按 `*` 切分，各字面量段用本地 `escapeRegExp` 转义，`*` 处拼接 `.*`，整体 `^…$` 锚定（`*` 匹配任意字符，含 `/`）。
- 文件同样遵循可测试性约束（无顶层 `window/document/chrome`，带 UMD 尾导出）。
- `normalizeUrl(href)`：`new URL(href).href`（处理 host 大小写、默认端口、序列化差异）。
- `matchRules(url, rules)`：返回按配置顺序、命中 `globToRegExp(rule.urlPattern)` 的规则列表。
- `buildPanelModel(matchedRules)`：按顺序遍历，记录已出现内容的集合；模板 `content` 已存在则跳过；否则加入当前规则分组。产出 `{ groups: [{ ruleId, label(=name||urlPattern), templates }] }`，仅保留非空分组；无任何模板时返回空模型。

**Technical design:** *(方向性，非实现规范)*

```
for rule in matchedRules (in order):
  for tpl in rule.templates:
    if tpl.content in seen: continue
    seen.add(tpl.content)
    groups[currentRule].push({ name: tpl.name, content: tpl.content })
drop empty groups
```

**Test scenarios:**
- Happy path: `https://example.com/*` 命中 `https://example.com/a/b`，不命中 `https://other.com/`（Covers AE2 的非命中侧）。
- Happy path: `*://*.example.com/*` 命中 `https://a.example.com/x`。
- Edge case: 字面量中的正则元字符（如 `a.b`）按字面匹配，不当作任意字符。
- Edge case: query/hash 参与匹配——`https://example.com/p?x=1` 被 `https://example.com/p*` 命中，但不被 `https://example.com/p` 命中。
- Happy path（去重）: 规则 A、B 都含 content `"hello"` → 结果只出现一次且归入先命中的规则组（Covers AE3）。
- Edge case（顺序）: 规则 [A:B]、[B:y] → 两组按 A、B 顺序输出。
- Edge case（全空）: 命中规则均无模板 → `buildPanelModel` 返回空模型（调用方据此不注入）。
- Happy path（分组标签）: 规则有 `name` 用 `name`，无则回退 `urlPattern`（Covers AE1 的分组可辨识）。

**Verification:**
- `node --test src/shared/matcher.test.js` 全绿；匹配/去重/分组行为符合 AE1、AE2、AE3。

---

### U4. 悬浮球 UI（Shadow DOM、拖拽记忆、面板、复制、Toast）

**Goal:** 实现悬浮球与展开面板的渲染（按规则分组展示模板），支持拖拽并记忆位置、悬停展开、点击复制（含降级）并显示 toast；实现样式隔离。以"挂载/更新/销毁"的模块接口暴露给编排层。

**Requirements:** R9, R10, R11, R12（渲染端）, R13, R14, R15

**Dependencies:** U3（消费面板模型结构）

**Files:**
- Create: `src/content/ball.js`
- Create: `src/content/clipboard.js`
- Create: `src/content/styles.js`
- Test: `src/content/clipboard.test.js`

**Approach:**
- 宿主：用低冲突自定义标签 `document.createElement('orby-host')` 作 shadow host，`document.documentElement.appendChild(host)`；对宿主显式设置 `position: fixed`、最大 `z-index`、`pointer-events: none`，避免被页面 `div{}`/`*{}` 等规则误伤或挡住页面；`const shadow = host.attachShadow({mode:'open'})`。
- 样式：`styles.js` 导出 CSS 字符串；`new CSSStyleSheet().replaceSync(css)` 后加入 `shadow.adoptedStyleSheets`；含 `:host{ all: initial; display: block; }` 重置（并显式设 `display`，因 `all: initial` 会还原为 `inline`）；悬浮球/面板元素上设 `pointer-events: auto` 确保其自身可交互。
- 悬浮球：`position: fixed`、`z-index: 2147483647`、默认右下角；用 Pointer 事件实现拖拽，移动时把坐标钳制在视口内，`pointerup` 时把位置写入 `chrome.storage.local` 的全局键 `ballPosition`（所有站点共用），初始化时读取恢复。
- 面板：`mouseenter` 展开、移出收起；按 `buildPanelModel` 的 `groups` 渲染分组标题（`label`）与模板项（显示 `name` 及内容预览）；点击某项调用复制。
- 复制：`clipboard.js` 暴露 `copyText(text)`，决策逻辑抽成纯函数 `chooseCopyStrategy({ isSecureContext, hasClipboard })`（参数化，便于单测，不读全局）；实际执行按"异步 clipboard API → `execCommand` 兜底 → 手动提示"降级。`execCommand` 路径须在点击处理器内、把只读 `<textarea>` 临时挂到 `documentElement`（非 `display:none`）、`focus`+`select`+`setSelectionRange`，复制后立即移除；成功/失败回调驱动 toast「已复制」/错误提示。
- 暴露 `mount(model)`（首次创建或更新模型）、`unmount()`（移除宿主、清理状态）接口。

**Execution note:** 复制降级的纯决策可抽成小函数先写测试；其余 DOM/拖拽以手动验证为准。

**Test scenarios:**
- Happy path（clipboard 决策）: `chooseCopyStrategy({isSecureContext:true, hasClipboard:true})` → 返回异步 clipboard 策略。
- Edge case（clipboard 决策）: `chooseCopyStrategy({isSecureContext:false, hasClipboard:true})` → 返回 `execCommand` 兜底策略。
- Edge case（clipboard 决策）: `chooseCopyStrategy({isSecureContext:true, hasClipboard:false})` → 返回兜底策略。
- 手动验证（浏览器）: 悬浮球固定于右下角、悬停展开、分组标题正确显示（`name` 或 `urlPattern`）；点击模板成功复制并出现「已复制」（Covers AE7）；拖到左下角刷新后仍在左下角，且换成另一站点仍为该位置（全局位置语义）（Covers AE5）；页面强样式（如 `*{}`/`div{}`）不影响悬浮球与面板、面板不污染页面（Covers R13）；点击/滚动悬浮球周围页面交互不受影响（靠宿主 `pointer-events:none`，Covers AE6）。

**Verification:**
- `node --test src/content/clipboard.test.js` 全绿。
- 手动清单逐项通过。

---

### U5. 内容脚本编排（自匹配、SPA、实时更新、生命周期）

**Goal:** 组合配置、匹配与 UI：读配置、自匹配当前 URL，命中则挂载/更新悬浮球、未命中（或全空模板）则确保无悬浮球且不改 DOM；处理 SPA 路由变化与配置变更的实时刷新；顶层框架守卫；防重复注入。

**Requirements:** R5, R7, R8, R13（宿主挂载位置）

**Dependencies:** U2, U3, U4

**Files:**
- Create: `src/content/content.js`

**Approach:**
- 入口守卫：`if (window.top !== window.self) return;`。
- `evaluate(href)`：`loadConfig()` → `matchRules(normalizeUrl(href), rules)` → `buildPanelModel(...)`；模型非空则 `ball.mount(model)`，为空则 `ball.unmount()`。
- 首次加载执行一次 `evaluate(location.href)`。
- SPA：`setInterval`（约 300–500ms）比较 `location.href` 与上次值，变化则 `evaluate`；同时监听 `popstate`、`hashchange` 立即 `evaluate`；做简单去抖。
- 实时更新：监听 `chrome.storage.onChanged`，**仅当 `changes.config` 存在时**才重新 `loadConfig` 并 `evaluate(location.href)`；显式忽略 `ballPosition` 等其它键，避免拖拽写入位置时触发自身重载/重挂载形成循环或打断拖拽。
- 更新而非重建：模型变化时 `ball.mount` 应原地更新面板内容（保留当前拖拽位置、展开/收起状态），不要销毁重建宿主。
- 幂等：用模块级标记/检测已存在宿主，避免重复注入。

**Execution note:** 无——以浏览器手动端到端验证为主。

**Test scenarios:**
- 手动验证（浏览器）:
  - 非命中页：无悬浮球，DOM 无新增节点（Covers AE2）。
  - 命中多规则页：仅一个悬浮球，按规则分组合并展示（Covers AE1）。
  - SPA：客户端路由使 URL 由命中变非命中 → 悬浮球消失；反向 → 重新出现（Covers AE4）。
  - 打开配置页修改规则后，已打开页面无需刷新即更新。
  - 拖拽悬浮球（写入 `ballPosition`）不应触发面板重载或打断拖拽（`onChanged` 仅响应 `config` 键）。
  - 命中但所有模板为空 → 不注入悬浮球。
  - 注入到 iframe 的情况：顶层框架守卫确保不在子框架内出现重复球。
  - SPA 经 `pushState` 跳转的检测存在 ≤ 约 500ms 轮询延迟（符合设计预期，非缺陷）。

**Verification:**
- 手动清单逐项通过；`chrome://extensions` 无内容脚本运行时报错。

---

### U6. 配置页（规则/模板 CRUD、匹配测试、导入导出）

**Goal:** 以「规则」为单元管理配置：规则与模板的增删改、urlPattern 输入校验、可选的"示例 URL 测试匹配"、JSON 导入导出，并通过 `config.js` 持久化。

**Requirements:** R1, R2, R3, R4

**Dependencies:** U2, U3（匹配预览）

**Files:**
- Create: `src/options/options.html`
- Create: `src/options/options.js`
- Create: `src/options/options.css`

**Approach:**
- 界面：规则卡片列表（新建顺序即合并顺序）；每张卡片含 `urlPattern` 输入、可选 `name` 输入、模板子列表（`name` + `content` 文本域，可增删）；规则可新增/删除。
- 保存时校验（非空 `urlPattern`、模板 `content` 非空），错误就近内联提示；保存经 `config.js` 写入 `chrome.storage.local`。
- "示例 URL 测试"：输入一个 URL，用 `matcher` 展示是否命中及将展示哪些模板/分组，帮助用户验证 Glob 写法。
- 导入/导出：导出将当前配置下载为 JSON 文件；导入经文件选择读入、校验通过后整体替换配置；非法文件报错且不改动现有配置。

**Execution note:** 无——以浏览器手动验证为主。

**Test scenarios:**
- 手动验证（浏览器）:
  - 新增规则 + 模板 → 关闭重开配置页后仍在（Covers R3）。
  - 编辑/删除规则与模板 → 持久化正确。
  - 空 `urlPattern` 保存 → 被拦截并提示（Covers R2 校验侧）。
  - 示例 URL 测试：命中显示分组与模板，非命中显示"无匹配"（辅助验证 R6 Glob 语义）。
  - 导出得到当前配置 JSON；导入合法文件后配置被替换；导入非法文件报错且原配置不变（Covers R4）。

**Verification:**
- 手动清单逐项通过；配置变更能在已打开的内容页实时生效（与 U5 联动）。

---

## System-Wide Impact

- **Interaction graph:** 内容脚本在每个页面（顶层框架）运行并自匹配；`chrome.storage.onChanged` 同时被内容脚本与配置页监听以联动刷新；每标签页一个 `setInterval` 轮询（页面卸载自动清理）。
- **Error propagation:** 配置读取失败 → 记录日志并降级为不注入；复制失败 → 走兜底或提示，绝不阻断页面；注入异常以 `try/catch` 包裹，避免影响宿主页面。
- **State lifecycle risks:** 重复注入（用已存在宿主检测/模块标记规避）；拖拽位置需在 `pointerup` 时写入存储以免频繁写；SPA 反复评估需去抖。
- **API surface parity:** 配置 schema 在内容脚本、配置页、导入导出三处共用同一 `config.js`，避免不一致。
- **Integration coverage:** 单元测试无法覆盖"脚本在真实页面注入、SPA 路由切换、http 页复制降级"等跨层行为，需在浏览器（含一个 SPA 站点、一个 http 页面）手动端到端验证。
- **Unchanged invariants:** 非命中页面不新增任何 DOM；不申请 `scripting`/`webNavigation`/`tabs` 权限；不引入后台 Service Worker。

---

## Risks & Dependencies

| Risk | Mitigation |
|------|------------|
| 全站 `host_permissions` 触发"读取和更改所有网站数据"安装警告 | 产品确需全站匹配，接受该警告；在 README 明确说明权限用途。 |
| http 非安全上下文下 `navigator.clipboard` 不可用 | `isSecureContext` 判定 + `execCommand` textarea 兜底 + 手动复制提示。 |
| 页面 `html` 被 `transform/filter` 建立包含块，使 `position: fixed` 失效 | 宿主挂 `document.documentElement` + 最高 `z-index`，接受残余风险。 |
| SPA 极快连续跳转可能被轮询短暂漏检 | 轮询 + `popstate`/`hashchange` 叠加，下一次 tick 自动校正。 |
| 严格 CSP 页面阻断内联样式 | 使用 `adoptedStyleSheets`（经 CSSOM，不受 `style-src` 限制）；必要时附 `<style>` 兜底。 |
| 配置体积增大触及存储配额 | 使用 `chrome.storage.local`（非 `sync`）。 |
| `RegExp.escape` 在旧版 Chrome/Node 22 缺失 | 不使用原生方法，统一本地 `escapeRegExp`。 |
| http 页无 `crypto.randomUUID` 导致生成 id 报错 | id 生成上下文安全（`randomUUID?.() ?? 回退`），并加"删除 randomUUID"单测覆盖。 |
| 受限页面（`chrome://`、商店、PDF、`file://` 未授权等）内容脚本不运行 | 属预期；README 说明这些页面无法生效，避免误判为匹配失效。 |
| 宿主虽用 Shadow DOM，但壳元素仍在 light DOM 可能被页面强样式影响 | 用低冲突自定义标签 + 宿主显式样式 + `pointer-events:none`；残余风险接受并记录。 |

---

## Documentation / Operational Notes

- 编写 `README.md`：安装（开发者模式"加载已解压的扩展程序"）、配置页入口（`chrome://extensions → 详细信息 → 扩展选项`，无工具栏图标）、基本用法、Glob 写法与匹配语义（匹配规范化后的完整 URL，含 query/hash）、权限说明、JSON 导入导出、悬浮球位置为全局记忆、SPA `pushState` 检测存在 ≤ 约 500ms 轮询延迟、受限页面（`chrome://`/商店/PDF/未授权 `file://` 等）无法生效。
- 无服务端、无遥测、无网络请求；所有数据仅存本地 `chrome.storage.local`。

---

## Sources & References

- **Origin document:** [.ai-raw/brainstorms/2026-12-03-orby-floating-copy-ball-requirements.md](.ai-raw/brainstorms/2026-12-03-orby-floating-copy-ball-requirements.md)
- Chrome content scripts: https://developer.chrome.com/docs/extensions/develop/concepts/content-scripts
- Chrome storage: https://developer.chrome.com/docs/extensions/reference/api/storage
- Chrome host permissions: https://developer.chrome.com/docs/extensions/develop/concepts/host-permissions
- MDN Clipboard.writeText: https://developer.mozilla.org/en-US/docs/Web/API/Clipboard/writeText
- MDN Document.execCommand: https://developer.mozilla.org/en-US/docs/Web/API/Document/execCommand
- MDN adoptedStyleSheets: https://developer.mozilla.org/en-US/docs/Web/API/ShadowRoot/adoptedStyleSheets
- MDN RegExp.escape: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/RegExp/escape
