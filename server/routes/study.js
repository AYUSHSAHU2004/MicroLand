const express = require('express');
const { db, getNote } = require('../db');
const { askJSON } = require('../llm');
const {
  studyPrompt,
  validateStudyMaterial,
  formatStudyMaterial,
} = require('../features/study/materials');

const router = express.Router();

function parseNoteId(raw) {
  if (!/^\d+$/.test(raw)) return null;
  const id = Number(raw);
  return Number.isSafeInteger(id) && id >= 1 ? id : null;
}

function getSavedStudyMaterial(noteId) {
  const row = db.prepare(`
    SELECT summary, key_concepts, flashcards
    FROM study_materials
    WHERE note_id = ?
  `).get(noteId);
  if (!row) return null;
  return {
    summary: row.summary,
    key_concepts: JSON.parse(row.key_concepts),
    flashcards: JSON.parse(row.flashcards),
  };
}

router.get('/:noteId', (req, res) => {
  const noteId = parseNoteId(req.params.noteId);
  if (!noteId) return res.status(400).json({ error: 'Select a valid note.' });

  const note = getNote(noteId);
  if (!note) return res.status(404).json({ error: 'Note not found.' });

  res.json(getSavedStudyMaterial(noteId));
});

// Express 5 passes errors from async routes (like the 502 from askJSON) to the error handler.
router.post('/:noteId', async (req, res) => {
  const noteId = parseNoteId(req.params.noteId);
  if (!noteId) return res.status(400).json({ error: 'Select a valid note.' });

  const note = getNote(noteId);
  if (!note) return res.status(404).json({ error: 'Note not found.' });
  if (!note.content.trim()) {
    return res.status(400).json({ error: 'This note is empty. Add content before generating study materials.' });
  }

  const prompt = studyPrompt(note.title, note.content);
  const raw = await askJSON(prompt, validateStudyMaterial);
  const material = formatStudyMaterial(raw);

  // The note may have been edited or deleted while the AI was working.
  if (getNote(noteId)?.content !== note.content) {
    return res.status(409).json({ error: 'The note changed or was deleted. Please reopen it.' });
  }

  db.prepare(`
    INSERT INTO study_materials (note_id, summary, key_concepts, flashcards, created_at)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(note_id) DO UPDATE SET
      summary = excluded.summary,
      key_concepts = excluded.key_concepts,
      flashcards = excluded.flashcards,
      created_at = excluded.created_at
  `).run(
    noteId,
    material.summary,
    JSON.stringify(material.key_concepts),
    JSON.stringify(material.flashcards),
    new Date().toISOString(),
  );

  res.json(material);
});

module.exports = router;
