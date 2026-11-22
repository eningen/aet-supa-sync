export type CoreResult = { text: string; ids: string[] };
export function answer(message: string, history?: unknown[], knowledge?: unknown[], opts?: { fresh?: boolean; knowledgeLoading?: boolean; skillsLoading?: boolean; skills?: import('./aet-skills.js').SkillRow[]; experience?: Record<string, { attempts: number; correct: number }> }): CoreResult;
export function answerFresh(message: string): CoreResult;
export function rate(question: string, result: CoreResult, good: boolean, correction?: string): void;
export function loadFeedback(): { weights: Record<string, number>; learned: { q: string; a: string; fact?: string }[] };
export function memoryCount(): number;
export function trainingCount(): number;
