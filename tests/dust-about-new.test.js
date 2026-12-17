var path = require('path');
var tap = require('tap');
var cons = require('consolidate');
cons.dust.helpers = require('dustjs-helpers');

var view = path.join(__dirname, '..', 'views', 'about_new.dust');

function render(device, cb) {
  cons.dust(view, { title: 't', subhead: 's', device: device, cache: false }, cb);
}

tap.test('about_new does not evaluate device query as code', function (t) {
  global.__dustPwned = false;
  render(["Desktop'-(global.__dustPwned=true)-'"], function (err, html) {
    t.error(err);
    t.match(html, /font-size: x-large/);
    t.notOk(global.__dustPwned, 'payload in device[] must not execute');
    t.end();
  });
});

tap.test('about_new picks layout by device', function (t) {
  render('Desktop', function (err, html) {
    t.error(err);
    t.match(html, /font-size: medium/);
    render('Mobile', function (err, html) {
      t.error(err);
      t.match(html, /font-size: x-large/);
      render(['Desktop'], function (err, html) {
        t.error(err);
        t.match(html, /font-size: medium/);
        t.end();
      });
    });
  });
});
