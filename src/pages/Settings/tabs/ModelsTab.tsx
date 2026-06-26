/**
 * Models Tab — 自定义模型 (Custom Models)
 * Wraps <ProvidersSettings /> (section 6 — AI 模型提供商)
 */
import { useTranslation } from 'react-i18next';
import { ProvidersSettings } from '@/components/settings/ProvidersSettings';

export function ModelsTab() {
  const { t } = useTranslation('settings');

  return (
    <div data-testid="settings-models-tab" className="space-y-6">
      <h2 className="text-3xl font-serif text-foreground font-normal tracking-tight">
        {t('pageTitle.models')}
      </h2>
      <p className="text-subtitle text-foreground/70 font-medium">
        {t('pageTitle.modelsSubtitle')}
      </p>
      <ProvidersSettings />
    </div>
  );
}

export default ModelsTab;
