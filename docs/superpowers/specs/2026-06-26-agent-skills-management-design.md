# Agent Skills Management — Design Spec (v3)

**Date:** 2026-06-26
**Status:** Draft v3 (pending user review) — revised to tab + grid + hover-delete pattern
**Scope:** Add per-agent skill allowlist management UI and persistence to BaizeClaw.

---

## 1. Background & Goal

BaizeClaw currently has a single global "Skills" toggle in the Settings page that controls which skills OpenClaw loads. There is no way to give one digital employee (agent) a different skill set than another — every agent inherits the global enable/disable state.

This design adds **per-agent skill allowlists**: each agent can have its own set of enabled skills, independent of other agents and independent of the global toggle. The UI entry point is a new `技能` tab in `ArtifactPanel` (sibling to existing 变更 / 预览 / 工作空间 tabs) showing a grid of skill cards with hover-delete and an add button.

Reference: [OpenClaw skills docs](https://docs.openclaw.ai/zh-CN/tools/skills).

---

## 2. Architecture Overview

Skills are persisted as **per-agent config**, not as a global toggle. The global skill toggle in `electron/utils/skill-config.ts` controls what OpenClaw loads into the runtime; we add a per-agent filter on top so each agent only sees the subset named in its allowlist.

| Layer | Change |
|---|---|
| **OpenClaw runtime** | `~/.openclaw/agents/<id>/config.yaml` gains `skills.allowed: string[]`; gateway filters loaded skills per-agent *(assumption — runtime behavior verified separately; if unsupported, OpenClaw-side filter is a follow-up)* |
| **Main process (`agent-config.ts`)** | Read/write `skills.allowed` field; new `setAgentSkillsAllowed(id, keys)` |
| **IPC bridge (`contract.ts`)** | New `agents.updateSkills({id, allowedSkillKeys[]})` |
| **Renderer** | New `技能` tab in `ArtifactPanel`; new `AgentSkillsTab` content component; `ManageAgentSkillsDialog` (add flow); `useAgentsStore.updateAgentSkills`; extracted `SkillListGrid` |

Why per-agent storage instead of splitting the global allowlist? Because `skill-config.ts` writes one YAML that OpenClaw loads once. Splitting per-agent would either break the disk contract documented in §1 of `doc/PRD/更换项目.md` or duplicate global state per-agent (high risk, no benefit). Per-agent storage keeps main-process changes minimal.

---

## 3. Data Model

### 3.1 `~/.openclaw/agents/<agentId>/config.yaml`

New optional field. Existing agents without this field continue to work — the field is read on demand, not at startup.

```yaml
id: agent-xxx
name: 客服小蜜
# ... existing fields unchanged
skills:
  allowed:           # optional; when absent, smart-default is computed in-memory
    - skill-creator
    - web-search
    - pdf-reader
```

### 3.2 Smart Default (no allowlist on file)

When `skills.allowed` is absent on a new or legacy agent, the grid must show **something**. The smart-default:

1. Read the global `enabled` set from `electron/utils/skill-config.ts`.
2. Union with all `isCore: true` skills (core skills are always available regardless of the global toggle).
3. Use this union as the **in-memory** effective allowlist.
4. **Do not write to disk.** The file is only modified when the user actively removes a card or saves a change in the add dialog.

### 3.3 Type Extensions

`shared/types/agent.ts`:

```ts
export interface AgentSummary {
  // ... existing fields
  skills?: { allowed: string[] };
}
```

`electron/utils/agent-config.ts`:

```ts
export interface AgentListEntry {
  // ... existing fields
  skills?: { allowed: string[] };
}
```

New pure helper:

```ts
// electron/utils/agent-skills.ts (or shared/utils if pure enough)
export function computeAgentSkillDefault(args: {
  globalEnabledKeys: Set<string>;
  allSkillKeys: Set<string>;
  coreKeys: Set<string>;
}): string[];
```

---

## 4. UI Components

### 4.1 New `技能` Tab — `ArtifactPanel.tsx`

Add a fourth tab button next to 变更 / 预览 / 工作空间:

```tsx
<PanelTabButton
  testId="artifact-panel-tab-skills"
  icon={<Sparkles className="h-3.5 w-3.5" />}
  label={t('artifactPanel.tabs.skills', '技能')}
  active={visibleTab === 'skills'}
  onClick={() => setTab('skills')}
/>
```

Store changes (`src/stores/artifact-panel.ts`):

```ts
export type ArtifactTab = 'changes' | 'preview' | 'browser' | 'skills';
// default tab can stay 'changes'
// add openSkills() helper for symmetry
```

Tab content is a new `AgentSkillsTab` component (see §4.2). Mounted in the same way as `WorkspaceBrowserBody` — one hidden div container, swapped via `visibleTab`.

### 4.2 `AgentSkillsTab` — Tab Content

New file: `src/components/agents/AgentSkillsTab.tsx`.

Layout (matches reference screenshot):

```
┌──────────────────────────────────────────────────────────────────┐
│ 技能 · {agent.name}                                  [+] [∧]      │  ← tab header
├──────────────────────────────────────────────────────────────────┤
│ ┌──────────┐ ┌──────────┐ ┌──────────┐                            │
│ │ docx     │ │ email-…  │ │ mcport…  │                            │
│ │ (skill)  │ │ (skill)  │ │ (skill)  │                            │
│ └──────────┘ └──────────┘ └──────────┘                            │
│ ┌──────────┐ ┌──────────┐ ┌──────────┐                            │
│ │ pdf      │ │ pptx     │ │ xlsx     │                            │
│ │ (skill)  │ │ (skill)  │ │ (skill)  │                            │
│ └──────────┘ └──────────┘ └──────────┘                            │
│ ...                                                              │
└──────────────────────────────────────────────────────────────────┘
```

Tab header:

- Left: `技能 · {agent.name}` (h2). Title truncates only if extremely long.
- Right: `[+]` add button + `[∧]` collapse button (collapse = hide tab content, only header bar visible — optional polish; if not requested by user, drop it).

Grid:

- 3-column responsive grid (CSS grid `grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 p-4`).
- Each cell: a `SkillCard` component (see §4.4).
- Container has vertical scroll (`overflow-y-auto`).
- **Skill name displays in full, no truncation** — per user requirement (reference image shows full names like `tech-news-digest`, `docx`, `pdf`). Card height grows to fit multi-word names.

Empty state:

- When the effective allowlist is empty AND the smart-default would also be empty, render a centered empty placeholder: `该数字员工暂未配置任何技能 [+ 添加技能]`.

### 4.3 `SkillCard` — Card with Hover-Delete

New file: `src/components/agents/SkillCard.tsx` (or inline in `AgentSkillsTab` if small).

```
┌──────────────────────────────────┐
│ docx                             │  ← name, full, no ellipsis
│ docx-skill                       │  ← secondary label (key/slug)
└──────────────────────────────────┘
       ▲ hover
       │
┌─────────────────────────────────────────────┐
│ tech-news-digest                  [自定义] │  ← source badge
│ 科技新闻多源聚合摘要。从 100+ 信息源...    │  ← description
│ tech news, RSS, industry trends.           │
│                                             │
│                                  [🗑 删除] │  ← delete button (bottom-right)
└─────────────────────────────────────────────┘
```

States:

- **Default**: card shows name + secondary label (slug/key), minimal style. Compact height.
- **Hover** (mouse over card, OR card is keyboard-focused): card **expands** to show full description (no truncation) + source badge + delete button. Implementation: render description + delete button with `opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity` — they always exist in DOM but are revealed on hover/focus for keyboard accessibility.
- **Click outside**: card collapses back.
- **Delete click**: triggers `useAgentsStore.updateAgentSkills(id, allowedKeys.filter(...))` with optimistic update.
  - If `skill.isCore`, show a `ConfirmDialog` first: `核心技能「{name}」对系统运行至关重要，确定要删除吗？` with default button "取消" and destructive "删除".
  - Otherwise, delete immediately (or show a brief toast confirming: `已移除技能「{name}」`).

Visual treatment for isCore skills:

- Card has a subtle lock indicator (small `<Lock />` icon next to name) to set expectations that the delete action will require confirmation.
- Background: slightly different (e.g. `bg-primary/5`) to distinguish.

### 4.4 `ManageAgentSkillsDialog` — Add Flow

New file: `src/components/agents/ManageAgentSkillsDialog.tsx`.

Triggered by the `[+]` button in the tab header.

Layout (matches Skills marketplace, image 2):

- **Header:** `为「{agent.name}」添加技能` + close button.
- **Toolbar:** search input + category tabs.
- **Body:** 2-column skill grid (`SkillListGrid` component, see §4.5); each card has icon, name, description, right-side `<Switch>`.
- **Footer:** left side `已选 X / Y` count; right side `取消` / `添加`.

Behavior:

- Open with `agent.skills?.allowed ?? computeAgentSkillDefault(...)` as initial selection — so skills already in the allowlist show pre-checked.
- **This dialog only ADDS new skills.** Pre-checked skills (already in the allowlist) are display-only: `Switch checked=true disabled=true` with the same lock visual as isCore. Unchecking them is a no-op. Removing existing skills happens via hover-delete on the grid cards.
- isCore skills: `<Lock />` icon, `Switch checked=true disabled=true`. Hover tooltip: `系统核心技能，不可关闭`.
- Click `添加` → call `useAgentsStore.updateAgentSkills(id, unionOfExistingAndNew)`. Computed as `nextKeys = dedupe([...initialAllowed, ...draft])` where `draft` contains only newly-toggled-on keys (those not in `initialAllowed`).
- Click `取消` / close → discard.

### 4.5 `SkillListGrid` (Reuse Extraction)

New file: `src/components/skills/SkillListGrid.tsx`.

Extract the presentational layer from `src/pages/Skills/SkillsManagement.tsx`:

```ts
interface SkillListGridProps {
  skills: Skill[];
  selectedKeys: Set<string>;
  onToggle: (key: string) => void;
  lockedKeys: Set<string>;       // isCore skills — disabled in UI
  categories: string[];
  activeCategory: string | null;
  onCategoryChange: (cat: string | null) => void;
  searchTerm: string;
  onSearchChange: (term: string) => void;
  isLoading?: boolean;
}
```

Pure presentational component, no IPC, no store access. Both `SkillsManagement` (global) and `ManageAgentSkillsDialog` (per-agent add) consume it.

### 4.6 i18n

Add a new namespace `agentSkills` and a tab label:

| Key | zh | en |
|---|---|---|
| `artifactPanel.tabs.skills` | `技能` | `Skills` |
| `agentSkills.tabTitle` | `技能 · {name}` | `Skills · {name}` |
| `agentSkills.addButton` | `添加技能` | `Add skill` |
| `agentSkills.emptyState` | `该数字员工暂未配置任何技能` | `No skills configured for this agent` |
| `agentSkills.coreLocked` | `系统核心技能，删除需确认` | `Core skill, deletion requires confirmation` |
| `agentSkills.deleteConfirmTitle` | `删除核心技能` | `Delete core skill` |
| `agentSkills.deleteConfirmBody` | `核心技能「{name}」对系统运行至关重要，确定要删除吗？` | `「{name}」 is a core skill critical to the system. Remove it anyway?` |
| `agentSkills.removed` | `已移除技能「{name}」` | `Removed skill 「{name}」` |
| `agentSkills.dialogTitle` | `为「{name}」添加技能` | `Add skills for {name}` |
| `agentSkills.selectedCount` | `已选 {selected} / {total}` | `{selected} of {total} selected` |
| `agentSkills.saveFailed` | `保存失败：{message}` | `Save failed: {message}` |
| `agentSkills.removeFailed` | `移除技能失败：{message}` | `Failed to remove skill: {message}` |
| `agentSkills.gatewayReloadFailed` | `配置已保存，但网关重载失败，请手动重启 OpenClaw` | `Saved, but gateway reload failed — restart OpenClaw manually` |

---

## 5. Wiring & Data Flow

### 5.1 Read Path

```
Chat page (useChatStore.currentAgentId)
  → ArtifactPanel.agent prop
  → AgentSkillsTab reads agent prop
  → derive effectiveAllowedKeys:
       agent.skills?.allowed ?? computeAgentSkillDefault(...)
  → filter skillsStore.skills where key ∈ effectiveAllowedKeys
  → render grid of SkillCard
```

When `useAgentsStore` updates (after save), `AgentSkillsTab` re-derives from `agent.skills.allowed`.

### 5.2 Single-Skill Removal (hover-delete on card)

```
User hovers card → opacity-0 elements become visible
User clicks delete (🗑) on a card:
  → if skill.isCore:
       ConfirmDialog appears (deleteConfirmTitle / deleteConfirmBody)
       user confirms → continue
       user cancels → abort
  → optimistic: remove card from local visible set immediately
  → useAgentsStore.updateAgentSkills(id, allowedKeys.filter(k => k !== key))
       → window.clawx.agents.updateSkills({id, allowedSkillKeys: newList})
            → IPC handler
                 → setAgentSkillsAllowed(id, newList)    // write config.yaml
                 → scheduleGatewayReload()                // debounced
                 → fetchAgents()                          // refresh local store
       → on success: keep optimistic state + toast.success('已移除技能「{name}」')
       → on failure: rollback + toast.error('移除技能失败：{err.message}')
```

### 5.3 Add Flow (via dialog)

```
User clicks "+" button in tab header
  → setAddDialogOpen(true)
  → <ManageAgentSkillsDialog agentId={agent.id} initialAllowed={effectiveAllowedKeys} ... />

User toggles Switch (only adding, not removing) → setDraft(...)
User clicks "添加":
  → nextKeys = union(initialAllowed, draft.filter(k => !initialAllowed.includes(k)))
  → useAgentsStore.updateAgentSkills(id, nextKeys)
       → IPC → setAgentSkillsAllowed → scheduleGatewayReload → fetchAgents
       → toast.success on success / toast.error on failure
  → onClose()  // grid auto-updates from refreshed store
```

### 5.4 Data Flow Diagram

```
                      Chat (useChatStore.currentAgentId)
                              │
                              ▼
                       ArtifactPanel.agent
                              │
                ┌─────────────┴─────────────┐
                ▼                           ▼
       WorkspaceBrowserBody            AgentSkillsTab
       (browser tab)                  (skills tab)
                │                           │
                │                  ┌────────┴────────┐
                │                  ▼                 ▼
                │          Hover-delete        Add dialog
                │                  │                 │
                │                  └──── IPC ────────┘
                │                           │
                │                           ▼
                │                 useAgentsStore ─── window.clawx.agents.updateSkills
                │                                              │
                │                                              ▼
                │                              electron/services/agents-api.ts
                │                                              │
                │                                    ┌─────────┴─────────┐
                │                                    ▼                   ▼
                │                        setAgentSkillsAllowed   scheduleGatewayReload
                │                        (config.yaml write)     (debounced)
```

---

## 6. Error Handling

| Scenario | Behavior |
|---|---|
| `updateSkills` IPC throws (config.yaml write fails, disk full) | Card re-appears in grid (or dialog stays open with draft preserved); toast error `保存失败：{err.message}` |
| `scheduleGatewayReload` fails | Toast warning `配置已保存，但网关重载失败`; config.yaml is saved, so restart picks it up |
| User switches `agent.id` while dialog open | Re-initialize dialog draft from new agent (defensive; shouldn't happen in practice) |
| `allowedSkillKeys` contains a key no longer present in skills list | Gateway silently ignores unknown keys; UI shows it grayed with tooltip `该技能已禁用` |
| User removes all skills (including isCore, after confirmation) | Allowed — empty grid with empty-state placeholder |
| Smart-default computation throws (skills store not yet hydrated) | Grid shows empty state; `+` button remains enabled |
| isCore delete confirmation cancelled | No state change; toast not shown |

---

## 7. Testing

### Unit

- `electron/utils/agent-config.ts::setAgentSkillsAllowed`: write success, idempotent overwrite, missing field → add, concurrent overwrite.
- `computeAgentSkillDefault`: global-only, core-only, both, neither, isCore-of-disabled-global (still included).
- IPC handler `agents.updateSkills`: empty array allowed; unknown agent id → throw; key contains illegal chars → reject.
- `useAgentsStore.updateAgentSkills`: optimistic update + rollback on failure.

### Component

- `AgentSkillsTab`: empty state, populated state, card name never truncates (snapshot at long name like `tech-news-digest-pro`).
- `SkillCard`: hover state shows delete button + description; isCore card has lock indicator; isCore delete triggers confirmation; non-core delete skips confirmation.
- `ManageAgentSkillsDialog`: pre-checked skills show checked and disabled (add-only); isCore skills disabled; `添加` button only ADDS new keys (does not remove pre-checked).
- `SkillListGrid` snapshot test: renders identically to the corresponding slice of `SkillsManagement`.
- `ArtifactPanel`: `技能` tab visible, switching tabs preserves other state.

### Integration

End-to-end in `pnpm dev`:

1. Create agent `A`.
2. Open `技能` tab → confirm grid shows smart-default (global enabled + isCore).
3. Hover a non-core card → click delete → card disappears; `~/.openclaw/agents/A/config.yaml` no longer contains that key.
4. Hover an isCore card → click delete → confirm dialog → confirm → card disappears; config.yaml updated.
5. Click `[+]` → toggle two new skills → click `添加` → confirm grid shows updated list + config.yaml matches.
6. Restart app → open agent `A` 技能 tab → confirm cards show persisted allowlist (not re-defaulted).
7. Switch to agent `B` 技能 tab → confirm grid is independent from `A`'s.

---

## 8. Scope

**New files (4):**
- `electron/utils/agent-skills.ts` — `computeAgentSkillDefault` helper
- `src/components/agents/AgentSkillsTab.tsx`
- `src/components/agents/SkillCard.tsx`
- `src/components/agents/ManageAgentSkillsDialog.tsx`
- `src/components/skills/SkillListGrid.tsx`

(5 files total — listed above)

**Modified files (8 + 4 i18n):**
- `electron/utils/agent-config.ts` — read/write `skills.allowed`
- `electron/utils/skill-config.ts` — export `getGloballyEnabledSkills()` for smart-default
- `electron/services/agents-api.ts` — new `agents.updateSkills` IPC handler
- `shared/types/agent.ts` — `AgentSummary.skills`
- `shared/host-api/contract.ts` — IPC contract type
- `src/stores/agents.ts` — `updateAgentSkills` action
- `src/stores/artifact-panel.ts` — add `'skills'` to `ArtifactTab`, add `openSkills()`
- `src/components/file-preview/ArtifactPanel.tsx` — add tab button + mount `AgentSkillsTab`
- `src/pages/Skills/SkillsManagement.tsx` — refactor to consume `SkillListGrid`
- `shared/i18n/locales/{en,zh,ja,ru}/*.json` — add `agentSkills.*` keys + `artifactPanel.tabs.skills`

**Out of scope:**
- OpenClaw runtime changes (we rely on it already respecting per-agent config fields).
- Changing the global Skills toggle behavior.
- Per-agent skill enable/disable telemetry/analytics.
- Bulk-edit (apply same allowlist to multiple agents at once).
- Reordering cards (cards render in a stable order — alphabetical by skill name).
- Search/filter within the 技能 tab grid (intentionally not added in v3 to match reference image which shows a simple grid; can be added later if list grows).
- Collapse button `[∧]` in tab header (added only if user explicitly requests it).

---

## 9. Revision History

- **v3 (2026-06-26):** Tab + grid + hover-delete pattern. The skill management UI moves from the workspace header chip row (v2) into a dedicated `技能` tab in `ArtifactPanel`, sibling to 变更/预览/工作空间. The grid uses 3-column card layout. Each card shows the full skill name without truncation; on hover, description + source badge + delete button fade in. isCore skills require a confirmation dialog before deletion (all skills can be deleted). Add flow is via a `[+]` button in the tab header opening `ManageAgentSkillsDialog`.
- **v2 (2026-06-26):** Chip-row pattern. v1's single toolbar button was replaced by a header chip row showing the current allowlist with per-chip remove + `+ 添加技能` trailing button. Superseded by v3.
- **v1 (2026-06-26):** Initial draft with single toolbar button + dialog. Superseded by v2.