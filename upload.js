var fileUpload = require('express-fileupload');

var DEFAULT_MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

module.exports = function () {
  return fileUpload({
    limits: {
      fileSize: parseInt(process.env.MAX_UPLOAD_BYTES, 10) || DEFAULT_MAX_UPLOAD_BYTES,
      files: 1,
      fields: 20,
      fieldSize: 100 * 1024
    },
    abortOnLimit: true
  });
};
