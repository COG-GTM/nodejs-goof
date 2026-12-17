const tap = require('tap')
const { JSDOM } = require('jsdom')
const utils = require('../utils')

const payloads = [
  '[x](javascript&#58this;alert(1&#41;)',
  '[x](javascript&#58;alert(1))',
  '[x](javascript:alert(document.cookie))',
  '[x](&#106;avascript:alert(1))',
  '<a href="javascript:alert(1)">x</a>',
  '<img src=x onerror=alert(1)>',
  '<script>alert(1)</script>'
]

payloads.forEach((payload) => {
  tap.test(`todo markdown is sanitized: ${payload}`, (t) => {
    const html = utils.renderMarkdown(payload)
    const hrefs = [...JSDOM.fragment(html).querySelectorAll('[href]')].map((el) => el.getAttribute('href'))
    hrefs.forEach((href) => t.notMatch(href.replace(/[\s\u0000-\u001f]/g, ''), /^javascript:/i))
    t.notMatch(html, /<script/i)
    t.notMatch(html, /<[^>]+\son\w+=/i)
    t.end()
  })
})

tap.test('safe markdown still renders', (t) => {
  t.equal(utils.renderMarkdown('**buy** [milk](https://example.com)').trim(),
    '<p><strong>buy</strong> <a href="https://example.com">milk</a></p>')
  t.end()
})

tap.test('raw HTML in a todo is shown as text', (t) => {
  t.equal(utils.renderMarkdown('call <placeholder> now').trim(), '<p>call &lt;placeholder&gt; now</p>')
  t.equal(utils.renderMarkdown('<style>body{display:none}</style>').trim(), '&lt;style&gt;body{display:none}&lt;/style&gt;')
  t.end()
})

tap.test('marked is at a version without the ReDoS advisories', (t) => {
  const [major, minor, patch] = require('marked/package.json').version.split('.').map(Number)
  t.ok(major > 4 || (major === 4 && (minor > 0 || patch >= 10)))
  t.end()
})
