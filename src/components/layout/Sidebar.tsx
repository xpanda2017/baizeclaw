/**
 * Sidebar Component
 * Vertical navigation rail — icon centered above label, just like the
 * EasyClaw reference design. The rail uses #F9F9F9 so it reads as one
 * continuous frame with the title bar (same `--surface-sidebar` token).
 *
 * Width is ~88 px (rail with vertical labels); the rail can be resized
 * between 68 px (collapsed) and 160 px to fine-tune to taste.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { NavLink } from 'react-router-dom';
import {
  Network,
  Puzzle,
  Clock,
  Settings as SettingsIcon,
  MessageSquare,
  Terminal,
  ExternalLink,
  ImagePlus,
  Moon,
  Loader2,
  Users,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { isGatewayRestarting } from '@/lib/gateway-status';
import { rendererExtensionRegistry } from '@/extensions/registry';
import { useSettingsStore } from '@/stores/settings';
import { useGatewayStore } from '@/stores/gateway';
import { hostApi } from '@/lib/host-api';
import { SIDEBAR_COLLAPSED_WIDTH, SIDEBAR_EXPANDED_WIDTH, MAC_SIDEBAR_CHROME_HEIGHT } from '@shared/sidebar-layout';
import { useTranslation } from 'react-i18next';
import logoSvg from '@/assets/logo.svg';

/** Shared active state — mirrors `.sidebar-nav-cell.is-active` in globals.css. */
const SIDEBAR_CELL_ACTIVE =
  'bg-zinc-200/80 text-foreground shadow-[inset_0_0_0_1px_rgba(0,0,0,0.04)] dark:bg-white/[0.10] dark:shadow-[inset_0_0_0_1px_rgba(255,255,255,0.05)]';

interface NavItemProps {
  to: string;
  icon: React.ReactNode;
  label: string;
  badge?: string;
  badgeClassName?: string;
  collapsed?: boolean;
  testId?: string;
}

function NavItem({ to, icon, label, badge, badgeClassName, collapsed, testId }: NavItemProps) {
  return (
    <NavLink
      to={to}
      data-testid={testId}
      className={({ isActive }) =>
        cn(
          'sidebar-nav-text sidebar-nav-cell relative flex w-full flex-col items-center justify-center gap-1 rounded-lg px-1 py-2 text-[11px]',
          isActive ? SIDEBAR_CELL_ACTIVE : '',
        )
      }
    >
      <span className="relative flex h-5 w-5 shrink-0 items-center justify-center text-current [&_svg]:h-[18px] [&_svg]:w-[18px]">
        {icon}
        {badge && (
          <span
            data-testid={testId ? `${testId}-badge` : undefined}
            className={cn(
              'sidebar-nav-badge absolute -right-3 -top-1 rounded-full px-1.5 py-0.5 text-[9px] font-semibold leading-none text-white shadow-sm',
              badgeClassName ?? 'bg-[#E53935] dark:bg-[#E53935]',
            )}
          >
            {badge}
          </span>
        )}
      </span>
      {!collapsed && <span className="sidebar-nav-label truncate leading-tight">{label}</span>}
    </NavLink>
  );
}

export function Sidebar() {
  const isMac = window.electron?.platform === 'darwin';
  const sidebarCollapsed = useSettingsStore((state) => state.sidebarCollapsed);
  const setSidebarWidth = useSettingsStore((state) => state.setSidebarWidth);
  const devModeUnlocked = useSettingsStore((state) => state.devModeUnlocked);
  const [isResizing, setIsResizing] = useState(false);
  const stopResizeRef = useRef<(() => void) | null>(null);

  const gatewayStatus = useGatewayStore((s) => s.status);
  const isGatewayRunning = gatewayStatus.state === 'running';
  const isGatewayReady = isGatewayRunning && gatewayStatus.gatewayReady !== false;
  const gatewayRestarting = isGatewayRestarting(gatewayStatus);

  const { t } = useTranslation(['common', 'chat']);

  const openControlUi = async (view?: 'dreams', label = 'OpenClaw Page') => {
    try {
      const result = await hostApi.gateway.controlUi(view);
      if (result.success && result.url) {
        await window.electron.openExternal(result.url);
      } else {
        console.error(`Failed to get ${label} URL:`, result.error);
      }
    } catch (err) {
      console.error(`Error opening ${label}:`, err);
    }
  };

  const openDevConsole = async () => {
    await openControlUi(undefined, 'OpenClaw Page');
  };

  useEffect(() => {
    if (!isMac) return;
    void hostApi.window.syncTrafficLightPosition(sidebarCollapsed);
  }, [isMac, sidebarCollapsed]);

  const stopResizing = useCallback(() => {
    stopResizeRef.current?.();
    stopResizeRef.current = null;
    setIsResizing(false);
    document.body.style.cursor = '';
    document.body.style.userSelect = '';
  }, []);

  const handleResizePointerDown = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (sidebarCollapsed) return;
      event.preventDefault();
      event.stopPropagation();
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        // Window listeners below keep dragging reliable even if capture is unavailable.
      }

      const onMove = (moveEvent: PointerEvent) => {
        setSidebarWidth(moveEvent.clientX);
      };
      const onUp = () => stopResizing();

      stopResizeRef.current = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      setIsResizing(true);
      document.body.style.cursor = 'col-resize';
      document.body.style.userSelect = 'none';
    },
    [setSidebarWidth, sidebarCollapsed, stopResizing],
  );

  useEffect(() => stopResizing, [stopResizing]);

  const hiddenRoutes = rendererExtensionRegistry.getHiddenRoutes();
  const extraNavItems = rendererExtensionRegistry.getExtraNavItems();

  // Models lives in the chat page top-right, not in the rail. The remaining
  // primary nav is the chat list page → skills → 数字员工 (agents) →
  // channels → cron tasks. (The chat page still has an agent dropdown for
  // picking the active agent when chatting; the rail link takes the user to
  // the dedicated Agents page to manage them.)
  const coreNavItems = [
    { to: '/', icon: <MessageSquare className="h-[18px] w-[18px]" strokeWidth={2} />, label: t('sidebar.chat'), testId: 'sidebar-nav-chat' },
    { to: '/skills', icon: <Puzzle className="h-[18px] w-[18px]" strokeWidth={2} />, label: t('sidebar.skills'), testId: 'sidebar-nav-skills' },
    { to: '/agents', icon: <Users className="h-[18px] w-[18px]" strokeWidth={2} />, label: t('sidebar.digitalEmployees'), testId: 'sidebar-nav-agents' },
    { to: '/channels', icon: <Network className="h-[18px] w-[18px]" strokeWidth={2} />, label: t('sidebar.channels'), testId: 'sidebar-nav-channels' },
    { to: '/cron', icon: <Clock className="h-[18px] w-[18px]" strokeWidth={2} />, label: t('sidebar.cronTasks'), testId: 'sidebar-nav-cron' },
    ...(devModeUnlocked
      ? [
        { to: '/image-generation', icon: <ImagePlus className="h-[18px] w-[18px]" strokeWidth={2} />, label: t('common:sidebar.imageGeneration'), testId: 'sidebar-nav-image-generation' },
        { to: '/dreams', icon: <Moon className="h-[18px] w-[18px]" strokeWidth={2} />, label: t('common:sidebar.openClawDreams'), testId: 'sidebar-nav-dreams' },
      ]
      : []),
  ];

  const navItems = [
    ...coreNavItems.filter((item) => !hiddenRoutes.has(item.to)),
    ...extraNavItems.map((item) => ({
      to: item.to,
      icon: <item.icon className="h-[18px] w-[18px]" strokeWidth={2} />,
      label: item.labelI18nKey ? t(item.labelI18nKey) : item.label,
      testId: item.testId,
    })),
  ];

  return (
    <aside
      data-testid="sidebar"
      className={cn(
        'relative flex min-h-0 shrink-0 flex-col overflow-hidden bg-surface-sidebar',
        isResizing ? 'transition-none' : 'transition-[width] duration-300',
      )}
      style={{ width: sidebarCollapsed ? SIDEBAR_COLLAPSED_WIDTH : SIDEBAR_EXPANDED_WIDTH }}
    >
      {isMac && (
        <div
          aria-hidden="true"
          data-testid="mac-sidebar-chrome"
          className="drag-region shrink-0"
          style={{ height: MAC_SIDEBAR_CHROME_HEIGHT }}
        />
      )}

      {/* Brand block — logo on top, name + enterprise pill below, centred in
          the rail. Matches the EasyClaw reference. */}
      <div
        data-testid="sidebar-brand"
        className="sidebar-brand flex shrink-0 flex-col items-center gap-1.5 px-2 pb-3"  
      >
        <img
          src={logoSvg}
          alt="BaizeClaw"
          className="sidebar-brand-logo h-14 w-14 shrink-0"
        />
        {!sidebarCollapsed && (
          <div className="flex flex-col items-center gap-1">
            <span className="sidebar-brand-name truncate text-[12px] font-semibold leading-none text-foreground">
              BaizeClaw
            </span>
            <span
              data-testid="sidebar-brand-edition"
              className="sidebar-brand-edition rounded-full border border-[#E53935]/40 bg-[#E53935]/10 px-1.5 py-0.5 text-[9px] font-semibold leading-none tracking-wide text-[#E53935] dark:border-[#FF6B6B]/50 dark:bg-[#FF6B6B]/15 dark:text-[#FF8A8A]"
            >
              OPC版
            </span>
          </div>
        )}
      </div>

      {/* Divider between brand and nav — subtle line that matches the rail's visual rhythm. */}
      {!sidebarCollapsed && (
        <div
          aria-hidden="true"
          className="mx-3 h-px shrink-0 bg-border/50 dark:bg-white/10"
        />
      )}

      {/* Navigation */}
      <nav className="sidebar-nav flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto px-2 py-2">
        {navItems.map((item) => (
          <NavItem
            key={item.to}
            {...item}
          />
        ))}
      </nav>

      {/* Footer */}
      <div className="sidebar-footer mt-auto flex flex-col gap-1 p-2">
        <div
          data-testid="sidebar-gateway-restarting"
          data-state={gatewayRestarting ? 'visible' : 'hidden'}
          aria-hidden={!gatewayRestarting}
          className={cn(
            'overflow-hidden transition-[max-height,opacity,transform] duration-200 ease-out',
            gatewayRestarting ? 'max-h-16 translate-y-0 opacity-100' : 'max-h-0 translate-y-1 opacity-0',
          )}
        >
          <div
            aria-live="polite"
            aria-label={t('common:gateway.restarting')}
            title={t('common:gateway.restarting')}
            className={cn(
              'sidebar-nav-text flex flex-col items-center justify-center gap-1 rounded-lg px-1 py-1.5',
              'border border-yellow-500/20 bg-yellow-500/10 text-yellow-700 dark:text-yellow-400',
            )}
          >
            <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
            {!sidebarCollapsed && (
              <span className="block truncate text-[10px] leading-tight">
                {t('common:gateway.restarting')}
              </span>
            )}
          </div>
        </div>

        <NavLink
          to="/settings"
          data-testid="sidebar-nav-settings"
          className={({ isActive }) =>
            cn(
              'sidebar-nav-text sidebar-nav-cell relative flex w-full flex-col items-center justify-center gap-1 rounded-lg px-1 py-2 text-[11px]',
              isActive && SIDEBAR_CELL_ACTIVE,
            )
          }
        >
          <span className="flex h-5 w-5 shrink-0 items-center justify-center text-current [&_svg]:h-[18px] [&_svg]:w-[18px]">
            <SettingsIcon className="h-[18px] w-[18px]" strokeWidth={2} />
          </span>
          {!sidebarCollapsed && (
            <span className="sidebar-nav-label truncate leading-tight">{t('sidebar.settings')}</span>
          )}
        </NavLink>

        {devModeUnlocked && (
          <button
            type="button"
            data-testid="sidebar-open-dev-console"
            className={cn(
              'sidebar-nav-text sidebar-nav-cell relative flex w-full flex-col items-center justify-center gap-1 rounded-lg px-1 py-2 text-[11px]',
            )}
            onClick={openDevConsole}
          >
            <span className="relative flex h-5 w-5 shrink-0 items-center justify-center text-current [&_svg]:h-[18px] [&_svg]:w-[18px]">
              <Terminal className="h-[18px] w-[18px]" strokeWidth={2} />
              <ExternalLink className="absolute -right-3 -top-1 h-2.5 w-2.5 opacity-50" />
            </span>
            {!sidebarCollapsed && (
              <span className="sidebar-nav-label truncate leading-tight">{t('common:sidebar.openClawPage')}</span>
            )}
          </button>
        )}
      </div>

      {/* Resize handle — draggable from 68 px (collapsed) up to 160 px so
          users can fine-tune to taste. */}
      {!sidebarCollapsed && (
        <div
          data-testid="sidebar-resize-handle"
          role="separator"
          aria-orientation="vertical"
          aria-valuemin={68}
          aria-valuemax={160}
          aria-valuenow={SIDEBAR_EXPANDED_WIDTH}
          title="Drag to resize sidebar"
          onPointerDown={handleResizePointerDown}
          className="no-drag group absolute inset-y-0 right-0 z-20 w-2 translate-x-1/2 cursor-col-resize select-none"
        >
          <span
            aria-hidden
            className="pointer-events-none absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-transparent transition-colors group-hover:bg-primary/40"
          />
        </div>
      )}
    </aside>
  );
}
