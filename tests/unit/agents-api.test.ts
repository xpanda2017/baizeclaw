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

  it('filters non-string entries from allowed', async () => {
    const api = createAgentsApi({
      gatewayManager: {
        getStatus: () => gatewayStatus,
        debouncedReload: debouncedReloadMock,
        restart: vi.fn(),
      } as never,
    });

    // Cast to bypass TS — tests the runtime defense-in-depth filter
    await api.updateSkills({ id: 'main', allowed: ['web-search', 42, null, 'pdf'] } as never);

    expect(updateAgentSkillsAllowedMock).toHaveBeenCalledWith('main', ['web-search', 'pdf']);
  });
});
