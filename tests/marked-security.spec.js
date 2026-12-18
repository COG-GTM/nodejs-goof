// Regression test for CHAR-200 / sfind-22fc203f: marked sanitize-bypass XSS
// (CVE-2016-10531) and ReDoS (CVE-2022-21680, CVE-2022-21681), fixed in marked 4.0.10.
const fs = require('fs');
const path = require('path');
const t = require('tap');
const markedModule = require('marked');
const markedVersion = require('marked/package.json').version;

const marked = markedModule.marked || markedModule;
marked.setOptions({ sanitize: true }); // same options as app.js

t.test('app.js renders todos with marked sanitize enabled', async t => {
  const appSource = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
  t.match(appSource, /marked\.setOptions\(\{\s*sanitize:\s*true\s*\}\)/);
});

t.test('resolved marked version is >= 4.0.10', async t => {
  const [major, minor, patch] = markedVersion.split('.').map(Number);
  t.ok(major > 4 || (major === 4 && (minor > 0 || patch >= 10)), `marked ${markedVersion}`);
});

t.test('CVE-2016-10531: todo content cannot produce a javascript: link', async t => {
  const payloads = [
    '[x](javascript&#58;alert(1))',
    '[xss link](javascript&#58this;alert(1&#41;)',
    '[x](javascript&#x3a;alert(1))',
    '[x](javascript:alert(1))',
  ];
  for (const payload of payloads) {
    const html = marked(String(payload));
    t.notMatch(html, /href\s*=\s*["']?\s*javascript/i, `${payload} -> ${html.trim()}`);
  }
  t.notMatch(marked('<script>alert(1)</script>'), /<script/i, 'raw <script> is escaped');
  t.notMatch(marked('<img src=x onerror=alert(1)>'), /<img/i, 'raw <img onerror> is escaped');
});

const renderMs = input => {
  const start = process.hrtime.bigint();
  marked(input);
  return Number(process.hrtime.bigint() - start) / 1e6;
};

t.test('CVE-2022-21680: block.def regex does not backtrack catastrophically', async t => {
  const ms = renderMs(`[x]:${' '.repeat(1500)}x ${' '.repeat(1500)} x`);
  t.ok(ms < 1000, `rendered in ${ms.toFixed(1)}ms`);
});

t.test('CVE-2022-21681: inline.reflinkSearch regex does not backtrack catastrophically', { timeout: 10000 }, async t => {
  const ms = renderMs('[x]: x\n\n\\[\\](\\' + '[\\](\\'.repeat(1500));
  t.ok(ms < 1000, `rendered in ${ms.toFixed(1)}ms`);
});
