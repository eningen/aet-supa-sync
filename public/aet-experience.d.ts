export const TYPE_LABEL: Record<string, string>;
export function classify(raw: string): string | null;
export function experienceNote(type: string | null, exp: Record<string, { attempts: number; correct: number }> | null): string;
