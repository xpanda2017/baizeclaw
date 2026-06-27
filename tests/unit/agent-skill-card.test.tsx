import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { Skill } from '@/types/skill';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (_key: string, defaultValue?: string | { defaultValue?: string }) =>
      typeof defaultValue === 'string' ? defaultValue : defaultValue?.defaultValue ?? '',
  }),
}));

import { SkillCard } from '@/components/agents/SkillCard';

function makeSkill(overrides: Partial<Skill> = {}): Skill {
  return {
    id: overrides.id ?? 'skill-x',
    name: overrides.name ?? 'Skill X',
    description: overrides.description ?? 'A description',
    enabled: overrides.enabled ?? true,
    isCore: overrides.isCore ?? false,
    icon: overrides.icon ?? '🧩',
    ...overrides,
  } as Skill;
}

describe('SkillCard', () => {
  it('renders skill name and description', () => {
    render(
      <SkillCard
        skill={makeSkill({ name: 'browser', description: 'Browser automation' })}
        enabled={true}
        onToggle={() => {}}
      />,
    );
    expect(screen.getByText('browser')).toBeTruthy();
    expect(screen.getByText('Browser automation')).toBeTruthy();
  });

  it('renders skill name (truncation allowed in row layout)', () => {
    const longName = 'this-is-a-very-long-skill-name-without-truncation';
    render(
      <SkillCard
        skill={makeSkill({ name: longName })}
        enabled={true}
        onToggle={() => {}}
      />,
    );
    expect(screen.getByText(longName)).toBeTruthy();
  });

  it('shows Switch checked when enabled is true', () => {
    render(
      <SkillCard
        skill={makeSkill()}
        enabled={true}
        onToggle={() => {}}
      />,
    );
    const sw = screen.getByTestId('agent-skill-switch');
    expect(sw.getAttribute('data-state')).toBe('checked');
  });

  it('shows Switch unchecked when enabled is false', () => {
    render(
      <SkillCard
        skill={makeSkill()}
        enabled={false}
        onToggle={() => {}}
      />,
    );
    const sw = screen.getByTestId('agent-skill-switch');
    expect(sw.getAttribute('data-state')).toBe('unchecked');
  });

  it('invokes onToggle(false) when Switch is clicked while enabled', async () => {
    const user = userEvent.setup();
    const onToggle = vi.fn();
    render(
      <SkillCard
        skill={makeSkill()}
        enabled={true}
        onToggle={onToggle}
      />,
    );
    await user.click(screen.getByTestId('agent-skill-switch'));
    expect(onToggle).toHaveBeenCalledTimes(1);
    expect(onToggle).toHaveBeenCalledWith(false);
  });

  it('invokes onToggle(true) when Switch is clicked while disabled', async () => {
    const user = userEvent.setup();
    const onToggle = vi.fn();
    render(
      <SkillCard
        skill={makeSkill()}
        enabled={false}
        onToggle={onToggle}
      />,
    );
    await user.click(screen.getByTestId('agent-skill-switch'));
    expect(onToggle).toHaveBeenCalledTimes(1);
    expect(onToggle).toHaveBeenCalledWith(true);
  });

  it('renders Lock icon for core skills', () => {
    render(
      <SkillCard
        skill={makeSkill({ isCore: true, name: 'Core Skill' })}
        enabled={true}
        onToggle={() => {}}
      />,
    );
    expect(screen.getByTestId('agent-skill-core-lock')).toBeTruthy();
  });

  it('does not crash when description is empty', () => {
    render(
      <SkillCard
        skill={makeSkill({ name: 'no-desc', description: '' })}
        enabled={true}
        onToggle={() => {}}
      />,
    );
    expect(screen.getByText('no-desc')).toBeTruthy();
    expect(screen.getByTestId('agent-skill-card')).toBeTruthy();
  });

  it('applies row layout (flex items-center)', () => {
    render(
      <SkillCard
        skill={makeSkill()}
        enabled={true}
        onToggle={() => {}}
      />,
    );
    const card = screen.getByTestId('agent-skill-card');
    const className = card.className;
    expect(className).toContain('flex');
    expect(className).toContain('items-center');
  });

  it('applies core-skill background for core skills', () => {
    render(
      <SkillCard
        skill={makeSkill({ isCore: true })}
        enabled={true}
        onToggle={() => {}}
      />,
    );
    const card = screen.getByTestId('agent-skill-card');
    expect(card.className).toContain('bg-primary/5');
  });
});