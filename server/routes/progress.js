const express = require('express');
const { db } = require('../db');
const router = express.Router();

router.get('/', (req, res) => {
  const attempts = db.prepare(`
    SELECT id, note_title, score, total,
           CASE WHEN total > 0 THEN 100.0 * score / total ELSE 0 END AS percent,
           created_at
    FROM attempts
    WHERE user_id = ?
    ORDER BY created_at ASC, id ASC
  `).all(req.user.id);

  // Count each question once, even when quizzes have different lengths.
  const scores = db.prepare(`
    SELECT topic, SUM(is_correct) AS correct, COUNT(*) AS total,
           100.0 * SUM(is_correct) / COUNT(*) AS percent
    FROM attempt_answers JOIN attempts ON attempts.id = attempt_answers.attempt_id
    WHERE attempts.user_id = ?
    GROUP BY topic
    ORDER BY percent ASC, topic ASC
  `).all(req.user.id);

  const topics = scores.map(row => ({ ...row, weak: row.percent < 60 }));
  res.json({ attempts, topics });
});

module.exports = router;
