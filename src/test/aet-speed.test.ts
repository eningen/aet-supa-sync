import { afterEach, describe, expect, it, vi } from 'vitest';
import { createResource } from '../../public/aet-resource.js';
import { answer } from '../../public/aet-core.js';

afterEach(() => vi.useRealTimers());
describe('bounded chat resources', () => {
  it('keeps a stalled initial read within the one-second target', async () => {
    vi.useFakeTimers();
    const resource = createResource(() => new Promise(() => {}), []);
    const started = Date.now();
    const result = resource.ready();
    await vi.advanceTimersByTimeAsync(200);
    expect(await result).toEqual([]);
    expect(Date.now() - started).toBeLessThan(1000);
    expect(resource.loaded()).toBe(false);
  });
  it('deduplicates concurrent reads and caches empty successful results', async () => {
    const load = vi.fn(async () => []);
    const resource = createResource(load, []);
    await Promise.all([resource.refresh(), resource.refresh(), resource.ready()]);
    await resource.ready();
    expect(load).toHaveBeenCalledTimes(1);
    expect(resource.loaded()).toBe(true);
  });
  it('returns existing data immediately during a slow refresh', async () => {
    let now = 0;
    const load = vi.fn().mockResolvedValueOnce(['source-backed']).mockImplementationOnce(() => new Promise(() => {}));
    const resource = createResource(load, [], { now: () => now });
    await resource.refresh();
    now = 120001;
    expect(await resource.ready()).toEqual(['source-backed']);
    expect(load).toHaveBeenCalledTimes(2);
  });
  it('retains verified data on failures and avoids repeated offline requests', async () => {
    let now = 0;
    const load = vi.fn().mockResolvedValueOnce(['known']).mockRejectedValue(new Error('offline'));
    const resource = createResource(load, [], { now: () => now });
    await resource.refresh();
    now = 120001;
    expect(await resource.refresh()).toEqual(['known']);
    await resource.refresh();
    expect(load).toHaveBeenCalledTimes(2);
  });
  it('invalidates indexed knowledge when source text changes', () => {
    const row = { id: 'k', category: 'ゲーム', title: '新作ゲーム海辺', summary: '海辺で釣りをするゲーム。', confidence: 90, sources: [], agree_count: 1, total_sources: 1, updated_at: '2026-11-03T00:00:00Z' };
    expect(answer('海辺のゲーム情報', [], [row]).ids).toEqual(['k']);
    row.title = '宇宙ゲーム'; row.summary = '惑星探検';
    expect(answer('海辺のゲーム情報', [], [row]).ids).toEqual([]);
    expect(answer('宇宙ゲーム情報', [], [row]).ids).toEqual(['k']);
  });
  it('does not replace unavailable learned skills with generic chat', () => {
    expect(answer('配列の平均を返す関数を書いて', [], [], { skillsLoading: true }).text).toContain('検証済みの解法をまだ取得できていません');
  });
});