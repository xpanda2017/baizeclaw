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
