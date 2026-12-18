const t = require('tap');
const path = require('path');
const http = require('http');
const mongoose = require('mongoose');

// Load app.js without MongoDB, MySQL or a listening server.
const stubModule = (file, exports) => {
  const id = path.join(__dirname, '..', file);
  require.cache[id] = { id, filename: id, loaded: true, exports };
};
mongoose.model('Todo', new mongoose.Schema({ content: Buffer, updated_at: Date }));
mongoose.model('User', new mongoose.Schema({ username: String, password: String }));
stubModule('mongoose-db.js', {});
stubModule('typeorm-db.js', {});

let app;
const createServer = http.createServer;
http.createServer = (handler) => {
  app = handler;
  return { listen() {} };
};
require('../app.js');
http.createServer = createServer;

app.post('/upload-probe', (req, res) => res.json({ size: req.files.importFile.size }));

const MAX = 5 * 1024 * 1024;

const upload = (port, urlPath, bytes) => {
  const form = new FormData();
  form.append('importFile', new Blob([Buffer.alloc(bytes, 'a')]), 'todos.txt');
  return fetch(`http://127.0.0.1:${port}${urlPath}`, { method: 'POST', body: form });
};

t.test('express-fileupload upload limits', async (t) => {
  const server = createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.teardown(() => server.close());
  const { port } = server.address();

  const ok = await upload(port, '/upload-probe', MAX - 1);
  t.equal(ok.status, 200, 'file under the limit is accepted');
  t.same(await ok.json(), { size: MAX - 1 });

  const tooBig = await upload(port, '/import', MAX + 1);
  t.equal(tooBig.status, 413, 'file over the limit is rejected with 413 on /import');
  t.equal(await tooBig.text(), 'File size limit has been reached');
});
