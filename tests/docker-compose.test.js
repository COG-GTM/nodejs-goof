const fs = require('fs')
const path = require('path')
const yaml = require('js-yaml')
const tap = require('tap')

const compose = yaml.safeLoad(fs.readFileSync(path.join(__dirname, '..', 'docker-compose.yml'), 'utf8'))

const databases = ['goof-mongo', 'good-mysql']

databases.forEach((name) => {
  const ports = compose.services[name].ports || []
  tap.ok(ports.length > 0, `${name} still publishes a port for local development`)
  ports.forEach((mapping) => {
    tap.match(String(mapping), /^127\.0\.0\.1:/, `${name} publishes ${mapping} on loopback only`)
  })
})

tap.match(compose.services['good-mysql'].environment.MYSQL_ROOT_PASSWORD, /^\$\{MYSQL_ROOT_PASSWORD(:?-[^}]*)?\}$/, 'MySQL root password is read from MYSQL_ROOT_PASSWORD')
