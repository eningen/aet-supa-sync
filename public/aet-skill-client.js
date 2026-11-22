import { selectSkill } from './aet-skills.js';
import { createResource } from './aet-resource.js';
const origin = 'https://tnrqeqecdzjozzthtbaf.supabase.co';
const key = 'sb_publishable_YXznMLfpS8UyAV6lY63-XQ_Gc9hGUzT';
const resource = createResource(async () => {
    const response = await fetch(`${origin}/rest/v1/aet_skills?select=id,version,validated&validated=eq.true`, { headers: { apikey: key }, signal: AbortSignal.timeout(2500) });
    if (!response.ok) throw new Error('Skill read failed');
    const rows = await response.json();
    if (!Array.isArray(rows)) throw new Error('Invalid skill rows');
    return rows;
}, []);
export function loadSkills() { return resource.ready(); }
export function prefetchSkills() { return resource.refresh(); }
export async function checkedSkills(message, candidates) {
  const skill = selectSkill(message, candidates);
  if (!skill) return candidates;
  if (typeof Worker === 'undefined') return [];
  return new Promise(resolve => {
    let worker, url, timer, finished = false;
    const finish = passed => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      worker?.terminate();
      if (url) URL.revokeObjectURL(url);
      resolve(passed ? candidates : []);
    };
    try {
    url = URL.createObjectURL(new Blob([`self.fetch=undefined;self.XMLHttpRequest=undefined;self.importScripts=undefined;onmessage=e=>{try{${skill.code};postMessage(e.data.every(c=>JSON.stringify(${skill.name}(...c.args))===JSON.stringify(c.out)));}catch{postMessage(false);}}`], { type: 'text/javascript' }));
    worker = new Worker(url);
    timer = setTimeout(() => finish(false), 250);
    worker.onmessage = e => finish(e.data === true);
    worker.onerror = () => finish(false);
    worker.postMessage(skill.cases);
    } catch { finish(false); }
  });
}