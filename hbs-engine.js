const hbs = require('hbs')

// hbs 4.x re-enables prototype access by default; keep handlebars' strict defaults.
module.exports = hbs.create(null, {
  runtimeOptions: {
    allowProtoMethodsByDefault: false,
    allowProtoPropertiesByDefault: false
  }
})
