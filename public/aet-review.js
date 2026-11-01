// Store exact repairs only after independent tests pass. Never eval stored data.
const KEY = 'aet_validated_repairs_v1';
export function learnedRepairs() {
  try { const a = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(a) ? a.filter(x => typeof x.before === 'string' && typeof x.after === 'string' && x.passed > 0 && x.passed === x.total).slice(-30) : []; } catch { return []; }
}
export function recordRepair(before, after, evidence) {
  if (!before.trim() || before === after || !evidence || evidence.total < 1 || evidence.pass !== evidence.total || !evidence.failedBefore || !evidence.tests?.trim()) return false;
  const list = learnedRepairs().filter(x => x.before !== before);
  list.push({ before, after, passed: evidence.pass, total: evidence.total, tests: evidence.tests, at: new Date().toISOString() });
  try { localStorage.setItem(KEY, JSON.stringify(list.slice(-30))); return true; } catch { return false; }
}
export function reviewCode(code) {
  const match = learnedRepairs().find(x => x.before.trim() === code.trim());
  return match ? { code: match.after, applied: true, tests: match.tests } : { code, applied: false, tests: '' };
}
export function clearRepairs() { try { localStorage.removeItem(KEY); } catch {} }