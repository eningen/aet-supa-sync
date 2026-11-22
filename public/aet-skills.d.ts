export type SkillRow = { id: string; version: number; validated: boolean };
export type SkillCase = { args: unknown[]; out: unknown };
export const SKILL_VERSION: number;
export const SKILL_IDS: string[];
export function skillCode(id: string, name: string): string | null;
export function skillCases(id: string, heldOut?: boolean): SkillCase[];
export function requestedSkill(message: string): string | null;
export function selectSkill(message: string, rows?: SkillRow[]): { id: string; name: string; code: string; cases: SkillCase[] } | null;
export function skillAnswer(message: string, rows?: SkillRow[]): string | null;