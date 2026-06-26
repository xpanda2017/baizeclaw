import type { Skill } from '@/types/skill';

export type SkillType = 'builtIn' | 'private' | 'public';

export function resolveSkillType(skill: Skill): SkillType {
  const source = (skill.source || '').trim().toLowerCase();
  if (source === 'openclaw-bundled') return 'builtIn';
  if (
    source === 'openclaw-managed' ||
    source === 'openclaw-workspace' ||
    source === 'openclaw-extra' ||
    source === 'openclaw-plugin'
  ) {
    return 'private';
  }
  if (source.startsWith('agents-skills-')) return 'public';
  return skill.isCore || skill.isBundled ? 'builtIn' : 'private';
}
