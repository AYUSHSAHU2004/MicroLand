const express = require('express');
const { db } = require('../db');
const { askJSON } = require('../llm');
const { insightPrompt, validateInsights } = require('../features/progress/insights');
const router = express.Router();

// Use the same selection for the chart, topic totals and AI evidence.
function selection(query) {
  const { title = '', difficulty = '', from = '', until = '' } = query;
  if (typeof title !== 'string' || !['', 'easy', 'medium', 'hard'].includes(difficulty)) return null;
  for (const date of [from, until]) {
    if (date !== '' && (typeof date !== 'string' || !Number.isFinite(Date.parse(date)))) return null;
  }
  if (from && until && Date.parse(from) >= Date.parse(until)) return null;

  const clauses = [];
  const params = [];
  function add(condition, value) {
    clauses.push(condition);
    params.push(value);
  }
  if (title) add('a.note_title = ?', title);
  if (difficulty) add('q.difficulty = ?', difficulty);
  if (from) add('julianday(a.created_at) >= julianday(?)', from);
  if (until) add('julianday(a.created_at) < julianday(?)', until);
  // Keep attempts after deletion of their original quiz.
  const sql = `FROM attempts a LEFT JOIN quizzes q ON q.id = a.quiz_id
    WHERE ${clauses.join(' AND ') || '1'}`;
  return { sql, params };
}

function progress({ sql, params }) {
  const attempts = db.prepare(`
    SELECT a.id, a.note_title, a.score, a.total,
           CASE WHEN a.total > 0 THEN 100.0 * a.score / a.total ELSE 0 END AS percent,
           a.created_at
    ${sql} ORDER BY a.created_at, a.id
  `).all(...params);

  const scores = db.prepare(`
    SELECT topic, SUM(is_correct) AS correct, COUNT(*) AS total,
           100.0 * SUM(is_correct) / COUNT(*) AS percent
    FROM attempt_answers WHERE attempt_id IN (SELECT a.id ${sql})
    GROUP BY topic ORDER BY percent, topic
  `).all(...params);
  return { attempts, topics: scores.map(row => ({ ...row, weak: row.percent < 60 })) };
}

router.get('/', (req, res) => {
  const filter = selection(req.query);
  if (!filter) return res.status(400).json({ error: 'Check the date range and difficulty.' });
  res.json(progress(filter));
});

router.post('/insights', async (req, res) => {
  const filter = selection(req.query);
  if (!filter) return res.status(400).json({ error: 'Check the date range and difficulty.' });
  const data = progress(filter);
  if (!data.attempts.length) return res.status(400).json({ error: 'No attempts to analyze.' });

  const mistakes = db.prepare(`
    SELECT topic, question, selected, answer
    FROM attempt_answers WHERE is_correct = 0 AND attempt_id IN (SELECT a.id ${filter.sql})
    ORDER BY id DESC LIMIT 12
  `).all(...filter.params);
  const result = await askJSON(insightPrompt(data, mistakes), validateInsights);
  const { insight, pattern, action } = result;
  res.json({ insight, pattern, action });
});

module.exports = router;
