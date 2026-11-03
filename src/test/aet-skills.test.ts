import { describe, expect, it } from 'vitest';
import { validateSkills } from '@/lib/aet-skill-training';
import { checkCode } from '@/lib/aet-code-check';
import { answer, answerFresh } from '../../public/aet-core.js';
import { skillCases } from '../../public/aet-skills.js';
import { extractCode, numeric } from '@/lib/aet-audit';

describe('validated skill transfer', () => {
  it('validates all three bounded skills on separate inputs', () => {
    const rows = validateSkills();
    expect(rows.map(r => r.id)).toEqual(['prime-list','unique-values','array-average']);
    expect(rows.every(r => r.evidence.heldOut.passed === 2)).toBe(true);
  });
  it('learned prime lists solve unseen input under a different function name', () => {
    const q = '素数の一覧を配列で返す関数を書いて。関数名は myPrimes';
    const baseline = extractCode(answer(q).text);
    if (!baseline) throw new Error('missing baseline');
    expect(checkCode(baseline, 'myPrimes', [{ args: [29], out: [2,3,5,7,11,13,17,19,23,29] }]).passed).toBe(0);
    const code = extractCode(answer(q, [], [], { skills: validateSkills() }).text);
    expect(code).not.toBeNull();
    if (!code) throw new Error('missing code');
    expect(checkCode(code, 'myPrimes', [{ args: [29], out: [2,3,5,7,11,13,17,19,23,29] }]).passed).toBe(1);
    expect(extractCode(answerFresh(q).text)).toBe(baseline);
  });
  it('unvalidated and stale skill IDs cannot affect an answer', () => {
    const q = '配列の重複を除く関数を書いて';
    expect(extractCode(answer(q, [], [], { skills: [{ id: 'unique-values', version: 1, validated: false }] }).text)).toBeNull();
    expect(extractCode(answer(q, [], [], { skills: [{ id: 'unique-values', version: 0, validated: true }] }).text)).toBeNull();
  });
  it('wrong code fails held-out tests', () => {
    expect(checkCode('function learned(a){return [];}', 'learned', skillCases('unique-values', true)).passed).toBe(0);
  });
  it('correct arithmetic is not replaced by a trailing training percentage', () => {
    expect(numeric(57)('答えは 57 です。\n### 📈 訓練実績\n正解率100%').score).toBe(10);
    expect(numeric(57)('答えは 999 です。\n### 📈 訓練実績\n正解率57%').score).toBe(0);
  });
  it('interpreter bounds infinite loops and rejects host escape', () => {
    expect(checkCode('function f(){while(true){}}', 'f', [{ args: [], out: 1 }]).error).toBeTruthy();
    expect(checkCode('function f(){return [].constructor.constructor("return process")()}', 'f', [{ args: [], out: 1 }]).error).toBeTruthy();
  });
});