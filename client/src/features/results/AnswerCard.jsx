import { useState } from 'react';
import { api } from '../../api.js';
import { Button, Card, ErrorBox, Loading } from '../../components/ui.jsx';

export default function AnswerCard({ attemptId, answer }) {
  const [help, setHelp] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function explain() {
    setLoading(true);
    setError('');
    try {
      setHelp(await api(`/api/attempts/${attemptId}/explain`, {
        method: 'POST',
        body: JSON.stringify({ index: answer.index }),
      }));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card className={`answer-card ${answer.is_correct ? 'is-correct' : 'is-wrong'}`}>
      <p className="results-muted">
        Question {answer.index + 1} · {answer.topic} · <strong>{answer.is_correct ? 'Correct' : 'Wrong'}</strong>
      </p>
      <h3>{answer.question}</h3>
      <ul className="option-list">
        {answer.options.map((option) => <li key={option}>{option}</li>)}
      </ul>
      <p><strong>Your answer:</strong> {answer.selected ?? 'Not answered'}</p>
      <p><strong>Correct answer:</strong> {answer.answer}</p>
      {answer.explanation && <p><strong>Explanation:</strong> {answer.explanation}</p>}

      {!answer.is_correct && !help && !loading && (
        <Button onClick={explain}>{error ? 'Try again' : 'Explain my mistake'}</Button>
      )}
      {loading && <Loading>Reading your note…</Loading>}
      {error && <ErrorBox>{error}</ErrorBox>}
      {help && (
        <div className="mistake-help" role="status">
          <h4>Why this was wrong</h4>
          <p>{help.explanation}</p>
          <h4>From your note: {help.section_title}</h4>
          <blockquote>{help.section_text}</blockquote>
        </div>
      )}
    </Card>
  );
}
