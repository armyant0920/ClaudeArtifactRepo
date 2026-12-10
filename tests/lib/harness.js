// Shared test harness: loads an app's index.html in jsdom with a fake `window.claude`.
// The fake platform records every Claude call so tests can check what each role was sent.
const {JSDOM} = require('jsdom');
const fs = require('fs');

const sleep = ms => new Promise(r => setTimeout(r, ms));

function load(htmlPath, {sample, imageLimits = null, db = false, storage = {}} = {}) {
  const calls = [], downloads = [];
  const dom = new JSDOM(fs.readFileSync(htmlPath, 'utf8'), {
    url: 'https://example.test/', runScripts: 'dangerously', pretendToBeVisual: true,
    beforeParse(w) {
      w.HTMLDialogElement.prototype.showModal = function () { this.open = true };
      w.HTMLDialogElement.prototype.close = function (v) {
        if (v !== undefined) this.returnValue = v;
        this.open = false; this.dispatchEvent(new w.Event('close'));
      };
      w.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
      for (const [k, v] of Object.entries(storage)) w.localStorage.setItem(k, v);
      const s = async (input, opts = {}) => {
        calls.push({input, opts, images: (opts.images || []).length});
        await sleep(2);
        return {text: await sample(input, opts)};
      };
      s.limits = async () => ({images: imageLimits});
      w.claude = {use: async n =>
        n === 'sample' ? s :
        n === 'downloads' ? {save: async x => { downloads.push(x) }} : null};
    }
  });
  const w = dom.window, d = w.document;
  const errors = [];
  w.addEventListener('error', e => errors.push(e.message));
  const $ = sel => d.querySelector(sel);
  return {
    w, d, $, calls, downloads, errors,
    click: el => el.dispatchEvent(new w.MouseEvent('click', {bubbles: true})),
    change: el => el.dispatchEvent(new w.Event('change', {bubbles: true})),
    submit: el => el.dispatchEvent(new w.Event('submit', {bubbles: true, cancelable: true})),
    waitFor: async (fn, ms = 15000) => { const end = Date.now() + ms; while (Date.now() < end) { if (fn()) return true; await sleep(50) } return false },
    close: () => {}, // jsdom: closing a window with pending timers crashes later tests; let it idle
  };
}

function checker(name) {
  const fails = [];
  let n = 0;
  return {
    check(label, cond, detail) {
      n++;
      if (cond) console.log('  ok   ' + label);
      else { fails.push(label); console.log('  FAIL ' + label + (detail !== undefined ? '  → ' + JSON.stringify(detail).slice(0, 200) : '')) }
    },
    done() { console.log(`  ${name}: ${n - fails.length}/${n} passed`); return fails }
  };
}

module.exports = {load, checker, sleep};
