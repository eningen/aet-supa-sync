export function learnedRepairs(): { before: string; after: string; passed: number; total: number; tests: string }[];
export function recordRepair(before: string, after: string, evidence: { pass: number; total: number; failedBefore: boolean; tests: string }): boolean;
export function reviewCode(code: string): { code: string; applied: boolean; tests: string };
export function clearRepairs(): void;