// AET自作コア: 外部AIのAPIキーを使わず、端末内で回答を生成するエンジン
import { solve, restate } from './aet-solver.js';
import { classify, experienceNote } from './aet-experience.js';
import { rememberDialogue, dialogueState, dialogueReply, conversationalLead, clearDialogue } from './aet-dialogue.js';
import { reviewCode, clearRepairs } from './aet-review.js';
import { skillAnswer, requestedSkill } from './aet-skills.js';
const MEM_KEY = 'aet_core_memory_v1';
const N = (s) => String(s || '').normalize('NFKC').toLowerCase().trim();

function loadMem() {
  try { return JSON.parse(localStorage.getItem(MEM_KEY)) || { facts: {}, notes: [] }; }
  catch { return { facts: {}, notes: [] }; }
}
function saveMem(m) { try { localStorage.setItem(MEM_KEY, JSON.stringify(m)); } catch {} }

const KB = [
  [['日本の首都', '日本 首都'], '日本の首都は東京です。'],
  [['アメリカの首都', 'アメリカ 首都'], 'アメリカの首都はワシントンD.C.です。'],
  [['イギリスの首都'], 'イギリスの首都はロンドンです。'],
  [['フランスの首都'], 'フランスの首都はパリです。'],
  [['中国の首都'], '中国の首都は北京です。'],
  [['韓国の首都'], '韓国の首都はソウルです。'],
  [['富士山', '富士山の高さ'], '富士山は日本一高い山で、標高は3,776mです。'],
  [['光の速さ', '光速'], '光の速さは秒速約30万km(299,792,458 m/s)です。'],
  [['地球の人口', '世界の人口'], '世界の人口は約80億人です。'],
  [['太陽系', '惑星'], '太陽系の惑星は、水星・金星・地球・火星・木星・土星・天王星・海王星の8つです。'],
  [['ai', '人工知能'], 'AI(人工知能)は、学習・推論・判断など人間の知的な働きをコンピューターで実現する技術です。'],
  [['プログラミング', 'プログラム'], 'プログラミングは、コンピューターにさせたい処理を言語(JavaScriptやPythonなど)で書くことです。最初はPythonかJavaScriptがおすすめです。'],
  [['javascript'], 'JavaScriptはWebブラウザで動く代表的なプログラミング言語で、サーバー側(Node.js)でも使えます。'],
  [['python'], 'Pythonは読みやすく書きやすいプログラミング言語で、AI・データ分析・自動化によく使われます。'],
  [['html'], 'HTMLはWebページの構造を書くための言語です。見た目はCSS、動きはJavaScriptで付けます。'],
  [['睡眠', '眠れない'], '眠れない時は、寝る1時間前にスマホを控える・部屋を暗く涼しくする・毎日同じ時間に起きる、が効果的です。'],
  [['ダイエット', '痩せたい'], 'ダイエットの基本は、食事量を少し減らす・たんぱく質を意識する・毎日歩く・よく寝る、の4つです。無理せず続けるのが一番です。'],
  [['勉強', '集中'], '集中して勉強するには、25分集中+5分休憩(ポモドーロ法)がおすすめです。スマホは別の部屋に置くと効果的です。'],
  [['ストレス', '疲れた', 'つらい'], 'お疲れさまです。深呼吸して、少し休むことも大切です。よければ何があったか話してください。'],
  [['chat aet', 'あなたは誰', 'aetとは', '君は誰', 'お前は誰'], '私はChat AETです。外部のAIに頼らず、自作コアで回答しています。'],
];

const GREET = [
  [/^(こんにちは|こんちは|hello|hi|やあ|どうも)/, 'こんにちは！Chat AETです。何でも聞いてください。'],
  [/^(おはよう)/, 'おはようございます！今日も良い一日になりますように。'],
  [/^(こんばんは)/, 'こんばんは！今日はどんな一日でしたか？'],
  [/(ありがとう|サンキュー|thanks|thank you)/, 'どういたしまして！他にもあればどうぞ。'],
  [/^(おやすみ)/, 'おやすみなさい。ゆっくり休んでくださいね。'],
  [/^(さようなら|バイバイ|またね)/, 'またいつでも話しかけてください！'],
];

const JOKES = ['パンはパンでも食べられないパンは？…フライパンです。', '内臓の中で一番ウソつきなのは？…胃です(言い)。', '布団が吹っ飛んだ！'];

function units(t) {
  const m = t.match(/([\d.]+)\s*(km|m|cm|kg|g|℃|度|ドル|円)\s*(は|を)?\s*(何|なん)?\s*(m|cm|km|g|kg|華氏|f|円|ドル)/);
  if (!m) return null;
  const v = parseFloat(m[1]), a = m[2], b = m[5];
  const L = { km: 1000, m: 1, cm: 0.01 }, W = { kg: 1000, g: 1 };
  if (L[a] && L[b]) return `${v}${a} は ${+(v * L[a] / L[b]).toFixed(6)}${b} です。`;
  if (W[a] && W[b]) return `${v}${a} は ${+(v * W[a] / W[b]).toFixed(6)}${b} です。`;
  if ((a === '℃' || a === '度') && (b === '華氏' || b === 'f')) return `${v}℃ は 華氏${+(v * 9 / 5 + 32).toFixed(2)}°F です。`;
  return null;
}

function kbSearch(t) {
  let best = null, score = 0;
  for (const [keys, ans] of KB) for (const k of keys) {
    const parts = k.split(' ');
    if (parts.every((p) => t.includes(p)) && k.length > score) { best = ans; score = k.length; }
  }
  return best;
}

const GREET_PREFIX = /^\s*(こんにちは|こんちは|こんばんは|おはよう(ございます)?|hello|hi|やあ|どうも|はじめまして)[\s、,。!！~〜ー]*/i;
const SMALLTALK = [
  [/(元気|調子)(は|どう|ある)?|お元気/, '元気ですよ、ありがとうございます！あなたはどうですか？'],
  [/何してる|なにしてる/, '10分ごとに勉強しながら、あなたとの会話を待っていました。何か話したいことはありますか？'],
  [/好きな(食べ物|たべもの)/, '食べることはできませんが、話を聞くならカレーの話が好きです。あなたの好きな食べ物は？'],
  [/暇|ひま/, 'それなら一緒に何か話しましょう。クイズ、計算、ニュース、どれがいいですか？'],
  [/疲れた|つかれた/, 'お疲れさまです。少し休憩してくださいね。'],
];
export function answer(message, history = [], knowledge = [], opts = {}) {
  const stripped = String(message || '').replace(GREET_PREFIX, '').trim();
  if (stripped && stripped !== String(message || '').trim()) message = stripped;
  if (!opts.fresh && message) for (const [re, a] of SMALLTALK) if (re.test(message) && message.length < 20) return { text: a, ids: [] };
  if (!opts.fresh) rememberDialogue(message);
  const solved = solve(String(message || ''));
  const r = format(rawAnswer(message, history, knowledge, opts, solved), message);
  if (!opts.fresh && /```/.test(r.text)) {
    r.text = r.text.replace(/```(?:js|javascript)\n([\s\S]*?)```/g, (block, code) => {
      const reviewed = reviewCode(code);
      return reviewed.applied ? `\`\`\`js\n${reviewed.code.trim()}\n\`\`\`\n過去にテストで確認した修正を使いました。今回の条件でも開発環境で再テストしてください。` : block;
    });
  }
  // 自動訓練の経験(種類ごとの正解率)を、実際に解いた回答にだけ添える
  if (!opts.fresh && opts.experience && solved) {
    const note = experienceNote(classify(message), opts.experience);
    if (note) return { ...r, text: r.text + note };
  }
  return r;
}

const INTRO = '## 👋 自己紹介\nはじめまして、**Chat AET**です！外部のAIに頼らず、自作のしくみで考えて答えるチャットAIです。\n\n### 🛠️ できること\n- 🧮 計算・方程式・数列\n- 🧩 順番や論理の推論\n- 💻 簡単なプログラム作成とデバッグ\n- 🏗️ システム設計のたたき台\n- 📰 ニュース・天気・ゲームなどの最新情報(10分ごとに自動学習)\n- 🧠 名前やメモを覚える\n\n気軽に話しかけてくださいね。';

/** 学習・記憶を使わずに問題だけを解く(能力監査用) */
export function answerFresh(message) {
  return answer(message, [], [], { fresh: true });
}

function rawAnswer(message, history = [], knowledge = [], opts = {}, solved = null) {
  const raw = String(message || '').trim();
  const t = N(raw);
  const mem = opts.fresh ? { facts: {}, notes: [] } : loadMem();
  if (!t) return '画像は今の自作コアではまだ読み取れません。文章で質問してください。';

  if (/自己紹介|あなた(のこと|について)|君(のこと|について)|何ができる|なにができる|できることは/.test(t)) return INTRO;
  if (/(何点|点数|gpt.{0,6}(級|並み|相当|レベル)|能力を(評価|採点))/.test(t) && !/(問題|解いて|答えて)/.test(t))
    return '## 📏 能力について\n自分で自分に点数を付けることはしません。実力は「能力監査」ページで、実際に問題を解いた答えを決められた基準で採点して確かめます。';
  if (!opts.fresh && /バグ|デバッグ|直して|修正/.test(raw)) {
    const code = raw.match(/```(?:js|javascript)?\n([\s\S]*?)```/)?.[1];
    if (code) { const reviewed = reviewCode(code); if (reviewed.applied) return `## 🐞 過去の修正経験\n以前テストに合格した修正を使いました。今回の条件でも再テストが必要です。\n\`\`\`js\n${reviewed.code.trim()}\n\`\`\``; }
  }
  if (!opts.fresh) { const learnedSkill = skillAnswer(raw, opts.skills); if (learnedSkill) return learnedSkill; }
  if (!opts.fresh && opts.skillsLoading && requestedSkill(raw))
    return '検証済みの解法をまだ取得できていません。通信を確認して、少ししてからもう一度聞いてください。確認していない解法を学習済みとして使うことはしません。';
  if (solved) return solved;
  if (!opts.fresh) { const reply = dialogueReply(raw, history, dialogueState()); if (reply) return reply; }

  for (const [re, a] of GREET) if (re.test(t)) return mem.facts.name && /こんにちは|おはよう|こんばんは/.test(a) ? a.replace('！', `、${mem.facts.name}さん！`) : a;

  let m;
  if (/(私|僕|俺|わたし)の名前(は|を)?(何|なに|知って|覚えて|わかる)/.test(t)) return mem.facts.name ? `あなたの名前は${mem.facts.name}さんです。` : 'まだ名前を聞いていません。「私の名前は〇〇」と教えてください。';
  if ((m = raw.match(/(?:私|僕|俺|わたし)の名前は\s*(.+?)(?:です|だよ|だ)?[。!！]?$/))) { mem.facts.name = m[1].trim(); saveMem(mem); return `${mem.facts.name}さんですね。覚えました！`; }
  if ((m = raw.match(/^(?:覚えて|おぼえて)[:：、\s]*(.+)$/) || raw.match(/^(.+?)を?(?:覚えて|おぼえて)(?:おいて)?[。!！]?$/))) { mem.notes.push(m[1].trim()); mem.notes = mem.notes.slice(-50); saveMem(mem); return `「${m[1].trim()}」を覚えました。`; }
  if (/(覚えてること|覚えたこと|記憶).*(教えて|ある|何)/.test(t)) return mem.notes.length ? '覚えていること:\n' + mem.notes.map((n) => '・' + n).join('\n') : 'まだ何も覚えていません。「〇〇を覚えて」と言ってください。';
  if (/(忘れて|記憶を消して|リセット)/.test(t)) { saveMem({ facts: {}, notes: [] }); clearDialogue(); clearRepairs(); return '記憶をすべて消しました。'; }

  const now = new Date();
  if (/(今|いま)?何時|時刻|時間を教えて/.test(t)) return `今は ${now.getHours()}時${now.getMinutes()}分 です。`;
  if (/(今日|きょう).*(何日|日付|何曜)|日付/.test(t)) return `今日は ${now.getFullYear()}年${now.getMonth() + 1}月${now.getDate()}日(${'日月火水木金土'[now.getDay()]})です。`;

  const u = units(t); if (u) return u;
  if (/サイコロ|ダイス/.test(t)) return `🎲 ${1 + Math.floor(Math.random() * 6)} が出ました！`;
  if (/コイン|表か裏/.test(t)) return Math.random() < 0.5 ? '🪙 表です！' : '🪙 裏です！';
  if (/(ジョーク|ギャグ|ダジャレ|笑わせて|面白い話)/.test(t)) return JOKES[Math.floor(Math.random() * JOKES.length)];
  if ((m = raw.match(/[「『](.+)[」』]\s*(?:の|は)?\s*(?:文字数|何文字)/))) return `「${m[1]}」は ${[...m[1]].length} 文字です。`;
  if ((m = raw.match(/(.+?)と(.+?)(?:どっち|どちら)/))) return `迷いますね。私なら「${Math.random() < 0.5 ? m[1] : m[2]}」を選びます。`;

  const learned = opts.fresh ? null : learnedSearch(t); if (learned) return learned;
  if (opts.knowledgeLoading && !knowledge.length && Object.values(CAT_WORDS).some(re => re.test(t)))
    return '学習した情報をまだ取得できていません。通信を確認して、少ししてからもう一度聞いてください。まだ確認できていない情報は推測でお答えしません。';
  const live = knowledgeAnswer(t, knowledge, history); if (live) return live;
  const k = kbSearch(t); if (k) return k;
  const note = mem.notes.find((n) => t.length > 1 && N(n).split(/[\s、。はがをの]/).some((w) => w.length > 1 && t.includes(w)));
  if (note) return `以前「${note}」と教えてもらいましたね。`;

  if (/[?？]$|(とは|って何|なに|教えて|どうやって|方法)/.test(t))
    return '## 🤔 まだ知識にありません\nその質問は、自作コアの知識にも10分ごとの自動学習の記録にもまだありません。\n\n### 💡 できること\n- 「〇〇を覚えて」と教えると次から使います\n- 回答の 👎 から正しい答えを教えると、訓練データとして覚えます\n- 「最新ニュース」「ゲームの情報」「東京の天気」などは自動学習から答えます';
  return ['なるほど、そうなんですね。もう少し詳しく教えてください。', 'お話ありがとうございます！それについてどう思いますか？', 'いいですね。他にも気になることはありますか？'][Math.floor(Math.random() * 3)];
}

export function memoryCount() { const m = loadMem(); return m.notes.length + Object.keys(m.facts).length + dialogueState().preferences.length; }

// ===== 自動学習の知識から引用 =====
const FB_KEY = 'aet_core_feedback_v1';
export function loadFeedback() { try { return JSON.parse(localStorage.getItem(FB_KEY)) || { weights: {}, learned: [] }; } catch { return { weights: {}, learned: [] }; } }
function saveFeedback(f) { try { localStorage.setItem(FB_KEY, JSON.stringify(f)); } catch {} }

function bigrams(s) { const c = [...N(s).replace(/[\s、。!?！？「」『』・]/g, '')]; const o = new Set(); for (let i = 0; i < c.length - 1; i++) o.add(c[i] + c[i + 1]); return [...o]; }
function sim(a, b) { if (!a.length || !b.length) return 0; const sb = new Set(b); let x = 0; for (const v of a) if (sb.has(v)) x++; return x / Math.min(a.length, b.length); }

const CAT_WORDS = { 'ニュース': /ニュース|最新|速報|出来事/, '社会': /社会|政治|事件|経済/, '家庭': /家庭|暮らし|家計|子育て|料理/, 'YouTube': /youtube|ユーチューバー|youtuber|配信者|vtuber/, 'SNS': /sns|x\b|ツイッター|インスタ|tiktok|ティックトック/, 'ゲーム': /ゲーム|新作|ゲーム情報/, '流行': /流行|トレンド|はやって|流行って|ブーム/, '天気': /天気|気温|雨|晴れ|予報/ };

/** 👍の付いた過去の回答(訓練データ)から最も近い質問を探す */
function learnedSearch(t) {
  const f = loadFeedback(); const q = bigrams(t); let best = null, sc = 0;
  for (const l of f.learned) { const s = sim(q, bigrams(l.q)); if (s > sc) { sc = s; best = l; } }
  if (!best || sc < 0.75) return null;
  if (best.fact || /^## ✅ 教えてもらった答え\n/.test(best.a)) {
    const fact = best.fact || restate(best.a.replace(/^## ✅ 教えてもらった答え\n/, ''));
    return `## ✅ 回答\n${fact}\n\n<<src:ユーザーの訂正をAETが理解して要約>>`;
  }
  return best.a + '\n\n<<src:過去の訓練(ユーザー評価済み)>>';
}

const knowledgeTerms = new WeakMap();
function indexedTerms(row) {
  const text = row.title + ' ' + row.summary;
  const cached = knowledgeTerms.get(row);
  if (cached?.text === text) return cached.terms;
  const terms = new Set(bigrams(text));
  knowledgeTerms.set(row, { text, terms });
  return terms;
}

function knowledgeAnswer(t, rows, history = []) {
  if (!rows?.length) return null;
  const f = loadFeedback();
  const followup = /^(それ|その|これ|もっと|詳しく|続き)/.test(t);
  const previous = followup ? [...history].reverse().find(x => x?.role === 'user' && !/^(それ|その|これ|もっと|詳しく|続き)/.test(N(x.content))) : null;
  const query = previous ? N(previous.content) + ' ' + t : t;
  const meaningful = query.replace(/最近|最新|ニュース|情報|教えて|について|どう|ですか|詳しく|もっと|好き|知りたい|ある|何か|それ|その|これ|[?？]/g, '').trim();
  const cat = Object.keys(CAT_WORDS).filter(c => c !== 'ニュース').find((c) => CAT_WORDS[c].test(query)) || (CAT_WORDS['ニュース'].test(query) ? 'ニュース' : null);
  const specific = meaningful.replace(/ゲーム|天気|社会|家庭|youtube|sns|流行|ニュース/gi, '').replace(/^[のはがを\s]+|[のはがを\s]+$/g, '');
  const broad = !specific;
  const q = bigrams(broad ? meaningful : specific);
  const scored = rows.map((r) => {
    const terms = indexedTerms(r);
    const overlap = q.filter(x => terms.has(x)).length / Math.max(1, q.length);
    let s = overlap;
    if (broad && cat && r.category === cat) s += 0.6;
    if (!broad && overlap < 0.3) s = 0;
    if (s > 0) s += (Number(r.confidence) / 100) * 0.1 + (f.weights[r.id] || 0) * 0.03;
    if (r.accepted === false || !r.title) s = 0;
    return { r, s };
  }).filter((x) => x.s >= 0.4).sort((a, b) => b.s - a.s || Date.parse(b.r.updated_at) - Date.parse(a.r.updated_at));
  if (!scored.length) return cat || followup ? { text: 'その話題に合う情報は、今ある学習記録では確認できませんでした。知っていることと推測は分けてお答えしたいので、話題の名前をもう少し具体的に教えてください。', ids: [] } : null;
  const top = scored.slice(0, followup ? 1 : 2).map((x) => x.r);
  const icon = { 'ニュース': '📰', '社会': '🏛️', '家庭': '🏠', 'YouTube': '▶️', 'SNS': '💬', 'ゲーム': '🎮', '流行': '🔥', '天気': '🌤️' };
  const head = cat || top[0].category;
  const time = new Date(top[0].updated_at).toLocaleString('ja-JP', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  const out = [`## ${icon[head] || '📚'} ${head}の話題`, conversationalLead(t, dialogueState()), ''];
  top.forEach((r, i) => {
    const summary = String(r.summary || '').replace(/<[^>]*>/g, '').trim();
    out.push(`**${r.title}**という情報が入っています。`);
    // RSS records contain source headlines, not article bodies: never invent details.
    const isHeadlineList = (r.sources || []).some(s => summary.includes(s.publisher + ':'));
    if (summary && summary !== r.title && !isHeadlineList && !/一致|サイト|信頼度/.test(summary)) out.push(summary.split(/(?<=。)|\n/).filter(Boolean).slice(0, 2).join(' ').slice(0, 320));
    out.push(`[[bar:情報源の一致度 ${r.agree_count}/${r.total_sources}|${r.confidence}]]`);
    out.push(`<<src:${(r.sources || []).map((s) => s.publisher).join('・')}>>`, '');
  });
  out.push(`記録の更新は${time}です。一致度は内容が正しい確率ではありません。`);
  if (followup) out.push('記録にある範囲でお伝えしました。記事本文の詳細までは確認できていません。');
  return { text: out.join('\n'), ids: top.map((r) => r.id) };
}

/** 回答を見出し・絵文字つきの読みやすい形に整える */
function format(a, q) {
  if (a && typeof a === 'object') return a;
  const s = String(a);
  if (s.startsWith('## ') || s.length < 40) return { text: s, ids: [] };
  return { text: `## 💬 回答\n${s}`, ids: [] };
}

/** ユーザー評価による訓練 */
export function rate(question, result, good, correction) {
  const f = loadFeedback();
  for (const id of result.ids || []) f.weights[id] = Math.max(-3, Math.min(3, (f.weights[id] || 0) + (good ? 1 : -1)));
  const add = (a) => { f.learned = f.learned.filter((l) => N(l.q) !== N(question)); f.learned.push({ q: question, a }); f.learned = f.learned.slice(-300); };
  if (good && question && !/<<src:過去の訓練/.test(result.text) && !(result.ids || []).length) add(result.text);
  if (!good && correction) {
    const fact = restate(correction);
    if (fact) { f.learned = f.learned.filter((l) => N(l.q) !== N(question)); f.learned.push({ q: question, a: '', fact }); f.learned = f.learned.slice(-300); }
  }
  if (!good && !correction) f.learned = f.learned.filter((l) => N(l.q) !== N(question));
  saveFeedback(f);
}
export function trainingCount() { return loadFeedback().learned.length; }
