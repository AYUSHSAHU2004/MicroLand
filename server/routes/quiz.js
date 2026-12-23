const express = require('express');
const { db, getNote } = require('../db');
const { askJSON } = require('../llm');
const { quizPrompt, validateQuiz, publicQuestions } = require('../features/quiz/questions');
const router = express.Router();

router.post('/', async (req, res) => {
  const { noteId, count, difficulty, type } = req.body || {};
  if (!Number.isSafeInteger(noteId) || noteId < 1) {
    return res.status(400).json({ error: 'Select a valid note.' });
  }
  if (!Number.isInteger(count) || count < 5 || count > 10 ||
      !['easy', 'medium', 'hard'].includes(difficulty) ||
      !['mcq', 'true_false'].includes(type)) {
    return res.status(400).json({ error: 'Choose 5–10 questions, a difficulty and a question type.' });
  }

  const note = getNote(noteId, req.user.id);
  if (!note) return res.status(404).json({ error: 'Note not found.' });
  if (!note.content.trim()) return res.status(400).json({ error: 'This note is empty.' });

  const prompt = quizPrompt(note.content, count, difficulty, type);
  const { questions } = await askJSON(prompt, data => validateQuiz(data, note.content, count, type));

  // The note may have been deleted while the model was working.
  if (getNote(noteId, req.user.id)?.content !== note.content) {
    return res.status(409).json({ error: 'The note changed or was deleted. Please reopen it.' });
  }
  const result = db.prepare(`
    INSERT INTO quizzes (note_id, difficulty, type, questions, created_at)
    VALUES (?, ?, ?, ?, ?)
  `).run(noteId, difficulty, type, JSON.stringify(questions), new Date().toISOString());
  res.json({ id: result.lastInsertRowid, note_id: noteId, questions: publicQuestions(questions) });
});

module.exports = router;
