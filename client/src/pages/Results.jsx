import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { Button, Card, ErrorBox, Loading } from '../components/ui.jsx';
import AnswerCard from '../features/results/AnswerCard.jsx';
import TopicScores from '../features/results/TopicScores.jsx';
import '../features/results/results.css';

function formatTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  return minutes > 0 ? `${minutes} min ${seconds % 60} sec` : `${seconds} sec`;
}

export default function Results() {
  const { attemptId } = useParams();
  const [attempt, setAttempt] = useState(null);
  const [error, setError] = useState('');
  const [reloadCount, setReloadCount] = useState(0);

  // The id is in the URL and the data is in the database, so a refresh loads the same result.
  useEffect(() => {
    let ignore = false; // skip a late reply if the user has moved to another result
    setAttempt(null);
    setError('');
    api(`/api/attempts/${attemptId}`)
      .then((data) => { if (!ignore) setAttempt(data); })
      .catch((err) => { if (!ignore) setError(err.message); });
    return () => { ignore = true; };
  }, [attemptId, reloadCount]);

  if (error) {
    return (
      <div className="results">
        <h1>Results</h1>
        <ErrorBox>{error}</ErrorBox>
        <div><Button onClick={() => setReloadCount(reloadCount + 1)}>Try again</Button></div>
      </div>
    );
  }
  if (!attempt) return <div className="results"><h1>Results</h1><Loading>Loading your results…</Loading></div>;

  const percent = Math.round((attempt.score / attempt.total) * 100);
  return (
    <div className="results">
      <h1>Results</h1>
      <Card className="results-summary">
        <p className="results-score">{attempt.score} / {attempt.total}</p>
        <div>
          <h2>{attempt.note_title}</h2>
          <p className="results-muted">
            {percent}% · {formatTime(attempt.time_taken)} · {new Date(attempt.created_at).toLocaleString()}
          </p>
        </div>
      </Card>
      <TopicScores topics={attempt.topics} />
      <h2>Your answers</h2>
      {attempt.answers.map((answer) => (
        <AnswerCard key={`${attempt.id}-${answer.index}`} attemptId={attempt.id} answer={answer} />
      ))}
      <p><Link className="results-link" to="/progress">See your progress</Link></p>
    </div>
  );
}
