const crypto = require('node:crypto');
const express = require('express');
const jwt = require('jsonwebtoken');
const { OAuth2Client } = require('google-auth-library');
const config = require('../config');
const { findOrCreateUser } = require('../db');
const { getSessionUser, sameSecret } = require('../middleware/auth');

const router = express.Router();

const STATE_TIME = 10 * 60 * 1000; // 10 minutes
const SESSION_TIME = 8 * 60 * 60 * 1000; // 8 hours
const cookieOptions = {
  httpOnly: true,
  sameSite: 'lax',
  path: '/',
  secure: process.env.NODE_ENV === 'production',
};

function googleClient() {
  return new OAuth2Client(config.googleClientId, config.googleClientSecret, config.googleRedirectUri);
}

function randomToken() {
  return crypto.randomBytes(32).toString('hex');
}

// Step 1: send the browser to Google with a random state.
router.get('/google', (req, res) => {
  if (!config.authEnabled) return res.redirect('/');
  const state = randomToken();
  res.cookie('oauth_state', state, { ...cookieOptions, maxAge: STATE_TIME });
  res.redirect(googleClient().generateAuthUrl({
    scope: ['openid', 'email', 'profile'],
    prompt: 'select_account',
    state,
  }));
});

// Step 2: Google sends the browser back here with a one-time code.
router.get('/google/callback', async (req, res) => {
  if (!config.authEnabled) return res.redirect('/');
  res.clearCookie('oauth_state', cookieOptions);
  let step = 'checking the state';
  try {
    if (!sameSecret(req.query.state, req.cookies.oauth_state)) throw new Error('state does not match');
    if (typeof req.query.code !== 'string') throw new Error('Google did not send a code');

    step = 'exchanging the code';
    const client = googleClient();
    const { tokens } = await client.getToken(req.query.code);
    step = 'verifying the ID token';
    const ticket = await client.verifyIdToken({ idToken: tokens.id_token, audience: config.googleClientId });
    const { sub, name, email } = ticket.getPayload();
    step = 'saving the user';
    const user = findOrCreateUser({ googleId: sub, name: name || email || 'Student', email: email || '' });

    const session = jwt.sign({ userId: user.id }, config.jwtSecret, { expiresIn: SESSION_TIME / 1000 });
    res.cookie('session', session, { ...cookieOptions, maxAge: SESSION_TIME });
    res.cookie('csrf', randomToken(), { ...cookieOptions, maxAge: SESSION_TIME });
    res.redirect('/');
  } catch (error) {
    // Never log the error itself: it can contain the ID token or the client secret.
    // Google's short code, such as invalid_client, is safe and helps to fix the setup.
    const reason = error.response?.data?.error;
    console.error(`Google login failed while ${step}.`, typeof reason === 'string' ? reason : '');
    res.redirect('/?login=failed');
  }
});

router.get('/me', (req, res) => {
  // A session without its csrf cookie could not save or log out, so it counts as logged out.
  const csrfToken = (config.authEnabled && req.cookies.csrf) || null;
  const user = config.authEnabled && !csrfToken ? null : getSessionUser(req);
  res.set('Cache-Control', 'no-store');
  res.json({ authEnabled: config.authEnabled, user, csrfToken: user ? csrfToken : null });
});

// index.js adds this one after requireAuth and requireCsrf.
function logout(req, res) {
  res.clearCookie('session', cookieOptions);
  res.clearCookie('csrf', cookieOptions);
  res.json({ ok: true });
}

module.exports = { authRoutes: router, logout };
