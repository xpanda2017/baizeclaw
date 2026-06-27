export interface AgentSummary {
  id: string;
  name: string;
  isDefault: boolean;
  modelDisplay: string;
  modelRef?: string | null;
  overrideModelRef?: string | null;
  inheritedModel: boolean;
  workspace: string;
  agentDir: string;
  mainSessionKey: string;
  channelTypes: string[];
  /**
   * Per-agent skill allowlist. `undefined` means inherit from
   * `agents.defaults.skills` (per OpenClaw docs).
   */
  skills?: string[];
}

export interface AgentsSnapshot {
  agents: AgentSummary[];
  defaultAgentId: string;
  defaultModelRef?: string | null;
  /**
   * Shared baseline skill allowlist from `agents.defaults.skills`.
   * Per OpenClaw docs, an agent with `skills: undefined` inherits this list.
   */
  defaultSkills: string[];
  configuredChannelTypes: string[];
  channelOwners: Record<string, string>;
  channelAccountOwners: Record<string, string>;
}
