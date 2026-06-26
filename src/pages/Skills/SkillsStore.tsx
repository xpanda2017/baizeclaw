import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Info } from 'lucide-react';
import { STORE_CATEGORIES, type StoreCategory } from './storeCategories';
import { SkillStoreCard } from './SkillStoreCard';
import { cn } from '@/lib/utils';

export function SkillsStore() {
  const { t } = useTranslation('skills');
  const [activeCategory, setActiveCategory] = useState<string>(STORE_CATEGORIES[0]?.id ?? '');

  const activeSkills = useMemo<StoreCategory['skills']>(() => {
    return STORE_CATEGORIES.find((c) => c.id === activeCategory)?.skills ?? [];
  }, [activeCategory]);

  return (
    <div data-testid="skills-store" className="flex flex-col gap-5">
      <div className="flex items-center gap-2 rounded-lg bg-amber-50/70 dark:bg-amber-500/10 px-3.5 py-2.5 text-meta text-foreground/70 border border-amber-200/50 dark:border-amber-500/20">
        <Info className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden />
        <span>{t('store.notice')}</span>
      </div>

      <div
        role="tablist"
        aria-label={t('tabs.store')}
        className="flex items-center gap-6 border-b border-black/[0.08] dark:border-white/[0.08]"
      >
        {STORE_CATEGORIES.map((category) => {
          const isActive = category.id === activeCategory;
          return (
            <button
              key={category.id}
              role="tab"
              type="button"
              aria-selected={isActive}
              data-testid={`skills-store-category-${category.id}`}
              onClick={() => setActiveCategory(category.id)}
              className={cn(
                'shrink-0 h-10 -mb-px text-meta font-medium border-b-2 transition-colors',
                isActive
                  ? 'border-foreground text-foreground'
                  : 'border-transparent text-foreground/55 hover:text-foreground/80',
              )}
            >
              {t(`store.categories.${category.id}`, { defaultValue: category.label })}
            </button>
          );
        })}
      </div>

      {activeSkills.length === 0 ? (
        <div className="py-20 text-center text-meta text-foreground/55">
          {t('store.noItems')}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {activeSkills.map((item) => (
            <SkillStoreCard key={item.id} item={item} />
          ))}
        </div>
      )}
    </div>
  );
}
