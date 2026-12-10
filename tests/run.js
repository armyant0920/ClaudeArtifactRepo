// Usage: node tests/run.js [app ...]   e.g. node tests/run.js multi-role-chat
// Runs every apps/<app>/tests/*.test.js in order; exits 1 if any check fails.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const apps = process.argv.slice(2).length ? process.argv.slice(2) : fs.readdirSync(path.join(root, 'apps'));

(async () => {
  let failed = 0;
  for (const app of apps) {
    const dir = path.join(root, 'apps', app, 'tests');
    if (!fs.existsSync(dir)) { console.log(`[${app}] no tests`); continue }
    for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.test.js')).sort()) {
      console.log(`\n[${app}] ${f}`);
      try {
        const fails = await require(path.join(dir, f))(path.join(root, 'apps', app, 'index.html'));
        failed += fails.length;
      } catch (e) { console.log('  FAIL threw: ' + (e && e.stack || e)); failed++ }
    }
  }
  console.log(failed ? `\n${failed} check(s) failed` : '\nall checks passed');
  process.exit(failed ? 1 : 0);
})();
