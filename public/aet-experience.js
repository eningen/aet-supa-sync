// 自動訓練で得た「経験」(問題の種類ごとの正解率)を回答に反映する
const N = (s) => String(s || '').normalize('NFKC').toLowerCase();

export const TYPE_LABEL = { arith: '計算', linear: '方程式', sequence: '数列', order: '順序推論', syllogism: '三段論法', code: 'プログラミング', debug: 'デバッグ' };

/** 質問の種類を判定する(訓練の問題と同じ分類) */
export function classify(raw) {
  const t = N(raw);
  if (/```|バグ|直して/.test(t) && /function|=>|for\s*\(/.test(t)) return 'debug';
  if (/関数|function|コードを書/.test(t)) return 'code';
  if (/すべての|全ての/.test(t)) return 'syllogism';
  if (/より.{0,6}(速い|遅い|高い|低い|大きい|重い|若い)/.test(t)) return 'order';
  if (/数列|次の数/.test(t)) return 'sequence';
  if (/[a-z]\s*[=＝]|[=＝].*を解/.test(t) && /\dx|x[+\-]|\(x/.test(t)) return 'linear';
  if (/\d\s*[+\-×÷*/^]\s*\(?\d/.test(t)) return 'arith';
  return null;
}

/** 経験から回答に付け足す説明。経験がない種類は何も付けない */
export function experienceNote(type, exp) {
  const e = type && exp ? exp[type] : null;
  if (!e || !(Number(e.attempts) >= 3)) return '';
  const rate = Math.round((Number(e.correct) / Number(e.attempts)) * 100);
  let s = `\n\n### 📈 訓練実績(${TYPE_LABEL[type]})\n[[bar:自動訓練での正解率|${rate}%]]`.replace('%]]', ']]');
  s = `\n\n### 📈 訓練実績(${TYPE_LABEL[type]})\n[[bar:自動訓練での正解率|${rate}]]`;
  if (rate < 60) s += '\n⚠️ この種類の問題は訓練でよく間違えています。念のため検算・確認してください。';
  else if (rate < 90) s += '\n🔎 この種類はときどき間違えます。大事な場面では確認をおすすめします。';
  else s += '\n✅ この種類は訓練で安定して正解しています。';
  return s;
}
