const mongoose = require('mongoose');
const cfenv = require("cfenv");
const Schema = mongoose.Schema;

const Todo = new Schema({
  content: Buffer,
  updated_at: Date,
});

mongoose.model('Todo', Todo);

let User = new Schema({
  username: String,
  password: String,
});

mongoose.model('User', User);

// CloudFoundry env vars
const mongoCFUri = cfenv.getAppEnv().getServiceURL('goof-mongo');
console.log(JSON.stringify(cfenv.getAppEnv()));

// Default Mongo URI is local
const DOCKER = process.env.DOCKER
let mongoUri;
if (DOCKER === '1') {
  mongoUri = 'mongodb://goof-mongo/express-todo';
} else {
  mongoUri = 'mongodb://localhost/express-todo';
}


// CloudFoundry Mongo URI
if (mongoCFUri) {
  mongoUri = mongoCFUri;
} else if (process.env.MONGOLAB_URI) {
  // Generic (plus Heroku) env var support
  mongoUri = process.env.MONGOLAB_URI;
} else if (process.env.MONGODB_URI) {
  // Generic (plus Heroku) env var support
  mongoUri = process.env.MONGODB_URI;
}

console.log("Using Mongo URI " + mongoUri.replace(/\/\/[^@\/]*@/, "//***@"));

mongoose.connect(mongoUri).catch(function (err) {
  console.error('MongoDB connection error:', err);
});

User = mongoose.model('User');
User.find({ username: 'admin@snyk.io' }).exec().then(function (users) {
  console.log(users);
  if (users.length === 0) {
    console.log('no admin');
    return new User({ username: 'admin@snyk.io', password: 'SuperSecretPassword' }).save().catch(function () {
      console.log('error saving admin user');
    });
  }
}).catch(function (err) {
  console.error('error querying admin user:', err);
});