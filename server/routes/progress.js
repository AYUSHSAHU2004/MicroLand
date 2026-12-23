const express = require('express');
const { db } = require('../db');
const router = express.Router();

router.get('/', (req, res) => {
  const attempts = db.prepare(`
    SELECT id, note_title, score, total,
           CASE WHEN total > 0 THEN 100.0 * score / total ELSE 0 END AS percent,
           created_at
    FROM attempts
    ORDER BY created_at ASC, id ASC
  `).all();

  // Count each question once, even when quizzes have different lengths.
  const scores = db.prepare(`
    SELECT topic, SUM(is_correct) AS correct, COUNT(*) AS total,
           100.0 * SUM(is_correct) / COUNT(*) AS percent
    FROM attempt_answers
    GROUP BY topic
    ORDER BY percent ASC, topic ASC
  `).all();

  const topics = scores.map(row => ({ ...row, weak: row.percent < 60 }));
  res.json({ attempts, topics });
});

module.exports = router;
