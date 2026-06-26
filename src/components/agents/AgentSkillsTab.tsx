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
