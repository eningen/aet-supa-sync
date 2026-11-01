import { beforeEach, describe, expect, it } from 'vitest';
import { answer, answerFresh } from '../../public/aet-core.js';
import { dialogueState, rememberDialogue } from '../../public/aet-dialogue.js';
import { recordRepair, reviewCode, learnedRepairs } from '../../public/aet-review.js';

beforeEach(() => localStorage.clear());
const knowledge = [
  { id: 'minecraft', category: 'ゲーム', title: 'マインクラフトの新しい更新', summary: '新しいブロックが追加されました。', confidence: 80, agree_count: 4, total_sources: 5, sources: [{ publisher: 'ゲーム通信' }], updated_at: '2026-11-01T00:00:00Z' },
  { id: 'other', category: 'ゲーム', title: '別のゲームの大会', summary: '大会が開催されました。', confidence: 100, agree_count: 5, total_sources: 5, sources: [{ publisher: '別通信' }], updated_at: '2026-11-01T00:00:00Z' },
];
describe('① 知識を会話に使う', () => {
  it('固有の話題に合う知識を選び無関係な高信頼度の記事を返さない', () => {
    const r = answer('マインクラフトについて教えて', [], knowledge);
    expect(r.ids).toEqual(['minecraft']);
    expect(r.text).toContain('新しいブロックが追加されました');
  });
  it('詳しくという続きの質問で直前の話題を使う', () => {
    expect(answer('それを詳しく', [{ role: 'user', content: 'マインクラフトについて教えて' }], knowledge).ids).toEqual(['minecraft']);
  });
  it('未登録のゲームに別のゲームの話をすり替えない', () => {
    expect(answer('ゼルダのゲーム情報', [], knowledge).ids).toEqual([]);
  });
  it('未採用の知識は引用しない', () => {
    expect(answer('マインクラフトについて教えて', [], [{ ...knowledge[0], accepted: false }]).ids).toEqual([]);
  });
  it('fresh監査は知識や会話状態を使わない', () => {
    rememberDialogue('俺はマインクラフトが好き');
    expect(answerFresh('マインクラフトについて教えて').ids).toEqual([]);
    expect(dialogueState().preferences).toEqual(['マインクラフト']);
  });
});
describe('② 検証済み修正を再利用', () => {
  const before = 'function add(a,b){return a-b;}', after = 'function add(a,b){return a+b;}';
  const evidence = { pass: 2, total: 2, failedBefore: true, tests: 'add(2,3) => 5\nadd(-1,1) => 0' };
  it('失敗から全テスト合格した修正だけを保存する', () => {
    expect(recordRepair(before, after, { ...evidence, pass: 1 })).toBe(false);
    expect(recordRepair(before, after, { ...evidence, failedBefore: false })).toBe(false);
    expect(recordRepair(before, after, { ...evidence, pass: 0, total: 0 })).toBe(false);
    expect(learnedRepairs()).toHaveLength(0);
    expect(recordRepair(before, after, evidence)).toBe(true);
    expect(reviewCode(before).code).toBe(after);
  });
  it('別のコードに修正を勝手に適用しない', () => {
    recordRepair(before, after, evidence);
    expect(reviewCode('function subtract(a,b){return a-b;}').applied).toBe(false);
  });
  it('チャットの実際のコード回答にも成功経験を使う', () => {
    recordRepair(before, after, evidence);
    expect(answer('バグを直して\n```js\n' + before + '\n```').text).toContain(after);
    expect(answerFresh('バグを直して\n```js\n' + before + '\n```').text).not.toContain(after);
  });
});
describe('③ 親しさと記憶', () => {
  it('最初は知り合いとして会話する', () => {
    expect(dialogueState().level).toBe('acquaintance');
  });
  it('同僚、友達、親友の希望に応じて段階を切り替える', () => {
    answer('同僚みたいに話して'); expect(dialogueState().level).toBe('colleague');
    answer('友達みたいに話して'); expect(dialogueState().level).toBe('friend');
    answer('親友として話して'); expect(dialogueState().level).toBe('close');
  });
  it('回数だけで親友になることはない', () => {
    for (let i = 0; i < 50; i++) answer('こんにちは');
    expect(dialogueState().level).toBe('acquaintance');
  });
  it('距離を戻す希望にすぐ従う', () => {
    answer('親友として話して'); answer('敬語で話して');
    expect(dialogueState().level).toBe('acquaintance');
  });
  it('ユーザーが明言した好みだけ覚える', () => {
    answer('俺はマインクラフトが好き');
    expect(dialogueState().preferences).toEqual(['マインクラフト']);
    expect(answer('俺の好きなもの覚えてる？').text).toContain('マインクラフト');
  });
  it('深刻な相談では親友でも丁寧な対応に戻す', () => {
    answer('親友として話して');
    expect(answer('いじめでつらい、助けて').text).toContain('話してくれてありがとうございます');
  });
  it('記憶削除で好みと修正経験も消える', () => {
    answer('俺はマインクラフトが好き');
    recordRepair('a', 'b', { pass: 1, total: 1, failedBefore: true, tests: '1 => 1' });
    answer('記憶を消して');
    expect(dialogueState().preferences).toEqual([]);
    expect(learnedRepairs()).toEqual([]);
  });
});