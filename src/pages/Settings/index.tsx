/**
 * Settings Page — Layout Shell
 *
 * Top bar (back + title) + left vertical tab nav + <Outlet /> for the active tab.
 * Each tab's content lives in its own component under ./tabs/.
 *
 * Tab content mapping:
 *   - GeneralTab     — 主题 / 语言 / 启动 / Dev Mode toggle
 *   - ModelsTab      — 自定义模型 (ProvidersSettings)
 *   - GatewayTab     — 网关 (含 Dev-mode-gated 高级面板)
 *   - TokenUsageTab  — Token 用量 (图表 + 列表)
 *   - UpdateTab      — 更新
 *   - AboutTab       — 关于
 */
import { useNavigate, useLocation, NavLink, Outlet } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Zap,
  Cpu,
  Network,
  BarChart3,
  RefreshCw,
  Info,
  ChevronLeft,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface TabItem {
  to: string;
  labelKey: string;
  icon: React.ReactNode;
  testId: string;
}

const TABS: TabItem[] = [
  { to: '/settings/general',     labelKey: 'tabs.general',    icon: <Zap className="h-[18px] w-[18px]" strokeWidth={2} />,        testId: 'settings-tab-general' },
  { to: '/settings/models',      labelKey: 'tabs.models',     icon: <Cpu className="h-[18px] w-[18px]" strokeWidth={2} />,        testId: 'settings-tab-models' },
  { to: '/settings/gateway',     labelKey: 'tabs.gateway',    icon: <Network className="h-[18px] w-[18px]" strokeWidth={2} />,    testId: 'settings-tab-gateway' },
  { to: '/settings/token-usage', labelKey: 'tabs.tokenUsage', icon: <BarChart3 className="h-[18px] w-[18px]" strokeWidth={2} />,  testId: 'settings-tab-token-usage' },
  { to: '/settings/update',      labelKey: 'tabs.update',     icon: <RefreshCw className="h-[18px] w-[18px]" strokeWidth={2} />,  testId: 'settings-tab-update' },
  { to: '/settings/about',       labelKey: 'tabs.about',      icon: <Info className="h-[18px] w-[18px]" strokeWidth={2} />,       testId: 'settings-tab-about' },
];

export function Settings() {
  const navigate = useNavigate();
  const location = useLocation();
  const { t } = useTranslation('settings');

  return (
    <div data-testid="settings-page" className="flex flex-col -m-6 dark:bg-background h-[calc(100vh-2.5rem)] overflow-hidden">
      <div className="w-full max-w-6xl mx-auto flex flex-col h-full p-6 pt-6">
        {/* Top bar */}
        <div className="flex items-center justify-between mb-6 shrink-0">
          <button
            type="button"
            data-testid="settings-back-button"
            onClick={() => {
              if (window.history.length > 1 && location.key !== 'default') {
                navigate(-1);
              } else {
                navigate('/');
              }
            }}
            className="inline-flex items-center gap-1.5 rounded-full px-4 h-9 text-sm font-medium text-foreground/80 hover:bg-black/5 dark:hover:bg-white/5 border border-black/10 dark:border-white/10 bg-transparent transition-colors"
          >
            <ChevronLeft className="h-4 w-4" />
            {t('common:actions.back')}
          </button>
          <h1 className="text-2xl md:text-3xl font-serif text-foreground font-normal tracking-tight">
            {t('title')}
          </h1>
          <span className="text-meta text-muted-foreground hidden md:inline">
            {t('subtitle')}
          </span>
        </div>

        {/* Two-column layout: left tab nav + right outlet */}
        <div className="flex-1 flex min-h-0 gap-6">
          {/* Left tab nav */}
          <nav
            data-testid="settings-tab-nav"
            className="w-[180px] shrink-0 flex flex-col gap-1 overflow-y-auto pr-1"
          >
            {TABS.map((tab) => (
              <NavLink
                key={tab.to}
                to={tab.to}
                data-testid={tab.testId}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-zinc-200/80 text-foreground shadow-[inset_0_0_0_1px_rgba(0,0,0,0.04)] dark:bg-white/[0.10] dark:shadow-[inset_0_0_0_1px_rgba(255,255,255,0.05)]'
                      : 'text-foreground/70 hover:bg-black/5 dark:hover:bg-white/5',
                  )
                }
              >
                <span className="flex h-5 w-5 shrink-0 items-center justify-center [&_svg]:h-[18px] [&_svg]:w-[18px]">
                  {tab.icon}
                </span>
                <span className="truncate">{t(tab.labelKey)}</span>
              </NavLink>
            ))}
          </nav>

          {/* Right content area (active tab) */}
          <div
            data-testid="settings-tab-content"
            className="flex-1 min-w-0 overflow-y-auto pr-2 pb-10 -mr-2"
          >
            <Outlet />
          </div>
        </div>
      </div>
    </div>
  );
}

export default Settings;