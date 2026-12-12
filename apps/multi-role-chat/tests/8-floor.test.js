// Turn-taking (beta.10). Each round asks every role that may speak; these checks keep the rounds few and the
// conversation human-paced:
//   - a speaker whose words wait for the person ends the turn: nobody else is asked again;
//   - when the last thing said was a role's finished question to the person, nobody else takes the floor;
//   - a thought too close to one the role already had is not kept;
//   - the prompt carries the "talking with a person" guidance;
//   - narration and speaking in a role's name work in an ordinary room too.
const {load, checker, sleep} = require('../../../tests/lib/harness');

module.exports = async html => {
  const c = checker('floor');
  let mode = 'askHuman';
  const t = load(html, {sample: async input => {
    const name = (input.match(/名字：(.+)/) || [])[1] || '?';
    if (mode === 'askHuman') return JSON.stringify({addressedTo: '大家', finished: true, thought: '我想知道主持人這個方案的壓測數據到底有沒有', urgency: 5, messages: [name + '：數據呢？'], expectReply: '主持人'});
    if (mode === 'two') return JSON.stringify({addressedTo: '大家', finished: true, thought: '', urgency: 5, messages: [name + '：第一則', name + '：第二則'], expectReply: '主持人'});
    if (mode === 'chain') return JSON.stringify({addressedTo: '大家', finished: true, thought: '', urgency: 5, messages: [name + '：我補充一點'], expectReply: '大家'});
    // 'pile': everyone judges the last message was a finished question to the person, and would still like to add one
    return JSON.stringify({addressedTo: '主持人', finished: true, thought: '', urgency: 7, messages: [name + '：我也想問'], expectReply: '主持人'});
  }});
  const {$, d, calls} = t;
  const idle = () => /等[^…]*發言/.test($('#stat').textContent) && !$('#stat').textContent.includes('對話進行中');
  await t.waitFor(() => $('#store').textContent.includes('只存在'));
  await sleep(200);
  t.click($('#demo'));
  t.click($('#editRoom')); $('#rmQuiet').value = '0'; t.click($('#roomCreate'));
  const roleMsgs = () => [...d.querySelectorAll('#chat .msg:not(.me)')].length;

  $('#inp').value = '大家好，今天討論 API 改版'; t.submit($('#form'));
  await t.waitFor(() => calls.length && idle());
  c.check('發言者在等真人回應時，這一輪後就停下，不再問其他人', calls.length === 4 && roleMsgs() === 1, {calls: calls.length, msgs: roleMsgs()});
  c.check('提示裡有「和真人說話」的原則', calls[0].input.includes('【和真人說話】') && calls[0].input.includes('一次丟給他一件事就好'));
  c.check('提示要求說明發言在等誰回應', calls[0].input.includes('"expectReply"'));

  const th1 = d.querySelectorAll('#chat .th').length;
  $('#inp').value = '數據還在跑'; t.submit($('#form'));
  await sleep(100); await t.waitFor(() => idle());
  c.check('和之前太像的內心想法不會再記一次', d.querySelectorAll('#chat .th').length === th1, {before: th1, after: d.querySelectorAll('#chat .th').length});

  // several messages in a row from one speaker are one turn in the "how often has each spoken" facts
  mode = 'two';
  $('#inp').value = '請一位說說看'; t.submit($('#form'));
  await sleep(100); await t.waitFor(() => idle());
  const twoBy = [...d.querySelectorAll('#chat .msg:not(.me)')].at(-1).querySelector('b').textContent;
  mode = 'askHuman';
  const nTwo = calls.length;
  $('#inp').value = '好'; t.submit($('#form'));
  await sleep(100); await t.waitFor(() => idle());
  const facts = (calls.slice(nTwo).find(x => !x.input.includes('名字：' + twoBy)) || {input: ''}).input;
  const line = (facts.match(/各人開口幾次[^\n]*/) || [''])[0];
  c.check('一次連發好幾則只算開口一次', line.includes(twoBy + ' ') && !new RegExp(twoBy + ' [2-9] 次').test(line), line);

  // three quick messages while the roles are thinking: one round with all three, no extra round afterwards
  const r0 = roleMsgs();
  for (const m of ['我先說', '還有', '最後一點']) { $('#inp').value = m; t.submit($('#form')) }
  await sleep(150); await t.waitFor(() => idle());
  await sleep(500);
  c.check('連發三句時，角色只回應一次，不會多跑一輪', roleMsgs() === r0 + 1, {before: r0, after: roleMsgs()});

  // a role's question to the person is on the table: the next round nobody piles on
  mode = 'chain';
  $('#inp').value = '你們先討論'; t.submit($('#form'));
  await sleep(100);
  await t.waitFor(() => roleMsgs() >= 3);
  mode = 'pile';
  const before = roleMsgs();
  await t.waitFor(() => idle(), 15000);
  await sleep(300);
  // after the 'chain' speech, roles were asked again; in 'pile' mode the last public message is a role's, and everyone
  // judges it a finished question to the person — but that message (a 'chain' speech) went to 大家, so the round
  // uses the judgement: nobody speaks and the room waits.
  c.check('問題擺在真人面前時，其他角色不再補問', roleMsgs() <= before + 1 && [...d.querySelectorAll('#chat .sys')].some(x => x.textContent.includes('大家等他回答')), {before, after: roleMsgs()});

  // narration and speaking in a role's name, in an ordinary room
  mode = 'askHuman';
  const sel = $('#speakAs');
  c.check('一般聊天室也有發言身分選單（主持人、旁白、代替角色）', !sel.hidden && [...sel.options].some(o => o.value === 'me') && [...sel.options].some(o => o.value === 'narr') && [...sel.options].some(o => o.value.startsWith('role:')));
  sel.value = 'narr'; t.change(sel); $('#inp').value = '（這時老闆走進會議室）'; t.submit($('#form'));
  await sleep(100); await t.waitFor(() => idle());
  c.check('旁白顯示為旁白，角色收到的是 [旁白]', [...d.querySelectorAll('#chat .sys')].some(x => x.textContent.includes('旁白：（這時老闆走進會議室）')) && calls.at(-1).input.includes('[旁白] （這時老闆走進會議室）'));
  const roleOpt = [...sel.options].find(o => o.value.startsWith('role:') && o.textContent.includes('美玲'));
  sel.value = roleOpt.value; t.change(sel); $('#inp').value = '我覺得預算可以再談'; t.submit($('#form'));
  await sleep(100); await t.waitFor(() => idle());
  c.check('代替角色發言：畫面標示代為發言，其他角色看到是美玲說的', [...d.querySelectorAll('#chat .msg')].some(x => x.textContent.includes('我覺得預算可以再談') && x.textContent.includes('你代為發言')) && calls.at(-1).input.includes('[美玲] 我覺得預算可以再談'));
  c.check('代替角色發言後，被代替的角色不會緊接著再講', !calls.slice(-3).some(x => x.input.includes('名字：美玲')));
  c.check('沒有執行期錯誤', !t.errors.length, t.errors);
  t.close();
  return c.done();
};
