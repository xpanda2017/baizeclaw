import { Suspense, lazy, useEffect, useState, useCallback } from 'react';
import {
  Search,
  Lock,
  X,
  AlertCircle,
  FolderOpen,
  Copy,
  Puzzle,
  Plus,
  MoreHorizontal,
} from 'lucide-react';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Sheet, SheetContent } from '@/components/ui/sheet';
import { useSkillsStore } from '@/stores/skills';
import { useGatewayStore } from '@/stores/gateway';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { cn } from '@/lib/utils';
import { hostApi } from '@/lib/host-api';
import { isGatewayStopped } from '@/lib/gateway-status';
import { toast } from 'sonner';
import type { Skill } from '@/types/skill';
import type { GatewayStatus } from '@/types/gateway';
import { useTranslation, Trans } from 'react-i18next';
import type { TFunction } from 'i18next';
import { resolveSkillType } from './skillType';
import { SkillFileSections } from '@/components/file-preview/SkillFileSections';
import type { FilePreviewTarget } from '@/components/file-preview/FilePreviewOverlay';
import type { SkillFile } from '@/lib/skill-files';

const FilePreviewOverlayLazy = lazy(() =>
  import('@/components/file-preview/FilePreviewOverlay').then((m) => ({ default: m.FilePreviewOverlay })),
);

function skillFileToTarget(file: SkillFile): FilePreviewTarget {
  return {
    filePath: file.filePath,
    fileName: file.fileName,
    ext: file.ext,
    mimeType: file.mimeType,
    contentType: file.contentType,
  };
}

const FETCH_ERROR_CODES = new Set(['fetchTimeoutError', 'fetchRateLimitError', 'timeoutError', 'rateLimitError']);

type SkillsGatewayBannerState = 'none' | 'stopped';

function getSkillsGatewayBannerState(status: GatewayStatus): SkillsGatewayBannerState {
  if (isGatewayStopped(status)) {
    return 'stopped';
  }
  return 'none';
}

function resolveSkillSourceLabel(skill: Skill, t: TFunction<'skills'>): string {
  const source = (skill.source || '').trim().toLowerCase();
  if (!source) {
    if (skill.isBundled) return t('source.badge.bundled', { defaultValue: 'Bundled dir' });
    return t('source.badge.unknown', { defaultValue: 'Unknown source' });
  }
  if (source === 'openclaw-bundled') return t('source.badge.bundled', { defaultValue: 'Bundled dir' });
  if (source === 'openclaw-managed') return t('source.badge.managed', { defaultValue: 'Managed' });
  if (source === 'openclaw-workspace') return t('source.badge.workspace', { defaultValue: 'Workspace' });
  if (source === 'openclaw-extra') return t('source.badge.extra', { defaultValue: 'Extra dirs' });
  if (source === 'openclaw-plugin') return t('source.badge.plugin', { defaultValue: 'Plugin dir' });
  if (source === 'agents-skills-personal') return t('source.badge.agentsPersonal', { defaultValue: 'Personal .agents' });
  if (source === 'agents-skills-project') return t('source.badge.agentsProject', { defaultValue: 'Project .agents' });
  return source;
}

function canUninstallSkill(skill: Skill): boolean {
  return (skill.source || '').trim().toLowerCase() === 'openclaw-managed';
}

function SkillDetailDialog({
  skill,
  isOpen,
  onClose,
  onToggle,
  onUninstall,
  onOpenFolder,
}: {
  skill: Skill | null;
  isOpen: boolean;
  onClose: () => void;
  onToggle: (enabled: boolean) => void;
  onUninstall?: (slug: string) => void;
  onOpenFolder?: (skill: Skill) => Promise<void> | void;
}) {
  const { t } = useTranslation('skills');
  const [openedSkillFile, setOpenedSkillFile] = useState<FilePreviewTarget | null>(null);

  const handleCopyPath = async () => {
    if (!skill?.baseDir) return;
    try {
      await navigator.clipboard.writeText(skill.baseDir);
      toast.success(t('toast.copiedPath'));
    } catch (err) {
      toast.error(t('toast.failedCopyPath') + ': ' + String(err));
    }
  };

  if (!skill) return null;

  const uninstallable = canUninstallSkill(skill);

  return (
    <Sheet open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <Suspense fallback={null}>
        <FilePreviewOverlayLazy
          file={openedSkillFile}
          readOnly
          onClose={() => setOpenedSkillFile(null)}
        />
      </Suspense>
      <SheetContent
        className="w-full sm:max-w-[450px] p-0 flex flex-col border-l border-black/10 dark:border-white/10 bg-surface-modal shadow-[0_0_40px_rgba(0,0,0,0.2)]"
        side="right"
      >
        <div className="flex-1 overflow-y-auto px-8 py-10">
          <div className="flex flex-col items-center mb-8">
            <div className="w-16 h-16 flex items-center justify-center rounded-full bg-surface-modal border border-black/5 dark:border-white/5 shrink-0 mb-4 relative shadow-sm">
              <span className="text-3xl">{skill.icon || '🔧'}</span>
              {skill.isCore && (
                <div className="absolute -bottom-1 -right-1 bg-surface-modal rounded-full p-1 shadow-sm border border-black/5 dark:border-white/5">
                  <Lock className="h-3 w-3 text-muted-foreground shrink-0" />
                </div>
              )}
            </div>
            <h2 className="text-3xl font-serif text-foreground font-normal mb-3 text-center tracking-tight">
              {skill.name}
            </h2>
            <div className="flex items-center justify-center flex-wrap gap-2.5 mb-6 opacity-80">
              {skill.version && (
                <Badge variant="secondary" className="shrink-0 whitespace-nowrap font-mono text-tiny font-medium px-3 py-0.5 rounded-full bg-black/[0.04] dark:bg-white/[0.08] hover:bg-black/[0.08] dark:hover:bg-white/[0.12] border-0 shadow-none text-foreground/70 transition-colors">
                  v{skill.version}
                </Badge>
              )}
              <Badge variant="secondary" className="shrink-0 whitespace-nowrap font-mono text-tiny font-medium px-3 py-0.5 rounded-full bg-black/[0.04] dark:bg-white/[0.08] hover:bg-black/[0.08] dark:hover:bg-white/[0.12] border-0 shadow-none text-foreground/70 transition-colors">
                {skill.isCore ? t('detail.coreSystem') : skill.isBundled ? t('detail.bundled') : t('detail.userInstalled')}
              </Badge>
            </div>

            {skill.description && (
              <p className="text-sm text-foreground/70 font-medium leading-[1.6] text-center px-4">
                {skill.description}
              </p>
            )}
          </div>

          <div className="space-y-7 px-1">
            <div className="space-y-2">
              <h3 className="text-meta font-bold text-foreground/80">{t('detail.source')}</h3>
              <div className="flex items-center gap-2 flex-wrap">
                <Badge variant="secondary" className="shrink-0 whitespace-nowrap font-mono text-tiny font-medium px-3 py-0.5 rounded-full bg-black/[0.04] dark:bg-white/[0.08] border-0 shadow-none text-foreground/70">
                  {resolveSkillSourceLabel(skill, t)}
                </Badge>
              </div>
              <div className="flex items-center gap-2">
                <Input
                  value={skill.baseDir || t('detail.pathUnavailable')}
                  readOnly
                  className="h-[38px] font-mono text-xs bg-transparent border-black/10 dark:border-white/10 rounded-xl text-foreground/70"
                />
                <Button
                  variant="outline"
                  size="icon"
                  className="h-[38px] w-[38px] border-black/10 dark:border-white/10"
                  disabled={!skill.baseDir}
                  onClick={handleCopyPath}
                  title={t('detail.copyPath')}
                >
                  <Copy className="h-3.5 w-3.5" />
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  className="h-[38px] w-[38px] border-black/10 dark:border-white/10"
                  disabled={!skill.baseDir}
                  onClick={() => onOpenFolder?.(skill)}
                  title={t('detail.openActualFolder')}
                >
                  <FolderOpen className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>

            {skill.baseDir && (
              <div className="space-y-3">
                <h3 className="text-meta font-bold text-foreground/80">
                  {t('detail.sections.title', { defaultValue: '内容' })}
                </h3>
                <SkillFileSections
                  baseDir={skill.baseDir}
                  onOpen={(file) => setOpenedSkillFile(skillFileToTarget(file))}
                />
              </div>
            )}
          </div>

          {!skill.isCore && (
            <div className="pt-8 pb-4 flex items-center justify-center w-full px-2 max-w-[340px] mx-auto">
              <Button
                variant="outline"
                className="w-full h-[42px] text-meta rounded-full font-semibold shadow-sm bg-transparent border-black/20 dark:border-white/20 hover:bg-black/5 dark:hover:bg-white/5 transition-colors text-foreground/80 hover:text-foreground"
                onClick={() => {
                  if (uninstallable && onUninstall && skill.slug) {
                    onUninstall(skill.slug);
                    onClose();
                  } else {
                    onToggle(!skill.enabled);
                  }
                }}
              >
                {uninstallable && onUninstall
                  ? t('detail.uninstall')
                  : (skill.enabled ? t('detail.disable') : t('detail.enable'))}
              </Button>
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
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
  onOpenDetail,
  onOpenFolder,
  onCopyPath,
  onUninstall,
}: {
  skill: Skill;
  onOpenDetail: () => void;
  onOpenFolder: () => void;
  onCopyPath: () => void;
  onUninstall?: () => void;
}) {
  const { t } = useTranslation('skills');
  const showUninstall = canUninstallSkill(skill) && Boolean(onUninstall);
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
            onSelect={onOpenDetail}
            className="flex cursor-pointer items-center rounded-lg px-3 py-1.5 text-meta text-foreground outline-none data-[highlighted]:bg-black/5 data-[highlighted]:dark:bg-white/5 data-[disabled]:pointer-events-none data-[disabled]:opacity-50"
          >
            {t('management.actions.detail')}
          </DropdownMenu.Item>
          <DropdownMenu.Item
            onSelect={onOpenFolder}
            disabled={!skill.baseDir}
            className="flex cursor-pointer items-center rounded-lg px-3 py-1.5 text-meta text-foreground outline-none data-[highlighted]:bg-black/5 data-[highlighted]:dark:bg-white/5 data-[disabled]:pointer-events-none data-[disabled]:opacity-50"
          >
            {t('management.actions.openFolder')}
          </DropdownMenu.Item>
          <DropdownMenu.Item
            onSelect={onCopyPath}
            disabled={!skill.baseDir}
            className="flex cursor-pointer items-center rounded-lg px-3 py-1.5 text-meta text-foreground outline-none data-[highlighted]:bg-black/5 data-[highlighted]:dark:bg-white/5 data-[disabled]:pointer-events-none data-[disabled]:opacity-50"
          >
            {t('management.actions.copyPath')}
          </DropdownMenu.Item>
          {showUninstall && (
            <>
              <DropdownMenu.Separator className="my-1 h-px bg-black/10 dark:bg-white/10" />
              <DropdownMenu.Item
                onSelect={() => onUninstall?.()}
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

export function SkillsManagement() {
  const {
    skills,
    loading,
    error,
    fetchSkills,
    enableSkill,
    disableSkill,
    uninstallSkill,
  } = useSkillsStore();
  const { t } = useTranslation('skills');
  const gatewayStatus = useGatewayStore((state) => state.status);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSkill, setSelectedSkill] = useState<Skill | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | 'enabled' | 'disabled'>('all');

  const gatewayRunning = gatewayStatus.state === 'running';
  const gatewayReportedReady = gatewayStatus.gatewayReady !== false;
  const gatewayRuntimeKey = `${gatewayStatus.pid ?? 'none'}:${gatewayStatus.connectedAt ?? 'none'}:${gatewayStatus.port}`;
  const gatewayBannerState = getSkillsGatewayBannerState(gatewayStatus);
  const [showGatewayBanner, setShowGatewayBanner] = useState(false);

  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (gatewayBannerState === 'none') {
      timer = setTimeout(() => {
        setShowGatewayBanner(false);
      }, 0);
    } else {
      timer = setTimeout(() => {
        setShowGatewayBanner(true);
      }, 1500);
    }
    return () => clearTimeout(timer);
  }, [gatewayBannerState]);

  useEffect(() => {
    let cancelled = false;
    let retryTimer: ReturnType<typeof setInterval> | null = null;

    const attemptFetch = async () => {
      const ok = await fetchSkills();
      if (cancelled || !ok) return;
      if (retryTimer) {
        clearInterval(retryTimer);
        retryTimer = null;
      }
    };

    void attemptFetch();

    if (gatewayRunning && !gatewayReportedReady) {
      retryTimer = setInterval(() => {
        void attemptFetch();
      }, 5_000);
    }

    return () => {
      cancelled = true;
      if (retryTimer) {
        clearInterval(retryTimer);
      }
    };
  }, [fetchSkills, gatewayReportedReady, gatewayRunning, gatewayRuntimeKey]);

  const safeSkills = Array.isArray(skills) ? skills : [];
  const enabledSkillsCount = safeSkills.filter((skill) => skill.enabled).length;
  const disabledSkillsCount = safeSkills.filter((skill) => !skill.enabled).length;
  const filteredSkills = safeSkills.filter((skill) => {
    const q = searchQuery.toLowerCase().trim();
    const matchesSearch = q.length === 0
      || skill.name.toLowerCase().includes(q)
      || skill.description.toLowerCase().includes(q)
      || skill.id.toLowerCase().includes(q)
      || (skill.slug || '').toLowerCase().includes(q)
      || (skill.author || '').toLowerCase().includes(q);
    const matchesStatus = statusFilter === 'all'
      || (statusFilter === 'enabled' ? skill.enabled : !skill.enabled);
    return matchesSearch && matchesStatus;
  }).sort((a, b) => {
    if (a.enabled && !b.enabled) return -1;
    if (!a.enabled && b.enabled) return 1;
    if (a.isCore && !b.isCore) return -1;
    if (!a.isCore && b.isCore) return 1;
    return a.name.localeCompare(b.name);
  });

  const handleToggle = useCallback(async (skillId: string, enable: boolean) => {
    try {
      if (enable) {
        await enableSkill(skillId);
        toast.success(t('toast.enabled'));
      } else {
        await disableSkill(skillId);
        toast.success(t('toast.disabled'));
      }
    } catch (err) {
      toast.error(String(err));
    }
  }, [enableSkill, disableSkill, t]);

  const handleStatusFilterClick = useCallback((nextFilter: 'enabled' | 'disabled') => {
    setStatusFilter((current) => (current === nextFilter ? 'all' : nextFilter));
  }, []);

  const handleOpenSkillsFolder = useCallback(async () => {
    try {
      const skillsDir = await hostApi.openclaw.getSkillsDir();
      if (!skillsDir) {
        throw new Error('Skills directory not available');
      }
      const result = await hostApi.shell.openPath(skillsDir);
      if (result) {
        if (result.toLowerCase().includes('no such file') || result.toLowerCase().includes('not found') || result.toLowerCase().includes('failed to open')) {
          toast.error(t('toast.failedFolderNotFound'));
        } else {
          throw new Error(result);
        }
      }
    } catch (err) {
      toast.error(t('toast.failedOpenFolder') + ': ' + String(err));
    }
  }, [t]);

  const handleOpenSkillFolder = useCallback(async (skill: Skill) => {
    try {
      const result = await hostApi.skills.clawhubOpenSkillPath({
        skillKey: skill.id,
        slug: skill.slug,
        baseDir: skill.baseDir,
      });
      if (!result.success) {
        throw new Error(result.error || 'Failed to open folder');
      }
    } catch (err) {
      toast.error(t('toast.failedOpenActualFolder') + ': ' + String(err));
    }
  }, [t]);

  const handleCopyPath = useCallback(async (skill: Skill) => {
    if (!skill.baseDir) return;
    try {
      await navigator.clipboard.writeText(skill.baseDir);
      toast.success(t('toast.copiedPath'));
    } catch (err) {
      toast.error(t('toast.failedCopyPath') + ': ' + String(err));
    }
  }, [t]);

  const handleUninstall = useCallback(async (slug: string) => {
    try {
      await uninstallSkill(slug);
      toast.success(t('toast.uninstalled'));
    } catch (err) {
      toast.error(t('toast.failedUninstall') + ': ' + String(err));
    }
  }, [uninstallSkill, t]);

  const handleCreateSkill = useCallback(() => {
    toast.info(t('management.createSkillToast'));
  }, [t]);

  const handleUpdate = useCallback(() => {
    toast.info(t('management.updateToast'));
  }, [t]);

  const updatableCount = 0;

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <p className="text-meta text-foreground/70 font-medium">
          <Trans
            i18nKey="management.stats"
            ns="skills"
            values={{
              total: safeSkills.length,
              enabled: enabledSkillsCount,
              updatable: updatableCount,
            }}
            components={{
              total: <span className="text-foreground font-semibold mx-0.5" />,
              enabled: <span className="text-foreground font-semibold mx-0.5" />,
              updatable: <span className="text-foreground font-semibold mx-0.5" />,
            }}
          />
        </p>

        <div className="flex items-center gap-3">
          <div className="relative flex items-center bg-black/5 dark:bg-white/5 rounded-full pl-3 pr-1 py-1 focus-within:bg-black/10 dark:focus-within:bg-white/10 transition-colors">
            <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
            <input
              placeholder={t('management.search')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="ml-2 bg-transparent outline-none w-40 md:w-56 font-normal placeholder:text-foreground/45 text-meta text-foreground"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="h-6 w-6 inline-flex items-center justify-center rounded-full text-foreground/50 hover:text-foreground hover:bg-black/5 dark:hover:bg-white/5 shrink-0 ml-1"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            ) : null}
          </div>
          <Button
            type="button"
            onClick={handleCreateSkill}
            data-testid="skills-create-button"
            className="h-8 px-3.5 rounded-full text-meta font-medium shadow-none gap-1.5 bg-foreground text-background hover:bg-foreground/90"
          >
            <Plus className="h-3.5 w-3.5" />
            {t('management.createSkill')}
          </Button>
        </div>
      </div>

      {/* Gateway Status Banner */}
      {showGatewayBanner && gatewayBannerState !== 'none' && (
        <div
          data-testid="skills-gateway-banner"
          data-state={gatewayBannerState}
          className="p-4 rounded-xl border border-yellow-500/50 bg-yellow-500/10 flex items-center gap-3"
        >
          <AlertCircle className="h-5 w-5 text-yellow-600 dark:text-yellow-400" />
          <span className="text-sm font-medium text-yellow-700 dark:text-yellow-400">
            {t('gatewayWarning')}
          </span>
        </div>
      )}

      {/* Filter row + Open folder */}
      <div className="flex flex-col md:flex-row md:items-center justify-between border-b border-black/10 dark:border-white/10 pb-4 gap-3">
        <div className="flex items-center flex-wrap gap-2 text-sm">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            data-testid="skills-filter-enabled"
            onClick={() => handleStatusFilterClick('enabled')}
            className={cn(
              'h-8 rounded-full px-3 text-meta font-medium border shadow-none',
              statusFilter === 'enabled'
                ? 'bg-black/5 dark:bg-white/10 border-black/10 dark:border-white/10 text-foreground'
                : 'bg-transparent border-transparent text-muted-foreground hover:text-foreground hover:bg-black/5 dark:hover:bg-white/5',
            )}
          >
            {t('management.filter.enabledList', { count: enabledSkillsCount })}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            data-testid="skills-filter-disabled"
            onClick={() => handleStatusFilterClick('disabled')}
            className={cn(
              'h-8 rounded-full px-3 text-meta font-medium border shadow-none',
              statusFilter === 'disabled'
                ? 'bg-black/5 dark:bg-white/10 border-black/10 dark:border-white/10 text-foreground'
                : 'bg-transparent border-transparent text-muted-foreground hover:text-foreground hover:bg-black/5 dark:hover:bg-white/5',
            )}
          >
            {t('management.filter.disabledList', { count: disabledSkillsCount })}
          </Button>
        </div>

        {safeSkills.some((s) => !s.isBundled) && (
          <Button
            type="button"
            variant="outline"
            onClick={handleOpenSkillsFolder}
            className="h-8 px-3 text-meta font-medium rounded-full border border-black/10 dark:border-white/10 bg-transparent hover:bg-black/5 dark:hover:bg-white/5 shadow-none"
          >
            <FolderOpen className="h-3.5 w-3.5 mr-1.5" />
            {t('openFolder')}
          </Button>
        )}
      </div>

      {/* Error */}
      {error && (
        <div className="p-4 rounded-xl border border-destructive/50 bg-destructive/10 text-destructive text-sm font-medium flex items-center gap-2">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <span>
            {FETCH_ERROR_CODES.has(error)
              ? t(`toast.${error}`, { path: '~/.openclaw/skills' })
              : error}
          </span>
        </div>
      )}

      {/* Table */}
      <div className="flex flex-col">
        <div className="grid grid-cols-[minmax(0,1fr)_80px_80px_70px_140px] gap-4 px-1 py-2.5 text-tiny font-medium text-foreground/55">
          <div>{t('management.header.name')}</div>
          <div>{t('management.header.type')}</div>
          <div>{t('management.header.version')}</div>
          <div>{t('management.header.status')}</div>
          <div className="text-right pr-1">{t('management.header.actions')}</div>
        </div>

        {filteredSkills.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
            <Puzzle className="h-10 w-10 mb-4 opacity-50" />
            <p>{searchQuery ? t('management.noSkillsSearch') : t('management.noSkillsAvailable')}</p>
          </div>
        ) : (
          <div className="flex flex-col">
            {filteredSkills.map((skill) => (
              <div
                key={skill.id}
                data-testid={`skills-row-${skill.id}`}
                className="grid grid-cols-[minmax(0,1fr)_80px_80px_70px_140px] gap-4 items-center px-1 py-3 hover:bg-black/[0.02] dark:hover:bg-white/[0.02] rounded-lg transition-colors"
              >
                <button
                  type="button"
                  onClick={() => setSelectedSkill(skill)}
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
                    onCheckedChange={(checked) => handleToggle(skill.id, checked)}
                    disabled={skill.isCore}
                  />
                </div>
                <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleUpdate}
                    className="h-7 px-3 rounded-md text-tiny font-medium border border-black/10 dark:border-white/10 bg-transparent hover:bg-black/5 dark:hover:bg-white/5 shadow-none text-foreground/70 hover:text-foreground"
                  >
                    {t('management.update')}
                  </Button>
                  <RowActionsMenu
                    skill={skill}
                    onOpenDetail={() => setSelectedSkill(skill)}
                    onOpenFolder={() => handleOpenSkillFolder(skill)}
                    onCopyPath={() => handleCopyPath(skill)}
                    onUninstall={skill.slug ? () => handleUninstall(skill.slug!) : undefined}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <SkillDetailDialog
        skill={selectedSkill}
        isOpen={!!selectedSkill}
        onClose={() => setSelectedSkill(null)}
        onToggle={(enabled) => {
          if (!selectedSkill) return;
          handleToggle(selectedSkill.id, enabled);
          setSelectedSkill({ ...selectedSkill, enabled });
        }}
        onUninstall={handleUninstall}
        onOpenFolder={handleOpenSkillFolder}
      />
    </div>
  );
}
