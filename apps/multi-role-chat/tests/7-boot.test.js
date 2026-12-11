// Boot race (known since v0.1): clicking 「載入範例」 before storage has loaded used to put the demo roles
// only in memory, where the data read back from storage then replaced them. Nothing that writes data may run
// before the stored data is in; once it is, the demo loads and is saved.
const {load, checker, sleep} = require('../../../tests/lib/harness');

module.exports = async html => {
  const c = checker('boot');
  const t = load(html, {sample: async () => '{"urgency":0,"messages":[]}'});
  const {$, d} = t;
  // as early as the page can be clicked
  const early = $('#demo');
  if (early) t.click(early);
  t.click($('#openRoles'));
  c.check('讀取完成前不提供載入範例，也打不開角色庫', !early && !$('#dlgRoles').open);
  await t.waitFor(() => $('#store').textContent.includes('只存在') || $('#store').textContent.includes('已同步'));
  await sleep(200);
  c.check('讀取完成後才出現開始的按鈕', !!$('#demo'));
  t.click($('#demo'));
  await sleep(300);
  const saved = JSON.parse(t.w.localStorage.getItem('mrc_roles') || '[]');
  c.check('範例角色有存進儲存空間', saved.length === 4 && d.querySelectorAll('#side .pc').length === 4);
  c.check('儲存的資料帶有 schemaVersion', saved.every(r => r.schemaVersion === 1));
  c.check('沒有執行期錯誤', !t.errors.length, t.errors);
  t.close();
  return c.done();
};
