# 产品需求文档：技能页重构（技能管理 + 技能商店）

| 字段 | 值 |
| --- | --- |
| 作者 | 产品/设计（待确认） |
| 日期 | 2026-06-24 |
| 状态 | Draft |
| 干系人 | 产品、设计、前端 |
| 来源需求 | 用户提出按参考图重做技能页 |
| 目标文件 | `src/pages/Skills/*`、i18n `shared/i18n/locales/{zh,en,ja,ru}/skills.json` |

---

## 1. Executive Summary

将现有「技能」单页重构为「技能管理（默认）+ 技能商店」双 tab 架构。技能管理 tab 保持现有数据模型与所有交互行为，仅重新组织为表格布局并增加「类型」列；技能商店 tab 首期为静态占位内容，预留分类与卡片结构以便后期对接 ClawHub 等远端技能源。

## 2. Background & Context

**问题**：

- 当前 [src/pages/Skills/index.tsx](src/pages/Skills/index.tsx) 是单页 789 行的「技能管理 + 远程安装」混合体（搜索 / 启用 / 禁用 / 详情 / 远端市场搜索 / 安装 / 卸载），职责过载。
- 远程安装抽屉（`installSheetOpen`）与未来正式的「技能商店」功能在产品语义上重叠，且当前实现依赖 ClawHub 能力探测，体验不一致。
- 缺少「技能商店」作为未来分发渠道的承载位。

**用户触点**：用户从侧边栏进入"技能"菜单后，默认看到一张可管理列表；新用户/探索型用户期望看到可浏览/可订阅的商店。

**参考图设计意图**：

- 技能管理：表格化、状态可一眼扫描，强调"已启用 / 已禁用"切换效率。
- 技能商店：分类驱动 + 卡片网格，强调"浏览-了解-添加"的发现路径。
- 同一页面共享 top-level tab，符合"管理"与"获取"两类心智。

## 3. Objectives & Success Metrics

**Goals**：

1. 技能管理 tab 成为默认视图，首屏直接呈现所有已安装技能及其启用状态。
2. 技能商店 tab 提供可扩展的分类与卡片结构，为后期对接 ClawHub/其他技能源预留位置。
3. 现有所有技能管理功能（启用/禁用/详情/卸载/打开目录/复制路径）零回归。
4. 双 tab 切换不丢失各自视图内的状态（搜索、筛选、分类）。

**Non-Goals**：

1. 技能的实际创建逻辑（创建按钮首期仅 toast 占位）。
2. 商店卡片与真实安装状态的联动（按钮固定为「继续添加 / 已添加」静态写死）。
3. 商店 ClawHub / 其他技能源 API 对接。
4. 「可更新 N 个」提示与 update 入口。
5. 「使用该技能的 Agent」关联数据展示（store/types 中暂无该数据）。

**Success Metrics**：

| 指标 | 当前 | 目标 | 度量方式 |
| --- | --- | --- | --- |
| 技能管理首屏可见技能数 | 需滚动 | 至少 6 条直接可见 | Playwright 截图对比 |
| tab 切换响应时间 | n/a | < 100ms（无网络） | DevTools |
| 现有技能管理功能回归 | 全部通过 | 100% 保留 | 现有测试用例 |
| 商店分类数 | 0 | 10 | UI 自检 |
| 商店 mock 技能数 | 0 | 精选 6 + 其他 9×4 = 42 | UI 自检 |

## 4. Target Users & Segments

| 群体 | 描述 | 主要场景 |
| --- | --- | --- |
| 桌面端普通用户 | 日常使用 BaizeClaw 的最终用户 | 启用/禁用某技能、查看技能详情 |
| 探索型用户 | 新用户或希望扩展能力的高级用户 | 浏览技能商店、寻找新能力 |
| 管理员/高级用户 | 关注技能来源、版本、卸载 | 在管理页做技能维护 |

## 5. User Stories & Requirements

### P0 — Must Have

| # | User Story | Acceptance Criteria |
|---|---|---|
| P0-1 | 作为用户，进入技能菜单，默认看到"技能管理" tab 激活 | 页面打开后 `skills-tab-management` 处于激活态；展示管理视图 |
| P0-2 | 作为用户，在管理页通过搜索框按名称/描述/slug 过滤技能 | 输入关键字后表格实时过滤；清空恢复全量 |
| P0-3 | 作为用户，通过"已开启 / 已禁用"筛选按钮过滤技能 | 点击切换激活/非激活筛选；再次点击同一项回到"全部" |
| P0-4 | 作为用户，在表格中通过 Switch 切换技能启用状态 | Switch 切换后调 `enableSkill/disableSkill`；toast 提示结果 |
| P0-5 | 作为用户，点击行打开技能详情抽屉 | 抽屉内容与现状一致：图标、名称、版本、来源、文件预览、启用/禁用/卸载按钮 |
| P0-6 | 作为用户，在商店 tab 通过分类切换浏览不同技能 | 10 个分类可点击切换；激活分类有视觉高亮 |
| P0-7 | 作为用户，看到商店顶部安全提示 | 显示"精选专业技能，安全可靠，相同能力技能建议只启用一个。" |
| P0-8 | 作为用户，看到每张商店卡片含图标、名称、描述与按钮 | 卡片布局对齐参考图：3 列网格（xl）/ 2 列（md）/ 1 列（sm） |
| P0-9 | 作为用户，点击商店卡片的"继续添加"或"已添加"按钮 | 弹出 toast「该技能即将上线」 |
| P0-10 | 作为用户，切换 tab 不丢失视图状态 | 管理页的搜索/筛选与商店的分类切换互不影响 |

### P1 — Should Have

| # | User Story | Acceptance Criteria |
|---|---|---|
| P1-1 | 作为用户，在管理页"操作"菜单中可执行：详情、打开目录、复制路径、卸载 | 操作菜单 Popover 形式，"卸载"按 `canUninstallSkill(skill)` 条件显示 |
| P1-2 | 作为用户，查看技能所属"类型"（内置/私有/公共） | 表格新增「类型」列；类型由 `source` 字段映射（详见 §6.2） |
| P1-3 | 作为用户，查看顶部统计"共有 N 个技能，已启用 N 个" | 显示在标题区下方 |
| P1-4 | 作为用户，删除原"安装技能"入口 | 顶部不再展示该按钮；不再渲染安装 Sheet |
| P1-5 | 作为用户，看到右上"创建技能"按钮（占位） | 点击弹出 toast「技能创建功能开发中，敬请期待」 |

### P2 — Nice to Have / Future

| # | User Story | Acceptance Criteria |
|---|---|---|
| P2-1 | 作为用户，商店卡片按钮根据本地已安装列表动态显示"已添加" | 卡片数据接入 `useSkillsStore`；按 name/id 匹配 |
| P2-2 | 作为用户，商店分类与 ClawHub API 对接 | 分类内容来自远端拉取；支持搜索/分页/安装 |
| P2-3 | 作为用户，在管理页"创建技能"按钮触发实际创建流程 | 弹窗收集名称、描述、源文件 |
| P2-4 | 作为用户，看到"可更新"提示 | 接入技能版本对比，顶部展示"可更新 N 个" |

## 6. Solution Overview

### 6.1 文件结构

```
src/pages/Skills/
  index.tsx                 # 顶层入口：tab 切换 + 公共依赖（gateway 横幅 / loading）
  SkillsManagement.tsx      # 管理视图：表格 + SkillDetailDialog
  SkillsStore.tsx           # 商店视图：分类 tabs + 卡片网格
  SkillStoreCard.tsx        # 商店卡片
  skillType.ts              # source → {内置, 私有, 公共} 映射
  storeCategories.ts        # 11 分类 + mock 静态数据
```

### 6.2 类型映射规则（[skillType.ts](src/pages/Skills/skillType.ts)）

```ts
type SkillType = 'builtIn' | 'private' | 'public';

function resolveSkillType(skill: Skill): SkillType {
  const source = (skill.source || '').toLowerCase();
  if (source === 'openclaw-bundled') return 'builtIn';
  if (
    source === 'openclaw-managed' ||
    source === 'openclaw-workspace' ||
    source === 'openclaw-extra' ||
    source === 'openclaw-plugin'
  ) return 'private';
  if (source.startsWith('agents-skills-')) return 'public';
  return skill.isCore || skill.isBundled ? 'builtIn' : 'private';
}
```

### 6.3 技能管理视图（5 列表格）

| 列 | 字段 | 渲染 |
| --- | --- | --- |
| 技能名称 | `name` + `description` | 图标 + 名称（粗体） + 描述（line-clamp-1） |
| 类型 | `resolveSkillType(skill)` | Badge：内置 / 私有 / 公共 |
| 版本 | `version` | `v{version}` 或 `—` |
| 状态 | `enabled` | Switch（`isCore` 时禁用） |
| 操作 | — | Popover：详情 / 打开目录 / 复制路径 / 卸载（仅 managed） |

顶部布局：

- 左：标题"技能" + 副标题"浏览和管理 AI 能力" + 统计行"共有 N 个技能，已启用 N 个"
- 右：搜索框（按 ⌘ 搜索） + `+ 创建技能` 按钮（点击 toast「技能创建功能开发中」）
- 第二行：已开启 (N) / 已禁用 (N) 切换按钮

### 6.4 技能商店视图

- 顶部通知：`ⓘ 精选专业技能，安全可靠，相同能力技能建议只启用一个。`
- 分类 tabs（10 个）：精选 / 通用办公 / 内容创作 / 自媒体营销 / 电商 / 财务股票 / 技术开发 / 学术教育 / 生活服务 / 法律
- 卡片网格：
  - 桌面 xl：3 列；md：2 列；sm：1 列
  - 卡片含：图标、名称、描述、右下"继续添加"或"已添加"按钮
  - 点击按钮 toast「该技能即将上线」

### 6.5 静态数据 ([storeCategories.ts](src/pages/Skills/storeCategories.ts))

```ts
export interface StoreSkillItem {
  id: string;
  name: string;
  description: string;
  icon: string;
  added?: boolean;
}

export const STORE_CATEGORIES: Array<{
  id: string;
  label: string;
  skills: StoreSkillItem[];
}> = [
  { id: 'featured', label: '精选', skills: [/* 6 条 */] },
  { id: 'office', label: '通用办公', skills: [/* 4 条 */] },
  { id: 'content', label: '内容创作', skills: [/* 4 条 */] },
  { id: 'marketing', label: '自媒体营销', skills: [/* 4 条 */] },
  { id: 'ecommerce', label: '电商', skills: [/* 4 条 */] },
  { id: 'finance', label: '财务股票', skills: [/* 4 条 */] },
  { id: 'tech', label: '技术开发', skills: [/* 4 条 */] },
  { id: 'academic', label: '学术教育', skills: [/* 4 条 */] },
  { id: 'lifestyle', label: '生活服务', skills: [/* 4 条 */] },
  { id: 'legal', label: '法律', skills: [/* 4 条 */] },
];
```

总计：6 + 9×4 = 42 条 mock。

### 6.6 删除项

- 「安装技能」按钮 + 安装 Sheet（搜索 / 安装 / 卸载 from marketplace）
- `installSheetOpen` / `installQuery` / `searching` / `searchError` / `searchResults` / `installing` 本地状态
- `handleInstall` / `handleSearch`
- `marketplaceAvailable` 探测 + `hostApi.skills.clawhubCapability()` 调用
- i18n 中 `marketplace.*` 节点（保留 store 自身的 searchSkills/installSkill 函数以备 P2 复用）

### 6.7 保留项

- `useSkillsStore`：fetchSkills / enableSkill / disableSkill / uninstallSkill 全部保留
- `SkillDetailDialog`：仅调整调用方（从 index.tsx 移到 SkillsManagement.tsx）。底部按钮行为完全保持：非 core 技能始终显示按钮；当 `canUninstallSkill(skill)` 为 true 时按钮文案为"卸载"，否则为"启用/禁用"
- 网关状态横幅（`gatewayBannerState`）

### 6.8 i18n 新增

[shared/i18n/locales/{zh,en,ja,ru}/skills.json](shared/i18n/locales/zh/skills.json) 新增以下节点（zh 示例）：

```jsonc
{
  "tabs": { "management": "技能管理", "store": "技能商店" },
  "management": {
    "stats": "共有 {{total}} 个技能，已启用 {{enabled}} 个",
    "search": "搜索技能，按 ⌘ 搜索",
    "createSkill": "创建技能",
    "createSkillToast": "技能创建功能开发中，敬请期待",
    "header": {
      "name": "技能名称", "type": "类型",
      "version": "版本", "status": "状态", "actions": "操作"
    },
    "actions": { "detail": "详情", "openFolder": "打开目录", "copyPath": "复制路径", "uninstall": "卸载" },
    "type": { "builtIn": "内置", "private": "私有", "public": "公共" }
  },
  "store": {
    "notice": "精选专业技能，安全可靠，相同能力技能建议只启用一个。",
    "categories": {
      "featured": "精选",
      "office": "通用办公",
      "content": "内容创作",
      "marketing": "自媒体营销",
      "ecommerce": "电商",
      "finance": "财务股票",
      "tech": "技术开发",
      "academic": "学术教育",
      "lifestyle": "生活服务",
      "legal": "法律"
    },
    "card": { "add": "继续添加", "added": "已添加", "comingSoon": "该技能即将上线" },
    "noItems": "该分类暂无内容"
  }
}
```

`marketplace.*` 节点（安装 Sheet 用的 i18n）本期删除。

## 7. Open Questions

| 问题 | Owner | Deadline |
| --- | --- | --- |
| 商店分类顺序：精选是否始终第一？ | 产品 | 实施前确认 |
| 商店卡片"已添加"是否需要在 P1 即根据本地 store 匹配显示？ | 产品 | 实施前确认 |
| "创建技能"按钮是否在 P1 提供"打开 SKILL.md 模板"作为占位？ | 产品/设计 | 实施前确认 |
| 管理页表格在窄屏（< 768px）是否需要折叠为卡片视图？ | 设计 | 实施前确认 |

## 8. Timeline & Phasing

**Phase 1（M0 必交付）**：

- 拆分文件结构（index + SkillsManagement + SkillsStore + 静态数据 + 类型映射）
- 技能管理 tab 表格化与"类型"列
- 技能商店 tab 静态分类 + 卡片
- i18n 同步（zh/en/ja/ru）
- 删除旧安装入口
- 回归测试

**Phase 2（M1+）**：

- 商店卡片按钮联动本地已安装列表
- 商店远端 API 对接（ClawHub 或自建）
- 顶部"可更新 N 个"提示
- 创建技能的实际流程

**里程碑**：

- M0：UI 改版完成（预计 1 个迭代）
- M1：商店对接完成
- M2：技能创建/更新流程
