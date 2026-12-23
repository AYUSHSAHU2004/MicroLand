import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { Button, Card, ErrorBox, Loading } from '../components/ui.jsx';
import Flashcard from '../features/study/Flashcard.jsx';
import '../features/study/study.css';

function parseNoteId(raw) {
  if (!/^\d+$/.test(raw || '')) return null;
  const id = Number(raw);
  return Number.isSafeInteger(id) && id >= 1 ? id : null;
}

function isValidMaterial(data) {
  return (
    data &&
    typeof data.summary === 'string' &&
    data.summary.trim().length > 0 &&
    Array.isArray(data.key_concepts) &&
    data.key_concepts.length > 0 &&
    Array.isArray(data.flashcards) &&
    data.flashcards.length >= 8
  );
}

export default function StudyView() {
  const { noteId } = useParams();
  const parsedId = parseNoteId(noteId);

  if (!parsedId) {
    return (
      <div className="study-view">
        <Link className="study-back" to="/">← Notes</Link>
        <h1>Study View</h1>
        <ErrorBox>Select a valid note from the notes library.</ErrorBox>
      </div>
    );
  }

  return <StudySession key={parsedId} noteId={parsedId} />;
}

function StudySession({ noteId }) {
  const [note, setNote] = useState(null);
  const [material, setMaterial] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [reloadCount, setReloadCount] = useState(0);
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState('');
  const [version, setVersion] = useState(0);

  // Load the note and any saved study materials first before offering generation.
  useEffect(() => {
    let ignore = false;
    setLoading(true);
    setLoadError('');

    Promise.all([
      api(`/api/notes/${noteId}`),
      api(`/api/study/${noteId}`),
    ])
      .then(([noteData, savedMaterial]) => {
        if (ignore) return;
        setNote(noteData);
        setMaterial(savedMaterial);
      })
      .catch((err) => {
        if (!ignore) setLoadError(err.message);
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });

    return () => { ignore = true; };
  }, [noteId, reloadCount]);

  async function generateStudyMaterial() {
    setGenerating(true);
    setGenError('');
    try {
      const result = await api(`/api/study/${noteId}`, { method: 'POST' });
      if (!isValidMaterial(result)) {
        throw new Error('The AI returned incomplete study materials. Please try again.');
      }
      setMaterial(result);
      setVersion((current) => current + 1);
    } catch (err) {
      setGenError(err.message || 'Could not generate study materials. Please try again.');
    } finally {
      setGenerating(false);
    }
  }

  if (loading) {
    return (
      <div className="study-view">
        <Link className="study-back" to="/">← Notes</Link>
        <h1>Study View</h1>
        <Loading>Loading study materials…</Loading>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="study-view">
        <Link className="study-back" to="/">← Notes</Link>
        <h1>Study View</h1>
        <div className="study-error-row">
          <ErrorBox>{loadError}</ErrorBox>
          <Button onClick={() => setReloadCount((count) => count + 1)}>Retry</Button>
        </div>
      </div>
    );
  }

  const isEmptyNote = !note?.content?.trim();

  return (
    <div className="study-view">
      <Link className="study-back" to="/">← Notes</Link>
      <div className="study-header">
        <div>
          <h1>{note.title}</h1>
          <p className="study-subtitle">
            {note.subject ? `${note.subject} · Study Guide` : 'Study Guide'}
          </p>
        </div>
        <div className="study-actions">
          {material && (
            <Button
              onClick={generateStudyMaterial}
              disabled={generating || isEmptyNote}
            >
              {generating ? 'Regenerating…' : 'Regenerate'}
            </Button>
          )}
          <Link className="button study-secondary" to={`/quiz/${noteId}`}>
            Take quiz
          </Link>
        </div>
      </div>

      {generating && (
        <Loading>Generating summary, key concepts, and flashcards from your note…</Loading>
      )}

      {genError && (
        <div className="study-error-row">
          <ErrorBox>{genError}</ErrorBox>
          <Button onClick={generateStudyMaterial} disabled={generating || isEmptyNote}>
            Retry
          </Button>
        </div>
      )}

      {!material ? (
        <Card className="study-empty">
          <h2>No study materials yet</h2>
          {isEmptyNote ? (
            <ErrorBox>This note is empty. Add content before generating study materials.</ErrorBox>
          ) : (
            <>
              <p className="status">
                Generate an AI summary, key concepts, and at least 8 flip flashcards using only this note.
              </p>
              <Button onClick={generateStudyMaterial} disabled={generating}>
                {generating ? 'Generating…' : 'Generate study materials'}
              </Button>
            </>
          )}
        </Card>
      ) : (
        <>
          <Card className="study-section">
            <h2>Summary</h2>
            <p className="study-summary-text">{material.summary}</p>
          </Card>

          <Card className="study-section">
            <h2>Key concepts</h2>
            <ul className="study-concepts">
              {material.key_concepts.map((concept, index) => (
                <li key={`${version}-concept-${index}`}>{concept}</li>
              ))}
            </ul>
          </Card>

          <section className="study-section" aria-label="Flashcards">
            <div className="flashcards-header">
              <h2>Flashcards ({material.flashcards.length})</h2>
              <p className="flashcards-hint">Click any card to flip between prompt and answer.</p>
            </div>
            <div className="flashcard-grid">
              {material.flashcards.map((card, index) => (
                <Flashcard
                  key={`${version}-card-${index}`}
                  number={index + 1}
                  front={card.front}
                  back={card.back}
                />
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
