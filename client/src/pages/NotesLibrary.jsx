import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { Button, Card, ErrorBox, Loading } from '../components/ui.jsx';
import '../features/notes/library.css';

export default function NotesLibrary() {
  const [notes, setNotes] = useState([]);
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('');
  const [content, setContent] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');

  useEffect(() => {
    if (!loading) return;
    let active = true;
    api('/api/notes')
      .then(data => { if (active) setNotes(data); })
      .catch(err => { if (active) setLoadError(err.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [loading]);

  async function readFile(event) {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file) return;
    if (!/\.(md|txt)$/i.test(file.name)) return setError('Choose a .md or .txt file.');
    if (file.size > 2 * 1024 * 1024) return setError('Choose a file under 2 MB.');
    if (content && !window.confirm('Replace the current text with this file?')) return;

    setError('');
    setBusy('Reading file…');
    try {
      const text = await file.text();
      if (!text.trim()) return setError('The file is empty.');
      setContent(text);
      if (!title.trim()) setTitle(file.name.replace(/\.[^.]+$/, ''));
    } catch {
      setError('Could not read the file. Try pasting the text instead.');
    } finally {
      setBusy('');
    }
  }

  async function saveNote(event) {
    event.preventDefault();
    if (!title.trim()) return setError('Enter a title.');
    if (!content.trim()) return setError('Upload a file or paste your notes.');
    const body = JSON.stringify({ title, subject, content });
    if (new Blob([body]).size > 2 * 1024 * 1024) {
      return setError('Shorten the note to fit the 2 MB request limit.');
    }

    setError('');
    setBusy('Saving note…');
    try {
      const note = await api('/api/notes', { method: 'POST', body });
      setNotes(current => [note, ...current]);
      setTitle('');
      setSubject('');
      setContent('');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy('');
    }
  }

  async function deleteNote(note) {
    if (!window.confirm(`Delete “${note.title}” and its study materials and quizzes? Past attempts will stay.`)) return;
    setBusy('Deleting note…');
    setError('');
    try {
      await api(`/api/notes/${note.id}`, { method: 'DELETE' });
      setNotes(current => current.filter(item => item.id !== note.id));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy('');
    }
  }

  return (
    <div className="notes-library">
      <h1>Notes Library</h1>
      {error && <ErrorBox>{error}</ErrorBox>}
      {busy && <Loading>{busy}</Loading>}
      <div className="notes-layout">
        <Card>
          <h2>Add a note</h2>
          <form onSubmit={saveNote}>
            <fieldset disabled={loading || !!busy || !!loadError}>
              <label>Title
                <input required value={title} onChange={e => setTitle(e.target.value)} />
              </label>
              <label>Subject (optional)
                <input value={subject} onChange={e => setSubject(e.target.value)} />
              </label>
              <label>Import a .md or .txt file
                <input type="file" accept=".md,.txt" onChange={readFile} />
              </label>
              <label>Content
                <textarea required rows={8} placeholder="Paste text or edit your imported note"
                  value={content} onChange={e => setContent(e.target.value)} />
              </label>
              <Button type="submit">Save note</Button>
            </fieldset>
          </form>
        </Card>
        <section className="notes-list">
          <h2>Saved notes</h2>
          {loading ? <Loading>Loading notes…</Loading> : loadError ? (
            <Card>
              <ErrorBox>{loadError}</ErrorBox>
              <Button onClick={() => { setLoadError(''); setLoading(true); }}>Retry</Button>
            </Card>
          ) : notes.length === 0 ? (
            <Card>No notes yet. Save your first note to start studying.</Card>
          ) : notes.map(note => (
            <Card key={note.id}>
              <h3>{note.title}</h3>
              <p>{note.subject || 'No subject'} · <time dateTime={note.created_at}>
                {new Date(note.created_at).toLocaleDateString(undefined, { dateStyle: 'medium' })}
              </time></p>
              <div className="notes-actions">
                <Link className="button" to={`/study/${note.id}`}>Study</Link>
                <Link className="button notes-quiz" to={`/quiz/${note.id}`}>Quiz</Link>
                <Button className="notes-delete" disabled={!!busy} onClick={() => deleteNote(note)}>Delete</Button>
              </div>
            </Card>
          ))}
        </section>
      </div>
    </div>
  );
}
