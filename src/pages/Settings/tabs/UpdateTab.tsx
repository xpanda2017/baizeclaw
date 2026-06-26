/**
 * Update Tab — 更新
 * <UpdateSettings /> component + auto-check-update switch
 */
import { useTranslation } from 'react-i18next';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { UpdateSettings } from '@/components/settings/UpdateSettings';
import { useSettingsStore } from '@/stores/settings';

export function UpdateTab() {
  const { t } = useTranslation('settings');
  const autoCheckUpdate = useSettingsStore((state) => state.autoCheckUpdate);
  const setAutoCheckUpdate = useSettingsStore((state) => state.setAutoCheckUpdate);

  return (
    <div data-testid="settings-update-tab" className="space-y-6">
      <h2 className="text-3xl font-serif text-foreground font-normal tracking-tight">
        {t('updates.title')}
      </h2>
      <div className="space-y-6">
        <UpdateSettings />

        <div className="flex items-center justify-between">
          <div>
            <Label className="text-sm font-medium text-foreground">{t('updates.autoCheck')}</Label>
            <p className="text-meta text-muted-foreground mt-1">
              {t('updates.autoCheckDesc')}
            </p>
          </div>
          <Switch
            checked={autoCheckUpdate}
            onCheckedChange={setAutoCheckUpdate}
          />
        </div>
      </div>
    </div>
  );
}

export default UpdateTab;