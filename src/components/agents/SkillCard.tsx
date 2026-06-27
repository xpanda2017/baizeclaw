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
 * One skill card in the per-agent grid. Description is always visible
 * (clamped to 2 lines) and the right side hosts a Switch that toggles
 * the skill in or out of the agent's allowlist. The skill name renders
 * in full (no truncation) per spec.
 */
export function SkillCard({ skill, enabled, onToggle }: SkillCardProps) {
  const { t } = useTranslation('chat');

  return (
    <div
      data-testid="agent-skill-card"
      data-skill-id={skill.id}
      className={cn(
        'rounded-lg border bg-card p-3 shadow-sm transition-colors',
        skill.isCore ? 'border-primary/30 bg-primary/5' : 'border-border hover:border-foreground/20',
      )}
    >
      <div className="flex items-start gap-3">
        {/* Left: icon */}
        <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-black/[0.04] text-2xl dark:bg-white/[0.06]">
          {skill.icon || '🧩'}
        </div>

        {/* Middle: name + description */}
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex items-center gap-1.5">
            <h3 className="break-words text-sm font-semibold leading-tight text-foreground">
              {skill.name}
            </h3>
            {skill.isCore ? (
              <Lock
                data-testid="agent-skill-core-lock"
                className="h-3 w-3 shrink-0 text-amber-500"
                aria-label={t('agentSkills.coreLocked', 'System core skill')}
              />
            ) : null}
          </div>
          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
            {skill.description}
          </p>
        </div>

        {/* Right: Switch */}
        <div className="shrink-0 pt-1">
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
    </div>
  );
}