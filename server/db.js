const fs = require('node:fs');
const path = require('node:path');
const Database = require('better-sqlite3');

const DATA_DIR = path.join(__dirname, 'data');
const DB_PATH = process.env.DATABASE_PATH || path.join(DATA_DIR, 'studybuddy.db');
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
const db = new Database(DB_PATH);
db.pragma('foreign_keys = ON');
db.exec(`
  CREATE TABLE IF NOT EXISTS notes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    subject TEXT NOT NULL DEFAULT '',
    content TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS study_materials (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    note_id INTEGER NOT NULL UNIQUE REFERENCES notes(id) ON DELETE CASCADE,
    summary TEXT NOT NULL,
    key_concepts TEXT NOT NULL DEFAULT '[]',
    flashcards TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS quizzes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    note_id INTEGER NOT NULL REFERENCES notes(id) ON DELETE CASCADE,
    difficulty TEXT NOT NULL,
    type TEXT NOT NULL,
    questions TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS attempts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    quiz_id INTEGER,
    note_id INTEGER,
    note_title TEXT NOT NULL,
    score INTEGER NOT NULL,
    total INTEGER NOT NULL,
    time_taken INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS attempt_answers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    attempt_id INTEGER NOT NULL REFERENCES attempts(id) ON DELETE CASCADE,
    question_index INTEGER NOT NULL,
    question TEXT NOT NULL,
    options TEXT NOT NULL DEFAULT '[]',
    selected TEXT,
    answer TEXT NOT NULL,
    explanation TEXT NOT NULL DEFAULT '',
    topic TEXT NOT NULL DEFAULT '',
    is_correct INTEGER NOT NULL DEFAULT 0
  );
`);

function noteFromFile(filePath) {
  const extension = path.extname(filePath).toLowerCase();
  const raw = fs.readFileSync(filePath, 'utf8');
  if (extension === '.json') {
    const value = JSON.parse(raw);
    const candidates = Array.isArray(value) ? value : (Array.isArray(value.notes) ? value.notes : [value]);
    return candidates
      .filter((item) => item && typeof item === 'object' && typeof (item.content ?? item.text ?? item.body) === 'string')
      .map((item) => ({
        title: String(item.title || path.basename(filePath, extension)),
        subject: String(item.subject || ''),
        content: String(item.content ?? item.text ?? item.body),
      }));
  }

  let title = path.basename(filePath, extension).replace(/[_-]+/g, ' ');
  let subject = '';
  let content = raw;
  if (raw.startsWith('---\n')) {
    const end = raw.indexOf('\n---', 4);
    if (end !== -1) {
      const metadata = raw.slice(4, end);
      for (const line of metadata.split(/\r?\n/)) {
        const match = line.match(/^(title|subject):\s*["']?(.*?)["']?\s*$/i);
        if (!match) continue;
        if (match[1].toLowerCase() === 'title') title = match[2];
        if (match[1].toLowerCase() === 'subject') subject = match[2];
      }
      content = raw.slice(end + 4).trimStart();
    }
  }
  // Use the first "# Subject - Topic" heading for the title and subject.
  const heading = content.match(/^#\s+(.+)$/m);
  if (heading) {
    title = heading[1].trim();
    if (!subject && title.includes(' - ')) subject = title.split(' - ')[0];
  }
  return [{ title, subject, content }];
}

function getSeedNotes() {
  if (!fs.existsSync(DATA_DIR)) return [];
  const entries = fs.readdirSync(DATA_DIR, { withFileTypes: true });
  const noteDirectory = path.join(DATA_DIR, 'notes');
  const files = entries
    .filter((entry) => entry.isFile())
    .map((entry) => path.join(DATA_DIR, entry.name));
  if (fs.existsSync(noteDirectory) && fs.statSync(noteDirectory).isDirectory()) {
    files.push(...fs.readdirSync(noteDirectory, { withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => path.join(noteDirectory, entry.name)));
  }

  const noteManifest = files.find((filePath) => path.basename(filePath).toLowerCase() === 'notes.json');
  if (noteManifest) {
    try {
      return noteFromFile(noteManifest);
    } catch (error) {
      console.warn(`Could not read ${path.basename(noteManifest)}: ${error.message}`);
      return [];
    }
  }

  return files
    .filter((filePath) => ['.md', '.markdown', '.txt', '.json'].includes(path.extname(filePath).toLowerCase()))
    .filter((filePath) => !/(sample|quiz)/i.test(path.basename(filePath)))
    .flatMap((filePath) => {
      try {
        return noteFromFile(filePath);
      } catch (error) {
        console.warn(`Could not read ${path.basename(filePath)}: ${error.message}`);
        return [];
      }
    });
}

// user_version is 0 in a new database. Setting it to 1 makes the import run only once.
if (db.pragma('user_version', { simple: true }) === 0) {
  const insertNote = db.prepare('INSERT INTO notes (title, subject, content, created_at) VALUES (?, ?, ?, ?)');
  const importNotes = db.transaction((notes) => {
    for (const note of notes) {
      if (!note.title || typeof note.content !== 'string') continue;
      insertNote.run(note.title, note.subject || '', note.content, new Date().toISOString());
    }
    db.pragma('user_version = 1');
  });
  importNotes(getSeedNotes());
}

function getNote(id) {
  return db.prepare('SELECT id, title, subject, content, created_at FROM notes WHERE id = ?').get(id);
}

module.exports = { db, getNote };
