import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { useAgentsStore } from '@/stores/agents';
import { useSkillsStore } from '@/stores/skills';
import type { AgentSummary } from '@/types/agent';
import type { Skill } from '@/types/skill';
import { SkillCard } from './SkillCard';

export interface ManageAgentSkillsDialogProps {
  open: boolean;
  agent: AgentSummary;
  initialAllowed: string[];
  onClose: () => void;
}

function categoryOf(skill: Skill): string {
  return skill.source ?? skill.marketplace?.provider ?? 'unknown';
}

interface CategoryChipProps {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}

function CategoryChip({ active, onClick, children }: CategoryChipProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'h-7 rounded-full border px-3 text-xs font-medium transition-colors',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
        active
          ? 'border-primary bg-primary text-primary-foreground'
          : 'border-black/10 dark:border-white/10 bg-background hover:bg-black/5 dark:hover:bg-white/5',
      )}
    >
      {children}
    </button>
  );
}

/**
 * ManageAgentSkillsDialog — add-only per-agent skill allowlist editor.
 *
 * Built as an inline card grid + search + category-filter UI (no SkillListGrid
 * reuse — see `src/components/skills/SkillListGrid.tsx` header note).
 * Core/locked skills render disabled; non-locked cards toggle membership in
 * a `draft` Set. "Add skill" calls `updateAgentSkills(agent.id, Array.from(draft))`
 * and closes on success, toasting on failure.
 */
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

  // Re-seed draft when dialog opens or the upstream allowlist changes
  // (e.g. user switches to a different agent in the parent).
  useEffect(() => {
    setDraft(new Set(initialAllowed));
  }, [initialAllowed, open]);

  const categories = useMemo(
    () => Array.from(new Set(allSkills.map(categoryOf))),
    [allSkills],
  );

  const lockedKeys = useMemo(
    () => new Set(allSkills.filter((s) => s.isCore).map((s) => s.id)),
    [allSkills],
  );

  const handleToggle = (key: string) => {
    if (lockedKeys.has(key)) return;
    setDraft((prev) => (prev.has(key) ? prev : new Set(prev).add(key)));
  };

  const handleSave = async () => {
    try {
      await updateAgentSkills(agent.id, Array.from(draft));
      onClose();
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      toast.error(t('agentSkills.saveFailed', 'Save failed: {{message}}', { message }));
    }
  };

  const filtered = useMemo(() => {
    const needle = searchTerm.trim().toLowerCase();
    return allSkills.filter((s) => {
      if (activeCategory && categoryOf(s) !== activeCategory) return false;
      if (!needle) return true;
      return (
        s.name.toLowerCase().includes(needle) ||
        s.description.toLowerCase().includes(needle)
      );
    });
  }, [allSkills, searchTerm, activeCategory]);

  const total = allSkills.length;
  const selected = draft.size;

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => { if (!nextOpen) onClose(); }}>
      <DialogContent
        data-testid="agent-skills-dialog"
        className="w-[calc(100%-2rem)] max-w-2xl rounded-lg border bg-surface-modal p-0 shadow-lg"
      >
        <div className="flex flex-col gap-3 p-6 pb-4">
          <DialogTitle className="text-lg font-semibold">
            {t('agentSkills.dialogTitle', 'Add skills for {{name}}', { name: agent.name })}
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            {t(
              'agentSkills.dialogDescription',
              'Pick additional skills to enable for this agent. Core skills are always available.',
            )}
          </DialogDescription>

          <div className="flex flex-col gap-2">
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={t('composer.skillSearchPlaceholder', 'Search skills')}
              data-testid="agent-skills-dialog-search"
              className="h-9 rounded-md border border-black/10 dark:border-white/10 bg-background px-3 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            />
            <div
              className="flex flex-wrap gap-1.5"
              data-testid="agent-skills-dialog-categories"
            >
              <CategoryChip active={activeCategory === null} onClick={() => setActiveCategory(null)}>
                {t('agentSkills.allCategories', 'All')}
              </CategoryChip>
              {categories.map((cat) => (
                <CategoryChip
                  key={cat}
                  active={activeCategory === cat}
                  onClick={() => setActiveCategory(cat)}
                >
                  {cat}
                </CategoryChip>
              ))}
            </div>
          </div>
        </div>

        <div className="max-h-[60vh] min-h-0 overflow-y-auto px-6 pb-2">
          {filtered.length === 0 ? (
            <div className="flex h-32 items-center justify-center text-sm text-muted-foreground">
              {t('composer.skillEmpty', 'No matching skills found')}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map((skill) => {
                const locked = lockedKeys.has(skill.id);
                const selectedAlready = draft.has(skill.id);
                return (
                  <button
                    key={skill.id}
                    type="button"
                    onClick={() => handleToggle(skill.id)}
                    disabled={locked}
                    aria-pressed={selectedAlready}
                    data-testid="agent-skills-dialog-card"
                    data-skill-id={skill.id}
                    className={cn(
                      'group/agent-skill-card block w-full rounded-lg text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
                      locked && 'cursor-not-allowed opacity-60',
                      selectedAlready && 'ring-2 ring-primary',
                    )}
                  >
                    <SkillCard skill={skill} onDelete={() => {}} />
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-black/5 px-6 py-3 dark:border-white/10">
          <span className="text-xs text-muted-foreground" data-testid="agent-skills-dialog-count">
            {t('agentSkills.selectedCount', '{{selected}} of {{total}} selected', { selected, total })}
          </span>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={onClose} data-testid="agent-skills-dialog-cancel">
              {t('common.cancel', 'Cancel')}
            </Button>
            <Button onClick={handleSave} data-testid="agent-skills-dialog-save">
              {t('agentSkills.addButton', 'Add skill')}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}