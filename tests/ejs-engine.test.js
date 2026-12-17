const path = require('path');
const tap = require('tap');
const marked = require('marked');
const ejsEngine = require('ejs-mate');

const views = path.join(__dirname, '..', 'views');
const settings = { views: views, 'view engine': 'ejs' };

function versionAtLeast(version, min) {
  const a = version.split('.').map(Number);
  const b = min.split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    if (a[i] !== b[i]) return a[i] > b[i];
  }
  return true;
}

function ejsVersionFrom(dir) {
  const ejsMain = require.resolve('ejs', { paths: [dir] });
  const pkgDir = ejsMain.slice(0, ejsMain.lastIndexOf(path.join('node_modules', 'ejs')) + 'node_modules/ejs'.length);
  return require(path.join(pkgDir, 'package.json')).version;
}

tap.test('every resolved ejs is >= 3.1.10', function (t) {
  t.ok(versionAtLeast(ejsVersionFrom(path.join(__dirname, '..')), '3.1.10'), 'direct ejs');
  t.ok(versionAtLeast(ejsVersionFrom(path.dirname(require.resolve('ejs-mate'))), '3.1.10'), 'view engine ejs');
  t.end();
});

tap.test('index view renders inside the layout', function (t) {
  ejsEngine(path.join(views, 'index.ejs'), {
    settings: settings,
    title: 'Goof TODO',
    todos: [{ _id: '1', content: 'buy **milk**' }],
    marked: marked
  }, function (err, html) {
    t.error(err);
    t.match(html, /<title>Goof TODO<\/title>/);
    t.match(html, /<strong>milk<\/strong>/);
    t.match(html, /id='uploadForm'/);
    t.end();
  });
});

tap.test('injected outputFunctionName render option is rejected', function (t) {
  ejsEngine(path.join(views, 'index.ejs'), {
    settings: Object.assign({}, settings, {
      'view options': { outputFunctionName: 'x;global.__ejsPwned=1;s' }
    }),
    outputFunctionName: 'x;global.__ejsPwned=1;s',
    title: 'Goof TODO',
    todos: [],
    marked: marked
  }, function (err) {
    t.ok(err, 'render fails');
    t.equal(global.__ejsPwned, undefined, 'injected code did not run');
    t.end();
  });
});
