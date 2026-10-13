// AET自作ソルバー: 外部AIを使わず、問題を実際に解いて具体的な答えを作る
const N = (s) => String(s || '').normalize('NFKC').trim();

// ===== 安全な四則演算(evalを使わない) =====
export function evalExpr(src) {
  const s = N(src).replace(/[×x*]/g, '*').replace(/÷/g, '/').replace(/\*\*/g, '^').replace(/,/g, '');
  const toks = s.match(/\d+(?:\.\d+)?|[+\-*/%^()]/g) || [];
  if (toks.join('') !== s.replace(/\s+/g, '')) return null;
  let i = 0;
  const peek = () => toks[i], next = () => toks[i++];
  const primary = () => {
    const t = next();
    if (t === '(') { const v = expr(); if (next() !== ')') throw 0; return v; }
    if (t === '-') return -primary();
    if (t !== undefined && /^\d/.test(t)) return parseFloat(t);
    throw 0;
  };
  const power = () => { const b = primary(); if (peek() === '^') { next(); return Math.pow(b, power()); } return b; };
  const term = () => { let v = power(); while (['*', '/', '%'].includes(peek())) { const o = next(), r = power(); v = o === '*' ? v * r : o === '/' ? v / r : v % r; } return v; };
  const expr = () => { let v = term(); while (['+', '-'].includes(peek())) { const o = next(), r = term(); v = o === '+' ? v + r : v - r; } return v; };
  try { const v = expr(); return i === toks.length && Number.isFinite(v) ? v : null; } catch { return null; }
}
const fmt = (v) => Number(v.toFixed(10)).toLocaleString('ja-JP');

function arithmetic(raw) {
  const e = N(raw).replace(/(を)?(計算して|けいさん|求めて|教えて)|は(いくつ|何|なに|なん)?(ですか)?|[=?？]/g, '').trim();
  if (!/^[\d\s+\-*/×÷x%^().,]+$/.test(e) || !/\d\s*[+\-*/×÷x%^]\s*[\d(]/.test(e)) return null;
  const v = evalExpr(e);
  return v === null ? null : `## 🧮 計算\n- 式: ${e}\n\n**答えは ${fmt(v)} です。**`;
}

// ===== 一次方程式 =====
function linear(raw) {
  const m = N(raw).match(/([0-9x+\-*/().\s]*x[0-9x+\-*/().\s]*)=\s*([0-9x+\-*/().\s]+)/);
  if (!m) return null;
  const sub = (side, x) => evalExpr(side.replace(/(\d)\s*x/g, '$1*x').replace(/\)\s*x/g, ')*x').replace(/x/g, `(${x})`));
  const f = (x) => { const a = sub(m[1], x), b = sub(m[2], x); return a === null || b === null ? null : a - b; };
  const f0 = f(0), f1 = f(1), f2 = f(2);
  if (f0 === null || f1 === null || f2 === null) return null;
  const a = f1 - f0;
  if (Math.abs(f2 - f0 - 2 * a) > 1e-9) return null; // 一次式ではない
  if (a === 0) return `## 🧮 方程式\n${m[1].trim()} = ${m[2].trim()} は、xの値に関係なく${f0 === 0 ? '常に成り立ちます(解は無数)。' : '成り立ちません(解なし)。'}`;
  const x = -f0 / a;
  return `## 🧮 方程式\n- 式: ${m[1].trim()} = ${m[2].trim()}\n- 移項して x の係数 ${fmt(a)} で割ります\n\n**答え: x = ${fmt(x)}**`;
}

// ===== 数列 =====
function sequence(raw) {
  const t = N(raw);
  if (!/(次|続き|つぎ|規則)/.test(t)) return null;
  const nums = (t.match(/-?\d+(?:\.\d+)?/g) || []).map(Number);
  if (nums.length < 3) return null;
  const d = nums.slice(1).map((v, i) => v - nums[i]);
  if (d.every((x) => x === d[0])) return `## 🔢 数列\n- 規則: 毎回 ${d[0] >= 0 ? '+' : ''}${d[0]}(等差数列)\n\n**次の数は ${fmt(nums.at(-1) + d[0])} です。**`;
  if (nums.every((v) => v !== 0)) {
    const r = nums.slice(1).map((v, i) => v / nums[i]);
    if (r.every((x) => Math.abs(x - r[0]) < 1e-9)) return `## 🔢 数列\n- 規則: 毎回 ×${fmt(r[0])}(等比数列)\n\n**次の数は ${fmt(nums.at(-1) * r[0])} です。**`;
  }
  const dd = d.slice(1).map((v, i) => v - d[i]);
  if (dd.length && dd.every((x) => x === dd[0])) return `## 🔢 数列\n- 規則: 差が ${dd[0]} ずつ変化(階差数列)\n\n**次の数は ${fmt(nums.at(-1) + d.at(-1) + dd[0])} です。**`;
  return null;
}

// ===== 順序の推論 (AはBより高い…) =====
const POS = ['背が高い', '高い', '大きい', '速い', '重い', '年上', '多い', '強い', '長い'];
const NEG = { '背が低い': '背が高い', '低い': '高い', '小さい': '大きい', '遅い': '速い', '軽い': '重い', '年下': '年上', '少ない': '多い', '弱い': '強い', '短い': '長い' };
function ordering(raw) {
  const t = N(raw);
  const re = /([^\s、。,!?？はがよ]+)(?:は|が)([^\s、。,!?？はが]+?)より(?:も)?(背が高い|背が低い|高い|低い|大きい|小さい|速い|遅い|重い|軽い|年上|年下|多い|少ない|強い|弱い|長い|短い)/g;
  const rel = []; let m;
  while ((m = re.exec(t))) rel.push(NEG[m[3]] ? [m[2], m[1]] : [m[1], m[2]]); // [大, 小]
  if (rel.length < 2) return null;
  const q = t.match(/(一番|最も|いちばん)(背が高い|背が低い|高い|低い|大きい|小さい|速い|遅い|重い|軽い|年上|年下|多い|少ない|強い|弱い|長い|短い)/);
  if (!q) return null;
  const names = [...new Set(rel.flat())];
  const order = []; const left = new Set(names); const edges = rel.slice();
  while (left.size) {
    const top = [...left].filter((n) => !edges.some(([a, b]) => b === n && left.has(a)));
    if (top.length !== 1) return `## 🧩 推論\n条件だけでは順番が一つに決まりません(${[...left].join('・')} の関係が不足しているか矛盾しています)。`;
    order.push(top[0]); left.delete(top[0]);
  }
  const ans = NEG[q[2]] ? order.at(-1) : order[0];
  return `## 🧩 推論\n- 条件を並べると: ${order.join(' > ')}(${NEG[q[2]] || q[2]}順)\n\n**答え: ${q[1]}${q[2]}のは「${ans}」です。**`;
}

// ===== 三段論法 =====
function syllogism(raw) {
  const t = N(raw);
  const rules = [...t.matchAll(/(?:すべての|全ての)([^。、はの]+)は([^。、]+?)(?:である|です|だ)/g)].map((m) => [m[1], m[2]]);
  if (!rules.length) return null;
  const q = t.match(/([^。、?？]+?)は([^。、?？]+?)(?:ですか|であるか|か)[?？]?$/);
  if (!q) return null;
  const facts = [...t.replace(/(?:すべての|全ての)[^。]+。/g, '').matchAll(/([^。、?？]+?)は([^。、?？]+?)(?:である|です|だ)。/g)].map((m) => [m[1], m[2]]);
  const subj = q[1].trim(), goal = q[2].trim();
  const have = new Set(facts.filter(([s]) => s.trim() === subj).map(([, c]) => c.trim()));
  let grew = true;
  while (grew) { grew = false; for (const [a, b] of rules) if (have.has(a.trim()) && !have.has(b.trim())) { have.add(b.trim()); grew = true; } }
  const steps = [...have].join(' → ');
  return have.has(goal)
    ? `## 🧩 論理\n- ${subj} は ${steps}\n\n**答え: はい、${subj}は${goal}です。**`
    : `## 🧩 論理\n- 分かること: ${subj} は ${steps || '(情報なし)'}\n\n**答え: この条件だけでは「${subj}は${goal}」とは言えません。**`;
}

// ===== プログラミング(JavaScript) =====
const CODE = [
  [/fizz\s*buzz/i, 'fizzbuzz', (f) => `function ${f}(n) {\n  const out = [];\n  for (let i = 1; i <= n; i++) {\n    out.push(i % 15 === 0 ? 'FizzBuzz' : i % 3 === 0 ? 'Fizz' : i % 5 === 0 ? 'Buzz' : String(i));\n  }\n  return out;\n}`, '1からnまで、3の倍数はFizz・5の倍数はBuzz・両方はFizzBuzzにします。'],
  [/素数/, 'isPrime', (f) => `function ${f}(n) {\n  if (!Number.isInteger(n) || n < 2) return false;\n  for (let i = 2; i * i <= n; i++) if (n % i === 0) return false;\n  return true;\n}`, '√nまで割り切れるか調べるので速く判定できます。'],
  [/階乗/, 'factorial', (f) => `function ${f}(n) {\n  let r = 1;\n  for (let i = 2; i <= n; i++) r *= i;\n  return r;\n}`, '1からnまでを順に掛けます(0! = 1)。'],
  [/フィボナッチ|fibonacci/i, 'fib', (f) => `function ${f}(n) {\n  let a = 0, b = 1;\n  for (let i = 0; i < n; i++) [a, b] = [b, a + b];\n  return a;\n}`, 'fib(0)=0, fib(1)=1 から順に足していきます(ループなので高速)。'],
  [/(文字列).*(逆|反転)|(逆|反転).*(文字列)|reverse/i, 'reverse', (f) => `function ${f}(s) {\n  return [...s].reverse().join('');\n}`, '文字を配列に分けて逆順にし、つなげ直します(絵文字にも対応)。'],
  [/(配列|リスト).*(合計|総和)|(合計|総和).*(配列|リスト)/, 'sum', (f) => `function ${f}(arr) {\n  return arr.reduce((a, b) => a + b, 0);\n}`, 'reduceで先頭から足していきます(空なら0)。'],
  [/(配列|リスト).*(最大|一番大きい)|(最大|一番大きい).*(配列|リスト)/, 'max', (f) => `function ${f}(arr) {\n  if (!arr.length) return undefined;\n  let m = arr[0];\n  for (const v of arr) if (v > m) m = v;\n  return m;\n}`, '先頭から順に比べて大きい方を残します。'],
  [/回文/, 'isPalindrome', (f) => `function ${f}(s) {\n  const c = [...String(s).toLowerCase()];\n  return c.join('') === c.reverse().join('');\n}`, '逆から読んでも同じかを比べます。'],
];
function programming(raw) {
  const t = N(raw);
  if (!/(関数|コード|プログラム|書いて|作って|実装|function)/i.test(t)) return null;
  const named = t.match(/(?:関数名|名前)(?:は|を)?\s*[「`'"]?([A-Za-z_$][\w$]*)/) || t.match(/([A-Za-z_$][\w$]*)\s*(?:という|って)(?:名前の)?関数/);
  for (const [re, def, gen, why] of CODE) if (re.test(t)) {
    const name = named?.[1] || def;
    return `## 💻 コード(JavaScript)\n\`\`\`js\n${gen(name)}\n\`\`\`\n### 🔍 ポイント\n- ${why}`;
  }
  return null;
}

// ===== デバッグ =====
function debugging(raw) {
  const t = String(raw);
  if (!/(バグ|デバッグ|直して|修正|間違い|おかしい|動かない)/.test(t) || !/(function|=>|\{)/.test(t)) return null;
  const code = (t.match(/```(?:\w+)?\n?([\s\S]*?)```/) || [null, t.slice(t.search(/function|const|let/))])[1];
  if (!code) return null;
  let fixed = code; const notes = [];
  fixed = fixed.replace(/if\s*\(([^()=!<>]+?)\s=\s([^=][^)]*)\)/g, (_, a, b) => { notes.push('if の中の「=」は代入なので比較の「===」に直しました'); return `if (${a.trim()} === ${b.trim()})`; });
  fixed = fixed.replace(/(\w+)\s*<=\s*(\w+)\.length/g, (_, i, a) => { notes.push(`「${i} <= ${a}.length」は配列の範囲外まで回るので「<」に直しました`); return `${i} < ${a}.length`; });
  fixed = fixed.replace(/for\s*\(\s*(?:let|var)\s+(\w+)\s*=\s*1\s*;\s*\1\s*<\s*(\w+)\.length/g, (s, i, a) => { notes.push('配列は0番目から始まるので開始を0に直しました'); return s.replace(/=\s*1/, '= 0'); });
  if (/function\s+\w+\s*\([^)]*\)\s*\{(?![\s\S]*return)[\s\S]*\}/.test(fixed) && /\b(total|sum|result|res|out)\b/.test(fixed)) {
    const v = fixed.match(/\b(total|sum|result|res|out)\b/)[1];
    fixed = fixed.replace(/\}\s*$/, `  return ${v};\n}`); notes.push(`結果を返していなかったので「return ${v}」を追加しました`);
  }
  if (!notes.length) return '## 🐞 デバッグ\nよくある間違い(比較の=、配列の範囲、returnの書き忘れ)は見つかりませんでした。エラーメッセージや期待する動きを教えてください。';
  return `## 🐞 デバッグ\n### 原因\n${notes.map((n) => '- ' + n).join('\n')}\n### 修正後のコード\n\`\`\`js\n${fixed.trim()}\n\`\`\``;
}

// ===== システム設計 =====
function design(raw) {
  const t = N(raw);
  if (!/(設計|アーキテクチャ|構成)/.test(t) || !/(システム|サービス|アプリ|api|サイト|基盤)/i.test(t)) return null;
  const topic = (t.match(/([^\s、。を]+?)(?:の|を)(?:システム)?(?:設計|アーキテクチャ|構成)/) || [])[1] || 'このシステム';
  const chat = /チャット|メッセージ/.test(t), shop = /ec|通販|ショップ|注文/i.test(t), url = /短縮|url/i.test(t);
  const extra = chat ? '- **リアルタイム配信**: WebSocketで新着メッセージを即時に届ける\n' : shop ? '- **決済と在庫**: 注文はトランザクションで在庫を確保し、二重注文を防ぐ\n' : url ? '- **ID生成**: 短いIDを一意に発行し、キャッシュから高速にリダイレクト\n' : '';
  return `## 🏗️ ${topic}の設計\n### 構成\n- **クライアント**: Web/スマホの画面\n- **ロードバランサー**: アクセスを複数のAPIサーバーに振り分ける\n- **APIサーバー**: 認証・入力チェック・業務処理を担当(状態を持たずに横に増やせる)\n- **データベース**: 主データを保存。読み込みが多ければレプリカを追加\n- **キャッシュ**: よく読むデータをRedisなどに置いて高速化\n- **キュー**: 重い処理(通知・集計)を非同期に回す\n${extra}### 🔒 信頼性\n- 認証と権限チェック、監視とログ、バックアップ\n### 📈 スケール\n- APIサーバーを水平スケール、DBはインデックス・レプリカ・分割で負荷分散`;
}

/** 問題を実際に解く。解けない場合は null */
export function solve(raw) {
  for (const f of [debugging, programming, design, ordering, syllogism, linear, sequence, arithmetic]) {
    const r = f(raw); if (r) return r;
  }
  return null;
}

// ===== 教えてもらった内容を理解して自分の言葉に直す =====
const DIALECT = [
  [/ほんま(?:に)?/g, '本当に'], [/めっちゃ|めっさ|ごっつ|めちゃくちゃ|めちゃ/g, 'とても'], [/せやから/g, 'だから'], [/せや/g, 'そう'],
  [/あかん/g, 'いけない'], [/しとる|しよる/g, 'している'], [/おる/g, 'いる'], [/([いきしちにひみりえけせてねへめれ])へん/g, '$1ない'],
  [/(?:なん)?やねん|やで|やん(?:か)?|やわ/g, 'だ'], [/ねん/g, ''], [/ちゃう/g, '違う'], [/やろ/g, 'だろう'],
  [/じゃん/g, 'だ'], [/っす/g, 'です'], [/だべ|だっぺ/g, 'だ'], [/ばい|たい(?=[。!！\s]|$)/g, ''],
];
const FILLER = /(えーと|ええと|えっと|あのー?|なんか|まあ|まぁ|てか|ていうか|つーか|マジで|まじで|普通に|ガチで|笑|[wｗ]{1,}(?=$|[\s。!！])|[!！]+|〜+|ー{2,})/g;
const DENY = /^(それ|いや|いいえ|ちがう|違う|違います|間違い|間違ってる|そうじゃなく(?:て)?|不正解|ちゃう)(?:よ|で|ね|だ|です)?$/;

function politeEnd(s) {
  s = s.replace(/(?:だ)?(?:よね|よ|ね|な|ぞ|ぜ|わ|さ|って)$/, '').replace(/だだ$/, 'だ');
  if (/(です|ます|ません|でした|ました|でしょう)$/.test(s)) return s;
  if (/(だ|である)$/.test(s)) return s.replace(/(だ|である)$/, 'です');
  if (/だろう$/.test(s)) return s.replace(/だろう$/, 'でしょう');
  if (/(い|ない)$/.test(s)) return s + 'です';
  if (/[うくすつぬふむるぐぶ]$/.test(s)) return s + 'とされています';
  return s + 'です';
}

/** ユーザーの訂正文から事実だけを取り出し、AET自身の丁寧な文体で書き直す */
export function restate(text) {
  let s = N(text);
  for (const [re, to] of DIALECT) s = s.replace(re, to);
  s = s.replace(FILLER, '');
  const out = [];
  for (let sent of s.split(/[。\n?？]+/)) {
    const parts = sent.split(/[、,]/).map((p) => p.trim()).filter(Boolean);
    while (parts.length && DENY.test(parts[0])) parts.shift();
    sent = parts.join('、').replace(/^(正しくは|本当は|実は|答えは)、?/, '').trim();
    if ([...sent].length < 2 || DENY.test(sent)) continue;
    out.push(politeEnd(sent) + '。');
  }
  return out.join('');
}
