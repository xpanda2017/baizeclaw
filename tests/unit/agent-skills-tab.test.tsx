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
    // The destructive delete must NOT fire until the user confirms.
    expect(mockUpdateAgentSkills).not.toHaveBeenCalled();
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
