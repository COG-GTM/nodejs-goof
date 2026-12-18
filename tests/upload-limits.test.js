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

app.post('/upload-probe', (req, res) => res.json({
  fields: Object.keys(req.files),
  bodyFields: Object.keys(req.body).length,
  size: req.files.importFile.size
}));

const MAX = 5 * 1024 * 1024;

const upload = (port, urlPath, bytes, extraFiles = 0, textFields = 0) => {
  const form = new FormData();
  for (let i = 0; i < textFields; i++) {
    form.append(`field${i}`, 'x');
  }
  form.append('importFile', new Blob([Buffer.alloc(bytes, 'a')]), 'todos.txt');
  for (let i = 0; i < extraFiles; i++) {
    form.append(`extra${i}`, new Blob([Buffer.alloc(bytes, 'b')]), `extra${i}.txt`);
  }
  return fetch(`http://127.0.0.1:${port}${urlPath}`, { method: 'POST', body: form });
};

t.test('express-fileupload upload limits', async (t) => {
  const server = createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.teardown(() => server.close());
  const { port } = server.address();

  const ok = await upload(port, '/upload-probe', MAX - 1);
  t.equal(ok.status, 200, 'file under the limit is accepted');
  t.same(await ok.json(), { fields: ['importFile'], bodyFields: 0, size: MAX - 1 });

  const many = await upload(port, '/upload-probe', MAX - 1, 3);
  t.equal(many.status, 200);
  t.same(await many.json(), { fields: ['importFile'], bodyFields: 0, size: MAX - 1 }, 'files beyond the first are not buffered');

  const manyFields = await upload(port, '/upload-probe', 1, 0, 50);
  t.equal(manyFields.status, 200);
  t.equal((await manyFields.json()).bodyFields, 10, 'text fields beyond 10 are not buffered');

  const tooBig = await upload(port, '/import', MAX + 1);
  t.equal(tooBig.status, 413, 'file over the limit is rejected with 413 on /import');
  t.equal(await tooBig.text(), 'File size limit has been reached');
});
