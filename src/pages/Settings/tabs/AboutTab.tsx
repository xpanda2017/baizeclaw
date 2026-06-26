/**
 * About Tab — 关于
 * App name / tagline / version / external links (docs, github, faq)
 */
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { useUpdateStore } from '@/stores/update';

export function AboutTab() {
  const { t } = useTranslation('settings');
  const currentVersion = useUpdateStore((state) => state.currentVersion);

  return (
    <div data-testid="settings-about-tab" className="space-y-6">
      <h2 className="text-3xl font-serif text-foreground font-normal tracking-tight">
        {t('about.title')}
      </h2>
      <div className="space-y-3 text-sm text-muted-foreground">
        <p>
          <strong className="text-foreground font-semibold">{t('about.appName')}</strong> - {t('about.tagline')}
        </p>
        <p>{t('about.basedOn')}</p>
        <p>{t('about.version', { version: currentVersion })}</p>
        <div className="flex gap-4 pt-3">
          <Button
            variant="link"
            className="h-auto p-0 text-sm text-blue-500 hover:text-blue-600 font-medium"
            onClick={() => window.electron.openExternal('https://baizeclaw.com')}
          >
            {t('about.docs')}
          </Button>
          <Button
            variant="link"
            className="h-auto p-0 text-sm text-blue-500 hover:text-blue-600 font-medium"
            onClick={() => window.electron.openExternal('https://github.com/xpanda2017/baizeclaw')}
          >
            {t('about.github')}
          </Button>
          <Button
            variant="link"
            className="h-auto p-0 text-sm text-blue-500 hover:text-blue-600 font-medium"
            onClick={() => window.electron.openExternal('https://icnnp7d0dymg.feishu.cn/wiki/UyfOwQ2cAiJIP6kqUW8cte5Bnlc')}
          >
            {t('about.faq')}
          </Button>
        </div>
      </div>
    </div>
  );
}

export default AboutTab;