import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AgentSummary } from '@/types/agent';
import type { Skill } from '@/types/skill';

const { mockSkills, mockUpdateAgentSkills, mockFetchSkills, mockDefaultSkills } = vi.hoisted(() => ({
  mockSkills: [] as Skill[],
  mockUpdateAgentSkills: vi.fn(),
  mockFetchSkills: vi.fn(),
  mockDefaultSkills: [] as string[],
}));

vi.mock('@/components/ui/dialog', async () => {
  const React = await vi.importActual<typeof import('react')>('react');
  const DialogStateContext = React.createContext(true);

  return {
    Dialog: ({ open, children }: { open: boolean; children: React.ReactNode }) => (
      <DialogStateContext.Provider value={open}>{children}</DialogStateContext.Provider>
    ),
    DialogContent: ({ children, className }: { children: React.ReactNode; className?: string }) => {
      const open = React.useContext(DialogStateContext);
      if (!open) return null;
      return (
        <div data-state={open ? 'open' : 'closed'} className={className}>
          {children}
        </div>
      );
    },
    DialogDescription: ({ children, ...props }: React.HTMLAttributes<HTMLParagraphElement>) => (
      <p {...props}>{children}</p>
    ),
    DialogTitle: ({ children, ...props }: React.HTMLAttributes<HTMLHeadingElement>) => (
      <h2 {...props}>{children}</h2>
    ),
  };
});

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (_key: string, defaultValue?: string) => defaultValue ?? '',
  }),
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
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
  useAgentsStore: (selector: (s: {
    updateAgentSkills: typeof mockUpdateAgentSkills;
    defaultSkills: string[];
  }) => unknown) =>
    selector({ updateAgentSkills: mockUpdateAgentSkills, defaultSkills: mockDefaultSkills }),
}));

import { AgentSkillsTab } from '@/components/agents/AgentSkillsTab';

function makeSkill(overrides: Partial<Skill> = {}): Skill {
  return {
    id: overrides.id ?? 'skill-x',
    name: overrides.name ?? 'Skill X',
    description: overrides.description ?? 'A description',
    enabled: overrides.enabled ?? true,
    isCore: overrides.isCore ?? false,
    ...overrides,
  } as Skill;
}

function makeAgent(overrides: Partial<AgentSummary> = {}): AgentSummary {
  return {
    id: overrides.id ?? 'main',
    name: overrides.name ?? 'Main',
    isDefault: true,
    modelDisplay: 'gpt-4',
    inheritedModel: false,
    workspace: '/tmp/ws',
    agentDir: '/tmp/agent',
    mainSessionKey: 'desk:main',
    channelTypes: [],
    ...overrides,
  } as AgentSummary;
}

function findCardBySkillId(skillId: string) {
  const card = screen
    .getAllByTestId('agent-skill-card')
    .find((el) => el.getAttribute('data-skill-id') === skillId);
  if (!card) {
    throw new Error(`Card with data-skill-id="${skillId}" not found`);
  }
  return card;
}

describe('AgentSkillsTab', () => {
  beforeEach(() => {
    mockSkills.length = 0;
    mockUpdateAgentSkills.mockReset();
    mockFetchSkills.mockReset();
    mockDefaultSkills.length = 0;
  });

  it('renders all available skills (not just allowed ones)', () => {
    mockSkills.push(
      makeSkill({ id: 'a', enabled: true }),
      makeSkill({ id: 'b', enabled: true }),
      makeSkill({ id: 'c', isCore: true }),
    );
    render(<AgentSkillsTab agent={makeAgent({ skills: ['a', 'c'] })} />);
    expect(screen.getAllByTestId('agent-skill-card')).toHaveLength(3);
    expect(screen.getAllByTestId('agent-skill-switch').length).toBeGreaterThanOrEqual(3);
  });

  it('reflects enabled state via Switch data-state', () => {
    mockSkills.push(
      makeSkill({ id: 'a', enabled: true }),
      makeSkill({ id: 'b', enabled: true }),
    );
    render(<AgentSkillsTab agent={makeAgent({ skills: ['a'] })} />);
    const cardA = findCardBySkillId('a');
    const cardB = findCardBySkillId('b');
    const swA = within(cardA).getByTestId('agent-skill-switch');
    const swB = within(cardB).getByTestId('agent-skill-switch');
    expect(swA.getAttribute('data-state')).toBe('checked');
    expect(swB.getAttribute('data-state')).toBe('unchecked');
  });

  it('enable toggle: adds skill to allowlist and calls updateAgentSkills', async () => {
    const user = userEvent.setup();
    mockUpdateAgentSkills.mockResolvedValue(undefined);
    mockSkills.push(makeSkill({ id: 'a', enabled: true }));
    render(<AgentSkillsTab agent={makeAgent({ skills: [] })} />);
    const card = findCardBySkillId('a');
    const sw = within(card).getByTestId('agent-skill-switch');
    await user.click(sw);
    expect(mockUpdateAgentSkills).toHaveBeenCalledTimes(1);
    expect(mockUpdateAgentSkills).toHaveBeenCalledWith('main', ['a']);
  });

  it('disable toggle (non-core): removes skill from allowlist immediately', async () => {
    const user = userEvent.setup();
    mockUpdateAgentSkills.mockResolvedValue(undefined);
    mockSkills.push(makeSkill({ id: 'a', enabled: true }));
    render(<AgentSkillsTab agent={makeAgent({ skills: ['a'] })} />);
    const card = findCardBySkillId('a');
    const sw = within(card).getByTestId('agent-skill-switch');
    await user.click(sw);
    expect(mockUpdateAgentSkills).toHaveBeenCalledTimes(1);
    expect(mockUpdateAgentSkills).toHaveBeenCalledWith('main', []);
    expect(screen.queryByTestId('confirm-dialog-confirm-button')).toBeNull();
  });

  it('disable toggle (core): opens confirm dialog, does NOT call updateAgentSkills yet', async () => {
    const user = userEvent.setup();
    mockUpdateAgentSkills.mockResolvedValue(undefined);
    mockSkills.push(makeSkill({ id: 'core', isCore: true, name: 'Core Skill' }));
    render(<AgentSkillsTab agent={makeAgent({ skills: ['core'] })} />);
    const card = findCardBySkillId('core');
    const sw = within(card).getByTestId('agent-skill-switch');
    await user.click(sw);
    expect(mockUpdateAgentSkills).not.toHaveBeenCalled();
    const confirmBtn = await screen.findByTestId('confirm-dialog-confirm-button');
    expect(confirmBtn).toBeTruthy();
  });

  it('confirm dialog: clicking confirm calls updateAgentSkills to remove core skill', async () => {
    const user = userEvent.setup();
    mockUpdateAgentSkills.mockResolvedValue(undefined);
    mockSkills.push(makeSkill({ id: 'core', isCore: true, name: 'Core Skill' }));
    render(<AgentSkillsTab agent={makeAgent({ skills: ['core'] })} />);
    const card = findCardBySkillId('core');
    const sw = within(card).getByTestId('agent-skill-switch');
    await user.click(sw);
    const confirmBtn = await screen.findByTestId('confirm-dialog-confirm-button');
    await user.click(confirmBtn);
    expect(mockUpdateAgentSkills).toHaveBeenCalledTimes(1);
    expect(mockUpdateAgentSkills).toHaveBeenCalledWith('main', []);
    await waitFor(() => {
      expect(screen.queryByTestId('confirm-dialog-confirm-button')).toBeNull();
    });
  });

  it('confirm dialog: clicking cancel keeps allowlist unchanged', async () => {
    const user = userEvent.setup();
    mockUpdateAgentSkills.mockResolvedValue(undefined);
    mockSkills.push(makeSkill({ id: 'core', isCore: true, name: 'Core Skill' }));
    render(<AgentSkillsTab agent={makeAgent({ skills: ['core'] })} />);
    const card = findCardBySkillId('core');
    const sw = within(card).getByTestId('agent-skill-switch');
    await user.click(sw);
    const cancelBtn = await screen.findByTestId('confirm-dialog-cancel-button');
    await user.click(cancelBtn);
    expect(mockUpdateAgentSkills).not.toHaveBeenCalled();
    await waitFor(() => {
      expect(screen.queryByTestId('confirm-dialog-cancel-button')).toBeNull();
    });
  });

  it('inherits from defaults.skills when agent.skills is undefined', () => {
    // 模拟 store 中 defaultSkills = ['a', 'b']
    mockDefaultSkills.push('a', 'b');
    mockSkills.push(
      makeSkill({ id: 'a', enabled: true }),
      makeSkill({ id: 'b', enabled: true }),
      makeSkill({ id: 'c', enabled: true }),
    );
    // agent.skills 未传（undefined） → 继承 defaults
    render(<AgentSkillsTab agent={makeAgent()} />);
    expect(screen.getAllByTestId('agent-skill-card')).toHaveLength(3);
    const cardA = findCardBySkillId('a');
    const cardB = findCardBySkillId('b');
    const cardC = findCardBySkillId('c');
    expect(within(cardA).getByTestId('agent-skill-switch').getAttribute('data-state')).toBe(
      'checked',
    );
    expect(within(cardB).getByTestId('agent-skill-switch').getAttribute('data-state')).toBe(
      'checked',
    );
    expect(within(cardC).getByTestId('agent-skill-switch').getAttribute('data-state')).toBe(
      'unchecked',
    );
  });

  it('respects explicit empty skills array (no inheritance from defaults)', () => {
    // 即使 defaultSkills 有 'a'，agent.skills=[] 显式清空（合法值）
    mockDefaultSkills.push('a', 'b');
    mockSkills.push(
      makeSkill({ id: 'a', enabled: true }),
      makeSkill({ id: 'b', enabled: true }),
    );
    render(<AgentSkillsTab agent={makeAgent({ skills: [] })} />);
    const cardA = findCardBySkillId('a');
    const cardB = findCardBySkillId('b');
    expect(within(cardA).getByTestId('agent-skill-switch').getAttribute('data-state')).toBe(
      'unchecked',
    );
    expect(within(cardB).getByTestId('agent-skill-switch').getAttribute('data-state')).toBe(
      'unchecked',
    );
  });

  it('renders empty state when allSkills is empty', () => {
    render(<AgentSkillsTab agent={makeAgent({ skills: ['a'] })} />);
    expect(screen.getByText(/No skills configured/i)).toBeTruthy();
  });

  it('renders empty state when agent is null', () => {
    mockSkills.push(makeSkill({ id: 'a', enabled: true }));
    render(<AgentSkillsTab agent={null} />);
    expect(screen.getByText(/No skills configured/i)).toBeTruthy();
  });

  it('sorts enabled skills before disabled ones on initial load', () => {
    // allSkills 顺序：a (普通, 不在 allowed), b (普通, 在 allowed), c (普通, 不在 allowed), d (普通, 在 allowed)
    // 期望渲染顺序：b, d, a, c（先 allowed 再 notAllowed）
    mockSkills.push(
      makeSkill({ id: 'a', name: 'Alpha' }),
      makeSkill({ id: 'b', name: 'Bravo' }),
      makeSkill({ id: 'c', name: 'Charlie' }),
      makeSkill({ id: 'd', name: 'Delta' }),
    );
    render(<AgentSkillsTab agent={makeAgent({ skills: ['b', 'd'] })} />);
    const cards = screen.getAllByTestId('agent-skill-card');
    const order = cards.map((el) => el.getAttribute('data-skill-id'));
    expect(order).toEqual(['b', 'd', 'a', 'c']);
  });

  it('does not re-sort when a skill is toggled (within same agent)', async () => {
    // 初始 allowed=['b', 'd'] → 顺序 [b, d, a, c]
    // toggle 'a' 后（点击 Switch），即使 updateAgentSkills 让 allowed 变为 ['a','b','d']
    // 顺序仍应保持 [b, d, a, c]，因为排序基于初始 allowlist 快照
    const user = userEvent.setup();
    mockUpdateAgentSkills.mockResolvedValue(undefined);
    mockSkills.push(
      makeSkill({ id: 'a', name: 'Alpha' }),
      makeSkill({ id: 'b', name: 'Bravo' }),
      makeSkill({ id: 'c', name: 'Charlie' }),
      makeSkill({ id: 'd', name: 'Delta' }),
    );
    render(<AgentSkillsTab agent={makeAgent({ skills: ['b', 'd'] })} />);

    const orderBefore = screen
      .getAllByTestId('agent-skill-card')
      .map((el) => el.getAttribute('data-skill-id'));
    expect(orderBefore).toEqual(['b', 'd', 'a', 'c']);

    // toggle 'a' to enabled（点击 'a' 的 Switch）
    const cardA = screen
      .getAllByTestId('agent-skill-card')
      .find((el) => el.getAttribute('data-skill-id') === 'a');
    expect(cardA).toBeDefined();
    const switchA = within(cardA!).getByTestId('agent-skill-switch');
    await user.click(switchA);

    // 顺序仍应是初始的 [b, d, a, c]（即使 updateAgentSkills 已调用）
    const orderAfter = screen
      .getAllByTestId('agent-skill-card')
      .map((el) => el.getAttribute('data-skill-id'));
    expect(orderAfter).toEqual(['b', 'd', 'a', 'c']);
  });

  it('re-sorts when switching to a different agent', () => {
    mockSkills.push(
      makeSkill({ id: 'a', name: 'Alpha' }),
      makeSkill({ id: 'b', name: 'Bravo' }),
      makeSkill({ id: 'c', name: 'Charlie' }),
      makeSkill({ id: 'd', name: 'Delta' }),
    );

    // agent1: allowed=['b', 'd'] → 顺序 [b, d, a, c]
    const { rerender } = render(
      <AgentSkillsTab
        agent={makeAgent({ id: 'agent1', skills: ['b', 'd'] })}
      />,
    );
    expect(
      screen
        .getAllByTestId('agent-skill-card')
        .map((el) => el.getAttribute('data-skill-id')),
    ).toEqual(['b', 'd', 'a', 'c']);

    // 切换到 agent2: allowed=['a', 'c'] → 顺序应变为 [a, c, b, d]
    rerender(
      <AgentSkillsTab
        agent={makeAgent({ id: 'agent2', skills: ['a', 'c'] })}
      />,
    );
    expect(
      screen
        .getAllByTestId('agent-skill-card')
        .map((el) => el.getAttribute('data-skill-id')),
    ).toEqual(['a', 'c', 'b', 'd']);
  });
});
