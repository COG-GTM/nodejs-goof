var marked = require('marked').marked;

// Output (sanitized!) markdown
marked.setOptions({ sanitize: true, silent: true });

var MAX_TABLE_CELLS = 1000;

marked.use({
  tokenizer: {
    // marked pads every row to the header width, so a few KB of short rows can
    // expand into hundreds of thousands of cells; leave such tables as text.
    table: function (src) {
      var cap = this.rules.block.table.exec(src);
      if (cap && cap[1].split('|').length * cap[0].trim().split('\n').length >
          Math.max(cap[0].length, MAX_TABLE_CELLS)) {
        return undefined;
      }
      return false;
    }
  }
});

// Some inline rules in marked 4.x (e.g. email autolinks) still scan in
// quadratic time, so long todos are shown as escaped plain text instead.
var MAX_MARKDOWN_LENGTH = 5000;

module.exports = function (src) {
  if (src.length > MAX_MARKDOWN_LENGTH) {
    return '<p>' + src.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;') + '</p>';
  }
  return marked(src);
};
