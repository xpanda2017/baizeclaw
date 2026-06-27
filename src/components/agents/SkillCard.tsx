import { Lock } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import type { Skill } from '@/types/skill';
import { Switch } from '@/components/ui/switch';

export interface SkillCardProps {
  skill: Skill;
  /** true = currently in the agent's allowlist, Switch shows ON */
  enabled: boolean;
  /** Triggered on Switch toggle: true = add to allowlist, false = remove from allowlist */
  onToggle: (next: boolean) => void;
}

/**
 * One skill row in the per-agent allowlist list. Single-line layout
 * (icon + name/description + Switch). Name and description use
 * `truncate` because the row height is fixed by the Switch height.
 */
export function SkillCard({ skill, enabled, onToggle }: SkillCardProps) {
  const { t } = useTranslation('chat');

  return (
    <div
      data-testid="agent-skill-card"
      data-skill-id={skill.id}
      className={cn(
        'flex items-center gap-3 rounded-md px-3 py-2 transition-colors',
        skill.isCore ? 'bg-primary/5' : 'hover:bg-black/[0.03] dark:hover:bg-white/[0.03]',
      )}
    >
      {/* Left: icon */}
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-xl">
        {skill.icon || '🧩'}
      </div>

      {/* Middle: name + description (stacked) */}
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-center gap-1.5">
          <h3 className="truncate text-sm font-medium text-foreground">{skill.name}</h3>
          {skill.isCore ? (
            <Lock
              data-testid="agent-skill-core-lock"
              className="h-3 w-3 shrink-0 text-amber-500"
              aria-label={t('agentSkills.coreLocked', 'System core skill')}
            />
          ) : null}
        </div>
        <p className="truncate text-xs text-muted-foreground">{skill.description}</p>
      </div>

      {/* Right: Switch */}
      <div className="shrink-0">
        <Switch
          checked={enabled}
          onCheckedChange={onToggle}
          aria-label={t('agentSkills.toggleSwitch', 'Toggle skill {{name}}', {
            name: skill.name,
          })}
          data-testid="agent-skill-switch"
          data-skill-switch-state={enabled ? 'on' : 'off'}
        />
      </div>
    </div>
  );
}
