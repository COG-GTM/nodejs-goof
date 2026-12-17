var marked = require('marked').marked;

// Output (sanitized!) markdown
marked.setOptions({ sanitize: true, silent: true });

// marked 4.x drains its inline queue with Array#shift, which is O(n) per call,
// so text with many paragraphs or table cells lexes in quadratic time.
marked.Lexer.prototype.lex = function (src) {
  this.blockTokens(src.replace(/\r\n|\r/g, '\n'), this.tokens);
  for (var i = 0; i < this.inlineQueue.length; i++) {
    this.inlineTokens(this.inlineQueue[i].src, this.inlineQueue[i].tokens);
  }
  this.inlineQueue = [];
  return this.tokens;
};

marked.use({
  tokenizer: {
    // marked pads every row to the header width, so a few KB of short rows can
    // expand into hundreds of thousands of cells; leave such tables as text.
    table: function (src) {
      var cap = this.rules.block.table.exec(src);
      if (cap && cap[1].split('|').length * cap[0].split('\n').length > cap[0].length) {
        return undefined;
      }
      return false;
    }
  }
});

module.exports = marked;
