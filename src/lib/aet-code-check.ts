import { Interpreter } from 'eval5';
import { parse } from 'acorn';

// Bounded interpreter, not host eval. Deny access to host globals/prototypes.
export function checkCode(code: string, fn: string, cases: { args: unknown[]; out: unknown }[]) {
  const result: { ran: boolean; passed: number; total: number; failures: string[]; error?: string } = { ran: true, passed: 0, total: cases.length, failures: [] };
  try {
    if (code.length > 12000 || !/^[A-Za-z_$][\w$]*$/.test(fn) || cases.length === 0) throw new Error('検査対象が不正です');
    const ast = parse(code, { ecmaVersion: 2020 });
    const forbidden = new Set(['constructor','prototype','__proto__','eval','Function','globalThis','window','self','process','fetch','XMLHttpRequest','require','importScripts','this']);
    const numericIndices = new Set<string>();
    const collect = (node: any) => {
      if (!node || typeof node !== 'object') return;
      if (node.type === 'ForStatement' && node.init?.type === 'VariableDeclaration') {
        for (const d of node.init.declarations) if (d.id.type === 'Identifier' && d.init?.type === 'Literal' && typeof d.init.value === 'number') numericIndices.add(d.id.name);
      }
      for (const value of Object.values(node)) if (Array.isArray(value)) value.forEach(collect); else if (value && typeof value === 'object') collect(value);
    };
    collect(ast);
    const walk = (node: any) => {
      if (!node || typeof node !== 'object') return;
      if (node.type === 'ThisExpression' || node.type === 'ImportExpression' || node.type === 'NewExpression' || (node.type === 'Identifier' && forbidden.has(node.name))) throw new Error('安全に検査できないコードです');
      if (node.type === 'MemberExpression' && node.computed && node.property.type !== 'Identifier' && !(node.property.type === 'Literal' && typeof node.property.value === 'number')) throw new Error('動的プロパティは検査対象外です');
      if (node.type === 'MemberExpression' && node.computed && node.property.type === 'Identifier' && !numericIndices.has(node.property.name)) throw new Error('配列の添字は数値ループ変数のみ検査できます');
      if (node.type === 'AssignmentExpression' && node.left.type === 'Identifier' && numericIndices.has(node.left.name)) throw new Error('添字の再代入は検査対象外です');
      for (const value of Object.values(node)) if (Array.isArray(value)) value.forEach(walk); else if (value && typeof value === 'object') walk(value);
    };
    walk(ast);
    for (const c of cases) {
      const interpreter = new Interpreter({ Number: { isInteger: Number.isInteger }, JSON: { stringify: JSON.stringify } }, { timeout: 100, ecmaVersion: 2020, rootContext: null });
      const got = interpreter.evaluate(`${code}\n${fn}(${c.args.map(a => JSON.stringify(a)).join(',')});`);
      if (JSON.stringify(got) === JSON.stringify(c.out)) result.passed++;
      else result.failures.push(`期待 ${JSON.stringify(c.out)} / 結果 ${JSON.stringify(got)}`);
    }
  } catch (e) { result.error = String((e as Error).message); }
  return result;
}