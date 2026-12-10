// Time limit starts at the user's first message and ends the meeting on its own.
const {load, checker, sleep} = require('../../../tests/lib/harness');

module.exports = async html => {
  const c = checker('time-limit');
  const t = load(html, {sample: async () => '{"urgency":0,"messages":[]}'});
  const {$, d, w} = t;
  await t.waitFor(() => $('#store').textContent.includes('只存在')); await sleep(300); // storage and platform ready
  t.click($('#demo'));
  t.click($('#editRoom'));
  $('#rmLimit').value = '1'; t.click($('#roomCreate'));
  c.check('發言前顯示尚未開始計時', $('#clock').textContent.includes('你發言後開始'));
  $('#inp').value = '開始'; t.submit($('#form'));
  await t.waitFor(() => $('#clock').textContent.startsWith('剩'), 3000);
  c.check('第一次發言後開始倒數', $('#clock').textContent.startsWith('剩 00:5'), $('#clock').textContent);
  const real = w.Date.now; w.Date.now = () => real() + 61000;
  await t.waitFor(() => $('.badge').textContent === '已散會', 3000);
  c.check('時間到自動散會', $('.badge').textContent === '已散會');
  c.check('留下時間到的系統訊息', [...d.querySelectorAll('.sys')].some(x => x.textContent.startsWith('時間到')));
  c.check('散會後打開寫入記憶的對話框', $('#dlgEnd').open);
  c.check('沒有執行期錯誤', !t.errors.length, t.errors);
  t.close();
  return c.done();
};
