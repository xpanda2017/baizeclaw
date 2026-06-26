import type { AgentSummary } from '@/types/agent';

export interface ManageAgentSkillsDialogProps {
  open: boolean;
  agent: AgentSummary;
  initialAllowed: string[];
  onClose: () => void;
}

/**
 * Stub for Task 10 typecheck. Task 11 replaces with real implementation:
 * search + multi-select over `allSkills` minus `initialAllowed`, save via
 * `useAgentsStore.updateAgentSkills`, then `onClose()`.
 */
export function ManageAgentSkillsDialog(_props: ManageAgentSkillsDialogProps): null {
  return null;
}
