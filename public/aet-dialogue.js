// Browser-local conversational state. Never used by fresh capability audits.
const KEY = 'aet_dialogue_v1';
const norm = s => String(s || '').normalize('NFKC').toLowerCase().trim();
export function dialogueState() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    return { level: ['acquaintance', 'colleague', 'friend', 'close'].includes(s?.level) ? s.level : 'acquaintance', preferences: Array.isArray(s?.preferences) ? s.preferences.filter(x => typeof x === 'string').slice(-20) : [] };
  } catch { return { level: 'acquaintance', preferences: [] }; }
}
export function rememberDialogue(message) {
  const s = dialogueState(), t = norm(message);
  if (/距離を置|丁寧に話|敬語で|馴れ馴れしくしない/.test(t)) s.level = 'acquaintance';
  else if (/親友(みたい|として|のよう)|もっと親しく/.test(t)) s.level = 'close';
  else if (/友達(みたい|として|のよう)|タメ口で/.test(t)) s.level = 'friend';
  else if (/同僚(みたい|として|のよう)|少しくだけ/.test(t)) s.level = 'colleague';
  const m = String(message).match(/(?:私は|僕は|俺は)?(.{1,40}?)が好き(?:です|だ|や|！|。|$)/);
  if (m && !/好きじゃない|好きではない/.test(message)) s.preferences = [...new Set([...s.preferences, m[1].replace(/^(私は|僕は|俺は)/, '').trim()])].slice(-20);
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {}
  return s;
}
export function clearDialogue() { try { localStorage.removeItem(KEY); } catch {} }
export function serious(message) { return /つらい|辛い|死にたい|自殺|苦しい|病気|いじめ|不安|悩み|助けて/.test(message); }
export function conversationalLead(message, state) {
  if (serious(message)) return '話してくれてありがとうございます。無理をせず、落ち着いて一緒に考えましょう。';
  if (state.level === 'close') return 'うん、一緒に見てみよう。';
  if (state.level === 'friend') return 'いいね、一緒に見てみよう。';
  if (state.level === 'colleague') return 'そうですね。一緒に見てみましょう。';
  return 'そうなんですね。今わかっている情報をお伝えします。';
}
export function dialogueReply(message, history, state) {
  if (/距離を置|丁寧に話|敬語で|馴れ馴れしくしない/.test(message)) return 'わかりました。丁寧な言葉で、心地よい距離を大切にしてお話しします。';
  if (/親友(みたい|として|のよう)|友達(みたい|として|のよう)|タメ口で|同僚(みたい|として|のよう)|少しくだけ|もっと親しく/.test(message)) return state.level === 'colleague' ? 'わかりました。少し肩の力を抜いてお話ししましょう。' : 'わかった。親しみやすく話すね。気になることがあったら遠慮なく教えてね。';
  if (/好きなもの|何が好き|好み/.test(message) && /私|僕|俺|覚え/.test(message)) return state.preferences.length ? `前に${state.preferences.join('、')}が好きだと教えてくれましたね。` : 'まだ好みは聞いていません。好きなものがあれば教えてください。';
  if (/が好き/.test(message) && state.preferences.length) return `${state.preferences.at(-1)}が好きなんですね。どんなところが気に入っていますか？`;
  if (serious(message)) return conversationalLead(message, state) + '\nよければ、いま一番困っていることを教えてください。';
  if (/^(なるほど|そうなん|そうか|うん|へえ|へぇ)/.test(message)) {
    const previous = [...(history || [])].reverse().find(x => x?.role === 'user');
    return previous ? 'その話の続きですね。どのあたりが気になりましたか？' : 'そうなんですね。気になっていることがあれば聞かせてください。';
  }
  return null;
}