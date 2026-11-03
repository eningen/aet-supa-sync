import { selectSkill } from './aet-skills.js';
const origin = 'https://tnrqeqecdzjozzthtbaf.supabase.co';
const key = 'sb_publishable_YXznMLfpS8UyAV6lY63-XQ_Gc9hGUzT';
let rows = [], loadedAt = 0;
export async function loadSkills() {
  if (Date.now() - loadedAt < 120000) return rows;
  try {
    const response = await fetch(`${origin}/rest/v1/aet_skills?select=id,version,validated&validated=eq.true`, { headers: { apikey: key }, signal: AbortSignal.timeout(2500) });
    if (response.ok) { rows = await response.json(); loadedAt = Date.now(); }
  } catch { /* No validated skills: use the existing core, never invent evidence. */ }
  return rows;
}
export async function checkedSkills(message, candidates) {
  const skill = selectSkill(message, candidates);
  if (!skill) return candidates;
  if (typeof Worker === 'undefined') return [];
  return new Promise(resolve => {
    const url = URL.createObjectURL(new Blob([`self.fetch=undefined;self.XMLHttpRequest=undefined;self.importScripts=undefined;onmessage=e=>{try{${skill.code};postMessage(e.data.every(c=>JSON.stringify(${skill.name}(...c.args))===JSON.stringify(c.out)));}catch{postMessage(false);}}`], { type: 'text/javascript' }));
    const worker = new Worker(url);
    const finish = passed => { clearTimeout(timer); worker.terminate(); URL.revokeObjectURL(url); resolve(passed ? candidates : []); };
    const timer = setTimeout(() => finish(false), 1000);
    worker.onmessage = e => finish(e.data === true);
    worker.onerror = () => finish(false);
    worker.postMessage(skill.cases);
  });
}