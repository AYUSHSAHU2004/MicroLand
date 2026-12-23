// Reads the login settings. server/.env is loaded by index.js before this file is used.
function stop(message) {
  console.error(`\nStudyBuddy cannot start: ${message}\n`);
  process.exit(1);
}

const flag = (process.env.AUTH_ENABLED || 'false').trim().toLowerCase();
if (!['true', 'false'].includes(flag)) stop('AUTH_ENABLED in server/.env must be true or false.');
const authEnabled = flag === 'true';

if (authEnabled) {
  // The placeholders in .env.example start with "your_", so they count as missing.
  const missing = ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'JWT_SECRET']
    .filter((name) => !process.env[name] || process.env[name].startsWith('your_'));
  if (missing.length > 0) {
    stop(`AUTH_ENABLED is true, but server/.env is missing ${missing.join(', ')}.`);
  }
  if (process.env.JWT_SECRET.length < 32) stop('JWT_SECRET must have at least 32 characters.');
}

module.exports = {
  authEnabled,
  googleClientId: process.env.GOOGLE_CLIENT_ID,
  googleClientSecret: process.env.GOOGLE_CLIENT_SECRET,
  googleRedirectUri: process.env.GOOGLE_REDIRECT_URI || 'http://localhost:5173/api/auth/google/callback',
  jwtSecret: process.env.JWT_SECRET,
};
