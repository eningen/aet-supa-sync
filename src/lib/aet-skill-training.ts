import { SKILL_IDS, SKILL_VERSION, skillCode, skillCases } from '../../public/aet-skills.js';
import { checkCode } from './aet-code-check';

export function validateSkills() {
  return SKILL_IDS.flatMap(id => {
    const code = skillCode(id, 'learned');
    if (!code) return [];
    const train = checkCode(code, 'learned', skillCases(id));
    const heldOut = checkCode(code, 'learned', skillCases(id, true));
    if (train.error || heldOut.error || train.passed !== train.total || heldOut.passed !== heldOut.total) return [];
    return [{ id, version: SKILL_VERSION, validated: true, evidence: { train, heldOut, scope: 'local allowlisted implementations, not invented algorithms' }, updated_at: new Date().toISOString() }];
  });
}