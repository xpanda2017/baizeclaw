/**
 * General Tab — 通用
 * 主题 (light/dark/system) / 语言 / 开机自启动 / Dev Mode toggle
 *
 * Note: Dev Mode toggle was historically in the Gateway section of the original
 * Settings page. It's a global "unlock developer features" switch, so it has
 * been moved here. The Dev-mode-gated panels (proxy, gateway token, CLI, Doctor,
 * telemetry viewer) remain inside the Gateway tab and continue to react to
 * this toggle via the same `devModeUnlocked` Zustand state.
 */
import { Sun, Moon, Monitor } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import { useSettingsStore } from '@/stores/settings';
import { SUPPORTED_LANGUAGES } from '@/i18n';
import { cn } from '@/lib/utils';

export function GeneralTab() {
  const { t, i18n } = useTranslation('settings');
  const {
    theme,
    setTheme,
    language,
    setLanguage,
    launchAtStartup,
    setLaunchAtStartup,
    devModeUnlocked,
    setDevModeUnlocked,
  } = useSettingsStore();

  const handleLanguageChange = (nextLanguage: string) => {
    if (nextLanguage === language) return;
    const translateNext = i18n.getFixedT(nextLanguage, 'settings');
    setLanguage(nextLanguage);
    toast.success(translateNext('appearance.menuLanguageUpdated'));
  };

  return (
    <div data-testid="settings-general-tab" className="space-y-6">
      <h2 className="text-3xl font-serif text-foreground font-normal tracking-tight">
        {t('appearance.title')}
      </h2>
      <div className="space-y-6">
        {/* Theme */}
        <div className="space-y-3">
          <Label className="text-sm font-medium text-foreground/80">{t('appearance.theme')}</Label>
          <div className="flex flex-wrap gap-2">
            <Button
              variant={theme === 'light' ? 'secondary' : 'outline'}
              className={cn("rounded-full px-5 h-10 border-black/10 dark:border-white/10", theme === 'light' ? "bg-black/5 dark:bg-white/10 text-foreground" : "bg-transparent text-muted-foreground hover:bg-black/5 dark:hover:bg-white/5")}
              onClick={() => setTheme('light')}
            >
              <Sun className="h-4 w-4 mr-2" />
              {t('appearance.light')}
            </Button>
            <Button
              variant={theme === 'dark' ? 'secondary' : 'outline'}
              className={cn("rounded-full px-5 h-10 border-black/10 dark:border-white/10", theme === 'dark' ? "bg-black/5 dark:bg-white/10 text-foreground" : "bg-transparent text-muted-foreground hover:bg-black/5 dark:hover:bg-white/5")}
              onClick={() => setTheme('dark')}
            >
              <Moon className="h-4 w-4 mr-2" />
              {t('appearance.dark')}
            </Button>
            <Button
              variant={theme === 'system' ? 'secondary' : 'outline'}
              className={cn("rounded-full px-5 h-10 border-black/10 dark:border-white/10", theme === 'system' ? "bg-black/5 dark:bg-white/10 text-foreground" : "bg-transparent text-muted-foreground hover:bg-black/5 dark:hover:bg-white/5")}
              onClick={() => setTheme('system')}
            >
              <Monitor className="h-4 w-4 mr-2" />
              {t('appearance.system')}
            </Button>
          </div>
        </div>

        {/* Language */}
        <div className="space-y-3">
          <Label className="text-sm font-medium text-foreground/80">{t('appearance.language')}</Label>
          <div className="flex flex-wrap gap-2">
            {SUPPORTED_LANGUAGES.map((lang) => (
              <Button
                key={lang.code}
                variant={language === lang.code ? 'secondary' : 'outline'}
                className={cn("rounded-full px-5 h-10 border-black/10 dark:border-white/10", language === lang.code ? "bg-black/5 dark:bg-white/10 text-foreground" : "bg-transparent text-muted-foreground hover:bg-black/5 dark:hover:bg-white/5")}
                onClick={() => handleLanguageChange(lang.code)}
              >
                {lang.label}
              </Button>
            ))}
          </div>
        </div>

        {/* Launch at startup */}
        <div className="flex items-center justify-between">
          <div>
            <Label className="text-sm font-medium text-foreground/80">{t('appearance.launchAtStartup')}</Label>
            <p className="text-meta text-muted-foreground mt-1">
              {t('appearance.launchAtStartupDesc')}
            </p>
          </div>
          <Switch
            checked={launchAtStartup}
            onCheckedChange={setLaunchAtStartup}
          />
        </div>

        {/* Dev Mode toggle (moved here from Gateway tab — global switch) */}
        <div className="flex items-center justify-between">
          <div>
            <Label className="text-sm font-medium text-foreground">{t('advanced.devMode')}</Label>
            <p className="text-meta text-muted-foreground mt-1">
              {t('advanced.devModeDesc')}
            </p>
          </div>
          <Switch
            checked={devModeUnlocked}
            onCheckedChange={setDevModeUnlocked}
            data-testid="settings-dev-mode-switch"
          />
        </div>
      </div>
    </div>
  );
}

export default GeneralTab;