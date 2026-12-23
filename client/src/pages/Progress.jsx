import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api } from '../api.js';
import { Button, Card, ErrorBox, Loading } from '../components/ui.jsx';
import '../features/progress/progress.css';

function formatPercent(value) {
  return value.toLocaleString(undefined, { maximumFractionDigits: 2 }) + '%';
}

function ScoreTrend({ attempts }) {
  return (
    <Card>
      <h2>Score trend</h2>
      <p>Quiz attempts from oldest to newest</p>
      <ResponsiveContainer width="100%" height={240}>
        <LineChart data={attempts} margin={{ top: 12, right: 18, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke="#e2e8f0" />
          <XAxis dataKey="id" tickFormatter={id => '#' + id} minTickGap={20} />
          <YAxis domain={[0, 100]} unit="%" width={52} />
          <Tooltip
            labelFormatter={id => attempts.find(attempt => attempt.id === id)?.note_title}
            formatter={value => [formatPercent(value), 'Score']}
          />
          <Line type="linear" dataKey="percent" stroke="#4f46e5" strokeWidth={3}
            dot={{ r: 4 }} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </Card>
  );
}

function TopicScores({ topics }) {
  return (
    <Card>
      <h2>Topic scores</h2>
      <p>Weakest first · Below 60% is weak</p>
      {topics.length === 0 && <p>No topic answers recorded yet.</p>}
      {topics.map(({ topic, weak, percent, correct, total }) => (
        <div className="progress-row" key={topic}>
          <div>
            <strong>{topic || 'Uncategorized'}</strong>
            <small>{correct} of {total} correct</small>
          </div>
          <div className="progress-score">
            {weak && <span className="progress-weak">Weak</span>}
            <strong>{formatPercent(percent)}</strong>
          </div>
        </div>
      ))}
    </Card>
  );
}

function AttemptHistory({ attempts }) {
  return (
    <Card>
      <h2>Attempt history</h2>
      {[...attempts].reverse().map(attempt => (
        <div className="progress-row" key={attempt.id}>
          <div>
            <strong>{attempt.note_title}</strong>
            <small>
              #{attempt.id} · <time dateTime={attempt.created_at}>
                {new Date(attempt.created_at).toLocaleString()}
              </time>
            </small>
          </div>
          <div className="progress-score">
            <strong>{attempt.score}/{attempt.total} ({formatPercent(attempt.percent)})</strong>
            <Link to={`/results/${attempt.id}`}>View results</Link>
          </div>
        </div>
      ))}
    </Card>
  );
}

export default function Progress() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    api('/api/progress')
      .then(result => { if (active) setData(result); })
      .catch(err => { if (active) setError(err.message); });
    return () => { active = false; };
  }, [retry]);

  return (
    <div className="progress-page">
      <h1>Progress</h1>
      {error ? (
        <Card>
          <ErrorBox>{error}</ErrorBox>
          <Button onClick={() => { setError(''); setRetry(retry + 1); }}>Retry</Button>
        </Card>
      ) : !data ? (
        <Loading>Loading progress…</Loading>
      ) : data.attempts.length === 0 ? (
        <Card>
          <h2>No attempts yet</h2>
          <p>Complete a quiz to see your scores and find topics to review.</p>
          <Link to="/">Choose a note</Link>
        </Card>
      ) : (
        <>
          <div className="progress-summary">
            <ScoreTrend attempts={data.attempts} />
            <TopicScores topics={data.topics} />
          </div>
          <AttemptHistory attempts={data.attempts} />
        </>
      )}
    </div>
  );
}
