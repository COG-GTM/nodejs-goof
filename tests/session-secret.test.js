const { spawnSync } = require('child_process')
const path = require('path')
const tap = require('tap')

const appPath = path.join(__dirname, '..', 'app.js')

tap.test('app refuses to start without SESSION_SECRET', (t) => {
  const env = Object.assign({}, process.env)
  delete env.SESSION_SECRET
  const result = spawnSync(process.execPath, [appPath], { env, encoding: 'utf8', timeout: 10000 })
  t.equal(result.status, 1)
  t.match(result.stderr, /SESSION_SECRET environment variable is required/)
  t.end()
})

tap.test('app does not use the hard-coded session secret', (t) => {
  const source = require('fs').readFileSync(appPath, 'utf8')
  t.notMatch(source, /keyboard cat/)
  t.match(source, /secret: process\.env\.SESSION_SECRET/)
  t.end()
})

tap.test('app starts when SESSION_SECRET is set', (t) => {
  const { spawn } = require('child_process')
  const env = Object.assign({}, process.env, { SESSION_SECRET: require('crypto').randomBytes(32).toString('hex'), PORT: '0' })
  const child = spawn(process.execPath, [appPath], { env })
  let output = ''
  const timer = setTimeout(() => child.kill(), 15000)
  child.stdout.on('data', (chunk) => {
    output += chunk
    if (/Express server listening/.test(output)) child.kill()
  })
  child.on('exit', () => {
    clearTimeout(timer)
    t.match(output, /Express server listening/)
    t.end()
  })
})
