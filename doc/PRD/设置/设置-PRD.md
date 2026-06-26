# Product Requirements Document: 设置页面重构 — 左侧 Tab 布局 & 自定义模型整合

**Author**: Product (BaizeClaw)
**Date**: 2026-06-23
**Status**: Draft
**Stakeholders**: Product, Design, Frontend, QA

---

## 1. Executive Summary

将 BaizeClaw 设置页面从单页长滚动布局重构为左侧 tab + 右侧内容的双栏布局, 与 EasyClaw 参考图视觉一致。本次重构把分散在设置页(`/settings`, 5 个 section)与原 `/models` 路由(2 个 section)的**共 7 个同级 section**整合为设置页的 6 个左侧 tab(开发者 section 合并到网关 tab)。本次为纯结构重组, 不引入任何新功能或新设置项。

设置页左侧 6 个 tab: 通用 / 自定义模型 / 网关 / Token 用量 / 更新 / 关于。

---

## 2. Background & Context

### 2.1 当前现状

设置页采用单页长滚动布局, 由 H2 标题 + `space-y-12` 间距纵向串联若干 section。**所有 section 形态一致、逻辑同级**, 共有 7 个:

**设置页 (`/settings`) 内的 5 个 section:**
1. **通用** — 主题 / 语言 / 开机自启动
2. **网关** — 状态 / 端口 / 重启 / 日志 / 网关自动启动
3. **开发者** — Dev Mode 解锁后的高级项(代理 / CLI / Doctor / 埋点查看器)
4. **更新** — `<UpdateSettings />` + 自动检查更新开关
5. **关于** — 应用名 / 版本 / 文档 / GitHub / FAQ 链接

**因历史路由设计, 另有 2 个形态完全一致的 section 当前挂在独立的 `/models` 路由下:**

> **注意**: 需求层面**没有"模型页"这个概念**。这 2 个 section 与上述 5 个 section 是**同级**的, 只是历史上为了 URL 隔离而被放在 `/models` 路由。本次重构把它们从 `/models` 拿回来, 与其他 5 个 section 一起参与 tab 化。

6. **AI 模型提供商** (`<ProvidersSettings />`) — AI 提供商账号与模型配置
7. **最近 Token 消耗** — Token 用量历史图表与分页列表

这 7 个 section 形态完全一致(H2 标题 + `space-y-12` 间距), 一同构成本次重构的全部内容。`/models` 仅是历史 URL 容器, 重构后通过重定向指向 `/settings/models`。

### 2.2 问题与动机

- **设置项过多**: 单页滚动布局, 用户需要长距离滚动才能到达"网关"或"关于"; 信息架构扁平, 不易扩展。
- **与其他产品风格不一致**: EasyClaw 系列其他产品(如参考图)采用"左侧 tab + 右侧内容"模式, BaizeClaw 设置页与之不统一。
- **section 位置割裂(仅历史 URL 容器问题)**: 7 个同级 section 中有 2 个(AI 模型提供商、最近 Token 消耗)历史上被隔离在 `/models` 路由下, 形成"半独立页面"印象。本次重构把这 2 个 section 收回到设置页, 与其他 5 个 section 平等地成为左侧 tab, 消除这种割裂。
- **设计稿输入**: 产品提供 EasyClaw 参考图作为视觉基线。

### 2.3 设计输入

- 参考图: EasyClaw 设置页布局 (左侧 tab 列表 + 右侧内容; 默认 tab "快捷设置", 含 开机自启动/技能自动更新/专家自动更新/防休眠/语言/邀请码)。
- 设计决策: 本次仅采用参考图的**视觉模式**, 不引入参考图中尚未存在的新功能项(已在 brainstorming 中与产品对齐)。

---

## 3. Objectives & Success Metrics

### Goals (本次必须达成)

1. 设置页采用左侧 tab + 右侧内容的双栏布局, 与 EasyClaw 参考图视觉一致。
2. 设置页左侧呈现 **6 个 tab**: 通用 / 自定义模型 / 网关 / Token 用量 / 更新 / 关于。
3. 当前选中的 tab 反映在 URL 中, 支持深链与浏览器后退。
4. 7 个同级 section 全部转化为左侧 tab:
   - 通用(section 1)→ "通用" tab (`/settings/general`)
   - 网关 + 开发者(section 2+3 合并)→ "网关" tab (`/settings/gateway`)
   - 更新(section 4)→ "更新" tab (`/settings/update`)
   - 关于(section 5)→ "关于" tab (`/settings/about`)
   - AI 模型提供商(section 6)→ "自定义模型" tab (`/settings/models`)
   - 最近 Token 消耗(section 7)→ "Token 用量" tab (`/settings/token-usage`)
5. `/models` 路由(历史 URL 容器, 承载过 section 6 和 7)直接访问时自动重定向到 `/settings/models`(指向"自定义模型" tab)。开发者 section 作为条件渲染挂在"网关" tab 内(沿用现有 `devModeUnlocked` 逻辑)。
6. 现有所有设置行为(主题切换、语言切换、启动项、网关操作、自动更新、关于信息)零回归。
7. i18n 全量覆盖新增 tab 文案 (en / zh / ja / ru)。

### Non-Goals (本次明确不做)

1. **不引入新设置项**: 参考图"快捷设置"面板中的 技能自动更新 / 专家自动更新 / 防休眠 / 邀请码 不在本次范围。
2. **不动设计 token**: 颜色、间距、字体沿用 `src/styles/globals.css` 中既有定义; 不新增 CSS 变量。
3. **不动后端**: hostApi 调用、settings store 字段、持久化格式全部保持不变。
4. **侧边栏仅隐藏 /models 入口**: 其他导航项不动。
5. **不在本次新增独立"开发者" tab**: Dev Mode 解锁后的高级项(代理 / CLI / Doctor / 埋点查看器)随网关 tab 一同保留(它们都是网关相关能力)。

### Success Metrics

| 指标 | 当前基线 | 目标 | 测量方式 |
|---|---|---|---|
| 设置页加载到首屏可见 | TBD (基线测量) | ≤ 200 ms | Playwright E2E 计时 |
| Tab 切换响应 | 单页滚动 N/A | ≤ 100 ms | Playwright E2E 计时 |
| 现有 E2E 用例通过率 | 100% | 100% (零回归) | `pnpm run test:e2e` |
| i18n 覆盖 | 4 语言 | 4 语言全部含新 key | `pnpm harness validate` |
| `/models` 直链访问可到达等价 section | N/A (历史 URL 容器) | 100% (重定向后等价) | Playwright E2E |
| 用户找设置项的点击深度 | ≤ 2 屏滚动 | ≤ 1 次点击 + 1 屏内可见 | 人工走查 |

---

## 4. Target Users & Segments

设置页及其全部 6 个 tab **面向所有 BaizeClaw 用户使用**, 不区分用户类型或版本。本节仅按**使用场景**列出受影响的人群(场景而非用户分层):

| 使用场景 | 影响 | 当前 workaround |
|---|---|---|
| **日常使用基础设置的用户** (主题 / 语言 / 开机自启动) | 设置入口行为变化: 进入设置默认在"通用" tab, 主题/语言/启动项/Dev Mode toggle 一目了然 | 无 |
| **调整 AI 模型配置的用户** (Provider / API key / 模型选择) | 模型配置入口从侧边栏移入设置内"自定义模型" tab, 多 1 次点击 | 之前从侧边栏直接进入 `/models` |
| **关注 token 消耗的用户** (用量统计与历史) | Token 消耗作为独立 "Token 用量" tab 提供, 可通过 `/settings/token-usage` 直达 | 之前需在 `/models` 页面滚动到下方才能看到 |
| **持有旧 URL `/models` 书签或外链的用户** | 自动重定向到 `/settings/models`, 行为等价 | N/A — 由重定向兼容 |
| **已解锁 Dev Mode 的用户** (全局开关, 非用户分层) | Dev Mode toggle 位置从"网关" tab 移到"通用" tab; 其余高级面板(代理 / CLI / Doctor / 埋点)仍在"网关" tab 内, 数据无变化 | 沿用现有 `devModeUnlocked` 状态 |

---

## 5. User Stories & Requirements

### P0 — Must Have

| # | User Story | Acceptance Criteria |
|---|---|---|
| US-1 | 作为用户, 进入设置页面应默认看到"通用" tab 的内容 | 访问 `/settings` 自动跳转 `/settings/general`; 左侧"通用" tab 显示选中态; 右侧渲染主题/语言/启动/Dev Mode toggle |
| US-2 | 作为用户, 点击左侧任一 tab, 右侧内容切换为对应设置 | 6 个 tab 全部可点击切换; 切换后右侧内容是目标 tab 的全部内容; 无内容丢失或重复 |
| US-3 | 作为用户, 当前 tab 应反映在 URL 中, 便于深链和分享 | 切换 tab 后 URL 变成 `/settings/{general,models,gateway,token-usage,update,about}` 之一; 直接访问这些 URL 渲染对应 tab |
| US-4 | 作为用户, 浏览器后退/前进按钮应在 tab 间导航 | 在 tab 间点击 3 次后, 浏览器后退按钮按访问顺序回退; 不离开设置页 |
| US-5 | 作为用户, 直接访问历史 URL `/models` 应能到达"自定义模型" tab | 直接访问 `/models` 自动重定向到 `/settings/models`, 渲染"自定义模型" tab 内容(`<ProvidersSettings />`, 即原 section 6 "AI 模型提供商"); 用户从 Token 用量入口进入设置时使用 `/settings/token-usage` |
| US-6 | 作为用户, 现有所有设置行为不应改变 | 主题/语言切换、保存提示、网关重启/日志、自动检查更新开关、关于信息, 行为与重构前完全一致 |
| US-7 | 作为开发/QA, 现有 data-testid 应保持有效, E2E 用例零回归 | `settings-page` / `settings-proxy-toggle` / `settings-proxy-save-button` / `settings-dev-mode-switch` / `settings-developer-section` / `settings-developer-title` / `settings-developer-gateway-token` / `token-usage-entry` / `models-page-title` 等所有现有 testid 在新结构下仍可定位到对应元素(注: `token-usage-entry` 与 `models-page-title` 迁移至 Token 用量 tab) |
| US-8 | 作为国际化用户, tab 文案应在 4 种语言下均正确显示 | `shared/i18n/locales/{en,zh,ja,ru}/settings.json` 含 `tabs.general` / `tabs.models` / `tabs.gateway` / `tabs.tokenUsage` / `tabs.update` / `tabs.about` 6 个 key |
| US-9 | 作为侧边栏用户, 全局 Sidebar 不再显示 `/models` 入口 | `src/components/layout/Sidebar.tsx` 的 `coreNavItems` 不再含 `/models`; 用户无法通过侧边栏直接到旧 `/models` 页 |
| US-9a | 作为用户, Token 用量 tab 应能独立访问并显示完整的用量历史与图表 | 访问 `/settings/token-usage` 渲染原 section 7 "最近 Token 消耗" 全部内容 (图表 + 分页列表 + 时间窗口/分组切换); 与设置页内其他 section 行为一致 |

### P1 — Should Have

| # | User Story | Acceptance Criteria |
|---|---|---|
| US-10 | 作为用户, 切换 tab 时右侧内容区应保持当前滚动位置 / 不出现明显闪烁 | 切换不触发整页 reload; tab 间切换是客户端路由替换, 无白屏闪烁 |
| US-11 | 作为开发, Token 用量历史 fetch 逻辑应被独立 hook 抽取, 便于复用与单测 | `src/pages/Settings/useTokenUsageHistory.ts` 导出自定义 hook, 含 idle/loading/done 状态机、retry、safety timeout、visibility 暂停恢复; 由 `TokenUsageTab.tsx` 消费; 配套 Vitest 单元测试覆盖以上分支 |

### P2 — Nice to Have / Future

| # | User Story | Acceptance Criteria |
|---|---|---|
| US-12 | 作为键盘用户, 可用 `Tab`/`Arrow` 键在左侧 tab 列表中导航 | (后续 polish 阶段) |
| US-13 | 作为用户, 切换 tab 时保留之前 tab 的草稿状态(例如打开的日志面板、proxy 输入) | (后续 polish 阶段; 本次允许 tab 切换后丢失 tab 内 UI 临时状态) |
| US-14 | 作为后续产品迭代, 参考图中"快捷设置"面板的新功能(技能自动更新 / 专家自动更新 / 防休眠 / 邀请码)可单独 PRD 实现 | (后续单独 PRD) |

---

## 6. Solution Overview

### 6.1 信息架构与路由

```
/settings                  → redirect → /settings/general
/settings/general          → 通用               (GeneralTab.tsx)
/settings/models           → 自定义模型         (ModelsTab.tsx — 仅 AI 模型提供商)
/settings/gateway          → 网关               (GatewayTab.tsx, 含 Dev-mode-gated 子面板)
/settings/token-usage      → Token 用量         (TokenUsageTab.tsx — 最近 Token 消耗)
/settings/update           → 更新               (UpdateTab.tsx)
/settings/about            → 关于               (AboutTab.tsx)
/models                    → redirect → /settings/models   (兼容旧直链, 指向 Providers)
```

**Tab 显示顺序**: 通用 → 自定义模型 → 网关 → Token 用量 → 更新 → 关于。

### 6.2 Tab 内容映射

| Tab | 包含的现有内容 | 备注 |
|---|---|---|
| **通用** | 主题(浅/深/跟随) / 语言 / 开机自启动 / **Dev Mode toggle** | Dev Mode toggle 从原"网关"区移至"通用"区(它是全局开关) |
| **自定义模型** | `<ProvidersSettings />` 组件 (即原 section 6 "AI 模型提供商") | 页面 H1 由 "Models" 改为 "自定义模型" / "Custom Models" |
| **网关** | 网关状态 / 端口 / 重启 / 日志面板 / 网关自动启动; **Dev-mode 解锁后追加**: 代理配置 / 网关令牌 / OpenClaw CLI 命令 / Doctor 诊断 / 埋点查看器 (即原 section 3 "开发者") | 高级面板保持现有条件渲染, 全部继续挂在网关 tab 内 |
| **Token 用量** | 原 section 7 "最近 Token 消耗" 全部内容: 时间窗口/分组切换 + 柱状图 + 分页列表 + 选中文本弹窗 | 走 `useTokenUsageHistory` hook; 页面 H1 改为 "Token 用量" / "Token Usage" |
| **更新** | `<UpdateSettings />` 组件 + 自动检查更新 switch | 行为不变 |
| **关于** | 应用名 / 版本 / 文档 / GitHub / FAQ 链接 | 行为不变 |

### 6.3 目录与组件结构

```
src/pages/Settings/
  index.tsx                       # 布局 shell: 顶部 bar (返回/标题) + 左侧 tab nav + <Outlet />
  tabs/
    GeneralTab.tsx                # 通用
    ModelsTab.tsx                 # 自定义模型 (封装 ProvidersSettings)
    GatewayTab.tsx                # 网关 (含 Dev-mode-gated 子面板)
    TokenUsageTab.tsx             # Token 用量 (封装 useTokenUsageHistory + 图表/列表)
    UpdateTab.tsx                 # 更新
    AboutTab.tsx                  # 关于
  useTokenUsageHistory.ts         # 新增 hook (从 Models/index.tsx 提取, 由 TokenUsageTab 消费)
```

`Settings/index.tsx` 仅承担布局职责 (顶部 bar + 左侧 tab nav + `<Outlet />`), 不含业务逻辑; 单文件约 80 行。

### 6.4 关键实现要点

#### 6.4.1 路由配置 (`src/App.tsx`)

```tsx
<Route path="/settings/*" element={<Settings />}>
  <Route index element={<Navigate to="general" replace />} />
  <Route path="general"       element={<GeneralTab />} />
  <Route path="models"        element={<ModelsTab />} />
  <Route path="gateway"       element={<GatewayTab />} />
  <Route path="token-usage"   element={<TokenUsageTab />} />
  <Route path="update"        element={<UpdateTab />} />
  <Route path="about"         element={<AboutTab />} />
</Route>
<Route path="/models" element={<Navigate to="/settings/models" replace />} />
```

#### 6.4.2 侧边栏更新 (`src/components/layout/Sidebar.tsx`)

- 从 `coreNavItems` 中移除 `/models` 入口。
- 其他导航项、扩展项、`hiddenRoutes`、`extraNavItems` 处理逻辑保持不变。

#### 6.4.3 `useTokenUsageHistory` hook

从 `src/pages/Models/index.tsx` 提取, 封装:

- fetch 状态机: `idle → loading → done` (retry on empty / error, 最多 3 次 win / 2 次其他平台)
- 30s safety timeout: 超时强制 `done` 避免转圈
- visibilitychange / focus 自动 refresh, 间隔 15s
- `trackUiEvent('models.token_usage_fetch_*', ...)` 埋点事件名 / payload 形状保持不变
- 过滤 `HIDDEN_USAGE_MARKERS` (gateway-injected / delivery-mirror)

输出 shape:
```ts
{
  usageHistory, filteredUsageHistory, usageGroups,
  usageLoading, usageRefreshing,
  safeUsagePage, usageTotalPages, pagedUsageHistory,
  visibleUsageHistory,
  // setters: setUsageGroupBy, setUsageWindow, setUsagePage
}
```

仅由 `TokenUsageTab.tsx` 消费; `Models/index.tsx` 改为薄壳或弃用(由路由重定向覆盖)。

#### 6.4.4 视觉与交互

- 顶部 bar: 左 `<` 返回按钮 (`navigate(-1)` 或 `navigate('/')`), 中"设置" H1。
- 左侧 tab 列表宽度 ~180 px, 垂直排列, 每项 icon + label。
- 选中态: `bg-zinc-200/80 text-foreground` (复用现有 `SIDEBAR_CELL_ACTIVE` token)。
- tab icon 候选: `Zap` (通用), `Puzzle` 或 `Cpu` (自定义模型), `Network` (网关), `BarChart3` 或 `Activity` (Token 用量), `RefreshCw` (更新), `Info` (关于)。
- 右侧内容保留现有 `max-w-5xl mx-auto` 容器和 section 样式 (`text-3xl font-serif text-foreground`, `Separator bg-black/5 dark:bg-white/5`)。

### 6.5 i18n

在 `shared/i18n/locales/{en,zh,ja,ru}/settings.json` 各新增:

```json
{
  "tabs": {
    "general": "通用",
    "models": "自定义模型",
    "gateway": "网关",
    "tokenUsage": "Token 用量",
    "update": "更新",
    "about": "关于"
  },
  "pageTitle": {
    "models": "自定义模型",
    "modelsSubtitle": "配置 AI 模型提供商",
    "tokenUsage": "Token 用量",
    "tokenUsageSubtitle": "查看 AI 调用的 Token 消耗记录"
  }
}
```

现有所有 key (`appearance.*` / `gateway.*` / `updates.*` / `advanced.*` / `developer.*` / `about.*` / `dashboard:models.*` / `dashboard:recentTokenHistory.*`) 全部复用, 不删除、不改名。Token 用量 tab 内的图表/列表文案继续走现有 `dashboard:recentTokenHistory.*` namespace。

### 6.6 测试策略

- **Vitest 单元测试**: 新增 `useTokenUsageHistory.spec.ts` 覆盖状态机各分支 (success / empty retry / error retry / safety timeout / visibilitychange pause / focus refresh / stableData 累积)。
- **Playwright E2E**: 新增 `tests/e2e/settings-tabs.spec.ts`:
  - 访问 `/settings` → URL 变为 `/settings/general`、通用内容可见
  - 依次点击 6 个 tab, 断言 URL + 内容 + 无控制台错误
  - 直链访问 `/settings/models` → 仅渲染 ProvidersSettings (无 Token 用量)
  - 直链访问 `/settings/token-usage` → 仅渲染 Token 用量图表与列表 (无 Providers)
  - 直链访问 `/models` → 重定向到 `/settings/models`
  - 侧边栏不显示 `/models` 入口
  - 所有现有 `data-testid` 选择器 (proxy / dev-mode / developer-section / token-usage-entry / models-page-title 等) 在新位置仍可定位
- **手动视觉走查**: 左侧 tab 比例、选中态、tab 切换是否闪烁。

---

## 7. Open Questions

| Question | Owner | Deadline | Status |
|---|---|---|---|
| — | — | — | 无未决问题 (brainstorming 阶段已对齐: tab 划分、不引入新功能、路由合并) |

---

## 8. Timeline & Phasing

### Phase 1 — 本 PRD (预计 1 个迭代周期)

| 里程碑 | 交付物 |
|---|---|
| M1 — 骨架 | 目录结构、6 个 tab 空壳、路由配置、`/models` 重定向、侧边栏隐藏 |
| M2 — 内容迁移 | 4 个原 section (通用/网关/更新/关于) 内容迁入对应 tab, 行为零回归 |
| M3 — section 整合(将 section 6/7 收回到设置) | (a) `useTokenUsageHistory` hook 从 `src/pages/Models/index.tsx` 抽取 + (b) ModelsTab 封装 ProvidersSettings(即 section 6) + (c) TokenUsageTab 封装 hook + 图表/列表(即 section 7); 原 `/models` 路由代码清空或保留为重定向兼容壳 |
| M4 — i18n | 4 语言新增 6 个 tab key + 2 个 pageTitle |
| M5 — 测试与发布 | Vitest 单测 + Playwright E2E 全部通过, 手动走查 |

### Phase 2+ — 后续 PRD (不在本次范围)

- 参考图"快捷设置"面板中的 4 个新功能: 技能自动更新 / 专家自动更新 / 防休眠 / 邀请码
- 键盘 tab 导航 (US-12)
- tab 内草稿状态保留 (US-13)
- 未来若 EasyClaw 系列增加"账单与用量 / 云端备份/恢复 / 安全"页面, 同步对齐左侧 tab 结构

---

## 附录 A — 设计 Spec 引用

详细设计稿与权衡分析见 `docs/superpowers/specs/2026-06-23-settings-tab-restructuring-design.md`。