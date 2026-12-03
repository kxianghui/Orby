---
date: 2026-12-03
topic: orby-floating-copy-ball
---

# Orby — 通用悬浮复制球 Chrome 扩展

## Summary

一个通用框架型的 Chrome 悬浮复制球扩展：用户以「规则」定义页面（URL 通配符）与文案模板的对应关系，任意命中页面注入一个可拖拽、记忆位置、按规则分组展示模板的悬浮球，点击即复制并给轻量反馈。首版交付完整核心功能，并附带 JSON 配置导入/导出。

---

## Problem Frame

用户在各类网站中反复复制相同或相似的文本（回复模板、常用话术、商品描述、固定配置等），每次都要手动选中复制，费时且易出错。现有剪贴板工具大多只有「全局一套」文案，无法按站点区分；而为每个站点单独写油猴脚本或专用扩展，又需要重复搭建。缺少一个通用、可配置、按页面提供不同文案并一键复制的轻量工具。

---

## Actors

- A1. 终端用户：在配置页维护规则与模板；在日常浏览中通过悬浮球选择并复制模板。

---

## Key Flows

- F1. 配置规则
  - **Trigger:** 用户打开扩展配置页（options）。
  - **Actors:** A1
  - **Steps:** 新增一条规则 → 填写 urlPattern（Glob）→ 在该规则下增删改模板（name + content）→ 保存，持久化到 chrome.storage。
  - **Outcome:** 规则与模板写入存储，之后在匹配页面生效。
  - **Covered by:** R1, R2, R3

- F2. 在目标页面使用悬浮球复制
  - **Trigger:** 用户打开一个 URL 命中某规则的页面。
  - **Actors:** A1
  - **Steps:** 页面加载并按 URL 匹配规则 → 命中则注入悬浮球 → 鼠标移入展开面板，按规则分组展示模板 → 点击某条模板 → 内容写入剪贴板并弹出「已复制」toast。
  - **Outcome:** 用户无需选中文本即完成复制。
  - **Covered by:** R5, R8, R9, R11, R12, R14, R15

- F3. 配置迁移
  - **Trigger:** 用户需要备份、迁移或分享配置。
  - **Actors:** A1
  - **Steps:** 配置页导出 JSON → 在另一环境导入 JSON → 规则与模板恢复。
  - **Outcome:** 配置可跨环境迁移。
  - **Covered by:** R4

---

## Requirements

数据集中在描述页面匹配：URL 命中全部规则后合并、去重、按规则分组展示。

```
规则(Rule) ── urlPattern(Glob) ── templates[ {name, content} ... ]
页面 URL ──匹配全部规则──▶ 命中规则集合 ──按配置顺序合并 + 按 content 去重──▶ 悬浮球面板(按规则分组)
```

**规则与配置**
- R1. 配置以「规则」为管理单元（不是分离的匹配列表 + 模板列表）；每条规则含 urlPattern（通配符 Glob）和 templates 列表，每条模板含 name + content。
- R2. 配置页（options）支持规则的新增、编辑、删除，以及在规则内对模板进行增删改。
- R3. 配置持久化到 chrome.storage（本地）。
- R4. 提供配置的 JSON 导入 / 导出。

**页面匹配与注入**
- R5. 页面加载时用当前 URL 与所有规则匹配；命中则注入悬浮球，未命中不注入任何 DOM。
- R6. urlPattern 仅支持通配符 Glob 语法（不支持正则）。
- R7. 单页应用（SPA）内 URL 变化时重新评估匹配，悬浮球按需出现 / 消失，无需整页刷新。
- R8. 同一页面只注入一个悬浮球；多规则命中时合并展示，不重复注入。

**悬浮球与面板**
- R9. 悬浮球使用 position: fixed、z-index 足够高，不改变原页面布局，不拦截页面正常交互。
- R10. 悬浮球可拖拽，位置存入 storage 并在刷新后保持。
- R11. 鼠标移入悬浮球时展开面板，展示命中规则下的模板，按规则分组。
- R12. 多条规则命中同一页面时，按规则配置顺序合并模板，按 content 去重，重复项保留首次出现的那条（名称取首个命中）。
- R13. 面板 UI 与宿主页面样式相互隔离（页面样式不影响面板，面板样式不污染页面）。

**复制与反馈**
- R14. 点击某条模板，调用 navigator.clipboard.writeText(content) 复制其内容。
- R15. 复制成功给出轻量反馈（toast「已复制」）。

**技术约束**
- R16. 使用 Manifest V3。
- R17. 申请权限：storage、clipboardWrite、scripting，以及注入所需的全站 host 权限。
- R18. 悬浮球与面板用原生 JS/CSS 实现，不引入重型框架；代码结构清晰，便于后续扩展。

---

## Acceptance Examples

- AE1. **Covers R5, R8, R12.** Given 当前 URL 同时命中规则 A 与规则 B，when 页面加载，then 只注入一个悬浮球，面板内合并 A、B 两组模板且各组仍可区分。
- AE2. **Covers R5.** Given 当前 URL 不命中任何规则，when 页面加载，then 页面 DOM 中不出现悬浮球或任何相关节点。
- AE3. **Covers R12.** Given 规则 A 与规则 B 都含 content 为 "hello" 的模板，when 面板展示，then "hello" 只出现一次，且采用按配置顺序先命中的规则中的名称。
- AE4. **Covers R7.** Given 用户在单页应用内跳转使 URL 由命中变为不命中，when 路由切换完成，then 悬浮球消失；反向跳转时重新出现。
- AE5. **Covers R10.** Given 用户将悬浮球拖到左下角，when 刷新页面，then 悬浮球仍出现在左下角。
- AE6. **Covers R9.** Given 悬浮球已注入，when 用户正常点击/滚动其周围页面区域，then 页面原有交互不受影响。
- AE7. **Covers R14, R15.** Given 面板已展开，when 点击某条模板，then 该模板 content 进入剪贴板且出现「已复制」toast。

---

## Success Criteria

- 用户在目标页面无需选中文本，即可通过悬浮球一键复制该页面配置的文案。
- 在非目标页面，扩展对页面无任何可见影响（不注入节点、不改变样式与交互）。
- 多规则命中同一页面时，展示结果按配置顺序可预期、重复文案不重复出现。
- 配置可通过 JSON 导入/导出完成迁移。
- 下游实现（ce-plan）无需再发明产品行为：匹配语义、去重策略、分组方式、拖拽与位置记忆、SPA 行为、权限模型均已确定。

---

## Scope Boundaries

- 不做正则匹配，仅支持通配符 Glob。
- 不做全局模板功能（不实现跨规则共享模板，也不保留会误导的空占位开关）。
- 不做快捷键复制。
- 不做规则内自定义分组，也不做规则拖拽排序。
- 不做按站点可选授权，首版统一使用全站 host 权限。
- 不做云同步 / 多设备同步。
- 首版界面文案为中文，不做多语言 / 国际化。

---

## Key Decisions

- 规则为单一配置单元（而非分离的匹配列表与模板列表）：页面与模板的对应关系天然内聚，降低配置心智负担。
- 通配符 Glob 而非正则：易用性优先，覆盖绝大多数场景。
- 按配置顺序合并、按 content 去重（保留首次）：结果可预期，避免同一段文案重复出现。
- 面板按规则分组：多规则命中时来源清晰，优于合并标注或纯平铺。
- 可拖拽 + 记忆位置：避免悬浮球遮挡页面关键元素。
- 首版纳入 JSON 导入/导出：配置类工具的低成本高价值能力，便于备份与迁移。
- 采用运行时动态注入而非静态 content_scripts 匹配：规则在运行时可变，manifest 内静态 matches 无法反映用户配置；代价是需申请全站 host 权限。
- SPA 路由变化后重新评估匹配：保证在现代站点上的体验连续，不断裂。

---

## Dependencies / Assumptions

- 规则从 chrome.storage 运行时读取，因此不能依赖 manifest 内的静态 content_scripts.matches，需采用运行时动态注入（具体机制见 Outstanding Questions）。
- navigator.clipboard.writeText 需安全上下文（https 或 localhost）；在 http 页面可能不可用，需要降级或提示方案（见 Outstanding Questions）。
- 若命中的规则均无任何模板，则视为无可展示内容，不注入悬浮球。
- 悬浮球默认位置、拖拽是否贴边吸附等交互细节属实现层，不在本文档固定。

---

## Outstanding Questions

### Resolve Before Planning

- （无）

### Deferred to Planning

- [Technical] 动态注入的具体机制：webNavigation / tabs 事件 + chrome.scripting.executeScript，或全站常驻 content script 自行匹配——需在计划中权衡权限、性能与 SPA 兼容。
- [Technical] 非安全上下文（http）下 clipboard 的降级方案（如回退 execCommand 或给出不可用提示）。
- [Technical] SPA 路由变化的监听方式（history API hook / popstate / MutationObserver 等）。
- [Technical] 面板与宿主页面的样式隔离实现方式（Shadow DOM vs iframe）。
- [Technical] 悬浮球默认位置与拖拽边界 / 吸附策略的具体交互参数。
