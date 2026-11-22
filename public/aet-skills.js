// Cloud stores validated IDs/evidence, never executable code. Implementations are local.
export const SKILL_VERSION = 1;
export const SKILL_IDS = ['prime-list', 'unique-values', 'array-average'];
const definitions = {
  'prime-list': { match: /素数.*(一覧|リスト|配列)|(?:一覧|リスト|配列).*素数/, name: 'primes', code: n => `function ${n}(limit) {\n  var out = [];\n  for (var n = 2; n <= limit; n++) {\n    var prime = true;\n    for (var d = 2; d * d <= n; d++) if (n % d === 0) { prime = false; break; }\n    if (prime) out.push(n);\n  }\n  return out;\n}` },
  'unique-values': { match: /(?:配列|リスト).*(重複|ユニーク)|重複.*(?:配列|リスト)/, name: 'unique', code: n => `function ${n}(arr) {\n  var out = [];\n  for (var i = 0; i < arr.length; i++) if (out.indexOf(arr[i]) === -1) out.push(arr[i]);\n  return out;\n}` },
  'array-average': { match: /(?:配列|リスト).*平均|平均.*(?:配列|リスト)/, name: 'average', code: n => `function ${n}(arr) {\n  if (!arr.length) return null;\n  var sum = 0;\n  for (var i = 0; i < arr.length; i++) sum += arr[i];\n  return sum / arr.length;\n}` },
};
export function skillCode(id, name) {
  return definitions[id] && /^[A-Za-z_$][\w$]*$/.test(name) ? definitions[id].code(name) : null;
}
export function skillCases(id, heldOut = false) {
  if (id === 'prime-list') return heldOut ? [{ args: [19], out: [2,3,5,7,11,13,17,19] }, { args: [2], out: [2] }] : [{ args: [10], out: [2,3,5,7] }, { args: [0], out: [] }];
  if (id === 'unique-values') return heldOut ? [{ args: [[-2,0,-2,3,0]], out: [-2,0,3] }, { args: [['a','b','a']], out: ['a','b'] }] : [{ args: [[1,2,1]], out: [1,2] }, { args: [[]], out: [] }];
  if (id === 'array-average') return heldOut ? [{ args: [[-5,2,9]], out: 2 }, { args: [[2.5,3.5]], out: 3 }] : [{ args: [[2,4]], out: 3 }, { args: [[]], out: null }];
  return [];
}
export function requestedSkill(message) {
  if (!/(関数|コード|書いて|作って|実装)/.test(message)) return null;
  return SKILL_IDS.find(id => definitions[id].match.test(message)) || null;
}
export function selectSkill(message, rows = []) {
  const id = requestedSkill(message);
  if (!rows.some(row => row.id === id && row.version === SKILL_VERSION && row.validated === true)) return null;
  if (!id) return null;
  const name = message.match(/関数名(?:は|を)?\s*([A-Za-z_$][\w$]*)/)?.[1] || definitions[id].name;
  return { id, name, code: skillCode(id, name), cases: [...skillCases(id), ...skillCases(id, true)] };
}
export function skillAnswer(message, rows) {
  const skill = selectSkill(message, rows);
  return skill ? `## 💻 学習済みの解法\n\`\`\`js\n${skill.code}\n\`\`\`\n訓練と別の入力でも検証した解法を使いました。${skill.id === 'array-average' ? '空の配列の平均は null を返します。' : ''}` : null;
}