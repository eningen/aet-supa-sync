import { afterEach, describe, expect, it, vi } from 'vitest';
import { checkedSkills } from '../../public/aet-skill-client.js';
const candidates = [{ id: 'array-average', version: 1, validated: true }];
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });
describe('per-answer sandbox validation', () => {
  function urls() {
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:local-skill');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
  }
  it('keeps independent checks on every code answer', async () => {
    urls();
    const post = vi.fn();
    vi.stubGlobal('Worker', class {
      onmessage?: (event: { data: boolean }) => void;
      terminate = vi.fn();
      postMessage(cases: unknown[]) { post(cases); queueMicrotask(() => this.onmessage?.({ data: true })); }
    });
    for (let i = 0; i < 2; i++) expect(await checkedSkills('配列の平均の関数を書いて', candidates)).toEqual(candidates);
    expect(post).toHaveBeenCalledTimes(2);
    expect(post.mock.calls[0]?.[0]).toHaveLength(4);
  });
  it('rejects a stalled sandbox in 250ms, below the one-second target', async () => {
    vi.useFakeTimers(); urls();
    const terminate = vi.fn();
    vi.stubGlobal('Worker', class { terminate = terminate; postMessage() {} });
    const started = Date.now();
    const result = checkedSkills('配列の平均の関数を書いて', candidates);
    await vi.advanceTimersByTimeAsync(250);
    expect(await result).toEqual([]);
    expect(Date.now() - started).toBeLessThan(1000);
    expect(terminate).toHaveBeenCalledTimes(1);
  });
  it('rejects sandbox startup failures without hanging the answer', async () => {
    urls(); vi.stubGlobal('Worker', class { constructor() { throw new Error('blocked'); } });
    expect(await checkedSkills('配列の平均の関数を書いて', candidates)).toEqual([]);
  });
});