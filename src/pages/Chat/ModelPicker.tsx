/**
 * Model Picker
 * Dropdown that lists the configured model providers and lets the user swap
 * the current agent's model override. Lives in the chat toolbar (top-right of
 * the chat column) so users can change models without scrolling back to the
 * composer.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Loader2 } from 'lucide-react';
import { useAgentsStore } from '@/stores/agents';
import { useChatStore } from '@/stores/chat';
import { useGatewayStore } from '@/stores/gateway';
import { useProviderStore } from '@/stores/providers';
import {
  buildConfiguredModelOptions,
  formatModelRefLabel,
  isConfiguredModelRefAvailable,
  resolveConfiguredModelRef,
} from '@/lib/model-options';
import { cn } from '@/lib/utils';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

interface ModelPickerProps {
  /** Disable while a run is in flight so users can't switch mid-stream. */
  sending?: boolean;
}

export function ModelPicker({ sending = false }: ModelPickerProps) {
  const { t } = useTranslation('chat');
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [open, setOpen] = useState(false);
  const [switchingModelRef, setSwitchingModelRef] = useState<string | null>(null);
  const [optimisticModelRef, setOptimisticModelRef] = useState<string | null>(null);

  const gatewayStatus = useGatewayStore((s) => s.status);
  const isGatewayUsable = gatewayStatus.state === 'running' && gatewayStatus.gatewayReady !== false;

  const agents = useAgentsStore((s) => s.agents);
  const updateAgentModel = useAgentsStore((s) => s.updateAgentModel);
  const defaultModelRef = useAgentsStore((s) => s.defaultModelRef);

  const currentAgentId = useChatStore((s) => s.currentAgentId);
  const currentAgent = useMemo(
    () => (agents ?? []).find((agent) => agent.id === currentAgentId) ?? null,
    [agents, currentAgentId],
  );

  const providerAccounts = useProviderStore((s) => s.accounts);
  const providerStatuses = useProviderStore((s) => s.statuses);
  const providerDefaultAccountId = useProviderStore((s) => s.defaultAccountId);
  const providerVendors = useProviderStore((s) => s.vendors);
  const refreshProviderSnapshot = useProviderStore((s) => s.refreshProviderSnapshot);

  const modelOptions = useMemo(
    () => buildConfiguredModelOptions(
      providerAccounts,
      providerStatuses,
      providerVendors,
      providerDefaultAccountId,
    ),
    [providerAccounts, providerDefaultAccountId, providerStatuses, providerVendors],
  );

  const configuredModelRef = useMemo(
    () => resolveConfiguredModelRef(currentAgent?.modelRef, defaultModelRef, modelOptions),
    [currentAgent?.modelRef, defaultModelRef, modelOptions],
  );

  const effectiveModelRef = optimisticModelRef || configuredModelRef;
  const currentModelLabel = useMemo(() => {
    const matchedOption = modelOptions.find((option) => option.modelRef === effectiveModelRef);
    return matchedOption?.label || formatModelRefLabel(effectiveModelRef);
  }, [effectiveModelRef, modelOptions]);

  const showModelPicker = modelOptions.length > 1;

  // Refresh provider snapshot when gateway comes online so the option list is
  // current. Mirrors the same effect the composer used to run.
  useEffect(() => {
    void refreshProviderSnapshot();
  }, [refreshProviderSnapshot]);

  useEffect(() => {
    if (gatewayStatus.state === 'running') return;
    let cancelled = false;
    void useProviderStore.getState().refreshProviderSnapshot().then(() => {
      if (cancelled) return;
      if (useGatewayStore.getState().status.state === 'running') {
        void refreshProviderSnapshot();
      }
    }).catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [gatewayStatus.state, refreshProviderSnapshot]);

  // Reset the optimistic value when the agent changes so we don't show a stale
  // "switching" label after the user picks another agent from the sidebar.
  useEffect(() => {
    setOptimisticModelRef(null);
  }, [currentAgent?.modelRef, currentAgentId]);

  // If the agent's override points at a model that's no longer configured,
  // clear the override so we fall back to the default.
  useEffect(() => {
    if (!currentAgent || switchingModelRef || optimisticModelRef) return;
    const override = (currentAgent.overrideModelRef || '').trim();
    if (!override || isConfiguredModelRefAvailable(override, modelOptions)) return;
    void updateAgentModel(currentAgent.id, null).catch(() => {});
  }, [currentAgent, modelOptions, optimisticModelRef, switchingModelRef, updateAgentModel]);

  // Close on outside click / Escape so the popover behaves like the others.
  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const handleSelectModel = useCallback(
    async (modelRef: string) => {
      if (!currentAgent || switchingModelRef) return;
      if (modelRef === effectiveModelRef) {
        setOpen(false);
        return;
      }
      const previousModelRef = effectiveModelRef;
      const desiredOverride = modelRef === (defaultModelRef || '').trim() ? null : modelRef;
      setSwitchingModelRef(modelRef);
      setOptimisticModelRef(modelRef);
      setOpen(false);
      try {
        await updateAgentModel(currentAgent.id, desiredOverride);
      } catch (error) {
        setOptimisticModelRef(previousModelRef);
        toast.error(t('composer.modelSwitchFailed', { error: String(error) }));
      } finally {
        setSwitchingModelRef(null);
      }
    },
    [currentAgent, defaultModelRef, effectiveModelRef, switchingModelRef, t, updateAgentModel],
  );

  if (!showModelPicker) return null;

  const disabled = !isGatewayUsable || sending || !currentAgent || !!switchingModelRef;

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        data-testid="chat-model-picker-button"
        className={cn(
          'inline-flex h-8 max-w-[220px] items-center gap-1.5 rounded-lg border px-2.5 text-meta font-medium transition-colors',
          'border-black/10 bg-white/70 text-muted-foreground hover:border-primary/40 hover:bg-black/[0.03] hover:text-foreground',
          'dark:border-white/10 dark:bg-white/5 dark:hover:bg-white/[0.08]',
          (open || switchingModelRef) && 'border-primary/40 text-foreground',
        )}
        onClick={() => setOpen((value) => !value)}
        disabled={disabled}
        title={t('composer.pickModel')}
      >
        {switchingModelRef ? (
          <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
        ) : null}
        <span className="truncate">{currentModelLabel}</span>
        <ChevronDown
          className={cn(
            'h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform',
            open && 'rotate-180',
          )}
        />
      </button>
      {open && (
        <div
          data-testid="chat-model-picker-menu"
          className={cn(
            'absolute right-0 top-full z-30 mt-2 w-72 overflow-hidden rounded-2xl border p-1.5 shadow-xl',
            'border-black/10 bg-surface-modal dark:border-white/10',
          )}
        >
          <div className="px-3 py-2 text-tiny font-medium text-muted-foreground/80">
            {t('composer.modelPickerTitle')}
          </div>
          <div className="max-h-64 overflow-y-auto">
            {modelOptions.map((option) => {
              const isSelected = option.modelRef === effectiveModelRef;
              return (
                <button
                  key={option.modelRef}
                  type="button"
                  onClick={() => void handleSelectModel(option.modelRef)}
                  className={cn(
                    'flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-sm font-medium transition-colors',
                    isSelected
                      ? 'bg-primary/10 text-foreground'
                      : 'hover:bg-black/5 dark:hover:bg-white/5',
                  )}
                  data-testid={`chat-model-picker-option-${option.label}`}
                >
                  <span className="truncate">{option.label}</span>
                  {isSelected && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
