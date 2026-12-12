// Fewer and smaller calls without losing the thread (beta.16):
//   - past the 40-message window a recap of the earlier conversation is built (quick tier, public lines only) and
//     every role's prompt carries it;
//   - a role in a long one-on-one run with the person is told how many rounds it has been;
//   - a person asking everyone to answer gets an answer from each; a plain greeting to the group does not;
//   - a role that chose silence three rounds running is asked every other round, unless named;
//   - thoughts of roles that did not speak fold into one line;
//   - "角色精簡思考" sends effort: low.
const {load, checker, sleep} = require('../../../tests/lib/harness');

const roles = ['甲', '乙', '丙'].map((n, i) => ({id: 'r' + i, name: n, color: '#1673c9', tier: 'default', persona: 'SECRET-PERSONA-' + n, skills: '', memory: '', style: '', aliases: []}));
const nameOf = input => (input.match(/名字：(.+)/) || [])[1] || '?';

module.exports = async html => {
  const c = checker('economy');

  // ---- recap + streak facts
  {
    const msgs = [];
    for (let i = 0; i < 40; i++) {
      msgs.push({id: 'u' + i, t: 1e12 + i * 2000, who: 'user', text: i === 1 ? '我叫 Andy，不是泓任' : '回答 ' + i});
      msgs.push({id: 'a' + i, t: 1e12 + i * 2000 + 1000, who: 'r0', name: '甲', color: '#1673c9', text: '甲的問題 ' + i, round: 'x' + i});
    }
    const room = {id: 'big', name: '長場次', topic: '面試', roleIds: ['r0', 'r1', 'r2'], muted: [], status: 'open', maxTurns: 3, created: 1, messages: msgs, quietSec: 0, hostName: '應徵者', briefs: {r1: 'SECRET-BRIEF'}};
    const recapCalls = [];
    const t = load(html, {storage: {mrc_roles: JSON.stringify(roles), mrc_rooms: JSON.stringify([room]), mrc_cur: 'big'}, sample: async (input, o) => {
      if (input.includes('以下是一段多人對話中較早的部分')) { recapCalls.push({input, o}); return '- 應徵者自稱 Andy（曾被叫錯成泓任）' }
      return JSON.stringify({addressedTo: '應徵者', finished: true, urgency: nameOf(input) === '甲' ? 6 : 0, messages: [nameOf(input) + ' 追問'], expectReply: '應徵者', thought: ''});
    }});
    const {$, calls} = t;
    const idle = () => /等[^…]*發言/.test($('#stat').textContent) && !$('#stat').textContent.includes('對話進行中');
    await t.waitFor(() => $('#rbar h2'));
    $('#inp').value = '再補充一點'; t.submit($('#form'));
    await sleep(100); await t.waitFor(idle);
    await t.waitFor(() => recapCalls.length, 3000);
    c.check('超過 40 則後整理前情提要（用 quick 等級）', recapCalls.length === 1 && recapCalls[0].o.modelTier === 'quick');
    c.check('前情提要只用公開對話，不含任何人的私有設定或交代', recapCalls[0].input.includes('我叫 Andy') && !/SECRET-/.test(recapCalls[0].input));
    const before = calls.length;
    $('#inp').value = '還有問題嗎'; t.submit($('#form'));
    await sleep(100); await t.waitFor(idle);
    const later = calls.slice(before).filter(x => !x.input.includes('較早的部分'));
    c.check('之後每位角色的提示都帶著前情提要', later.length > 0 && later.every(x => x.input.includes('【更早的對話重點】') && x.input.includes('自稱 Andy')));
    const ja = later.find(x => nameOf(x.input) === '甲'), yi = later.find(x => nameOf(x.input) === '乙');
    c.check('一直由同一位角色追問時，他知道自己已經連續問了幾輪，其他人也知道', /你在和真人一來一往：已經連續 \d+ 輪/.test(ja.input) && /一直是 甲 在和真人一來一往/.test(yi.input));
    c.check('提示說明記憶裡的人不一定在場、真人的稱呼以他自己說的為準', later.every(x => x.input.includes('你記憶裡提到的人不一定在場') && x.input.includes('以他自己在面板上說的為準')));
    c.check('沒有執行期錯誤（前情提要）', !t.errors.length, t.errors);
    t.close();
  }

  // ---- call to everyone, quiet roles, folded thoughts, lighter thinking
  {
    let mode = 'one';
    const t = load(html, {storage: {mrc_roles: JSON.stringify(roles)}, sample: async (input, o) => {
      const n = nameOf(input);
      if (mode === 'all') return JSON.stringify({addressedTo: '大家', finished: true, urgency: 5, messages: [n + ' 說一句'], expectReply: '主持人', thought: n + ' 的想法 ' + Math.random()});
      // only 甲 talks; 乙 and 丙 stay silent but think
      return JSON.stringify({addressedTo: '大家', finished: true, urgency: n === '甲' ? 6 : 0, messages: [n + ' 回應'], expectReply: '主持人', thought: n === '甲' ? '' : n + ' 心裡 ' + Math.random().toString(36).slice(2)});
    }});
    const {$, d, calls} = t;
    const idle = () => /等[^…]*發言/.test($('#stat').textContent) && !$('#stat').textContent.includes('對話進行中');
    await t.waitFor(() => $('#store').textContent.includes('只存在'));
    await sleep(200);
    t.click($('#newRoom'));
    $('#rmName').value = '三人'; $('#rmQuiet').value = '0'; $('#rmLite').checked = true;
    t.click($('#roomCreate'));
    await sleep(100);
    const roleMsgs = () => d.querySelectorAll('#chat .msg:not(.me)').length;
    const say = async text => { $('#inp').value = text; t.submit($('#form')); await sleep(100); await t.waitFor(idle) };

    await say('大家好');
    c.check('對大家打招呼不是要每個人回答：只有一位回應', roleMsgs() === 1);
    c.check('勾選精簡思考時，角色呼叫帶 effort: low', calls.length > 0 && calls.every(x => x.opts.effort === 'low'));
    c.check('沒發言角色的內心獨白收成一行，點開才看', d.querySelectorAll('#chat details.thg .th').length === 2 && !d.querySelector('#chat details.thg[open]'));

    const asked = name => calls.filter(x => nameOf(x.input) === name).length;
    for (const q of ['第二題', '第三題']) await say(q);
    const yi3 = asked('乙');
    await say('第四題');
    c.check('連續三輪選擇沉默的角色，下一輪先不問', asked('乙') === yi3 && asked('甲') === 4);
    await say('第五題');
    c.check('隔一輪會再問', asked('乙') === yi3 + 1);
    await say('乙，你怎麼看？');
    c.check('被點名時一定會問', asked('乙') === yi3 + 2);

    mode = 'all';
    const m0 = roleMsgs();
    await say('所有人輪流說一句');
    c.check('真人要每個人回應時，每位角色都會回應一次', roleMsgs() === m0 + 3, {before: m0, after: roleMsgs()});
    c.check('沒有執行期錯誤', !t.errors.length, t.errors);
    t.close();
  }
  return c.done();
};
