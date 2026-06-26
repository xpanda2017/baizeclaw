# Agent Skills Management Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a `技能` tab to `ArtifactPanel` that shows each digital employee's current per-agent skill allowlist as a 3-column card grid, with hover-revealed delete buttons (confirmation for core skills), an `[+]` add button opening a search/filter dialog, and full persistence to `~/.openclaw/agents/<id>/config.yaml` (new optional `skills.allowed` field).

**Architecture:** Per-agent skill allowlist lives in the existing per-agent YAML config as an optional `skills.allowed: string[]` field. A new `agents.updateSkills` IPC handler writes the field through `withConfigLock`, then schedules a gateway reload. The renderer adds `'skills'` to `ArtifactTab`, mounts a new `AgentSkillsTab` component that renders a `SkillCard` grid (with hover-revealed controls via CSS group-hover), and uses an extracted `SkillListGrid` for the add dialog. Smart-default computes the in-memory allowlist when the field is absent (union of globally-enabled + all isCore skills).

**Tech Stack:** Electron + React 19 + TypeScript + Zustand + Radix UI + i18next + Vitest. IPC: `hostApi.agents.*` via `shared/host-api/contract.ts`. Disk: `agent-config.ts` YAML mutations wrapped in `withConfigLock`.

**Spec:** `docs/superpowers/specs/2026-06-26-agent-skills-management-design.md` (v3).

---

## File Structure

| File | Responsibility |
|---|---|
| `electron/utils/agent-skills.ts` (NEW) | Pure `computeAgentSkillDefault` helper for smart-default |
| `electron/utils/agent-config.ts` (MODIFY) | Read/write `skills.allowed` in YAML; new `updateAgentSkillsAllowed` function |
| `electron/services/agents-api.ts` (MODIFY) | New `updateSkills` IPC handler |
| `shared/types/agent.ts` (MODIFY) | Add `skills?: { allowed: string[] }` to `AgentSummary` |
| `shared/host-api/contract.ts` (MODIFY) | Add `agents.updateSkills` to contract type |
| `src/stores/agents.ts` (MODIFY) | New `updateAgentSkills(agentId, allowed)` action |
| `src/stores/artifact-panel.ts` (MODIFY) | Add `'skills'` to `ArtifactTab`, add `openSkills()` |
| `src/components/file-preview/ArtifactPanel.tsx` (MODIFY) | Add `技能` tab button + mount `AgentSkillsTab` |
| `src/components/agents/AgentSkillsTab.tsx` (NEW) | Tab content: grid of `SkillCard`, `[+]` add button |
| `src/components/agents/SkillCard.tsx` (NEW) | Single card with hover-revealed description + delete |
| `src/components/agents/ManageAgentSkillsDialog.tsx` (NEW) | Add-flow dialog (search/categories/grid) |
| `src/components/skills/SkillListGrid.tsx` (NEW) | Extracted presentational grid from `SkillsManagement.tsx` |
| `src/pages/Skills/SkillsManagement.tsx` (MODIFY) | Refactor to consume `SkillListGrid` |
| `shared/i18n/locales/{zh,en,ja,ru}/chat.json` (MODIFY) | Add `artifactPanel.tabs.skills`, `agentSkills.*` keys |

Tests:
- `tests/unit/agent-skills.test.ts` (NEW) — `computeAgentSkillDefault` unit tests
- `tests/unit/agent-config.test.ts` (MODIFY) — `updateAgentSkillsAllowed` integration tests
- `tests/unit/agents-api.test.ts` (NEW if absent, else MODIFY) — IPC handler tests for `updateSkills`
- `tests/unit/agent-skills-tab.test.tsx` (NEW) — Component tests for `AgentSkillsTab` + `SkillCard`

---

## Task 1: Smart-default helper

**Files:**
- Create: `electron/utils/agent-skills.ts`
- Test: `tests/unit/agent-skills.test.ts`

- [ ] **Step 1: Write the failing test**

Create `tests/unit/agent-skills.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { computeAgentSkillDefault } from '@electron/utils/agent-skills';

describe('computeAgentSkillDefault', () => {
  it('returns empty array when no skills and no core keys', () => {
    const result = computeAgentSkillDefault({
      globalEnabledKeys: new Set(),
      allSkillKeys: new Set(),
      coreKeys: new Set(),
    });
    expect(result).toEqual([]);
  });

  it('returns globally enabled skills when no core keys', () => {
    const result = computeAgentSkillDefault({
      globalEnabledKeys: new Set(['web-search', 'pdf']),
      allSkillKeys: new Set(['web-search', 'pdf', 'other']),
      coreKeys: new Set(),
    });
    expect(result.sort()).toEqual(['pdf', 'web-search']);
  });

  it('returns core keys even when globally disabled', () => {
    const result = computeAgentSkillDefault({
      globalEnabledKeys: new Set(['web-search']),
      allSkillKeys: new Set(['web-search', 'skill-creator']),
      coreKeys: new Set(['skill-creator']),
    });
    expect(result.sort()).toEqual(['skill-creator', 'web-search']);
  });

  it('deduplicates when global and core overlap', () => {
    const result = computeAgentSkillDefault({
      globalEnabledKeys: new Set(['skill-creator', 'web-search']),
      allSkillKeys: new Set(['skill-creator', 'web-search']),
      coreKeys: new Set(['skill-creator']),
    });
    expect(result.sort()).toEqual(['skill-creator', 'web-search']);
  });

  it('ignores globally enabled keys that no longer exist in allSkillKeys', () => {
    const result = computeAgentSkillDefault({
      globalEnabledKeys: new Set(['ghost-skill', 'web-search']),
      allSkillKeys: new Set(['web-search']),
      coreKeys: new Set(),
    });
    expect(result).toEqual(['web-search']);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm test tests/unit/agent-skills.test.ts`
Expected: FAIL — module `@electron/utils/agent-skills` cannot be found.

- [ ] **Step 3: Write the implementation**

Create `electron/utils/agent-skills.ts`:

```ts
/**
 * Smart-default computation for an agent's effective skill allowlist when
 * `skills.allowed` is absent from the agent's config.yaml.
 *
 * Used by the renderer to derive an initial chip-row / grid state without
 * mutating disk. The result is computed in-memory only.
 */

export interface ComputeAgentSkillDefaultArgs {
  /** Skill keys currently enabled globally (Settings → Skills). */
  globalEnabledKeys: Set<string>;
  /** All known skill keys (the union of enabled + disabled). */
  allSkillKeys: Set<string>;
  /** Skill keys marked isCore: true. */
  coreKeys: Set<string>;
}

export function computeAgentSkillDefault(args: ComputeAgentSkillDefaultArgs): string[] {
  const result = new Set<string>();
  for (const key of args.globalEnabledKeys) {
    if (args.allSkillKeys.has(key)) {
      result.add(key);
    }
  }
  for (const key of args.coreKeys) {
    if (args.allSkillKeys.has(key)) {
      result.add(key);
    }
  }
  return Array.from(result).sort();
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm test tests/unit/agent-skills.test.ts`
Expected: PASS — all 5 cases.

- [ ] **Step 5: Commit**

```bash
git add electron/utils/agent-skills.ts tests/unit/agent-skills.test.ts
git commit -m "feat(agent-skills): add smart-default helper for agent allowlist"
```

---

## Task 2: Extend AgentSummary type

**Files:**
- Modify: `shared/types/agent.ts`

- [ ] **Step 1: Add the field to AgentSummary**

Open `shared/types/agent.ts`. Find the `AgentSummary` interface (lines 1-13). Replace it with:

```ts
export interface AgentSummary {
  id: string;
  name: string;
  isDefault: boolean;
  modelDisplay: string;
  modelRef?: string | null;
  overrideModelRef?: string | null;
  inheritedModel: boolean;
  workspace: string;
  agentDir: string;
  mainSessionKey: string;
  channelTypes: string[];
  /**
   * Per-agent skill allowlist. Absent on legacy agents; the renderer
   * derives an effective allowlist via `computeAgentSkillDefault` in that
   * case.
   */
  skills?: { allowed: string[] };
}
```

- [ ] **Step 2: Type-check**

Run: `pnpm typecheck`
Expected: PASS (the new field is optional, so no consumers need updating yet).

- [ ] **Step 3: Commit**

```bash
git add shared/types/agent.ts
git commit -m "feat(types): add skills.allowed to AgentSummary"
```

---

## Task 3: YAML read/write — agent-config.ts

**Files:**
- Modify: `electron/utils/agent-config.ts`
- Test: `tests/unit/agent-config.test.ts`

- [ ] **Step 1: Add the failing tests**

Open `tests/unit/agent-config.test.ts`. Find the closing `});` of the `describe('agent config lifecycle', ...)` block and add a new `describe` block immediately before it:

```ts
describe('updateAgentSkillsAllowed', () => {
  beforeEach(async () => {
    vi.resetModules();
    vi.restoreAllMocks();
    await rm(testHome, { recursive: true, force: true });
    await rm(testUserData, { recursive: true, force: true });
  });

  it('writes skills.allowed into the agent entry', async () => {
    await writeOpenClawJson({
      agents: {
        list: [
          { id: 'main', name: 'Main', default: true },
          { id: 'test3', name: 'test3' },
        ],
      },
    });

    const { updateAgentSkillsAllowed } = await import('@electron/utils/agent-config');
    const snapshot = await updateAgentSkillsAllowed('test3', ['web-search', 'pdf']);

    const test3 = snapshot.agents.find((a) => a.id === 'test3');
    expect(test3?.skills).toEqual({ allowed: ['web-search', 'pdf'] });
  });

  it('removes skills.allowed when allowed array is empty', async () => {
    await writeOpenClawJson({
      agents: {
        list: [
          { id: 'main', name: 'Main', default: true, skills: { allowed: ['old'] } },
        ],
      },
    });

    const { updateAgentSkillsAllowed } = await import('@electron/utils/agent-config');
    const snapshot = await updateAgentSkillsAllowed('main', []);

    expect(snapshot.agents.find((a) => a.id === 'main')?.skills).toBeUndefined();
  });

  it('overwrites existing skills.allowed', async () => {
    await writeOpenClawJson({
      agents: {
        list: [
          { id: 'main', name: 'Main', default: true, skills: { allowed: ['old1', 'old2'] } },
        ],
      },
    });

    const { updateAgentSkillsAllowed } = await import('@electron/utils/agent-config');
    const snapshot = await updateAgentSkillsAllowed('main', ['new1']);

    expect(snapshot.agents.find((a) => a.id === 'main')?.skills).toEqual({ allowed: ['new1'] });
  });

  it('throws when agent id does not exist', async () => {
    await writeOpenClawJson({
      agents: { list: [{ id: 'main', name: 'Main', default: true }] },
    });

    const { updateAgentSkillsAllowed } = await import('@electron/utils/agent-config');
    await expect(updateAgentSkillsAllowed('does-not-exist', ['x'])).rejects.toThrow(/not found/);
  });

  it('rejects illegal skill keys', async () => {
    await writeOpenClawJson({
      agents: { list: [{ id: 'main', name: 'Main', default: true }] },
    });

    const { updateAgentSkillsAllowed } = await import('@electron/utils/agent-config');
    await expect(updateAgentSkillsAllowed('main', ['has space'])).rejects.toThrow();
    await expect(updateAgentSkillsAllowed('main', ['../escape'])).rejects.toThrow();
    await expect(updateAgentSkillsAllowed('main', [''])).rejects.toThrow();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm test tests/unit/agent-config.test.ts -t updateAgentSkillsAllowed`
Expected: FAIL — `updateAgentSkillsAllowed` is not exported.

- [ ] **Step 3: Extend AgentListEntry and add the function**

Open `electron/utils/agent-config.ts`. Find the `AgentListEntry` interface (lines 42-49) and replace with:

```ts
interface AgentListEntry extends Record<string, unknown> {
  id: string;
  name?: string;
  default?: boolean;
  workspace?: string;
  agentDir?: string;
  model?: string | AgentModelConfig;
  skills?: { allowed?: string[] };
}
```

Add a constant near the top of the file (after the imports) for the key validator:

```ts
const SKILL_KEY_PATTERN = /^[a-z0-9][a-z0-9_-]*$/;

function validateSkillKeys(keys: readonly string[]): void {
  for (const key of keys) {
    if (typeof key !== 'string' || !SKILL_KEY_PATTERN.test(key)) {
      throw new Error(`Invalid skill key: ${JSON.stringify(key)}`);
    }
  }
}
```

In `buildSnapshotFromConfig`, find the `agents.map((entry) => {` block (around line 513) and inside the returned object add the field after `channelTypes`:

```ts
      channelTypes: configuredChannels
        .filter((ct) => ownedChannels.has(ct))
        .map((channelType) => toUiChannelType(channelType)),
      ...(entry.skills?.allowed ? { skills: { allowed: [...entry.skills.allowed] } } : {}),
```

Add the new function after `updateAgentModel` (after line 694):

```ts
export async function updateAgentSkillsAllowed(
  agentId: string,
  allowedKeys: readonly string[],
): Promise<AgentsSnapshot> {
  validateSkillKeys(allowedKeys);
  return withConfigLock(async () => {
    const config = await readOpenClawConfig() as AgentConfigDocument;
    const { agentsConfig, entries } = normalizeAgentsConfig(config);
    const index = entries.findIndex((entry) => entry.id === agentId);
    if (index === -1) {
      throw new Error(`Agent "${agentId}" not found`);
    }

    const nextEntry: AgentListEntry = { ...entries[index] };
    if (allowedKeys.length === 0) {
      delete nextEntry.skills;
    } else {
      nextEntry.skills = { allowed: Array.from(new Set(allowedKeys)) };
    }

    entries[index] = nextEntry;

    config.agents = {
      ...agentsConfig,
      list: entries,
    };

    await writeOpenClawConfig(config);
    logger.info('Updated agent skills allowlist', { agentId, count: allowedKeys.length });
    return buildSnapshotFromConfig(config);
  });
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm test tests/unit/agent-config.test.ts -t updateAgentSkillsAllowed`
Expected: PASS — all 5 cases.

- [ ] **Step 5: Run full agent-config test suite to confirm no regressions**

Run: `pnpm test tests/unit/agent-config.test.ts`
Expected: PASS — existing tests still green.

- [ ] **Step 6: Commit**

```bash
git add electron/utils/agent-config.ts tests/unit/agent-config.test.ts
git commit -m "feat(agent-config): support per-agent skills.allowed allowlist"
```

---

## Task 4: IPC contract + handler

**Files:**
- Modify: `shared/host-api/contract.ts`
- Modify: `electron/services/agents-api.ts`
- Test: `tests/unit/agents-api.test.ts` (create if absent)

- [ ] **Step 1: Check whether agents-api test exists**

Run: `ls tests/unit/agents-api.test.ts`
If it exists, proceed to step 2. If not, create it now:

`tests/unit/agents-api.test.ts`:

```ts
import { beforeEach, describe, expect, it, vi } from 'vitest';

const {
  updateAgentSkillsAllowedMock,
  listAgentsSnapshotMock,
  debouncedReloadMock,
  gatewayStatus,
} = vi.hoisted(() => {
  const updateAgentSkillsAllowedMock = vi.fn();
  const listAgentsSnapshotMock = vi.fn();
  const debouncedReloadMock = vi.fn();
  return {
    updateAgentSkillsAllowedMock,
    listAgentsSnapshotMock,
    debouncedReloadMock,
    gatewayStatus: { state: 'running' as const },
  };
});

vi.mock('@electron/utils/agent-config', () => ({
  updateAgentSkillsAllowed: updateAgentSkillsAllowedMock,
  listAgentsSnapshot: listAgentsSnapshotMock,
}));

vi.mock('@electron/services/payload-utils', () => ({
  isRecord: (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value),
}));

import { createAgentsApi } from '@electron/services/agents-api';

describe('agents.updateSkills IPC', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    listAgentsSnapshotMock.mockResolvedValue({ agents: [], defaultAgentId: 'main' });
    updateAgentSkillsAllowedMock.mockResolvedValue({ agents: [], defaultAgentId: 'main' });
    gatewayStatus.state = 'running';
  });

  it('writes allowlist and returns snapshot', async () => {
    const api = createAgentsApi({
      gatewayManager: {
        getStatus: () => gatewayStatus,
        debouncedReload: debouncedReloadMock,
        restart: vi.fn(),
      } as never,
    });

    const result = await api.updateSkills({ id: 'main', allowed: ['web-search'] });

    expect(updateAgentSkillsAllowedMock).toHaveBeenCalledWith('main', ['web-search']);
    expect(result.success).toBe(true);
  });

  it('schedules gateway reload when gateway is running', async () => {
    const api = createAgentsApi({
      gatewayManager: {
        getStatus: () => gatewayStatus,
        debouncedReload: debouncedReloadMock,
        restart: vi.fn(),
      } as never,
    });

    await api.updateSkills({ id: 'main', allowed: ['x'] });
    expect(debouncedReloadMock).toHaveBeenCalledOnce();
  });

  it('skips gateway reload when gateway is stopped', async () => {
    gatewayStatus.state = 'stopped';
    const api = createAgentsApi({
      gatewayManager: {
        getStatus: () => gatewayStatus,
        debouncedReload: debouncedReloadMock,
        restart: vi.fn(),
      } as never,
    });

    await api.updateSkills({ id: 'main', allowed: ['x'] });
    expect(debouncedReloadMock).not.toHaveBeenCalled();
  });

  it('rejects missing id', async () => {
    const api = createAgentsApi({
      gatewayManager: {
        getStatus: () => gatewayStatus,
        debouncedReload: debouncedReloadMock,
        restart: vi.fn(),
      } as never,
    });

    await expect(api.updateSkills({ allowed: ['x'] } as never)).rejects.toThrow(/id is required/);
  });

  it('rejects missing allowed array', async () => {
    const api = createAgentsApi({
      gatewayManager: {
        getStatus: () => gatewayStatus,
        debouncedReload: debouncedReloadMock,
        restart: vi.fn(),
      } as never,
    });

    await expect(api.updateSkills({ id: 'main' } as never)).rejects.toThrow();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm test tests/unit/agents-api.test.ts`
Expected: FAIL — `api.updateSkills is not a function`.

- [ ] **Step 3: Add the IPC contract entry**

Open `shared/host-api/contract.ts`. Find the `AgentIdPayload` and `AgentChannelPayload` type aliases (around line 240-245). After them, add:

```ts
export type AgentUpdateSkillsPayload = { id: string; allowed: string[] };
```

Find the `agents:` block (around lines 748-756). Add a new entry:

```ts
  updateSkills: (payload: AgentUpdateSkillsPayload) => AgentSnapshotResult;
```

- [ ] **Step 4: Implement the IPC handler**

Open `electron/services/agents-api.ts`. Add `updateAgentSkillsAllowed` to the import from `../utils/agent-config` (line 3-13):

```ts
import {
  assignChannelToAgent,
  clearChannelBinding,
  createAgent,
  deleteAgentConfig,
  listAgentsSnapshot,
  removeAgentWorkspaceDirectory,
  resolveAccountIdForAgent,
  updateAgentModel,
  updateAgentName,
  updateAgentSkillsAllowed,
} from '../utils/agent-config';
```

Inside the returned object literal of `createAgentsApi` (after `updateModel` handler, around line 81), add:

```ts
    updateSkills: async (payload) => {
      const agentId = requireString(payload, 'id');
      if (!isRecord(payload) || !Array.isArray(payload.allowed)) {
        throw new Error('allowed must be an array of skill keys');
      }
      const allowed = payload.allowed.filter((k): k is string => typeof k === 'string');
      const snapshot = await updateAgentSkillsAllowed(agentId, allowed);
      scheduleGatewayReload(ctx, 'update-agent-skills');
      return { success: true, ...snapshot };
    },
```

- [ ] **Step 5: Run test to verify it passes**

Run: `pnpm test tests/unit/agents-api.test.ts`
Expected: PASS — all 5 cases.

- [ ] **Step 6: Type-check**

Run: `pnpm typecheck`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add shared/host-api/contract.ts electron/services/agents-api.ts tests/unit/agents-api.test.ts
git commit -m "feat(agents-api): add agents.updateSkills IPC handler"
```

---

## Task 5: Renderer store action

**Files:**
- Modify: `src/stores/agents.ts`

- [ ] **Step 1: Add the action**

Open `src/stores/agents.ts`. Find the `updateAgentModel` action (around line 84) and add `updateAgentSkills` immediately after it:

```ts
    updateAgentSkills: async (agentId: string, allowed: string[]) => {
      set({ error: null });
      try {
        const snapshot = await hostApi.agents.updateSkills(agentId, { allowed });
        set(applySnapshot(snapshot));
      } catch (error) {
        set({ error: String(error) });
        throw error;
      }
    },
```

- [ ] **Step 2: Type-check**

Run: `pnpm typecheck`
Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add src/stores/agents.ts
git commit -m "feat(agents-store): add updateAgentSkills action"
```

---

## Task 6: Extend ArtifactTab

**Files:**
- Modify: `src/stores/artifact-panel.ts`

- [ ] **Step 1: Add 'skills' to ArtifactTab and openSkills**

Open `src/stores/artifact-panel.ts`. Replace the `ArtifactTab` type line (line 20):

```ts
export type ArtifactTab = 'changes' | 'preview' | 'browser' | 'skills';
```

In the `ArtifactPanelState` interface (line 39 area), add after `openBrowser`:

```ts
  /** Open the skills tab. */
  openSkills: () => void;
```

In the implementation object (around line 75), add after `openBrowser`:

```ts
      openSkills: () => set({ open: true, tab: 'skills', focusedFile: get().focusedFile }),
```

- [ ] **Step 2: Type-check**

Run: `pnpm typecheck`
Expected: PASS — adding a union member is backwards-compatible.

- [ ] **Step 3: Commit**

```bash
git add src/stores/artifact-panel.ts
git commit -m "feat(artifact-panel): add 'skills' tab"
```

---

## Task 7: i18n keys

**Files:**
- Modify: `shared/i18n/locales/zh/chat.json`
- Modify: `shared/i18n/locales/en/chat.json`
- Modify: `shared/i18n/locales/ja/chat.json`
- Modify: `shared/i18n/locales/ru/chat.json`

- [ ] **Step 1: Add `artifactPanel.tabs.skills` and `agentSkills` namespace to zh**

Open `shared/i18n/locales/zh/chat.json`. Find the `artifactPanel.tabs` object and add:

```json
    "skills": "技能",
```

Then find a good insertion point (e.g. end of the chat namespace object) and add the `agentSkills` namespace:

```json
  "agentSkills": {
    "tabTitle": "技能 · {name}",
    "addButton": "添加技能",
    "emptyState": "该数字员工暂未配置任何技能",
    "coreLocked": "系统核心技能，删除需确认",
    "deleteConfirmTitle": "删除核心技能",
    "deleteConfirmBody": "核心技能「{name}」对系统运行至关重要，确定要删除吗？",
    "removed": "已移除技能「{name}」",
    "dialogTitle": "为「{name}」添加技能",
    "selectedCount": "已选 {selected} / {total}",
    "saveFailed": "保存失败：{message}",
    "removeFailed": "移除技能失败：{message}",
    "gatewayReloadFailed": "配置已保存，但网关重载失败，请手动重启 OpenClaw"
  },
```

- [ ] **Step 2: Add the same keys to en, ja, ru**

Open `shared/i18n/locales/en/chat.json`. In `artifactPanel.tabs` add:

```json
    "skills": "Skills",
```

Then add the `agentSkills` namespace with English values:

```json
  "agentSkills": {
    "tabTitle": "Skills · {name}",
    "addButton": "Add skill",
    "emptyState": "No skills configured for this agent",
    "coreLocked": "Core skill, deletion requires confirmation",
    "deleteConfirmTitle": "Delete core skill",
    "deleteConfirmBody": "「{name}」 is a core skill critical to the system. Remove it anyway?",
    "removed": "Removed skill 「{name}」",
    "dialogTitle": "Add skills for {name}",
    "selectedCount": "{selected} of {total} selected",
    "saveFailed": "Save failed: {message}",
    "removeFailed": "Failed to remove skill: {message}",
    "gatewayReloadFailed": "Saved, but gateway reload failed — restart OpenClaw manually"
  },
```

Open `shared/i18n/locales/ja/chat.json`. In `artifactPanel.tabs` add:

```json
    "skills": "スキル",
```

Then add the `agentSkills` namespace with Japanese values:

```json
  "agentSkills": {
    "tabTitle": "スキル · {name}",
    "addButton": "スキルを追加",
    "emptyState": "このデジタル従業員にはスキルが設定されていません",
    "coreLocked": "コアスキル — 削除には確認が必要です",
    "deleteConfirmTitle": "コアスキルを削除",
    "deleteConfirmBody": "「{name}」はシステムに必要なコアスキルです。本当に削除しますか？",
    "removed": "スキル「{name}」を削除しました",
    "dialogTitle": "「{name}」にスキルを追加",
    "selectedCount": "{selected} / {total} を選択中",
    "saveFailed": "保存に失敗しました：{message}",
    "removeFailed": "スキルの削除に失敗しました：{message}",
    "gatewayReloadFailed": "設定は保存されましたが、ゲートウェイの再ロードに失敗しました — OpenClaw を手動で再起動してください"
  },
```

Open `shared/i18n/locales/ru/chat.json`. In `artifactPanel.tabs` add:

```json
    "skills": "Навыки",
```

Then add the `agentSkills` namespace with Russian values:

```json
  "agentSkills": {
    "tabTitle": "Навыки · {name}",
    "addButton": "Добавить навык",
    "emptyState": "Для этого цифрового сотрудника не настроено ни одного навыка",
    "coreLocked": "Системный навык — для удаления требуется подтверждение",
    "deleteConfirmTitle": "Удалить системный навык",
    "deleteConfirmBody": "«{name}» — системный навык, необходимый для работы. Удалить его?",
    "removed": "Навык «{name}» удалён",
    "dialogTitle": "Добавить навыки для {name}",
    "selectedCount": "Выбрано {selected} из {total}",
    "saveFailed": "Не удалось сохранить: {message}",
    "removeFailed": "Не удалось удалить навык: {message}",
    "gatewayReloadFailed": "Настройки сохранены, но перезагрузка шлюза не удалась — перезапустите OpenClaw вручную"
  },
```

- [ ] **Step 3: Type-check**

Run: `pnpm typecheck`
Expected: PASS (i18next keys are typed loosely; check that JSON parses).

- [ ] **Step 4: Commit**

```bash
git add shared/i18n/locales/zh/chat.json shared/i18n/locales/en/chat.json shared/i18n/locales/ja/chat.json shared/i18n/locales/ru/chat.json
git commit -m "feat(i18n): add artifactPanel.tabs.skills and agentSkills namespace"
```

---

## Task 8: SkillListGrid extraction

**Files:**
- Create: `src/components/skills/SkillListGrid.tsx`
- Modify: `src/pages/Skills/SkillsManagement.tsx`

- [ ] **Step 1: Read the current grid implementation**

Open `src/pages/Skills/SkillsManagement.tsx` lines 640-710 to identify the rows block. Note the imports at the top of the file (Switch, Badge, Button, etc.). The extracted component must include the relevant imports.

- [ ] **Step 2: Create SkillListGrid**

Create `src/components/skills/SkillListGrid.tsx`:

```tsx
/**
 * Presentational skill grid used by both the global Skills page
 * (`SkillsManagement`) and the per-agent allowlist dialog
 * (`ManageAgentSkillsDialog`). Stateless and IPC-free.
 */
import { useMemo } from 'react';
import { Search, Star } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';
import type { Skill } from '@/types/skill';

export interface SkillListGridProps {
  skills: Skill[];
  selectedKeys: Set<string>;
  onToggle: (key: string) => void;
  lockedKeys: Set<string>;
  categories: string[];
  activeCategory: string | null;
  onCategoryChange: (cat: string | null) => void;
  searchTerm: string;
  onSearchChange: (term: string) => void;
  isLoading?: boolean;
}

export function SkillListGrid({
  skills,
  selectedKeys,
  onToggle,
  lockedKeys,
  categories,
  activeCategory,
  onCategoryChange,
  searchTerm,
  onSearchChange,
  isLoading,
}: SkillListGridProps) {
  const { t } = useTranslation('chat');

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return skills.filter((s) => {
      if (activeCategory && s.source !== activeCategory && s.marketplace?.provider !== activeCategory) {
        return false;
      }
      if (!q) return true;
      return s.name.toLowerCase().includes(q) || s.description.toLowerCase().includes(q);
    });
  }, [skills, activeCategory, searchTerm]);

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2 px-4 pt-4">
        <div className="relative min-w-0 flex-1">
          <Search className="absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={searchTerm}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={t('skills.searchPlaceholder', 'Search skills...')}
            className="h-8 pl-7 text-xs"
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-1 px-4">
        <Button
          size="sm"
          variant={activeCategory === null ? 'secondary' : 'ghost'}
          className="h-7 text-xs"
          onClick={() => onCategoryChange(null)}
        >
          {t('skills.allCategory', 'All')}
        </Button>
        {categories.map((cat) => (
          <Button
            key={cat}
            size="sm"
            variant={activeCategory === cat ? 'secondary' : 'ghost'}
            className="h-7 text-xs"
            onClick={() => onCategoryChange(cat)}
          >
            {cat}
          </Button>
        ))}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
        {isLoading ? (
          <div className="text-xs text-muted-foreground">{t('common.loading', 'Loading...')}</div>
        ) : filtered.length === 0 ? (
          <div className="text-xs text-muted-foreground">
            {t('skills.emptyFiltered', 'No skills match your filter')}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
            {filtered.map((skill) => {
              const isLocked = lockedKeys.has(skill.id);
              const isSelected = selectedKeys.has(skill.id);
              return (
                <div
                  key={skill.id}
                  className={cn(
                    'group flex items-start gap-3 rounded-md border p-3 transition-colors',
                    isSelected ? 'border-primary/30 bg-primary/5' : 'border-border',
                  )}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate font-medium text-sm">{skill.name}</span>
                      {skill.isCore ? <Star className="h-3 w-3 text-amber-500" /> : null}
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{skill.description}</p>
                  </div>
                  <Switch
                    checked={isSelected}
                    disabled={isLocked}
                    onCheckedChange={() => onToggle(skill.id)}
                    aria-label={skill.name}
                  />
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Refactor SkillsManagement.tsx to consume SkillListGrid**

Open `src/pages/Skills/SkillsManagement.tsx`. Locate the search input + category tabs + grid rendering block (around lines 600-710). Replace the entire rendered body inside the modal with:

```tsx
<SkillListGrid
  skills={filteredSkills}
  selectedKeys={new Set(enabledIds)}
  lockedKeys={new Set(coreIds)}
  onToggle={handleToggleSkill}
  categories={categories}
  activeCategory={activeCategory}
  onCategoryChange={setActiveCategory}
  searchTerm={searchTerm}
  onSearchChange={setSearchTerm}
  isLoading={loading}
/>
```

Add at the top of the file:

```ts
import { SkillListGrid } from '@/components/skills/SkillListGrid';
```

Add the following helper variables in the component body if not already present:

```ts
const coreIds = useMemo(() => filteredSkills.filter((s) => s.isCore).map((s) => s.id), [filteredSkills]);
const enabledIds = useMemo(() => filteredSkills.filter((s) => s.enabled).map((s) => s.id), [filteredSkills]);
const categories = useMemo(() => Array.from(new Set(filteredSkills.map((s) => s.source ?? s.marketplace?.provider ?? 'unknown'))), [filteredSkills]);
```

(Adjust variable names to match existing code in the file; do not introduce new state.)

- [ ] **Step 4: Type-check**

Run: `pnpm typecheck`
Expected: PASS.

- [ ] **Step 5: Smoke test the Skills page**

Run: `pnpm dev`
Open Settings → Skills. Verify the skill list renders, search filters, categories switch, and toggles still work.

- [ ] **Step 6: Commit**

```bash
git add src/components/skills/SkillListGrid.tsx src/pages/Skills/SkillsManagement.tsx
git commit -m "refactor(skills): extract SkillListGrid from SkillsManagement"
```

---

## Task 9: SkillCard component

**Files:**
- Create: `src/components/agents/SkillCard.tsx`

- [ ] **Step 1: Create SkillCard**

Create `src/components/agents/SkillCard.tsx`:

```tsx
import { Lock, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import type { Skill } from '@/types/skill';

export interface SkillCardProps {
  skill: Skill;
  onDelete: (skill: Skill) => void;
}

/**
 * One skill card in the per-agent grid. Compact by default; on hover/focus,
 * the description and delete button fade in. The skill name is rendered in
 * full (no truncation) per spec.
 */
export function SkillCard({ skill, onDelete }: SkillCardProps) {
  const { t } = useTranslation('chat');

  return (
    <div
      data-testid="agent-skill-card"
      data-skill-id={skill.id}
      className={cn(
        'group relative flex h-full min-h-[88px] flex-col rounded-lg border bg-card p-3 shadow-sm transition-colors',
        skill.isCore ? 'border-primary/30 bg-primary/5' : 'border-border hover:border-foreground/20',
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 flex-1 items-start gap-1.5">
          <span className="break-words text-sm font-medium leading-tight">{skill.name}</span>
          {skill.isCore ? (
            <Lock
              className="mt-0.5 h-3 w-3 shrink-0 text-amber-500"
              aria-label={t('agentSkills.coreLocked', 'System core skill')}
            />
          ) : null}
        </div>
      </div>

      <p
        className={cn(
          'mt-2 text-xs text-muted-foreground transition-opacity',
          'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100',
        )}
      >
        {skill.description}
      </p>

      <button
        type="button"
        data-testid="agent-skill-delete"
        onClick={() => onDelete(skill)}
        aria-label={t('agentSkills.deleteConfirmTitle', 'Delete skill')}
        className={cn(
          'absolute bottom-2 right-2 inline-flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground transition-opacity hover:bg-destructive/10 hover:text-destructive focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-destructive',
          'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100',
        )}
      >
        <Trash2 className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
```

- [ ] **Step 2: Type-check**

Run: `pnpm typecheck`
Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add src/components/agents/SkillCard.tsx
git commit -m "feat(agent-skills): add SkillCard with hover-revealed delete"
```

---

## Task 10: AgentSkillsTab component

**Files:**
- Create: `src/components/agents/AgentSkillsTab.tsx`

- [ ] **Step 1: Create AgentSkillsTab**

Create `src/components/agents/AgentSkillsTab.tsx`:

```tsx
import { useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useAgentsStore } from '@/stores/agents';
import { useSkillsStore } from '@/stores/skills';
import { computeAgentSkillDefault } from '@electron/utils/agent-skills';
import type { AgentSummary } from '@/types/agent';
import type { Skill } from '@/types/skill';
import { ManageAgentSkillsDialog } from './ManageAgentSkillsDialog';
import { SkillCard } from './SkillCard';

export interface AgentSkillsTabProps {
  agent: AgentSummary | null;
}

export function AgentSkillsTab({ agent }: AgentSkillsTabProps) {
  const { t } = useTranslation('chat');
  const allSkills = useSkillsStore((s) => s.skills);
  const fetchSkills = useSkillsStore((s) => s.fetchSkills);
  const updateAgentSkills = useAgentsStore((s) => s.updateAgentSkills);
  const [addOpen, setAddOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<Skill | null>(null);

  // Lazy fetch on first mount
  useMemo(() => {
    if (allSkills.length === 0) {
      void fetchSkills();
    }
  }, [allSkills.length, fetchSkills]);

  const effectiveAllowedKeys = useMemo(() => {
    if (!agent) return [] as string[];
    const persisted = agent.skills?.allowed;
    if (persisted) return persisted;
    return computeAgentSkillDefault({
      globalEnabledKeys: new Set(allSkills.filter((s) => s.enabled).map((s) => s.id)),
      allSkillKeys: new Set(allSkills.map((s) => s.id)),
      coreKeys: new Set(allSkills.filter((s) => s.isCore).map((s) => s.id)),
    });
  }, [agent, allSkills]);

  const allowedSkills = useMemo(
    () => allSkills.filter((s) => effectiveAllowedKeys.includes(s.id)),
    [allSkills, effectiveAllowedKeys],
  );

  const handleDeleteRequest = (skill: Skill) => {
    if (skill.isCore) {
      setPendingDelete(skill);
      return;
    }
    void performDelete(skill);
  };

  const performDelete = async (skill: Skill) => {
    if (!agent) return;
    const previousKeys = effectiveAllowedKeys;
    const nextKeys = previousKeys.filter((k) => k !== skill.id);
    try {
      await updateAgentSkills(agent.id, nextKeys);
      toast.success(t('agentSkills.removed', `Removed skill ${skill.name}`));
    } catch (error) {
      toast.error(
        t('agentSkills.removeFailed', 'Failed to remove skill: {message}', {
          message: error instanceof Error ? error.message : String(error),
        }),
      );
      // The store did not update; re-render will reflect previousKeys naturally.
      void previousKeys;
    }
  };

  if (!agent) {
    return <div className="p-6 text-sm text-muted-foreground">{t('agentSkills.emptyState', 'No skills configured for this agent')}</div>;
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex shrink-0 items-center justify-between gap-2 border-b border-black/5 px-4 py-2 dark:border-white/10">
        <h2 className="truncate text-sm font-semibold">
          {t('agentSkills.tabTitle', `Skills · {name}`, { name: agent.name })}
        </h2>
        <Button
          size="sm"
          variant="outline"
          onClick={() => setAddOpen(true)}
          data-testid="agent-skills-add"
          aria-label={t('agentSkills.addButton', 'Add skill')}
        >
          <Plus className="mr-1 h-3.5 w-3.5" />
          {t('agentSkills.addButton', 'Add skill')}
        </Button>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        {allowedSkills.length === 0 ? (
          <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
            {t('agentSkills.emptyState', 'No skills configured for this agent')}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {allowedSkills.map((skill) => (
              <SkillCard key={skill.id} skill={skill} onDelete={handleDeleteRequest} />
            ))}
          </div>
        )}
      </div>

      <ManageAgentSkillsDialog
        open={addOpen}
        agent={agent}
        initialAllowed={effectiveAllowedKeys}
        onClose={() => setAddOpen(false)}
      />

      <ConfirmDialog
        open={pendingDelete !== null}
        title={t('agentSkills.deleteConfirmTitle', 'Delete core skill')}
        message={t('agentSkills.deleteConfirmBody', `Core skill {name} is critical. Remove it anyway?`, {
          name: pendingDelete?.name ?? '',
        })}
        confirmLabel={t('agentSkills.deleteConfirmTitle', 'Delete')}
        cancelLabel={t('common.cancel', 'Cancel')}
        variant="destructive"
        onCancel={() => setPendingDelete(null)}
        onConfirm={async () => {
          if (pendingDelete) {
            await performDelete(pendingDelete);
            setPendingDelete(null);
          }
        }}
      />
    </div>
  );
}
```

- [ ] **Step 2: Type-check**

Run: `pnpm typecheck`
Expected: PASS (the import path `@electron/utils/agent-skills` should resolve via the path alias configured in `tsconfig.json`; verify by running typecheck before commit).

- [ ] **Step 3: Commit**

```bash
git add src/components/agents/AgentSkillsTab.tsx
git commit -m "feat(agent-skills): add AgentSkillsTab with grid + add button"
```

---

## Task 11: ManageAgentSkillsDialog (add flow)

**Files:**
- Create: `src/components/agents/ManageAgentSkillsDialog.tsx`

- [ ] **Step 1: Create ManageAgentSkillsDialog**

Create `src/components/agents/ManageAgentSkillsDialog.tsx`:

```tsx
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { SkillListGrid } from '@/components/skills/SkillListGrid';
import { useAgentsStore } from '@/stores/agents';
import { useSkillsStore } from '@/stores/skills';
import type { AgentSummary } from '@/types/agent';

export interface ManageAgentSkillsDialogProps {
  open: boolean;
  agent: AgentSummary;
  initialAllowed: string[];
  onClose: () => void;
}

export function ManageAgentSkillsDialog({
  open,
  agent,
  initialAllowed,
  onClose,
}: ManageAgentSkillsDialogProps) {
  const { t } = useTranslation('chat');
  const allSkills = useSkillsStore((s) => s.skills);
  const updateAgentSkills = useAgentsStore((s) => s.updateAgentSkills);

  const [searchTerm, setSearchTerm] = useState('');
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [draft, setDraft] = useState<Set<string>>(() => new Set(initialAllowed));

  // Re-initialize draft when initialAllowed changes (agent switch)
  useEffect(() => {
    setDraft(new Set(initialAllowed));
  }, [initialAllowed, open]);

  const categories = useMemo(
    () => Array.from(new Set(allSkills.map((s) => s.source ?? s.marketplace?.provider ?? 'unknown'))),
    [allSkills],
  );

  const lockedKeys = useMemo(() => new Set(allSkills.filter((s) => s.isCore).map((s) => s.id)), [allSkills]);

  const handleToggle = (key: string) => {
    if (lockedKeys.has(key)) return; // defense in depth
    setDraft((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        // Per spec: this dialog only adds; toggling off a pre-checked skill is no-op
        return prev;
      }
      next.add(key);
      return next;
    });
  };

  const handleSave = async () => {
    try {
      await updateAgentSkills(agent.id, Array.from(draft));
      onClose();
    } catch (error) {
      toast.error(
        t('agentSkills.saveFailed', 'Save failed: {message}', {
          message: error instanceof Error ? error.message : String(error),
        }),
      );
    }
  };

  const total = allSkills.length;
  const selected = draft.size;

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {t('agentSkills.dialogTitle', `Add skills for {name}`, { name: agent.name })}
          </DialogTitle>
        </DialogHeader>

        <div className="max-h-[60vh] min-h-0">
          <SkillListGrid
            skills={allSkills}
            selectedKeys={draft}
            onToggle={handleToggle}
            lockedKeys={lockedKeys}
            categories={categories}
            activeCategory={activeCategory}
            onCategoryChange={setActiveCategory}
            searchTerm={searchTerm}
            onSearchChange={setSearchTerm}
          />
        </div>

        <DialogFooter className="flex items-center justify-between">
          <span className="text-xs text-muted-foreground">
            {t('agentSkills.selectedCount', `{selected} of {total} selected`, { selected, total })}
          </span>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={onClose}>
              {t('common.cancel', 'Cancel')}
            </Button>
            <Button onClick={handleSave} data-testid="agent-skills-dialog-save">
              {t('agentSkills.addButton', 'Add skill')}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
```

Note: `computeAgentSkillDefault` is NOT imported here — `initialAllowed` is computed by the parent `AgentSkillsTab` and passed in. Do not add unused imports.

- [ ] **Step 2: Type-check**

Run: `pnpm typecheck`
Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add src/components/agents/ManageAgentSkillsDialog.tsx
git commit -m "feat(agent-skills): add ManageAgentSkillsDialog add-only dialog"
```

---

## Task 12: Mount skills tab in ArtifactPanel

**Files:**
- Modify: `src/components/file-preview/ArtifactPanel.tsx`

- [ ] **Step 1: Add imports**

Open `src/components/file-preview/ArtifactPanel.tsx`. Update the lucide-react import (line 21) to add the skills icon:

```ts
import { Eye, FileEdit, FolderOpen, FolderTree, Puzzle, X } from 'lucide-react';
```

Add the new component import after the existing WorkspaceBrowserBody import (line 31):

```ts
import { AgentSkillsTab } from '@/components/agents/AgentSkillsTab';
```

- [ ] **Step 2: Add the tab button**

After the workspace tab button (after line 107), add:

```tsx
          <PanelTabButton
            testId="artifact-panel-tab-skills"
            icon={<Puzzle className="h-3.5 w-3.5" />}
            label={t('artifactPanel.tabs.skills', '技能')}
            active={visibleTab === 'skills'}
            onClick={() => setTab('skills')}
          />
```

- [ ] **Step 3: Mount the tab content**

After the workspace browser div (after line 142), add a new div:

```tsx
        <div className={cn('h-full min-h-0', visibleTab !== 'skills' && 'hidden')}>
          <AgentSkillsTab agent={agent} />
        </div>
```

- [ ] **Step 4: Update requestedTab logic**

Find the line `const requestedTab = !WORKSPACE_BROWSER_ENABLED && tab === 'browser' ? 'changes' : tab;` (line 54). The skills tab should always be available (not gated on a flag), so no change is needed — the existing logic already lets `'skills'` pass through.

- [ ] **Step 5: Type-check**

Run: `pnpm typecheck`
Expected: PASS.

- [ ] **Step 6: Smoke test**

Run: `pnpm dev`. Open the chat, expand the right panel, confirm:
- 4 tabs visible (变更 / 预览 / 工作空间 / 技能)
- Click 技能 → see grid of skill cards
- Hover a card → delete button + description fade in
- Click non-core delete → toast confirms removal
- Click `[+]` → dialog opens with pre-checked items
- Click `工作空间` → grid unmounts, file tree shows

- [ ] **Step 7: Commit**

```bash
git add src/components/file-preview/ArtifactPanel.tsx
git commit -m "feat(artifact-panel): mount skills tab"
```

---

## Task 13: Component tests for AgentSkillsTab

**Files:**
- Create: `tests/unit/agent-skills-tab.test.tsx`

- [ ] **Step 1: Write component tests**

Create `tests/unit/agent-skills-tab.test.tsx`:

```tsx
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AgentSummary } from '@/types/agent';
import type { Skill } from '@/types/skill';

const { mockSkills, mockUpdateAgentSkills, mockFetchSkills } = vi.hoisted(() => ({
  mockSkills: [] as Skill[],
  mockUpdateAgentSkills: vi.fn(),
  mockFetchSkills: vi.fn(),
}));

vi.mock('@/stores/skills', () => ({
  useSkillsStore: Object.assign(
    (selector: (s: { skills: Skill[]; fetchSkills: () => Promise<void> }) => unknown) =>
      selector({ skills: mockSkills, fetchSkills: mockFetchSkills }),
    {
      getState: () => ({ skills: mockSkills, fetchSkills: mockFetchSkills }),
    },
  ),
}));

vi.mock('@/stores/agents', () => ({
  useAgentsStore: (selector: (s: { updateAgentSkills: typeof mockUpdateAgentSkills }) => unknown) =>
    selector({ updateAgentSkills: mockUpdateAgentSkills }),
}));

import { AgentSkillsTab } from '@/components/agents/AgentSkillsTab';

function makeSkill(overrides: Partial<Skill>): Skill {
  return {
    id: overrides.id ?? 'skill-x',
    name: overrides.name ?? 'Skill X',
    description: overrides.description ?? 'Description',
    enabled: overrides.enabled ?? true,
    isCore: overrides.isCore ?? false,
    ...overrides,
  } as Skill;
}

function makeAgent(overrides: Partial<AgentSummary> = {}): AgentSummary {
  return {
    id: 'main',
    name: 'Main',
    isDefault: true,
    modelDisplay: 'gpt-4',
    inheritedModel: false,
    workspace: '/tmp/ws',
    agentDir: '/tmp/agent',
    mainSessionKey: 'desk:main',
    channelTypes: [],
    ...overrides,
  };
}

describe('AgentSkillsTab', () => {
  beforeEach(() => {
    mockSkills.length = 0;
    mockUpdateAgentSkills.mockReset();
    mockFetchSkills.mockReset();
  });

  it('renders empty state when no skills configured', () => {
    mockSkills.push(makeSkill({ id: 'a', enabled: true }));
    render(<AgentSkillsTab agent={makeAgent({ skills: { allowed: [] } })} />);
    expect(screen.getByText(/No skills configured/i)).toBeTruthy();
  });

  it('renders full skill name without truncation', () => {
    mockSkills.push(makeSkill({ id: 'long', name: 'this-is-a-very-long-skill-name-without-truncation', enabled: true }));
    render(<AgentSkillsTab agent={makeAgent({ skills: { allowed: ['long'] } })} />);
    expect(screen.getByText('this-is-a-very-long-skill-name-without-truncation')).toBeTruthy();
  });

  it('renders all allowed skills as cards', () => {
    mockSkills.push(
      makeSkill({ id: 'a', enabled: true }),
      makeSkill({ id: 'b', enabled: true }),
    );
    render(<AgentSkillsTab agent={makeAgent({ skills: { allowed: ['a', 'b'] } })} />);
    expect(screen.getAllByTestId('agent-skill-card')).toHaveLength(2);
  });

  it('uses smart-default when skills.allowed is absent', () => {
    mockSkills.push(
      makeSkill({ id: 'a', enabled: true }),
      makeSkill({ id: 'b', enabled: false, isCore: true }),
      makeSkill({ id: 'c', enabled: false }),
    );
    render(<AgentSkillsTab agent={makeAgent()} />);
    // a (globally enabled) + b (core) → 2 cards
    expect(screen.getAllByTestId('agent-skill-card')).toHaveLength(2);
  });

  it('shows confirmation dialog when deleting isCore skill', async () => {
    const user = userEvent.setup();
    mockSkills.push(makeSkill({ id: 'core', isCore: true, name: 'Core Skill' }));
    render(<AgentSkillsTab agent={makeAgent({ skills: { allowed: ['core'] } })} />);
    const card = screen.getByTestId('agent-skill-card');
    await user.hover(card);
    await user.click(within(card).getByTestId('agent-skill-delete'));
    expect(screen.getByText(/Core Skill/)).toBeTruthy();
  });

  it('deletes non-core skill immediately', async () => {
    const user = userEvent.setup();
    mockUpdateAgentSkills.mockResolvedValue(undefined);
    mockSkills.push(makeSkill({ id: 'plain', name: 'Plain' }));
    render(<AgentSkillsTab agent={makeAgent({ skills: { allowed: ['plain'] } })} />);
    const card = screen.getByTestId('agent-skill-card');
    await user.hover(card);
    await user.click(within(card).getByTestId('agent-skill-delete'));
    expect(mockUpdateAgentSkills).toHaveBeenCalledWith('main', []);
  });
});
```

- [ ] **Step 2: Run tests to verify they pass**

Run: `pnpm test tests/unit/agent-skills-tab.test.tsx`
Expected: PASS — all 6 cases.

- [ ] **Step 3: Commit**

```bash
git add tests/unit/agent-skills-tab.test.tsx
git commit -m "test(agent-skills): add AgentSkillsTab component tests"
```

---

## Task 14: End-to-end smoke

**Files:** (no file changes — manual verification)

- [ ] **Step 1: Run the full unit test suite**

Run: `pnpm test`
Expected: All previously-passing tests still pass; the new tests added in this plan also pass. (16 pre-existing failures noted in the migration session are unrelated and out of scope.)

- [ ] **Step 2: Run typecheck**

Run: `pnpm typecheck`
Expected: PASS.

- [ ] **Step 3: Run lint**

Run: `pnpm lint`
Expected: PASS (or only pre-existing warnings).

- [ ] **Step 4: Manual end-to-end check**

Run: `pnpm dev`. Verify:
1. Agent selector in chat top bar — switch between two agents.
2. Open the right panel; confirm the `技能` tab appears.
3. Click into the 技能 tab — see the grid.
4. Hover a non-core card → click delete → card disappears, config.yaml updated.
5. Hover an isCore card → click delete → confirmation dialog → confirm → card disappears.
6. Click `[+ 添加技能]` → dialog opens with pre-checked items → toggle a new one → click 添加 → grid updated.
7. Restart `pnpm dev` → open agent → grid matches last-saved state.

- [ ] **Step 5: Final commit**

If any lint fixes or doc tweaks were needed during the smoke:

```bash
git add -A
git commit -m "chore: post-implementation cleanup"
```

Otherwise, no commit — implementation is complete.

---

## Self-Review Notes

**Spec coverage:**

| Spec section | Task |
|---|---|
| §2 Architecture | Tasks 3, 4, 5 |
| §3 Data Model | Tasks 2, 3 |
| §4.1 技能 tab in ArtifactPanel | Tasks 6, 7, 12 |
| §4.2 AgentSkillsTab content | Task 10 |
| §4.3 SkillCard hover-delete + isCore confirm | Tasks 9, 10 |
| §4.4 ManageAgentSkillsDialog add-only | Task 11 |
| §4.5 SkillListGrid extraction | Task 8 |
| §4.6 i18n keys | Task 7 |
| §5 Wiring (read path, single-skill remove, add flow) | Tasks 4, 5, 10, 11 |
| §6 Error handling | Tasks 3 (validation), 10 (toast rollback) |
| §7 Testing (unit + component + integration) | Tasks 1, 3, 4, 13 + manual Task 14 |

**Type consistency:** `Skill.id` used as the allowlist key throughout. `AgentSummary.skills.allowed: string[]` matches between Tasks 2, 3, 5, 10, 11. The IPC payload `AgentUpdateSkillsPayload` is used identically in Tasks 4 (contract), 4 (handler), and 5 (store call).

**Out-of-scope items** (per spec §8): not implemented — global toggle behavior, telemetry, bulk-edit, reordering, in-grid search, collapse button.