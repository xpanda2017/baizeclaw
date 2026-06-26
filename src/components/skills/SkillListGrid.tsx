/**
 * Presentational skill list/table used by the global Skills page
 * (`SkillsManagement`). Stateless and IPC-free: callers pass the
 * already-filtered/sorted skill list and per-row callbacks.
 *
 * NOTE: This component is intentionally close in shape to the
 * `SkillsManagement` inline table it replaces (header row + rows
 * with name/type/version/status/actions columns), NOT a card grid.
 * The per-agent allowlist dialog (Task 11) builds its own card grid
 * on top of `SkillCard` rather than reusing this table component.
 */
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { Lock, MoreHorizontal, Puzzle } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';
import type { Skill } from '@/types/skill';
import { resolveSkillType } from '@/pages/Skills/skillType';

export interface SkillListGridRowActions {
  onOpenDetail: () => void;
  onOpenFolder: () => void;
  onCopyPath: () => void;
  onUninstall?: () => void;
}

export interface SkillListGridProps {
  skills: Skill[];
  searchQuery: string;
  /** Render the empty state with `t('management.noSkillsSearch')` (default). */
  hasActiveSearch?: boolean;
  onOpenDetail: (skill: Skill) => void;
  onToggle: (skillId: string, enabled: boolean) => void;
  onUpdate?: (skill: Skill) => void;
  onOpenFolder: (skill: Skill) => void;
  onCopyPath: (skill: Skill) => void;
  onUninstall?: (skill: Skill) => void;
}

function canUninstallSkill(skill: Skill): boolean {
  return (skill.source || '').trim().toLowerCase() === 'openclaw-managed';
}

function SkillTypeBadge({ skill }: { skill: Skill }) {
  const { t } = useTranslation('skills');
  const type = resolveSkillType(skill);
  if (type === 'builtIn') {
    return (
      <span
        data-testid={`skills-row-type-${skill.id}`}
        className="text-meta text-foreground/60"
      >
        {t(`management.type.${type}`)}
      </span>
    );
  }
  const palette: Record<Exclude<typeof type, 'builtIn'>, string> = {
    private: 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300',
    public: 'bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300',
  };
  return (
    <span
      data-testid={`skills-row-type-${skill.id}`}
      className={cn(
        'inline-flex items-center h-6 px-2.5 rounded-md text-tiny font-medium whitespace-nowrap',
        palette[type],
      )}
    >
      {t(`management.type.${type}`)}
    </span>
  );
}

function RowActionsMenu({
  skill,
  actions,
}: {
  skill: Skill;
  actions: SkillListGridRowActions;
}) {
  const { t } = useTranslation('skills');
  const showUninstall = canUninstallSkill(skill) && Boolean(actions.onUninstall);
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          data-testid={`skills-row-actions-${skill.id}`}
          className="h-8 w-8 inline-flex items-center justify-center rounded-full text-foreground/60 hover:text-foreground hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
          aria-label={t('management.header.actions')}
        >
          <MoreHorizontal className="h-4 w-4" />
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={4}
          className="z-50 min-w-[10rem] rounded-xl border border-black/10 dark:border-white/10 bg-surface-modal p-1 shadow-lg focus:outline-none"
        >
          <DropdownMenu.Item
            onSelect={actions.onOpenDetail}
            className="flex cursor-pointer items-center rounded-lg px-3 py-1.5 text-meta text-foreground outline-none data-[highlighted]:bg-black/5 data-[highlighted]:dark:bg-white/5 data-[disabled]:pointer-events-none data-[disabled]:opacity-50"
          >
            {t('management.actions.detail')}
          </DropdownMenu.Item>
          <DropdownMenu.Item
            onSelect={actions.onOpenFolder}
            disabled={!skill.baseDir}
            className="flex cursor-pointer items-center rounded-lg px-3 py-1.5 text-meta text-foreground outline-none data-[highlighted]:bg-black/5 data-[highlighted]:dark:bg-white/5 data-[disabled]:pointer-events-none data-[disabled]:opacity-50"
          >
            {t('management.actions.openFolder')}
          </DropdownMenu.Item>
          <DropdownMenu.Item
            onSelect={actions.onCopyPath}
            disabled={!skill.baseDir}
            className="flex cursor-pointer items-center rounded-lg px-3 py-1.5 text-meta text-foreground outline-none data-[highlighted]:bg-black/5 data-[highlighted]:dark:bg-white/5 data-[disabled]:pointer-events-none data-[disabled]:opacity-50"
          >
            {t('management.actions.copyPath')}
          </DropdownMenu.Item>
          {showUninstall && (
            <>
              <DropdownMenu.Separator className="my-1 h-px bg-black/10 dark:bg-white/10" />
              <DropdownMenu.Item
                onSelect={() => actions.onUninstall?.()}
                className="flex cursor-pointer items-center rounded-lg px-3 py-1.5 text-meta text-destructive outline-none data-[highlighted]:bg-destructive/10"
              >
                {t('management.actions.uninstall')}
              </DropdownMenu.Item>
            </>
          )}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

export function SkillListGrid({
  skills,
  searchQuery,
  hasActiveSearch,
  onOpenDetail,
  onToggle,
  onUpdate,
  onOpenFolder,
  onCopyPath,
  onUninstall,
}: SkillListGridProps) {
  const { t } = useTranslation('skills');

  if (skills.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
        <Puzzle className="h-10 w-10 mb-4 opacity-50" />
        <p>{(hasActiveSearch ?? Boolean(searchQuery)) ? t('management.noSkillsSearch') : t('management.noSkillsAvailable')}</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col">
      <div className="grid grid-cols-[minmax(0,1fr)_80px_80px_70px_140px] gap-4 px-1 py-2.5 text-tiny font-medium text-foreground/55">
        <div>{t('management.header.name')}</div>
        <div>{t('management.header.type')}</div>
        <div>{t('management.header.version')}</div>
        <div>{t('management.header.status')}</div>
        <div className="text-right pr-1">{t('management.header.actions')}</div>
      </div>

      <div className="flex flex-col">
        {skills.map((skill) => (
          <div
            key={skill.id}
            data-testid={`skills-row-${skill.id}`}
            className="grid grid-cols-[minmax(0,1fr)_80px_80px_70px_140px] gap-4 items-center px-1 py-3 hover:bg-black/[0.02] dark:hover:bg-white/[0.02] rounded-lg transition-colors"
          >
            <button
              type="button"
              onClick={() => onOpenDetail(skill)}
              className="flex items-center gap-3 min-w-0 text-left"
            >
              <div className="h-10 w-10 shrink-0 flex items-center justify-center text-2xl rounded-lg overflow-hidden">
                {skill.icon || '🧩'}
              </div>
              <div className="flex flex-col min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-semibold text-foreground truncate">{skill.name}</h3>
                  {skill.isCore ? <Lock className="h-3 w-3 text-muted-foreground shrink-0" /> : null}
                </div>
                <p className="text-tiny text-muted-foreground line-clamp-1 leading-relaxed">
                  {skill.description}
                </p>
              </div>
            </button>
            <div>
              <SkillTypeBadge skill={skill} />
            </div>
            <div className="text-meta font-mono text-muted-foreground">
              {skill.version ? `v${skill.version}` : '—'}
            </div>
            <div onClick={(e) => e.stopPropagation()}>
              <Switch
                checked={skill.enabled}
                onCheckedChange={(checked) => onToggle(skill.id, checked)}
                disabled={skill.isCore}
              />
            </div>
            <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
              {onUpdate ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => onUpdate(skill)}
                  className="h-7 px-3 rounded-md text-tiny font-medium border border-black/10 dark:border-white/10 bg-transparent hover:bg-black/5 dark:hover:bg-white/5 shadow-none text-foreground/70 hover:text-foreground"
                >
                  {t('management.update')}
                </Button>
              ) : null}
              <RowActionsMenu
                skill={skill}
                actions={{
                  onOpenDetail: () => onOpenDetail(skill),
                  onOpenFolder: () => onOpenFolder(skill),
                  onCopyPath: () => onCopyPath(skill),
                  onUninstall: onUninstall ? () => onUninstall(skill) : undefined,
                }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
