// Scene setup, private documents/briefs, inner thoughts, goal judge and observation reports.
// Core guarantee under test: each role's prompt holds only its own private material.
const {load, checker, sleep} = require('../../../tests/lib/harness');

const fakeClaude = async input => {
  if (input.includes('中立觀察者')) return '{"done":true,"progress":100,"handled":["技術"],"missing":[],"reason":"核心能力都問過了"}';
  if (input.includes('觀察報告')) return '一句話結論：測試報告 ' + ((input.match(/你是「(.+?)」/) || [])[1] || '');
  const name = (input.match(/名字：(.+)/) || [])[1];
  return JSON.stringify({thought: name + ' 心裡覺得這個人還需要再觀察一下', urgency: 5, messages: [name + ' 的發言']});
};

module.exports = async html => {
  const c = checker('isolation');
  const t = load(html, {sample: fakeClaude});
  const {$, d, calls} = t;
  await t.waitFor(() => $('#store').textContent.includes('只存在')); await sleep(300); // storage and platform ready
  t.click($('#demo'));
  t.click($('#editRoom'));
  $('#rmTpl').value = 'interview'; t.change($('#rmTpl'));
  c.check('範本不會自動開啟時間限制', $('#rmLimit').value === '0');
  c.check('新聊天室預設不自動檢查目標', !$('#rmGoalAuto').checked);
  const texts = d.querySelectorAll('[data-dk="text"]');
  texts[0].value = '履歷內容：王大明，五年 .NET 經驗';
  texts[1].value = '職務需求：後端工程師，效能調校';
  const all0 = d.querySelectorAll('[data-dall]')[0]; all0.checked = false; t.change(all0);
  [...d.querySelectorAll('[data-dvis="0"]')].find(b => b.parentNode.textContent.includes('阿哲')).checked = true;
  [...d.querySelectorAll('[data-brief]')][1].value = '只有美玲知道的交代：注意他對預算的看法';
  $('#rmGoalAuto').checked = true;
  t.click($('#roomCreate'));

  $('#inp').value = '大家好，我是今天的應徵者'; t.submit($('#form'));
  await t.waitFor(() => $('#dlgEnd').open, 30000);

  const rolePrompts = calls.map(x => x.input).filter(p => p.includes('【你的私有設定】') && !p.includes('觀察報告'));
  const of = n => rolePrompts.filter(p => p.includes('名字：' + n));
  const notOf = n => rolePrompts.filter(p => !p.includes('名字：' + n));
  c.check('有角色被呼叫', rolePrompts.length > 0, rolePrompts.length);
  c.check('只給阿哲的履歷，阿哲每次都收到', of('阿哲').length > 0 && of('阿哲').every(p => p.includes('王大明')));
  c.check('其他角色從未收到履歷', !notOf('阿哲').some(p => p.includes('王大明')));
  c.check('美玲每次都收到自己的私下交代', of('美玲').every(p => p.includes('注意他對預算')));
  c.check('其他角色從未收到美玲的交代', !notOf('美玲').some(p => p.includes('注意他對預算')));
  c.check('公開面板用場景中的稱呼標示使用者', rolePrompts[0].includes('[應徵者] 大家好'));
  const ownOnly = n => of(n).every(p => p.split('\n').filter(l => l.startsWith('- ') && l.includes('心裡覺得')).every(l => l.includes(n)));
  c.check('每個角色只看到自己的內心想法', ['阿哲', '美玲', 'Kevin', '雅婷'].every(ownOnly));
  c.check('內心獨白有顯示給使用者', d.querySelectorAll('.th').length > 0);
  const judge = calls.map(x => x.input).filter(p => p.includes('中立觀察者'));
  c.check('目標判定呼叫一次', judge.length === 1, judge.length);
  c.check('判定者看得到目標但看不到私有資料', judge[0] && judge[0].includes('核心能力') && !judge[0].includes('王大明') && !judge[0].includes('注意他對預算'));
  c.check('目標達成後自動散會', $('.badge').textContent === '已散會');

  t.click(d.querySelector('[data-round][data-role]'));
  c.check('審核頁洩漏檢查通過', ($('#auBody .ok') || {}).textContent?.startsWith('洩漏檢查通過'));
  $('#dlgAudit').close();

  t.click($('#repFromEnd'));
  $('#repSubj').value = 'host'; t.click($('#repGo'));
  await t.waitFor(() => d.querySelector('[data-repi]'));
  const reps = calls.map(x => x.input).filter(p => p.includes('觀察報告'));
  c.check('四位角色各寫一份報告', d.querySelectorAll('[data-repi]').length === 4);
  c.check('報告洩漏檢查通過', ($('#repBody .ok') || {}).textContent?.startsWith('洩漏檢查通過'));
  const mei = reps.find(p => p.includes('你是「美玲」')) || '';
  c.check('美玲的報告帶自己的交代、不帶沒給她的履歷', mei.includes('注意他對預算') && !mei.includes('王大明'));
  c.check('美玲的報告不含別人的內心想法', !mei.split('\n').some(l => l.startsWith('- ') && l.includes('心裡覺得') && !l.includes('美玲')));
  t.click($('#repSave'));
  await t.waitFor(() => t.downloads.length);
  c.check('報告可以下載', /\.md$/.test((t.downloads[0] || {}).filename || ''));
  c.check('沒有執行期錯誤', !t.errors.length, t.errors);
  t.close();
  return c.done();
};
