# Settings Page Tab Restructuring — Design Spec

**Date:** 2026-06-23
**Status:** Approved (pending PRD write-up)
**Scope:** Restructure the BaizeClaw Settings page to use a left-sidebar tab layout, matching the EasyClaw reference image. Move the existing `/models` route content into Settings as a new "自定义模型" tab. No new features are introduced.

---

## 1. Background

The current BaizeClaw Settings page (`src/pages/Settings/index.tsx`) is a single vertical scrolling page containing five sections: 通用 (Appearance), 网关 (Gateway), 开发者 (Developer, dev-mode-gated), 更新 (Updates), 关于 (About). The Models page (`src/pages/Models/index.tsx`) is a separate top-level route at `/models` with AI Providers and Token Usage History.

The product team wants to:
- Match the EasyClaw reference layout (left sidebar + right content).
- Convert the existing Settings sections into left-sidebar tabs.
- Add a new "自定义模型" tab whose content comes from the current Models page.
- Hide the existing `/models` sidebar entry since Models content now lives inside Settings.

This is a pure restructuring effort — no new features, no behavioral changes.

---

## 2. Goals & Non-Goals

### Goals
- Settings page uses a left-sidebar tab layout matching the reference image.
- Five tabs: 通用, 网关, 更新, 关于, 自定义模型.
- Current tab is reflected in the URL (deep-linkable, browser-back works).
- Existing i18n keys are reused; new keys are limited to the tab labels and a Models page title.
- Existing component-level tests and Playwright E2E coverage continue to pass with updated selectors.

### Non-Goals
- No new settings items (技能自动更新 / 专家自动更新 / 防休眠 / 邀请码 are out of scope for this PRD).
- No design-token changes (color, spacing, typography stay as defined in `src/styles/globals.css`).
- No changes to data persistence or backend API calls.
- No change to which routes are exposed in the global Sidebar aside from hiding `/models`.

---

## 3. Information Architecture

### 3.1 Routing

| Route                    | Tab Content            | Component                          |
|--------------------------|------------------------|------------------------------------|
| `/settings`              | redirect → `/settings/general` | `<Navigate>` in `Settings/index.tsx` |
| `/settings/general`      | 通用                   | `GeneralTab.tsx`                   |
| `/settings/gateway`      | 网关                   | `GatewayTab.tsx`                   |
| `/settings/update`       | 更新                   | `UpdateTab.tsx`                    |
| `/settings/about`        | 关于                   | `AboutTab.tsx`                     |
| `/settings/models`       | 自定义模型             | `ModelsTab.tsx`                    |
| `/models`                | redirect → `/settings/models` | `<Navigate>` in `App.tsx`   |

### 3.2 Tab Content Mapping

| Tab             | Source Section (current Settings page) | Notes |
|-----------------|----------------------------------------|-------|
| 通用 (General)   | Theme, Language, Launch at startup, Dev Mode toggle | Dev Mode toggle moved from Gateway section to General (it's a global "unlock dev features" switch). |
| 网关 (Gateway)   | Gateway status, port, restart, logs, auto-start; dev-mode-gated: proxy, gateway token, OpenClaw CLI command, Doctor, telemetry viewer | All dev-mode-gated content stays inside Gateway tab (they are all gateway-adjacent). |
| 更新 (Update)    | `<UpdateSettings />` component + auto-check-update switch | Unchanged behavior. |
| 关于 (About)     | App name, version, docs/github/faq links | Unchanged behavior. |
| 自定义模型 (Custom Models) | Entire current `/models` page (ProvidersSettings + Token Usage History) | Page H1 changes from "Models" to "自定义模型" / "Custom Models". |

---

## 4. Architecture

### 4.1 Directory Layout

```
src/pages/Settings/
  index.tsx                      # Layout shell: top bar + left tab nav + right outlet
  tabs/
    GeneralTab.tsx               # 通用
    GatewayTab.tsx               # 网关 (incl. dev-mode-gated sub-panels)
    UpdateTab.tsx                # 更新
    AboutTab.tsx                 # 关于
    ModelsTab.tsx                # 自定义模型 (wraps ProvidersSettings + token usage hook)
  useTokenUsageHistory.ts        # NEW hook, extracted from Models/index.tsx
```

### 4.2 Component Responsibilities

- **`Settings/index.tsx`** (layout shell, ~80 lines): renders top bar (back button + title "设置"), left vertical tab list, and `<Outlet />` for the active tab. Active tab is derived from URL via React Router. No business logic lives here.
- **`GeneralTab.tsx`**: pulls from `useSettingsStore` for theme/language/launchAtStartup/devModeUnlocked. Owns the `handleLanguageChange` toast logic currently in `Settings/index.tsx`.
- **`GatewayTab.tsx`**: pulls from `useSettingsStore`, `useGatewayStore`, and `hostApi`. Owns proxy draft state, telemetry viewer state, doctor invocation, CLI command fetch, logs panel, gateway token refresh — all logic currently in `Settings/index.tsx` Gateway + Developer sections.
- **`UpdateTab.tsx`**: renders `<UpdateSettings />` and the auto-check-update switch.
- **`AboutTab.tsx`**: renders app name, version (via `useUpdateStore`), external links.
- **`ModelsTab.tsx`**: renders `<ProvidersSettings />` and the token-usage history chart/list using the new `useTokenUsageHistory` hook.

### 4.3 State and Data Flow

- All persistent settings state remains in `useSettingsStore` (Zustand) — no changes.
- Gateway state remains in `useGatewayStore`.
- Update state remains in `useUpdateStore`.
- `useTokenUsageHistory` is a new local hook that encapsulates: fetch lifecycle (retry, safety timeout), visibility-aware auto-refresh (15 s interval + focus/visibilitychange listeners), state stabilization (`resolveStableUsageHistory`), and `trackUiEvent` calls. It is consumed only by `ModelsTab.tsx`. Signature:
  ```ts
  function useTokenUsageHistory(): {
    usageHistory: UsageHistoryEntry[];
    filteredUsageHistory: UsageHistoryEntry[];
    usageGroups: UsageGroup[];
    usageLoading: boolean;
    usageRefreshing: boolean;
    safeUsagePage: number;
    usageTotalPages: number;
    pagedUsageHistory: UsageHistoryEntry[];
    visibleUsageHistory: UsageHistoryEntry[];
    // setters for groupBy/window/page, refreshNonce
  }
  ```

### 4.4 Routing Changes (`src/App.tsx`)

Replace the current single `<Route path="/settings/*" element={<Settings />} />` with nested routes:

```tsx
<Route path="/settings/*" element={<Settings />}>
  <Route index element={<Navigate to="general" replace />} />
  <Route path="general" element={<GeneralTab />} />
  <Route path="gateway" element={<GatewayTab />} />
  <Route path="update" element={<UpdateTab />} />
  <Route path="about" element={<AboutTab />} />
  <Route path="models" element={<ModelsTab />} />
</Route>
<Route path="/models" element={<Navigate to="/settings/models" replace />} />
```

The `Settings` layout component is updated to include `<Outlet />` from `react-router-dom`.

### 4.5 Sidebar Update (`src/components/layout/Sidebar.tsx`)

Remove the Models entry from `coreNavItems` (the rail comment already notes "Models lives in the chat page top-right, not in the rail"; we are confirming this and additionally ensuring the legacy `/models` direct route is no longer referenced).

---

## 5. UI / Interaction

### 5.1 Layout

The Settings page uses a two-column layout inside the existing page container (`-m-6 dark:bg-background h-[calc(100vh-2.5rem)] overflow-hidden`):

```
┌──────────────────────────────────────────────────────────────┐
│ ← 返回                                  设置                  │  top bar
├──────────────┬───────────────────────────────────────────────┤
│ ⚡ 通用       │                                                │
│ 🧩 自定义模型 │        <Outlet />  (active tab content)        │
│ 🌐 网关       │                                                │
│ ⬆ 更新       │                                                │
│ ℹ 关于       │                                                │
│              │                                                │
└──────────────┴───────────────────────────────────────────────┘
```

Tab width: ~180 px. Active tab uses `bg-zinc-200/80 text-foreground` (matching `SIDEBAR_CELL_ACTIVE` token). Vertical list with icon + label. Icons: `Zap` (通用), `Puzzle` or `Cpu` (自定义模型), `Network` (网关), `RefreshCw` (更新), `Info` (关于). Active tab style matches the existing Sidebar cell convention so the visual language stays consistent.

### 5.2 Top Bar

- Left: `<` 返回 button (calls `navigate(-1)` or `navigate('/')` — same behavior as the current page top bar in the reference image).
- Center: "设置" H1 in `text-foreground font-serif font-normal tracking-tight`.

### 5.3 Tab Content Patterns

- Each tab keeps the existing `max-w-5xl mx-auto` content width and the existing section styling (`text-3xl font-serif text-foreground`, `Separator bg-black/5 dark:bg-white/5`).
- `GeneralTab` reuses the existing `Button`, `Switch`, `Input`, `Label`, `Separator` from `@/components/ui/*`.
- `GatewayTab` reuses the existing Doctor / telemetry viewer / proxy panels exactly as they exist today.

### 5.4 State Preservation Across Tab Switch

Switching tabs does NOT reset in-tab state (e.g., proxy draft values, telemetry entries, doctor result, logs content) — because each tab is mounted by React Router's `<Outlet />`, switching tabs unmounts the previous tab. To preserve state across switches (e.g., user opens logs, switches tabs, comes back), in-tab draft state can be lifted to `useSettingsStore` for ephemeral UI state OR left as-is (simpler; acceptable since v1 only requires no regressions). **Decision:** leave as-is. Logs panel auto-collapses on tab switch is acceptable for v1.

---

## 6. i18n

New keys (added to all four locales: `en`, `zh`, `ja`, `ru` under `settings.json`):

```json
{
  "tabs": {
    "general": "通用",
    "models": "自定义模型",
    "gateway": "网关",
    "update": "更新",
    "about": "关于"
  },
  "pageTitle": {
    "models": "自定义模型",
    "modelsSubtitle": "配置 AI 模型提供商并查看使用统计"
  }
}
```

Existing keys (`title`, `subtitle`, `appearance.*`, `gateway.*`, `updates.*`, `advanced.*`, `developer.*`, `about.*`) are reused unchanged.

---

## 7. Testing Strategy

### 7.1 Unit / Integration
- Existing `useSettingsStore`, `useGatewayStore`, `useUpdateStore` tests are unaffected.
- New `useTokenUsageHistory` hook gets its own Vitest spec covering: idle → loading → done transition, retry on empty, retry on error, safety timeout, visibilitychange pause/resume, focus refresh.

### 7.2 E2E (Playwright)
Per project rule "Any user-visible UI change should include or update an Electron E2E spec":

- New spec `tests/e2e/settings-tabs.spec.ts`:
  - Navigate to `/settings` → URL becomes `/settings/general`, 通用 content visible.
  - Click each tab → URL changes, content updates, no console errors.
  - Direct-load `/settings/models` → 渲染 Providers + Token Usage.
  - Direct-load `/models` → URL becomes `/settings/models`.
  - Sidebar does NOT show `/models` entry.
  - All existing settings data-testid selectors (e.g., `settings-proxy-toggle`, `settings-dev-mode-switch`) still work after being moved to `GatewayTab` / `GeneralTab`.

### 7.3 Manual Visual
- Confirm the left-sidebar tab list matches the reference image proportion (180 px wide, vertical list, active state).
- Confirm switching tabs does not flash / scroll-jump.

---

## 8. Risks & Mitigations

| Risk | Mitigation |
|------|-----------|
| Existing Playwright E2E selectors break after section moves | Keep all `data-testid` strings identical to current implementation; only relocate them inside the new tab files. |
| Refreshing `/models` link breaks installed shortcuts / deep links | Add `<Route path="/models" element={<Navigate to="/settings/models" replace />} />` in `App.tsx`. |
| Token Usage History hook extraction breaks `trackUiEvent` payloads | Hook keeps the same `trackUiEvent('models.token_usage_fetch_*', {...})` event names and payload shape. |
| Sidebar entry removal surprises users used to direct `/models` access | Direct URLs redirect; sidebar entry is the only removed surface. Document in release notes. |
| Tab switch loses in-tab draft state | Acceptable for v1; document as known limitation in the PRD. |

---

## 9. Out of Scope (deferred)

- New settings items shown in the reference image (技能自动更新, 专家自动更新, 防休眠, 邀请码).
- Sidebar reference image tabs (账单与用量, 云端备份/恢复, 安全) — these belong to other product pages, not Settings.
- Theming/styling changes beyond reusing existing tokens.
- Internationalization of new developer / telemetry / doctor text inside dev-mode-gated panels.

---

## 10. Open Questions

None — all clarifications resolved during brainstorming (tab list, no-new-features decision, route consolidation).