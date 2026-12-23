require('dotenv').config({ path: require('node:path').join(__dirname, '.env') });

const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
require('./config'); // stops here if a login setting is missing
const { db } = require('./db');
const { runWithRequestContext } = require('./request-context');
const { requireAuth, requireCsrf } = require('./middleware/auth');
const { authRoutes, logout } = require('./routes/auth');
const notesRoutes = require('./routes/notes');
const studyRoutes = require('./routes/study');
const quizRoutes = require('./routes/quiz');
const attemptsRoutes = require('./routes/attempts');
const progressRoutes = require('./routes/progress');

const app = express();
const port = Number(process.env.PORT || 3001);

app.use(cors());
app.use(cookieParser());
// Login, callback and me are public. Everything after the next line needs a user.
app.use('/api/auth', authRoutes);
app.use('/api', requireAuth, requireCsrf);
app.use(express.json({ limit: '2mb' }));
app.use((req, res, next) => {
  runWithRequestContext({ demoBadAIOutput: req.get('x-demo-bad-ai') === 'true' }, next);
});
app.get('/api/health', (req, res) => res.json({ ok: true }));
app.post('/api/auth/logout', logout);
app.use('/api/notes', notesRoutes);
app.use('/api/study', studyRoutes);
app.use('/api/quiz', quizRoutes);
app.use('/api/attempts', attemptsRoutes);
app.use('/api/progress', progressRoutes);
app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));
app.use((error, req, res, next) => {
  const status = error.status || 500;
  if (status === 500) console.error(error);
  res.status(status).json({ error: status === 500 ? 'Something went wrong.' : error.message });
});

app.listen(port, () => {
  console.log(`StudyBuddy API listening on http://localhost:${port}`);
});

module.exports = { app, db };
