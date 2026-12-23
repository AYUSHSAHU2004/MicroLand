const express = require('express');
const { db, getNote } = require('../db');
const router = express.Router();

router.get('/', (req, res) => {
  const notes = db.prepare(`
    SELECT id, title, subject, created_at FROM notes
    WHERE user_id = ?
    ORDER BY created_at DESC, id DESC
  `).all(req.user.id);
  res.json(notes);
});

router.get('/:id', (req, res) => {
  const note = getNote(req.params.id, req.user.id);
  if (!note) return res.status(404).json({ error: 'Note not found.' });
  res.json(note);
});

router.post('/', (req, res) => {
  const { title, subject = '', content } = req.body || {};
  if (typeof title !== 'string' || !title.trim()) {
    return res.status(400).json({ error: 'Enter a title.' });
  }
  if (typeof content !== 'string' || !content.trim()) {
    return res.status(400).json({ error: 'Upload a file or paste your notes.' });
  }
  if (typeof subject !== 'string') {
    return res.status(400).json({ error: 'Subject must be text.' });
  }

  const result = db.prepare(`
    INSERT INTO notes (user_id, title, subject, content, created_at) VALUES (?, ?, ?, ?, ?)
  `).run(req.user.id, title.trim(), subject.trim(), content, new Date().toISOString());
  res.status(201).json(getNote(result.lastInsertRowid, req.user.id));
});

router.delete('/:id', (req, res) => {
  // Foreign keys in db.js cascade to study_materials and quizzes. Attempts stay.
  const result = db.prepare('DELETE FROM notes WHERE id = ? AND user_id = ?').run(req.params.id, req.user.id);
  if (!result.changes) return res.status(404).json({ error: 'Note not found.' });
  res.json({ ok: true });
});

module.exports = router;
