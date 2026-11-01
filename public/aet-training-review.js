import { solve } from './aet-solver.js';
import { recordRepair, reviewCode } from './aet-review.js';

// Narrow bridge from scheduled failure records to independently executed repairs.
// Only the existing total(arr) exercise is supported; other failures stay diagnostic.
export async function learnTrainingRepairs(failures) {
  if (typeof Worker === 'undefined') return 0;
  let learned = 0;
  for (const failure of (failures || []).slice(0, 3)) {
    const prompt = String(failure?.prompt || '');
    const before = prompt.match(/```(?:js)?\n([\s\S]*?)```/)?.[1]?.trim();
    if (!before || !/function total\(arr\)/.test(before) || reviewCode(before).applied) continue;
    const after = solve(prompt)?.match(/```(?:js)?\n([\s\S]*?)```/)?.[1]?.trim();
    if (!after || before === after) continue;
    const check = code => new Promise(resolve => {
      const url = URL.createObjectURL(new Blob([`self.fetch=undefined;self.XMLHttpRequest=undefined;self.importScripts=undefined;onmessage=e=>{try{const f=new Function(e.data+';return total')();const cases=[[[1,2,3],6],[[],0],[[-5,2],-3],[[9],9]];postMessage(cases.map(([a,b])=>f(a)===b));}catch{postMessage([false]);}}`], { type: 'text/javascript' }));
      const worker = new Worker(url);
      const finish = result => { clearTimeout(timer); worker.terminate(); URL.revokeObjectURL(url); resolve(result); };
      const timer = setTimeout(() => finish([false]), 3000);
      worker.onmessage = e => finish(e.data);
      worker.onerror = () => finish([false]);
      worker.postMessage(code);
    });
    const old = await check(before), results = await check(after);
    if (Array.isArray(old) && Array.isArray(results) && old.some(x => !x) && results.length === 4 && results.every(x => x === true)) {
      if (recordRepair(before, after, { failedBefore: true, pass: 4, total: 4, tests: 'total([1,2,3]) => 6\ntotal([]) => 0\ntotal([-5,2]) => -3\ntotal([9]) => 9' })) learned++;
    }
  }
  return learned;
}