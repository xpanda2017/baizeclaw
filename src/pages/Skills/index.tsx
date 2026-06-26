/**
 * Skills Page
 * Tabbed container: Skills Store and Skills Management.
 */
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import { SkillsManagement } from './SkillsManagement';
import { SkillsStore } from './SkillsStore';

type SkillsTab = 'store' | 'management';

export function Skills() {
  const { t } = useTranslation('skills');
  const [activeTab, setActiveTab] = useState<SkillsTab>('management');

  return (
    <div data-testid="skills-page" className="flex flex-col -m-6 dark:bg-background h-[calc(100vh-2.5rem)] overflow-hidden">
      <div className="w-full max-w-6xl mx-auto flex flex-col h-full p-10 pt-8 gap-6">
        <div
          role="tablist"
          aria-label="skills-tabs"
          className="inline-flex w-fit items-center gap-1 rounded-full bg-black/5 dark:bg-white/5 p-1"
        >
          <TabButton
            id="store"
            label={t('tabs.store')}
            isActive={activeTab === 'store'}
            onClick={() => setActiveTab('store')}
          />
          <TabButton
            id="management"
            label={t('tabs.management')}
            isActive={activeTab === 'management'}
            onClick={() => setActiveTab('management')}
          />
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto -mx-1 px-1 pb-10">
          {activeTab === 'management' ? <SkillsManagement /> : <SkillsStore />}
        </div>
      </div>
    </div>
  );
}

function TabButton({
  id,
  label,
  isActive,
  onClick,
}: {
  id: SkillsTab;
  label: string;
  isActive: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={isActive}
      data-testid={`skills-tab-${id}`}
      onClick={onClick}
      className={cn(
        'h-8 px-4 rounded-full text-meta font-medium transition-colors',
        isActive
          ? 'bg-surface-base text-foreground shadow-sm'
          : 'text-foreground/55 hover:text-foreground/80',
      )}
    >
      {label}
    </button>
  );
}

export default Skills;
