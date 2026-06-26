import { describe, expect, it } from 'vitest';
import { computeAgentSkillDefault } from '@electron/utils/agent-skills';

describe('computeAgentSkillDefault', () => {
  it('returns empty array when no skills and no core keys', () => {
    const result = computeAgentSkillDefault({
      globalEnabledKeys: new Set(),
      allSkillKeys: new Set(),
      coreKeys: new Set(),
    });
    expect(result).toEqual([]);
  });

  it('returns globally enabled skills when no core keys', () => {
    const result = computeAgentSkillDefault({
      globalEnabledKeys: new Set(['web-search', 'pdf']),
      allSkillKeys: new Set(['web-search', 'pdf', 'other']),
      coreKeys: new Set(),
    });
    expect(result.sort()).toEqual(['pdf', 'web-search']);
  });

  it('returns core keys even when globally disabled', () => {
    const result = computeAgentSkillDefault({
      globalEnabledKeys: new Set(['web-search']),
      allSkillKeys: new Set(['web-search', 'skill-creator']),
      coreKeys: new Set(['skill-creator']),
    });
    expect(result.sort()).toEqual(['skill-creator', 'web-search']);
  });

  it('deduplicates when global and core overlap', () => {
    const result = computeAgentSkillDefault({
      globalEnabledKeys: new Set(['skill-creator', 'web-search']),
      allSkillKeys: new Set(['skill-creator', 'web-search']),
      coreKeys: new Set(['skill-creator']),
    });
    expect(result.sort()).toEqual(['skill-creator', 'web-search']);
  });

  it('ignores globally enabled keys that no longer exist in allSkillKeys', () => {
    const result = computeAgentSkillDefault({
      globalEnabledKeys: new Set(['ghost-skill', 'web-search']),
      allSkillKeys: new Set(['web-search']),
      coreKeys: new Set(),
    });
    expect(result).toEqual(['web-search']);
  });
});
