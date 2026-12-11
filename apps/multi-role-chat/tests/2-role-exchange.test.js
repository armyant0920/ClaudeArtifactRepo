// Role export → import into an account that already has the same people → merge.
// Also: the transcript exporter defaults to an existing role when the name matches.
const {load, checker, sleep} = require('../../../tests/lib/harness');

const fakeClaude = async input => {
  if (input.includes('整合同一個人')) return '{"persona":"整合後人格","skills":"整合後技能","style":"整合後風格","memory":"整合後記憶","changes":"合併了"}';
  if (input.includes('以下是一段多人對話紀錄')) return '{"roomName":"r","topic":"t","host":{"name":"阿哲","labels":["阿哲"],"persona":"p"},"roles":[{"name":"路人甲","labels":["路人甲"],"persona":"a","skills":"b","style":"c","memory":"d"}]}';
  return '{"urgency":0,"messages":[]}';
};

module.exports = async html => {
  const c = checker('role-exchange');
  const t = load(html, {sample: fakeClaude});
  const {$, d, w} = t;
  await t.waitFor(() => $('#store').textContent.includes('只存在')); await sleep(300); // storage and platform ready
  t.click($('#demo'));

  t.click($('#expRoles'));
  c.check('匯出對話框列出所有角色', d.querySelectorAll('[data-xr]').length === 4);
  t.click($('#expSave'));
  await t.waitFor(() => t.downloads.length);
  const pkg = JSON.parse(t.downloads[0].data);
  c.check('匯出格式為角色包', pkg.format === 'multi-role-chat-roles' && pkg.roles.length === 4);
  c.check('角色包含記憶欄位', pkg.roles.every(r => 'memory' in r));

  t.click($('#openConv'));
  $('#cvText').value = t.downloads[0].data; t.click($('#cvGo'));
  await t.waitFor(() => d.querySelector('[data-cvact]'));
  const acts = [...d.querySelectorAll('[data-cvact]')].map(s => s.options[s.selectedIndex].text);
  c.check('已存在的角色預設整合', acts.every(a => a.startsWith('整合進既有角色')), acts);
  c.check('角色包審核頁有覆蓋選項', [...d.querySelector('[data-cvact]').options].some(o => o.text.startsWith('覆蓋既有角色')));
  t.click($('#cvMake'));
  await t.waitFor(() => $('#cvSave'));
  t.click($('#cvSave'));
  await sleep(200); // storage writes are queued
  const roles = JSON.parse(w.localStorage.getItem('mrc_roles'));
  c.check('整合後沒有多出重複角色', roles.length === 4, roles.length);
  c.check('整合結果寫入角色', roles.find(r => r.name === '阿哲').persona === '整合後人格');
  const zh = roles.find(r => r.name === '阿哲');
  c.check('整合前先存一版（版本紀錄）', Array.isArray(zh.history) && zh.history.some(h => h.reason.startsWith('整合前') && h.persona && h.persona !== '整合後人格'));

  // the role package is the cross-account contract: it must stay free of version history
  t.click($('#expRoles'));
  t.click($('#expSave'));
  await t.waitFor(() => t.downloads.length === 2);
  const pkg2 = JSON.parse(t.downloads[1].data);
  c.check('有版本紀錄的角色匯出時不帶版本紀錄', pkg2.format === 'multi-role-chat-roles' && pkg2.roles.every(r => !('history' in r)) && pkg2.roles.find(r => r.name === '阿哲').persona === '整合後人格');

  t.click($('#openConv'));
  $('#cvText').value = '阿哲：上線前要壓測\n路人甲：好啦\n阿哲：不然出事你負責'; t.click($('#cvGo'));
  await t.waitFor(() => d.querySelectorAll('[data-cvact]').length === 2);
  const self = [...d.querySelectorAll('[data-cvact]')].pop();
  c.check('匯出者名稱對得到既有角色時預設整合', self.options[self.selectedIndex].text.includes('阿哲（相符）'), self.options[self.selectedIndex].text);
  c.check('沒有執行期錯誤', !t.errors.length, t.errors);
  t.close();
  return c.done();
};
