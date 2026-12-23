const express = require('express');
const { db, getNote } = require('../db');
const { scoreAnswers, scoreByTopic } = require('../features/results/scoring');
const { findBestSection, explainMistake } = require('../features/results/explain');

const router = express.Router();

// Turns a database row into the answer shape from CONTRACT.md.
function toAnswer(row) {
  return {
    index: row.question_index,
    question: row.question,
    options: JSON.parse(row.options),
    selected: row.selected,
    answer: row.answer,
    explanation: row.explanation,
    topic: row.topic,
    is_correct: row.is_correct === 1,
  };
}

// Saves the attempt and all its answers, or nothing if any insert fails.
const saveAttempt = db.transaction((userId, quiz, noteTitle, answers, timeTaken) => {
  const score = answers.filter((answer) => answer.is_correct).length;
  const attemptId = db.prepare(`
    INSERT INTO attempts (user_id, quiz_id, note_id, note_title, score, total, time_taken, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(userId, quiz.id, quiz.note_id, noteTitle, score, answers.length, timeTaken, new Date().toISOString()).lastInsertRowid;

  const insertAnswer = db.prepare(`
    INSERT INTO attempt_answers
      (attempt_id, question_index, question, options, selected, answer, explanation, topic, is_correct)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const a of answers) {
    insertAnswer.run(attemptId, a.index, a.question, JSON.stringify(a.options), a.selected,
      a.answer, a.explanation, a.topic, a.is_correct ? 1 : 0);
  }
  return attemptId;
});

router.post('/', (req, res) => {
  const { quizId, answers, timeTaken } = req.body || {};
  if (!Number.isInteger(quizId)) return res.status(400).json({ error: 'quizId must be a number.' });
  if (!Array.isArray(answers)) return res.status(400).json({ error: 'answers must be a list.' });
  if (!Number.isFinite(timeTaken) || timeTaken < 0) {
    return res.status(400).json({ error: 'timeTaken must be the number of seconds taken.' });
  }

  const quiz = db.prepare(`
    SELECT quizzes.* FROM quizzes JOIN notes ON notes.id = quizzes.note_id
    WHERE quizzes.id = ? AND notes.user_id = ?
  `).get(quizId, req.user.id);
  if (!quiz) return res.status(404).json({ error: 'Quiz not found. Its note may have been deleted.' });

  const questions = JSON.parse(quiz.questions);
  if (questions.length === 0) return res.status(400).json({ error: 'This quiz has no questions.' });
  if (answers.length !== questions.length) {
    return res.status(400).json({ error: `Expected ${questions.length} answers but got ${answers.length}.` });
  }
  const allValid = answers.every((selected, i) => selected === null || questions[i].options.includes(selected));
  if (!allValid) {
    return res.status(400).json({ error: 'Each answer must be one of the options, or null if not answered.' });
  }

  const scored = scoreAnswers(questions, answers);
  const attemptId = saveAttempt(req.user.id, quiz, getNote(quiz.note_id, req.user.id).title, scored, Math.round(timeTaken));
  res.status(201).json({ attemptId });
});

router.get('/:id', (req, res) => {
  const attempt = db.prepare(`
    SELECT id, note_id, note_title, score, total, time_taken, created_at FROM attempts
    WHERE id = ? AND user_id = ?
  `).get(req.params.id, req.user.id);
  if (!attempt) return res.status(404).json({ error: 'Result not found.' });

  const answers = db.prepare('SELECT * FROM attempt_answers WHERE attempt_id = ? ORDER BY question_index')
    .all(attempt.id).map(toAnswer);
  res.json({ ...attempt, topics: scoreByTopic(answers), answers });
});

// Express 5 passes errors from async routes (like the 502 from askJSON) to the error handler.
router.post('/:id/explain', async (req, res) => {
  const { index } = req.body || {};
  if (!Number.isInteger(index)) return res.status(400).json({ error: 'index must be a question number.' });

  const attempt = db.prepare('SELECT id, note_id FROM attempts WHERE id = ? AND user_id = ?')
    .get(req.params.id, req.user.id);
  if (!attempt) return res.status(404).json({ error: 'Result not found.' });

  const row = db.prepare('SELECT * FROM attempt_answers WHERE attempt_id = ? AND question_index = ?')
    .get(attempt.id, index);
  if (!row) return res.status(404).json({ error: 'Question not found in this result.' });
  if (row.is_correct) return res.status(400).json({ error: 'This answer was correct, so there is no mistake to explain.' });

  const note = getNote(attempt.note_id, req.user.id);
  if (!note) {
    return res.status(404).json({ error: 'The note for this quiz was deleted, so this mistake cannot be explained. Your results are still saved.' });
  }

  const answer = toAnswer(row);
  const section = findBestSection(note.content, answer);
  if (!section) return res.status(400).json({ error: 'The note has no text to explain this from.' });

  const explanation = await explainMistake(answer, section);
  res.json({ explanation, section_title: section.title, section_text: section.text });
});

module.exports = router;
