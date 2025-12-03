// index.js - Day 2 final

const express = require('express');
const path = require('path');
const app = express();

console.log('Starting server from:', __dirname);

/* ----------------------------------------------------
   STATIC FILES
----------------------------------------------------- */

app.use(express.static(path.join(__dirname)));

// explicit route for CSS (in case static ever acts weird)
app.get('/css/styles.css', (req, res) => {
  res.sendFile(path.join(__dirname, 'css', 'styles.css'));
});

/* ----------------------------------------------------
   BODY + SESSION (DAY 2 CHANGE IS HERE)
----------------------------------------------------- */

const bodyParser = require('body-parser');
const session = require('express-session');

app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

app.use(
  session({
    secret: 'secret',
    resave: false,
    saveUninitialized: false,
    cookie: {
      secure: false, // OK for http://localhost
      maxAge: 60000  // <-- Day 2: 60 seconds session timeout
    }
  })
);

/* ----------------------------------------------------
   PASSPORT + MONGOOSE
----------------------------------------------------- */

const passport = require('passport');
const mongoose = require('mongoose');
const connectEnsureLogin = require('connect-ensure-login');

let passportLocalMongoose = require('passport-local-mongoose');
if (passportLocalMongoose && typeof passportLocalMongoose !== 'function') {
  passportLocalMongoose = passportLocalMongoose.default;
}

mongoose
  .connect('mongodb://127.0.0.1:27017/MyDatabase')
  .then(() => console.log('Connected to MongoDB'))
  .catch((err) => console.error('MongoDB connection error:', err));

// User schema + plugin
const UserSchema = new mongoose.Schema({
  username: String,
  password: String
});

UserSchema.plugin(passportLocalMongoose);

const User = mongoose.model('userInfo', UserSchema);

// Passport config
passport.use(User.createStrategy());
passport.serializeUser(User.serializeUser());
passport.deserializeUser(User.deserializeUser());

app.use(passport.initialize());
app.use(passport.session());

/* ----------------------------------------------------
   ROUTES
----------------------------------------------------- */

// GET /login
app.get('/login', (req, res) => {
  res.sendFile(path.join(__dirname, 'html', 'login.html'));
});

// POST /login  (simple, no chance to "hang")
app.post(
  '/login',
  passport.authenticate('local', {
    failureRedirect: '/login?info=Invalid%20username%20or%20password'
  }),
  (req, res) => {
    // only called if auth succeeded
    console.log('Login OK for user:', req.user && req.user.username);
    return res.redirect('/');
  }
);

// GET / (home) - protected
app.get(
  '/',
  connectEnsureLogin.ensureLoggedIn(),
  (req, res) => {
    res.sendFile(path.join(__dirname, 'html', 'index.html'));
  }
);

// GET /private - protected
app.get(
  '/private',
  connectEnsureLogin.ensureLoggedIn(),
  (req, res) => {
    res.sendFile(path.join(__dirname, 'html', 'private.html'));
  }
);

// GET /user - protected, returns JSON user
app.get(
  '/user',
  connectEnsureLogin.ensureLoggedIn(),
  (req, res) => {
    res.json({ user: req.user });
  }
);

// GET /logout
app.get('/logout', (req, res, next) => {
  req.logout((err) => {
    if (err) return next(err);
    res.sendFile(path.join(__dirname, 'html', 'logout.html'));
  });
});

/* ----------------------------------------------------
   SEED USERS IF DB EMPTY
----------------------------------------------------- */

(async () => {
  try {
    const count = await User.countDocuments();
    if (count === 0) {
      await User.register({ username: 'paul', active: true }, 'paul');
      await User.register({ username: 'jay', active: true }, 'jay');
      await User.register({ username: 'mary', active: true }, 'mary');
      console.log('Seed users created (paul/jay/mary, passwords same as username)');
    }
  } catch (err) {
    console.error('Error creating seed users:', err);
  }
})();

/* ----------------------------------------------------
   SIMPLE ERROR HANDLER
----------------------------------------------------- */

app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).send('Something went wrong');
});

/* ----------------------------------------------------
   START SERVER
----------------------------------------------------- */

const port = process.env.PORT || 3000;
app.listen(port, () => {
  console.log('App listening on port ' + port);
});
