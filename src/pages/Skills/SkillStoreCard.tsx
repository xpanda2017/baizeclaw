import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { CloudDownload, Check } from 'lucide-react';
import type { StoreSkillItem } from './storeCategories';
import { cn } from '@/lib/utils';

interface SkillStoreCardProps {
  item: StoreSkillItem;
}

export function SkillStoreCard({ item }: SkillStoreCardProps) {
  const { t } = useTranslation('skills');
  const isAdded = item.added === true;

  const handleClick = () => {
    toast.info(t('store.card.comingSoon'));
  };

  return (
    <div
      data-testid={`skills-store-card-${item.id}`}
      className="group relative flex items-start gap-4 rounded-2xl border border-black/[0.07] dark:border-white/[0.07] bg-surface-base p-4 transition-colors hover:border-black/15 dark:hover:border-white/15"
    >
      <div
        className="h-14 w-14 shrink-0 flex items-center justify-center text-[40px] leading-none rounded-md"
        aria-hidden
      >
        {item.icon}
      </div>
      <div className="flex-1 min-w-0 pr-16 flex flex-col gap-1.5">
        <h3 className="text-[15px] font-semibold text-foreground leading-snug truncate">
          {item.name}
        </h3>
        <p className="text-[13px] text-foreground/55 leading-[1.55] line-clamp-2">
          {item.description}
        </p>
      </div>
      <button
        type="button"
        onClick={handleClick}
        data-state={isAdded ? 'added' : 'add'}
        className={cn(
          'absolute top-3.5 right-3.5 inline-flex items-center gap-1 text-[13px] font-medium transition-colors',
          isAdded
            ? 'text-foreground/50 cursor-default'
            : 'text-sky-600 dark:text-sky-400 hover:text-sky-700 dark:hover:text-sky-300',
        )}
        aria-label={isAdded ? t('store.card.added') : t('store.card.add')}
      >
        {isAdded ? (
          <>
            <Check className="h-3.5 w-3.5" />
            <span>{t('store.card.added')}</span>
          </>
        ) : (
          <>
            <CloudDownload className="h-3.5 w-3.5" />
            <span>{t('store.card.add')}</span>
          </>
        )}
      </button>
    </div>
  );
}
