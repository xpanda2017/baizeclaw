import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useAgentsStore } from '@/stores/agents';
import { useSkillsStore } from '@/stores/skills';
import { computeAgentSkillDefault } from '@electron/utils/agent-skills';
import type { AgentSummary } from '@/types/agent';
import type { Skill } from '@/types/skill';
import { SkillCard } from './SkillCard';

export interface AgentSkillsTabProps {
  agent: AgentSummary | null;
}

export function AgentSkillsTab({ agent }: AgentSkillsTabProps) {
  const { t } = useTranslation('chat');
  const allSkills = useSkillsStore((s) => s.skills);
  const fetchSkills = useSkillsStore((s) => s.fetchSkills);
  const updateAgentSkills = useAgentsStore((s) => s.updateAgentSkills);
  const [pendingDisable, setPendingDisable] = useState<Skill | null>(null);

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

  const allowedSet = useMemo(
    () => new Set(effectiveAllowedKeys),
    [effectiveAllowedKeys],
  );

  // Lock "initial allowlist snapshot" used for sorting. The snapshot only
  // resets when the agent changes (agent.id differs), so toggling a Switch
  // does NOT re-sort the list — only the agent context switch does.
  // We use useMemo keyed on agent?.id so the cached `effectiveAllowedKeys`
  // value is frozen between agent switches. Toggling a Switch does not
  // change agent?.id nor allSkills, so the snapshot stays cached.
  // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional freeze on agent.id
  const sortSnapshotKeys = useMemo(() => effectiveAllowedKeys, [agent?.id]);

  const sortedSkills = useMemo(() => {
    const sortSet = new Set(sortSnapshotKeys);
    const allowed: Skill[] = [];
    const notAllowed: Skill[] = [];
    for (const skill of allSkills) {
      if (sortSet.has(skill.id)) {
        allowed.push(skill);
      } else {
        notAllowed.push(skill);
      }
    }
    return [...allowed, ...notAllowed];
  }, [allSkills, sortSnapshotKeys]);

  const handleToggle = async (skill: Skill, nextEnabled: boolean) => {
    if (!agent) return;
    // Disabling a core skill requires explicit confirmation
    if (!nextEnabled && skill.isCore) {
      setPendingDisable(skill);
      return;
    }
    await performToggle(skill, nextEnabled);
  };

  const performToggle = async (skill: Skill, nextEnabled: boolean) => {
    if (!agent) return;
    const nextKeys = nextEnabled
      ? Array.from(new Set([...effectiveAllowedKeys, skill.id]))
      : effectiveAllowedKeys.filter((k) => k !== skill.id);
    try {
      await updateAgentSkills(agent.id, nextKeys);
      toast.success(
        nextEnabled
          ? t('agentSkills.added', 'Added skill {{name}}', { name: skill.name })
          : t('agentSkills.removed', 'Removed skill {{name}}', { name: skill.name }),
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      toast.error(
        nextEnabled
          ? t('agentSkills.addFailed', 'Failed to add skill: {{message}}', { message })
          : t('agentSkills.removeFailed', 'Failed to remove skill: {{message}}', { message }),
      );
    }
  };

  if (!agent) {
    return (
      <div className="p-6 text-sm text-muted-foreground">
        {t('agentSkills.emptyState', 'No skills configured for this agent')}
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex shrink-0 items-center justify-between gap-2 border-b border-black/5 px-4 py-2 dark:border-white/10">
        <h2 className="truncate text-sm font-semibold">
          {t('agentSkills.tabTitle', `Skills · {{name}}`, { name: agent.name })}
        </h2>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        {allSkills.length === 0 ? (
          <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
            {t('agentSkills.emptyState', 'No skills configured for this agent')}
          </div>
        ) : (
          <div className="flex flex-col">
            {sortedSkills.map((skill) => (
              <SkillCard
                key={skill.id}
                skill={skill}
                enabled={allowedSet.has(skill.id)}
                onToggle={(next) => handleToggle(skill, next)}
              />
            ))}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={pendingDisable !== null}
        title={t('agentSkills.deleteConfirmTitle', 'Delete core skill')}
        message={t(
          'agentSkills.deleteConfirmBody',
          `Core skill {{name}} is critical. Remove it anyway?`,
          {
            name: pendingDisable?.name ?? '',
          },
        )}
        confirmLabel={t('agentSkills.deleteConfirmAction', 'Delete')}
        cancelLabel={t('common.cancel', 'Cancel')}
        variant="destructive"
        onCancel={() => setPendingDisable(null)}
        onConfirm={async () => {
          if (pendingDisable) {
            await performToggle(pendingDisable, false);
            setPendingDisable(null);
          }
        }}
      />
    </div>
  );
}
