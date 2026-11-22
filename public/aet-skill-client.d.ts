import type { SkillRow } from './aet-skills.js';
export function loadSkills(): Promise<SkillRow[]>;
export function prefetchSkills(): Promise<SkillRow[]>;
export function checkedSkills(message: string, candidates: SkillRow[]): Promise<SkillRow[]>;