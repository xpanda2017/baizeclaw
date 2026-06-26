/**
 * Smart-default computation for an agent's effective skill allowlist when
 * `skills.allowed` is absent from the agent's config.yaml.
 *
 * Used by the renderer to derive an initial chip-row / grid state without
 * mutating disk. The result is computed in-memory only.
 */

export interface ComputeAgentSkillDefaultArgs {
  /** Skill keys currently enabled globally (Settings → Skills). */
  globalEnabledKeys: Set<string>;
  /** All known skill keys (the union of enabled + disabled). */
  allSkillKeys: Set<string>;
  /** Skill keys marked isCore: true. */
  coreKeys: Set<string>;
}

export function computeAgentSkillDefault(args: ComputeAgentSkillDefaultArgs): string[] {
  const result = new Set<string>();
  for (const key of args.globalEnabledKeys) {
    if (args.allSkillKeys.has(key)) {
      result.add(key);
    }
  }
  for (const key of args.coreKeys) {
    if (args.allSkillKeys.has(key)) {
      result.add(key);
    }
  }
  return Array.from(result).sort();
}
