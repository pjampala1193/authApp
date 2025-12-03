// index.js

const express = require('express');
const path = require('path');
const app = express();

console.log('Starting server from:', __dirname);

/* ---------- STATIC FILES ---------- */

// 1) Serve everything under the project root (authApp)
//    This *should* make /css/styles.css work automatically.
app.use(express.static(path.join(__dirname)));

// 2) Explicit route for the CSS file with logging
app.get('/css/styles.css', (req, res) => {
  const cssPath = path.join(__dirname, 'css', 'styles.css');
  console.log('Request for /css/styles.css, sending file:', cssPath);
  res.sendFile(cssPath);
});

/* ---------- BODY + SESSION MIDDLEWARE ---------- */
const bodyParser = require('body-parser');
const session = require('express-session');

app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(session({
  secret: 'secret',          // simple for homework
  resave: false,
  saveUninitialized: false
}));

/* ---------- PASSPORT + MONGOOSE SETUP ---------- */
const passport = require('passport');
const mongoose = require('mongoose');
const connectEnsureLogin = require('connect-ensure-login');

// Handle passport-local-mongoose export shapes
let passportLocalMongoose = require('passport-local-mongoose');
if (passportLocalMongoose && typeof passportLocalMongoose !== 'function') {
  passportLocalMongoose = passportLocalMongoose.default;
}

// Connect to MongoDB
mongoose.connect('mongodb://127.0.0.1:27017/MyDatabase')
  .then(() => {
    console.log('Connected to MongoDB');
  })
  .catch(err => {
    console.error('MongoDB connection error:', err);
  });

// User schema + plugin
const UserSchema = new mongoose.Schema({
  username: String,
  password: String
});

UserSchema.plugin(passportLocalMongoose);

const User = mongoose.model('userInfo', UserSchema);

/* ---------- PASSPORT CONFIG ---------- */
passport.use(User.createStrategy());
passport.serializeUser(User.serializeUser());
passport.deserializeUser(User.deserializeUser());

app.use(passport.initialize());
app.use(passport.session());

/* ---------- ROUTES ---------- */

// GET /login – show login page
app.get('/login', (req, res) => {
  res.sendFile(path.join(__dirname, 'html', 'login.html'));
});

// POST /login – authenticate
app.post('/login', (req, res, next) => {
  passport.authenticate('local', (err, user, info) => {
    if (err) { return next(err); }

    if (!user) {
      const msg = info && info.message ? encodeURIComponent(info.message) : 'Login failed';
      return res.redirect('/login?info=' + msg);
    }

    req.logIn(user, (err) => {
      if (err) { return next(err); }
      return res.redirect('/');
    });
  })(req, res, next);
});

// GET / – home (protected)
app.get('/',
  connectEnsureLogin.ensureLoggedIn(),
  (req, res) => {
    res.sendFile(path.join(__dirname, 'html', 'index.html'));
  }
);

// GET /private – private page (protected)
app.get('/private',
  connectEnsureLogin.ensureLoggedIn(),
  (req, res) => {
    res.sendFile(path.join(__dirname, 'html', 'private.html'));
  }
);

// GET /user – return current user (protected)
app.get('/user',
  connectEnsureLogin.ensureLoggedIn(),
  (req, res) => {
    res.json({ user: req.user });
  }
);

// GET /logout – log out and show logout page
app.get('/logout', (req, res, next) => {
  req.logout(err => {
    if (err) { return next(err); }
    res.sendFile(path.join(__dirname, 'html', 'logout.html'));
  });
});

/* ---------- SEED USERS (RUNS ONLY IF DB EMPTY) ---------- */
(async () => {
  try {
    const count = await User.countDocuments({});
    if (count === 0) {
      await User.register({ username: 'paul', active: true }, 'paul');
      await User.register({ username: 'jay', active: true }, 'jay');
      await User.register({ username: 'mary', active: true }, 'mary');
      console.log('Seed users created (paul / jay / mary, passwords same as username)');
    }
  } catch (err) {
    console.error('Error creating seed users:', err);
  }
})();

/* ---------- START SERVER ---------- */
const port = process.env.PORT || 3000;
app.listen(port, () => {
  console.log('App listening on port ' + port);
});
